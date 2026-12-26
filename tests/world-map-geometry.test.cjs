const fs = require('node:fs');
const vm = require('node:vm');
const worldGeoContract = require('../public/world-geography-contract.js');
const source = fs.readFileSync(new URL('../public/app.js', `file://${__filename}`), 'utf8');
const parserStart = source.indexOf('function worldParsePolygon(');
const parserEnd = source.indexOf('\nfunction worldBiomeSvgMarkup', parserStart);
const geoStart = source.indexOf('function worldMapNormalizedToGeo(point){');
const geoEnd = source.indexOf('\nfunction ensureWorldD3()', geoStart);
if ([parserStart, parserEnd, geoStart, geoEnd].some(index => index < 0)) {
  throw new Error('Não foi possível localizar os helpers geográficos do Hylex Maps.');
}
const context = { Math, Number, Array, JSON, worldGeoContract };
vm.createContext(context);
vm.runInContext(source.slice(parserStart, parserEnd) + '\n' + source.slice(geoStart, geoEnd), context);

const ring = [{ x: .15, y: .2 }, { x: .6, y: .18 }, { x: .72, y: .58 }, { x: .33, y: .8 }];
const tupleRing = [[-126, 54], [-80, 54], [-82, 12], [-120, 18]];
const feature = {
  type: 'Feature', properties: {},
  geometry: { type: 'Polygon', coordinates: [[[-126, 54], [-80, 54], [-82, 12], [-120, 18], [-126, 54]]] }
};
const cases = [
  { landPolygons: [ring], regions: [{ polygon: ring }], biomes: [{ polygon: ring }] },
  { landPolygons: [{ malformed: true }, ring], regions: [{ polygon: { malformed: true } }, { polygon: ring }], biomes: [{ polygon: null }, { polygon: ring }] },
  { landPolygons: [tupleRing], regions: [], biomes: [] },
  { landPolygons: [feature], regions: [], biomes: [] },
  { landPolygons: [feature.geometry], regions: [], biomes: [] },
  { landPolygons: ring, regions: [], biomes: [] },
  { landPolygons: [null, 'invalid-json', 42], regions: [null, {}], biomes: [null, {}] }
];
for (const [index, config] of cases.entries()) {
  const polygons = context.worldMapNormalizePolygonCollection(config.landPolygons);
  const geo = context.worldMapFeatureGeo({ ...config, landPolygons: polygons });
  if (!Array.isArray(polygons) || !geo.land.features.every(item => item.geometry.coordinates[0].length >= 4)) {
    throw new Error(`Falha na variação geográfica ${index + 1}.`);
  }
}
const malformed = context.worldMapFeatureGeo({
  landPolygons: [{ length: 5 }, 'abc', null],
  regions: [{ polygon: { length: 8 } }],
  biomes: [{ polygon: 'bad-json' }]
});
if (malformed.land.features.length || malformed.regions.features.length || malformed.biomes.features.length) {
  throw new Error('Geometrias malformadas não foram descartadas.');
}
console.log('Hylex Maps geometry tests passed: 7 formatos + dados malformados.');

// Regression: v0.7.0 physical fields must be reused instead of regenerating
// unrelated random rivers/lakes over the tectonic terrain.
const featureStart = source.indexOf('function worldMapGenerateFeatures(config){');
const featureEnd = source.indexOf('\nfunction ', featureStart + 10);
if (featureStart < 0 || featureEnd < 0) throw new Error('Não foi possível localizar o gerador de feições cartográficas.');
const featureContext = { Math, Number, Array, Set };
vm.createContext(featureContext);
vm.runInContext(source.slice(featureStart, featureEnd), featureContext);
const physicalFeatures = {
  version: 8,
  rivers: [{ points: [{ x: .1, y: .2 }, { x: .3, y: .4 }], width: 1.2 }],
  lakes: [{ x: .42, y: .51, rx: .01, ry: .02 }],
  mountains: [{ x: .6, y: .3, size: 2, high: true }],
  forests: [{ x: .7, y: .6, size: 1.5 }]
};
const reusedFeatures = featureContext.worldMapGenerateFeatures({ physical: physicalFeatures, markers: [] });
for (const key of ['rivers', 'lakes', 'mountains', 'forests']) {
  if (JSON.stringify(reusedFeatures[key]) !== JSON.stringify(physicalFeatures[key])) {
    throw new Error(`O Hylex Maps v8 deve reutilizar as feições físicas persistidas: ${key}.`);
  }
}
console.log('Hylex Maps physical integration passed: v8 reuses the saved terrain and hydrology.');
