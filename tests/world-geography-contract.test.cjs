'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const geo = require('../public/world-geography-contract.js');

const close = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} differs from ${b}`);
const points = [
  [-180, 0], [180, 0], [-179.999, 0], [179.999, 0], [-90, 45], [0, 0], [90, -45], [0, 90], [0, -90]
];

assert.equal(geo.version, 1);
assert.equal(geo.projection, 'plate-carree-equirectangular');
for (const [longitude, latitude] of points) {
  const normalized = geo.geoToNormalized(longitude, latitude);
  const restored = geo.normalizedToGeo(normalized);
  const expectedLongitude = geo.normalizeLongitude(longitude);
  close(geo.normalizeLongitude(restored.longitude - expectedLongitude), 0);
  close(restored.latitude, latitude);

  const uv = geo.geoToUv(longitude, latitude);
  const fromUv = geo.uvToGeo(uv.u, uv.v);
  close(geo.normalizeLongitude(fromUv.longitude - expectedLongitude), 0);
  close(fromUv.latitude, latitude);

  const sphere = geo.geoToSphere(longitude, latitude);
  close(Math.hypot(sphere.x, sphere.y, sphere.z), 1);
  const fromSphere = geo.sphereToGeo(sphere);
  close(geo.normalizeLongitude(fromSphere.longitude - expectedLongitude), 0, 1e-7);
  close(fromSphere.latitude, latitude, 1e-7);

  const fromMapUv = geo.sphereUvToNormalized(uv.u, uv.v);
  close(geo.normalizeLongitude(fromMapUv.x * 360 - 180 - expectedLongitude), 0);
  close(90 - fromMapUv.y * 180, latitude);
}

// Verify the actual Three.js axis convention, not only round-trip consistency.
const zeroLongitude = geo.geoToSphere(0, 0);
const eastQuarter = geo.geoToSphere(90, 0);
const antimeridian = geo.geoToSphere(180, 0);
close(zeroLongitude.x, -1); close(zeroLongitude.z, 0);
close(eastQuarter.x, 0); close(eastQuarter.z, 1);
close(antimeridian.x, 1); close(antimeridian.z, 0);
close(geo.sphereUvToNormalized(0, 0.5).x, 0.5);
close(geo.sphereUvToNormalized(0.5, 0.5).x, 0);

// The antimeridian is one seam: +/-180 map to the same normalized meridian and sphere point.
const west = geo.geoToNormalized(-180, 12), east = geo.geoToNormalized(180, 12);
close(geo.normalizeLongitude((west.x - east.x) * 360), 0);
const west3 = geo.geoToSphere(-180, 12), east3 = geo.geoToSphere(180, 12);
close(west3.x, east3.x); close(west3.y, east3.y); close(west3.z, east3.z);

// A small polygon crossing 180 degrees must split at the map seam, preserve area,
// and classify points on both sides without treating the long way around as interior.
const datelineRing = [
  { x: 179 / 360 + 0.5, y: 0.45 }, { x: -179 / 360 + 0.5, y: 0.45 },
  { x: -179 / 360 + 0.5, y: 0.55 }, { x: 179 / 360 + 0.5, y: 0.55 }
];
const pieces = geo.splitNormalizedRing(datelineRing);
assert.equal(pieces.length, 2, 'antimeridian polygon should become two visible map pieces');
for (const piece of pieces) {
  assert.ok(piece.length >= 3);
  assert.ok(piece.every(point => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1));
  for (let i = 0; i < piece.length; i++) assert.ok(Math.abs(piece[i].x - piece[(i + 1) % piece.length].x) <= 0.5 + 1e-9, 'split ring must not draw a planet-spanning edge');
}
const originalArea = geo.normalizedRingArea(datelineRing);
const splitArea = pieces.reduce((sum, piece) => sum + geo.normalizedRingArea(piece), 0);
close(splitArea, originalArea, 1e-9);
assert.equal(geo.pointInNormalizedRing({ x: 179.5 / 360 + 0.5, y: 0.5 }, datelineRing), true);
assert.equal(geo.pointInNormalizedRing({ x: -179.5 / 360 + 0.5, y: 0.5 }, datelineRing), true);
assert.equal(geo.pointInNormalizedRing({ x: 0.5, y: 0.5 }, datelineRing), false);
assert.equal(geo.validateNormalizedRing(datelineRing).valid, true, 'valid dateline ring must pass topology validation');
const broadRing = [{ x: .1, y: .1 }, { x: .9, y: .1 }, { x: .9, y: .9 }, { x: .1, y: .9 }];
close(geo.normalizedRingArea(broadRing), .64);
assert.equal(geo.pointInNormalizedRing({ x: .5, y: .5 }, broadRing), true, 'broad authored polygons must not be mistaken for narrow seam-crossing regions');
assert.equal(geo.splitNormalizedRing(broadRing).length, 1);
for (const line of [
  [{ x: .99, y: .4 }, { x: .01, y: .6 }],
  [{ x: .01, y: .6 }, { x: .99, y: .4 }]
]) {
  const linePieces = geo.splitNormalizedLine(line);
  assert.equal(linePieces.length, 2, 'an open path crossing the antimeridian must split at the map seam');
  for (const piece of linePieces) {
    assert.equal(piece.length, 2);
    assert.ok(piece.every(point => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1));
    assert.ok(Math.abs(piece[0].x - piece[1].x) <= .5, 'line piece must not span the map');
  }
}
const bowTie = [{ x: 0.2, y: 0.2 }, { x: 0.8, y: 0.8 }, { x: 0.2, y: 0.8 }, { x: 0.8, y: 0.2 }];
assert.ok(geo.validateNormalizedRing(bowTie).errors.includes('ring self-intersects'), 'self-intersection must be detected');
const degenerate = [{ x: 0.1, y: 0.5 }, { x: 0.4, y: 0.5 }, { x: 0.8, y: 0.5 }];
assert.ok(geo.validateNormalizedRing(degenerate).errors.includes('ring area must be non-zero'), 'zero-area ring must be rejected');
const polarWinding = [{ x: 0, y: 0.1 }, { x: 0.25, y: 0.1 }, { x: 0.5, y: 0.1 }, { x: 0.75, y: 0.1 }];
assert.ok(geo.validateNormalizedRing(polarWinding).errors.some(error => error.includes('winds around a pole')), 'polar winding must require explicit multipart geometry');

// At a pole longitude is geometrically undefined, but the inverse chooses zero consistently.
for (const longitude of [-180, -90, 0, 90, 180]) {
  const north = geo.geoToSphere(longitude, 90);
  const south = geo.geoToSphere(longitude, -90);
  close(north.x, 0); close(north.z, 0); close(north.y, 1);
  close(south.x, 0); close(south.z, 0); close(south.y, -1);
  assert.equal(geo.sphereToGeo(north).longitude, 0);
}

assert.equal(geo.gridCellId(256, 128, 9, 17), geo.gridCellId(256, 128, 9, 17));
assert.notEqual(geo.gridCellId(256, 128, 9, 17), geo.gridCellId(256, 128, 10, 17));
assert.notEqual(geo.gridCellId(256, 128, 9, 17), geo.gridCellId(192, 96, 9, 17));
assert.equal(geo.featureId('seed-1', 'river', 'source-4'), geo.featureId('seed-1', 'river', 'source-4'));
assert.notEqual(geo.featureId('seed-1', 'river', 'source-4'), geo.featureId('seed-1', 'river', 'source-5'));
assert.throws(() => geo.gridCellId(4, 2, 4, 0), RangeError);
assert.throws(() => geo.geoToNormalized(0, 91), RangeError);
assert.throws(() => geo.normalizedRing([{ x: 0, y: 0 }, { x: 1, y: 0 }]), RangeError);

const app = fs.readFileSync('public/app.js', 'utf8');
const worker = fs.readFileSync('public/world-generator.worker.js', 'utf8');
const server = fs.readFileSync('src/index.js', 'utf8');
assert.ok(app.startsWith("import './world-geography-contract.js';"), '2D/3D UI must load the canonical spatial contract');
assert.ok(worker.includes("importScripts('/world-geography-contract.js')"), 'browser generation worker must load the same spatial contract');
assert.ok(server.startsWith("import '../public/world-geography-contract.js';"), 'Cloudflare Worker must load the same spatial contract');
for (const [source, name] of [[worker, 'browser worker'], [server, 'Cloudflare Worker']]) {
  assert.ok(source.includes('worldGeoContract.geoToSphere('), `${name} must sample its physical grid through the canonical sphere projection`);
}
assert.ok(app.includes('worldGeoContract.splitNormalizedRing(poly)'), '2D paths must split polygon rings at the antimeridian');
assert.ok(app.includes('worldGeoContract.splitNormalizedLine(points)'), 'open geographic paths must split at the antimeridian');
assert.ok(app.includes('worldMapTracePolygon(tctx,poly,true,2048,1024)'), '3D base texture must use split polygon paths');
assert.ok(app.includes('worldMapTracePolygon(overlayContext,poly,true,2048,1024)'), '3D overlay texture must use split polygon paths');
assert.ok(app.includes('worldGeoContract.pointInNormalizedRing(point,poly)'), 'map hit testing must use wrapped polygon geometry');

console.log('Hylex spatial contract: geo/normalized/UV/sphere round trips, polar and dateline topology, IDs, and consumer parity passed.');
