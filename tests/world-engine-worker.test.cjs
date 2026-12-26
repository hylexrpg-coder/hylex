const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const zlib = require('node:zlib');
const worldGeoContract = require('../public/world-geography-contract.js');

async function testJsonRequestDecoding() {
  const bodyJsonStart = serverSource.indexOf('async function bodyJson(request) {');
  const bodyJsonEnd = serverSource.indexOf('\nasync function getAuth(', bodyJsonStart);
  assert(bodyJsonStart >= 0 && bodyJsonEnd > bodyJsonStart, 'Worker JSON request decoder should exist');

  const decoderContext = { DecompressionStream, Response, worldGeoContract };
  vm.createContext(decoderContext);
  vm.runInContext(serverSource.slice(bodyJsonStart, bodyJsonEnd), decoderContext);
  const expected = { route: '/api/world/generator/preview', generation: { seed: 'gzip-round-trip', values: [1, 2, 3] } };
  const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(expected)));
  const gzipRequest = new Request('https://hylex.test/api/world/generator/preview', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hylex-content-encoding': 'gzip' },
    body: compressed
  });
  assert.deepStrictEqual(await decoderContext.bodyJson(gzipRequest), expected, 'Worker should restore the exact JSON from gzip bytes');

  const plainRequest = new Request('https://hylex.test/api/world/generator/preview', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(expected)
  });
  assert.deepStrictEqual(await decoderContext.bodyJson(plainRequest), expected, 'Worker should keep accepting uncompressed JSON');

  const invalidRequest = new Request('https://hylex.test/api/world/generator/preview', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hylex-content-encoding': 'gzip' },
    body: Buffer.from('not a gzip payload')
  });
  assert.equal(await decoderContext.bodyJson(invalidRequest), null, 'Worker should reject invalid gzip safely');
  console.log('GZIP request decoder: round-trip, plain JSON and invalid payload passed.');
}

const serverSource = fs.readFileSync('src/index.js', 'utf8');
const serverStart = serverSource.indexOf('function worldSeedRandom(');
const serverEnd = serverSource.indexOf('function bytesToBase64(');
assert(serverStart >= 0 && serverEnd > serverStart, 'server world engine helpers should exist');

const server = {
  clamp: (n, min, max) => Math.min(max, Math.max(min, n)),
  asInt: (value, fallback = 0) => Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : fallback,
  safeText: (value, max = 5000) => String(value ?? '').trim().slice(0, max),
  uid: () => 'TEST-UID',
  atob: value => Buffer.from(value, 'base64').toString('binary'),
  worldGeoContract,
  worldGenerateBiomePatches: () => []
};
vm.createContext(server);
vm.runInContext(serverSource.slice(serverStart, serverEnd), server);

const workerSource = fs.readFileSync('public/world-generator.worker.js', 'utf8');

const contourHelper = source => {
  const start = source.indexOf('function worldV8ComponentPolygon(');
  const end = source.indexOf('\nfunction worldV8Components', start);
  assert(start >= 0 && end > start, 'raster contour helper should exist');
  return source.slice(start, end);
};
assert.equal(contourHelper(serverSource), contourHelper(workerSource), 'server and browser worker must use the same closed-contour tracer');
function verifyContourTracing(source, label) {
  const area = points => {
    let result = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      result += a.x * b.y - b.x * a.y;
    }
    return result / 2;
  };
  const scope = { worldPolygonArea: area };
  vm.createContext(scope);
  vm.runInContext(contourHelper(source), scope);
  const shapes = [
    ['rectangle', ['####....', '####....', '####....']],
    ['notched coastline', ['###.....', '#.......', '#####...', '...##...', '...###..']],
    ['enclosed lake', ['######..', '#....#..', '#....#..', '######..']]
  ];
  for (const [name, rows] of shapes) {
    const height = rows.length, width = rows[0].length;
    const mask = new Uint8Array(width * height), cells = [];
    rows.forEach((row, y) => [...row].forEach((value, x) => {
      if (value === '#') { mask[y * width + x] = 1; cells.push(y * width + x); }
    }));
    const polygon = scope.worldV8ComponentPolygon(cells, mask, width, height);
    assert(polygon.length >= 4, label + '/' + name + ': closed outline must be produced');
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
      assert(dx < 1e-9 || dy < 1e-9, label + '/' + name + ': contour edges must follow cell boundaries without diagonal closure chords');
    }
    assert(Math.abs(area(polygon)) > 1e-6, label + '/' + name + ': contour area must be valid');
  }
}
verifyContourTracing(serverSource, 'server');
verifyContourTracing(workerSource, 'worker');

