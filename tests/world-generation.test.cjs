const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const worldGeoContract = require('../public/world-geography-contract.js');

const source = fs.readFileSync('src/index.js', 'utf8');
const start = source.indexOf('function worldSeedRandom(');
const end = source.indexOf('function bytesToBase64(');
assert(start >= 0 && end > start, 'world generation helpers should exist');

const sandbox = {
  clamp: (n, min, max) => Math.min(max, Math.max(min, n)),
  safeText: (value, max = 5000) => String(value ?? '').trim().slice(0, max),
  uid: () => 'TEST-UID',
  atob: value => Buffer.from(value, 'base64').toString('binary'),
  worldGeoContract,
  worldGenerateBiomePatches: () => []
};
vm.createContext(sandbox);
vm.runInContext(source.slice(start, end), sandbox);

function pointOnBoundary(point, polygon) {
  const distance = (p, a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };
  return polygon.some((a, i) => distance(point, a, polygon[(i + 1) % polygon.length]) < 1e-7);
}
function insideOrBoundary(point, polygon) {
  return sandbox.worldPointInPolygon(point, polygon) || pointOnBoundary(point, polygon);
}

for (const density of ['compact', 'standard', 'vast']) {
  for (const geography of ['balanced', 'islands', 'supercontinent', 'random']) {
    const input = { seed: 'HYLEX-MULTISCALE-TEST', density, geography };
    const first = sandbox.generateHylexWorld(input);

    assert(first.landmasses.length >= 1, `${density}/${geography}: at least one landmass`);
    assert(first.islands.length > 0, `${density}/${geography}: islands should be present`);
    // Full repeat runs are intentionally sampled once per density. Running the
    // full physical generator twice for all 12 profiles creates avoidable memory
    // pressure in CI while adding little coverage to the seed contract.
    const deterministicProfiles = new Set(['compact/balanced', 'standard/islands', 'vast/random']);
    if (deterministicProfiles.has(`${density}/${geography}`)) {
      const second = sandbox.generateHylexWorld(input);
      const landSignature = world => world.landmasses.map(land => ({
        name: land.name,
        polygon: land.polygon,
        territories: land.territories.map(territory => ({ name: territory.name, polygon: territory.polygon }))
      }));
      assert.equal(JSON.stringify(landSignature(first)), JSON.stringify(landSignature(second)), 'same seed must create identical continents and territories');
      assert.equal(JSON.stringify(first.islands), JSON.stringify(second.islands), 'same seed must create identical islands');
    }

    for (let i = 0; i < first.landmasses.length; i++) {
      for (let j = i + 1; j < first.landmasses.length; j++) {
        assert.equal(sandbox.worldPolygonsOverlap(first.landmasses[i].polygon, first.landmasses[j].polygon), false, 'continents must not overlap');
      }
    }
    for (const island of first.islands) {
      assert(first.landmasses.every(land => !sandbox.worldPolygonsOverlap(land.polygon, island.polygon)), 'islands must remain separated from continents');
      assert(first.islands.every(other => other === island || !sandbox.worldPolygonsOverlap(other.polygon, island.polygon)), 'islands must not overlap each other');
    }
    for (const land of first.landmasses) {
      assert(land.territories.length >= 2, 'each continent must have country subdivisions');
      for (const territory of land.territories) {
        assert(territory.polygon.length >= 3, 'country geometry should be a polygon');
        for (const point of territory.polygon) assert(insideOrBoundary(point, land.polygon), 'country vertices must remain within their continent coastline');
      }
      const parentArea = Math.abs(sandbox.worldPolygonArea(land.polygon));
      const countriesArea = land.territories.reduce((sum, territory) => sum + Math.abs(sandbox.worldPolygonArea(territory.polygon)), 0);
      assert(countriesArea / parentArea > 0.97, 'country regions should cover at least 97% of the continent');
    }
  }
}

console.log('Hylex world generation tests passed: 12 profiles, deterministic continents/islands, non-overlap and country containment.');

// Validate that progressive map subdivisions remain a complete, non-overlapping partition.
const appSource = fs.readFileSync('public/app.js', 'utf8');
const appStart = appSource.indexOf('function worldSeedNumber(');
const appEnd = appSource.indexOf('function worldMapGenerateFeatures(');
assert(appStart >= 0 && appEnd > appStart, 'multiscale map helpers should exist');
const mapSandbox = { worldGeoContract };
vm.createContext(mapSandbox);
vm.runInContext(appSource.slice(appStart, appEnd), mapSandbox);
const square = [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.9 }];
const subdivisions = mapSandbox.worldMapVoronoiCells(square, 4, 'HYLEX-STATE-TEST', [square]);
assert.equal(subdivisions.length, 4, 'a country should divide into four provinces');
const totalArea = subdivisions.reduce((sum, polygon) => sum + mapSandbox.worldMapPolygonArea(polygon), 0);
assert(Math.abs(totalArea - 0.64) < 1e-6, 'subdivisions should cover the full parent area');
for (let y = 0.11; y < 0.9; y += 0.025) {
  for (let x = 0.11; x < 0.9; x += 0.025) {
    const point = { x, y };
    const membership = subdivisions.filter(polygon => mapSandbox.worldPointInside(point, polygon)).length;
    assert.equal(membership, 1, 'each point should belong to exactly one subdivision');
  }
}
const repeat = mapSandbox.worldMapVoronoiCells(square, 4, 'HYLEX-STATE-TEST', [square]);
assert.equal(JSON.stringify(subdivisions), JSON.stringify(repeat), 'subdivision generation must be repeatable by seed');
const island = [{ x: 0.02, y: 0.02 }, { x: 0.08, y: 0.02 }, { x: 0.08, y: 0.08 }, { x: 0.02, y: 0.08 }];
const continent = [{ x: 0.12, y: 0.12 }, { x: 0.92, y: 0.12 }, { x: 0.92, y: 0.92 }, { x: 0.12, y: 0.92 }];
const country = [{ x: 0.2, y: 0.2 }, { x: 0.5, y: 0.2 }, { x: 0.5, y: 0.5 }, { x: 0.2, y: 0.5 }];
const parents = mapSandbox.worldMapDetailParents([{ id: 'country', polygon: country }], [{ id: 'continent', kind: 'land', polygon: continent }, { id: 'island', kind: 'island', polygon: island }]);
assert.equal(parents.length, 2, 'countries and independent islands should both receive detailed layers');
assert(parents.some(parent => parent.id === 'island'), 'islands must not be skipped by progressive map generation');
console.log('Hylex multiscale partition tests passed: full parent coverage, no overlaps, island detail and stable seed.');
