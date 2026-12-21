const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(new URL('../public/app.js', `file://${__filename}`), 'utf8');
const parserStart = source.indexOf('function worldParsePolygon(');
const parserEnd = source.indexOf('\nfunction worldBiomeSvgMarkup', parserStart);
const geoStart = source.indexOf('function worldMapFeatureGeo(config){');
const geoEnd = source.indexOf('\nfunction ensureWorldD3()', geoStart);
if ([parserStart, parserEnd, geoStart, geoEnd].some(index => index < 0)) {
  throw new Error('Não foi possível localizar os helpers geográficos do Hylex Maps.');
}
const context = { Math, Number, Array, JSON };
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