function runWorker(payload) {
  const messages = [];
  const sandbox = {
    self: { postMessage: message => messages.push(message) },
    crypto: { randomUUID: () => 'TEST-WORKER-UUID' },
    atob: value => Buffer.from(value, 'base64').toString('binary'),
    TextEncoder,
    TextDecoder,
    worldGeoContract,
    HylexWorldGeo: worldGeoContract
  };
  vm.createContext(sandbox);
  vm.runInContext(workerSource, sandbox);
  sandbox.self.onmessage({ data: payload });
  return messages;
}

for (const density of ['compact', 'standard', 'vast']) {
  const payload = {
    seed: `HYLEX-WORKER-PARITY-${density}`,
    name: `Worker ${density}`,
    scale: 'planet',
    density,
    geography: 'balanced',
    biome_mix: 'varied',
    extent_value: '12742',
    extent_unit: 'km'
  };
  const messages = runWorker(payload);
  const generatedMessage = messages.find(message => message.type === 'done');
  const workerError = messages.find(message => message.type === 'error');
  assert(!workerError, `${density}: worker failed: ${workerError?.error}`);
  assert(generatedMessage, `${density}: worker should finish`);
  const result = generatedMessage.result;
  const workerPayloadBytes = Buffer.byteLength(JSON.stringify(result));

console.log(`${density} - TOTAL: ${workerPayloadBytes} bytes`);
console.log('MAIORES CAMPOS:', Object.entries(result)
  .map(([key, value]) => [key, Buffer.byteLength(JSON.stringify(value))])
  .sort((a, b) => b[1] - a[1])
  .slice(0, 10));
console.log('PHYSICAL:', Object.entries(result.physical || {})
  .map(([key, value]) => [key, Buffer.byteLength(JSON.stringify(value))])
  .sort((a, b) => b[1] - a[1])
  .slice(0, 10));
  
  const expected = server.generateHylexWorld(payload);
  assert.equal(result.moduleSeeds?.version, 1, `${density}: worker returns the module seed manifest`);
  assert.equal(result.moduleSeeds?.root_seed, payload.seed, `${density}: manifest preserves the root seed`);
  assert.deepEqual(JSON.parse(JSON.stringify(result.moduleSeeds)), JSON.parse(JSON.stringify(expected.moduleSeeds)), `${density}: server and worker module seed manifests match`);
  for (const land of result.landmasses) {
    assert((land.biomes || []).every(biome => !biome.polygon), `${density}: worker should omit duplicated continent biome geometry`);
    for (const territory of land.territories || []) assert((territory.biomes || []).every(biome => !biome.polygon), `${density}: worker should omit duplicated territory biome geometry`);
  }

  const progressMessages = messages.filter(message => message.type === 'progress');
  const stages = new Set(progressMessages.map(message => message.stage));
  const progressValues = progressMessages.map(message => Number(message.percent));
  for (let i = 1; i < progressValues.length; i++) {
    assert(progressValues[i] >= progressValues[i - 1], `${density}: progress must not move backwards (${progressValues[i - 1]} -> ${progressValues[i]})`);
  }
  assert(progressValues.every(value => value < 100), `${density}: local preparation must not report 100% before server validation and persistence`);
  for (let stage = 1; stage <= 8; stage++) assert(stages.has(stage), `${density}: progress should report stage ${stage}`);
  assert(result.landmasses.length > 0, `${density}: at least one continent`);
  assert(result.islands.length > 0, `${density}: generated islands`);
  assert(result.summary.territories > 0, `${density}: generated countries`);
  assert(result.summary.geographicRegions > 0, `${density}: generated smaller geographic regions`);
  assert(result.summary.localAreas > 0, `${density}: generated local geographic areas`);
  for (const land of result.landmasses) for (const territory of land.territories || []) {
    assert(Array.isArray(territory.geographicRegions), `${density}: each country carries its own geographic hierarchy`);
    for (const region of territory.geographicRegions) {
      assert(region.level === 'region' && region.polygon.length >= 3, `${density}: region has identity and geometry`);
      assert(region.localAreas.length >= 1 && region.localAreas.length <= 3, `${density}: local areas are bounded and nested`);
      for (const local of region.localAreas) assert(local.level === 'local' && local.polygon.length >= 3, `${density}: local area has geometry`);
    }
  }
  assert(result.physical.rivers.length > 0, `${density}: generated drainage network`);
  const hydrology=Buffer.from(result.physical.hydrologyRaster,'base64');
  assert.equal(hydrology.length,result.physical.width*result.physical.height,`${density}: hydrology raster dimensions`);
  assert(hydrology.includes(1),`${density}: river channels are water-filled raster cells`);
  assert(hydrology.includes(2),`${density}: inland lakes are water-filled raster cells`);
  assert(result.physical.lakes.length>0,`${density}: inland lakes have independent geographic features`);
  assert(result.physical.stats.lakeCells>0,`${density}: inland water area is included in physical statistics`);
  assert(result.physical.stats.riverCells>0,`${density}: river channels are included in physical statistics`);
  assert(result.physical.oceanRegions.length>=3,`${density}: independent sea/ocean regions`);
  assert(result.physical.oceanBorders.length>0,`${density}: maritime boundaries`);
  assert(result.physical.oceanBorders.length<=5000,`${density}: maritime boundary payload remains bounded`);
  assert(result.physical.oceanRegions.every(region=>['sea','ocean'].includes(region.type)&&region.name&&region.cellCount>0),`${density}: sea/ocean regions have distinct names and areas`);
  assert.equal(result.physical.terrainModel, 'heightfield-geomorphology-v2-continuous-coast', `${density}: terrain morphology model`);
  assert(Number.isFinite(result.physical.seaLevel) && result.physical.seaLevel > 0 && result.physical.seaLevel < 1, `${density}: normalized sea level is explicit for shared land and bathymetry sampling`);
  assert(result.islands.every(island => (island.territories || []).length > 0), `${density}: every generated island has a natural geographic region`);
  assert(result.landmasses.every(land => land.spatial_id) && result.islands.every(island => island.spatial_id), `${density}: continents and islands have stable spatial identities`);
  assert(result.landmasses.every(land => land.territories.every(territory => territory.spatial_id && territory.geographicRegions.every(region => region.spatial_id && region.localAreas.every(local => local.spatial_id)))), `${density}: territories and nested regions have stable spatial identities`);
  assert.equal(result.physical.coordinateContract, worldGeoContract.version, `${density}: physical payload records the shared coordinate contract`);
  assert(result.islands.every(island => island.territories.every(region => String(region.name).startsWith('Região natural de '))), `${density}: island regions are not mislabeled as political countries`);
  for (const land of [...result.landmasses, ...result.islands]) { const covered=(land.territories||[]).reduce((sum,region)=>sum+Number(region.cellCount||0),0); assert(covered>=Number(land.areaCells||0), `${density}: geographic regions cover all land cells for ${land.name}`); }
  assert.equal(result.physical.climateModel, 'planetary-climate-v2', `${density}: climate model`);
  assert.equal(result.physical.climateParameters.seasons, 4, `${density}: four seasonal phases`);
  assert.equal(result.physical.climateParameters.oceanCurrentModel, 'wind-driven-coriolis-v1', `${density}: ocean current model`);
  assert.equal(result.physical.climateParameters.hemisphereSeasonOffset, 'opposite', `${density}: opposite hemispheric seasons`);
  assert.equal(Buffer.from(result.physical.seasonalTemperature, 'base64').length, result.physical.width * result.physical.height * 4, `${density}: four seasonal temperature rasters`);
  for (const field of ['oceanCurrentDirection', 'oceanCurrentStrength']) assert.equal(Buffer.from(result.physical[field], 'base64').length, result.physical.width * result.physical.height, `${density}: ${field} raster matches terrain resolution`);
  const seasonalBytes = Buffer.from(result.physical.seasonalTemperature, 'base64');
  const annualBytes = Buffer.from(result.physical.temperature, 'base64');
  for (let i = 0; i < annualBytes.length; i++) {
    const seasonalMean = (seasonalBytes[i] + seasonalBytes[annualBytes.length + i] + seasonalBytes[annualBytes.length * 2 + i] + seasonalBytes[annualBytes.length * 3 + i]) / 4;
    assert(Math.abs(seasonalMean - annualBytes[i]) <= 1, `${density}: annual temperature matches four seasonal values`);
  }
  assert(Buffer.from(result.physical.oceanCurrentStrength, 'base64').some(value => value > 0), `${density}: ocean currents have nonzero strength`);
  const windBytes = Buffer.from(result.physical.windClimate, 'base64');
  assert(windBytes.every(value => ((value >> 3) & 7) > 0), `${density}: wind intensity is encoded across both land and ocean cells`);
  assert(windBytes.some(value => ((value >> 6) & 3) === 0) && windBytes.some(value => ((value >> 6) & 3) > 0), `${density}: global wind raster preserves multiple directional sectors`);

  for (const field of ['slope', 'landform', 'erosion', 'windClimate', 'seasonalAmplitude', 'biomeRaster']) assert.equal(Buffer.from(result.physical[field], 'base64').length, result.physical.width * result.physical.height, `${density}: ${field} raster matches terrain resolution`);
  assert.equal(result.physical.biomeModel, 'climate-relief-biome-v1', `${density}: biome model identity`);
  assert(result.physical.biomePatches.length > 0, `${density}: biome patches generated`);
  assert(result.physical.biomePatches.every(patch => patch.polygon.length >= 3 && patch.cellCount >= 3), `${density}: biome patch geometry and area`);
  assert(result.physical.biomePatches.every(patch=>patch.geometryQuality==='raster-boundary'),`${density}: biome geometry follows raster boundaries`);
  assert(result.physical.biomeStats.distribution.length >= 3, `${density}: biome diversity from climate and relief`);
  const landforms = new Set(Buffer.from(result.physical.landform, 'base64'));
  const biomeCodes = new Set(Buffer.from(result.physical.biomeRaster, 'base64'));
  assert(biomeCodes.size >= 3, `${density}: biome raster contains multiple ecosystems`);
  assert(landforms.size >= 3, `${density}: terrain includes multiple landform classes`);

  const accepted = server.generateHylexWorld({ ...payload, precomputedGeneration: result });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(accepted)), JSON.parse(JSON.stringify(expected)), `${density}: API validation should restore the compacted payload to the same complete generation`);
  assert.equal(accepted.seed, payload.seed);
  assert.equal(accepted.summary.territories, result.summary.territories);
  assert.equal(accepted.summary.riverSegments, result.summary.riverSegments);
  assert(accepted.physicalFeatures.rivers.length > 0, `${density}: server reconstructs physical feature indexes`);
  const compressedPayload = zlib.gzipSync(Buffer.from(JSON.stringify(result)));
  const compressedPayloadBytes = compressedPayload.byteLength;
  const restoredPayload = JSON.parse(zlib.gunzipSync(compressedPayload).toString('utf8'));
  assert.deepStrictEqual(restoredPayload, JSON.parse(JSON.stringify(result)), `${density}: gzip transport must preserve the complete prepared generation`);
  console.log(`${density} - GZIP: ${compressedPayloadBytes} bytes`);
  assert(compressedPayloadBytes < 900_000, `${density}: compressed generation should remain practical for API submission`);

  assert.throws(
    () => server.generateHylexWorld({ ...payload, seed: `${payload.seed}-wrong`, precomputedGeneration: result }),
    /opções da geração mudaram/i,
    `${density}: changed seed must be rejected`
  );

  const malformedSeason = JSON.parse(JSON.stringify(result));
  malformedSeason.physical.seasonalTemperature = 'bad';
  assert.throws(
    () => server.generateHylexWorld({ ...payload, precomputedGeneration: malformedSeason }),
    /Temperaturas sazonais inválidas/i,
    `${density}: API rejects malformed seasonal climate raster`
  );
  const malformedCurrent = JSON.parse(JSON.stringify(result));
  malformedCurrent.physical.oceanCurrentStrength = 'bad';
  assert.throws(
    () => server.generateHylexWorld({ ...payload, precomputedGeneration: malformedCurrent }),
    /Campo de corrente oceânica inválido/i,
    `${density}: API rejects malformed ocean-current raster`
  );
  const missingWind = JSON.parse(JSON.stringify(result));
  delete missingWind.physical.windClimate;
  assert.throws(
    () => server.generateHylexWorld({ ...payload, precomputedGeneration: missingWind }),
    /Campo climático inválido.*windClimate/i,
    `${density}: API rejects a missing required wind-climate raster`
  );
  const malformedClimateParameters = JSON.parse(JSON.stringify(result));
  malformedClimateParameters.physical.climateParameters.seasons = 3;
  assert.throws(
    () => server.generateHylexWorld({ ...payload, precomputedGeneration: malformedClimateParameters }),
    /Parâmetros do modelo climático v2 inválidos/i,
    `${density}: API rejects inconsistent climate-model metadata`
  );
  const unsupportedClimateVersion = JSON.parse(JSON.stringify(result));
  unsupportedClimateVersion.physical.climateModel = 'planetary-climate-v3';
  assert.throws(
    () => server.generateHylexWorld({ ...payload, precomputedGeneration: unsupportedClimateVersion }),
    /Identificador do modelo climático incompatível/i,
    `${density}: API rejects unknown climate model versions`
  );
  const missingClimateIdentity = JSON.parse(JSON.stringify(result));
  delete missingClimateIdentity.physical.climateModel;
  assert.throws(
    () => server.generateHylexWorld({ ...payload, precomputedGeneration: missingClimateIdentity }),
    /Identificador do modelo climático incompatível/i,
    `${density}: API rejects v2 rasters without their model identity`
  );
  const legacyPhysical = JSON.parse(JSON.stringify(result));
  for (const field of ['climateModel','climateParameters','seasonalTemperature','windClimate','oceanCurrentDirection','oceanCurrentStrength']) delete legacyPhysical.physical[field];
  const legacyAccepted = server.generateHylexWorld({ ...payload, precomputedGeneration: legacyPhysical });
  assert.equal(legacyAccepted.physical.version, 8, `${density}: legacy v8 physical payloads without v2-only fields remain compatible`);
  assert.equal(legacyAccepted.physical.climateModel, undefined, `${density}: legacy v8 payloads are not silently upgraded to v2`);
}


const largePlanetPayload = {
  seed: 'HYLEX-LARGE-PLANET-CONTINENTS-01',
  name: 'Large Planet tectonic regression',
  scale: 'large-planet',
  density: 'vast',
  geography: 'random',
  biome_mix: 'natural',
  extent_value: '25000',
  extent_unit: 'km'
};
const largePlanetMessages = runWorker(largePlanetPayload);
const largePlanetResult = largePlanetMessages.find(message => message.type === 'done')?.result;
assert(largePlanetResult, 'large planet tectonic regression: worker should finish');
assert(largePlanetResult.landmasses.length >= 5, 'large planets should create several separate continental nuclei');
assert.equal(largePlanetResult.physical.tectonicModel, 'multi-craton-rifted-plates-v1', 'large planet should identify the multi-craton tectonic model');
assert.equal(largePlanetResult.physical.worldScale, 'large-planet', 'large planet scale must reach the physical terrain engine');
assert(largePlanetResult.physical.stats.plates >= 25, 'large planet should use a denser tectonic plate field');
const largeAreas = largePlanetResult.landmasses.map(land => Number(land.areaCells) || 0).sort((a,b)=>b-a);
const largeLandTotal = largeAreas.reduce((sum,value)=>sum+value,0);
assert(largeLandTotal>0 && largeAreas[0]/largeLandTotal<.5, 'large planet should not collapse into one dominant supercontinent in random mode');
const polarLandform = Buffer.from(largePlanetResult.physical.landform, 'base64');
for (const y of [...Array(8).keys(), ...Array.from({length:8},(_,i)=>largePlanetResult.physical.height-8+i)]) {
  for (let x=0;x<largePlanetResult.physical.width;x++) assert.equal(polarLandform[y*largePlanetResult.physical.width+x],0,'polar cartography rows must remain ocean to prevent false horizontal coastlines');
}
console.log('Large planet tectonics passed: multiple separated continents, no dominant supercontinent, and polar ocean caps.');

for (const geography of ['islands', 'supercontinent']) {
  const payload = {
    seed: `HYLEX-WORKER-${geography.toUpperCase()}`,
    name: `Worker ${geography}`,
    scale: 'planet',
    density: 'standard',
    geography,
    biome_mix: 'natural',
    extent_value: '12742',
    extent_unit: 'km'
  };
  const messages = runWorker(payload);
  const result = messages.find(message => message.type === 'done')?.result;
  assert(result, `${geography}: worker should finish`);
  if (geography === 'islands') assert(result.islands.length >= 2, 'island mode should produce independent islands');
  if (geography === 'supercontinent') {
    const areas = result.landmasses.map(land => Number(land.areaCells) || 0).sort((a, b) => b - a);
    const total = areas.reduce((sum, value) => sum + value, 0);
    assert(total > 0 && areas[0] / total >= 0.8, 'supercontinent mode should produce one dominant connected continental mass');
  }
}

testJsonRequestDecoding().then(() => {
  console.log('Hylex World Engine Worker tests passed: full-generation parity in 3 resolutions, 8 progress stages, climate/biome rasters and patches, server payload validation, island and supercontinent modes.');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

assert(serverSource.includes("if(!d.precomputedGeneration)return fail('A geração planetária deve ser preparada no navegador"), 'API preview/save must require the prepared browser-worker payload');
assert(serverSource.includes("algorithm:'HYLEX-WORLD-ENGINE-12-MODULE-SEEDS'"), 'saved world metadata should identify generator version 11');
assert(!serverSource.includes('worldMakeOrganicLandmass') && !serverSource.includes('worldGenerateLandLayout'), 'the obsolete radial splash generator must be removed');
console.log('Hylex World Engine API guard passed: prepared browser payload required and legacy radial generator removed.');
