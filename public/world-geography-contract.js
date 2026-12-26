/*
 * Hylex Maps spatial contract v1.
 * Coordinates are geodetic degrees (longitude, latitude), normalized Plate Carree,
 * Three.js SphereGeometry UVs, and a unit sphere. This file is intentionally
 * side-effect-only so the browser, classic Web Worker, and Cloudflare Worker can
 * load the exact same implementation without a build-time dependency.
 */
(function installHylexWorldGeo(root) {
  'use strict';

  const TAU = Math.PI * 2;
  const EPSILON = 1e-12;
  const wrapUnit = value => ((value % 1) + 1) % 1;
  const finite = (value, label) => {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError(`${label} must be finite`);
    return number;
  };

  function normalizeLongitude(longitude) {
    const value = finite(longitude, 'longitude');
    return ((value + 180) % 360 + 360) % 360 - 180;
  }

  function geoToNormalized(longitude, latitude) {
    const lat = finite(latitude, 'latitude');
    if (lat < -90 || lat > 90) throw new RangeError('latitude must be between -90 and 90');
    const lon = normalizeLongitude(longitude);
    return { x: (lon + 180) / 360, y: (90 - lat) / 180 };
  }

  function normalizedToGeo(point) {
    const x = finite(point?.x, 'normalized x');
    const y = finite(point?.y, 'normalized y');
    if (y < 0 || y > 1) throw new RangeError('normalized y must be between 0 and 1');
    return { longitude: normalizeLongitude(wrapUnit(x) * 360 - 180), latitude: 90 - y * 180 };
  }

  // Three.js SphereGeometry uses phi=0 at u=0 and its -X vertex there.
  // Hylex uses -X as longitude 0, so UV u=0 maps to normalized x=0.5.
  function sphereUvToNormalized(u, v) {
    const uu = finite(u, 'u');
    const vv = finite(v, 'v');
    if (vv < 0 || vv > 1) throw new RangeError('v must be between 0 and 1');
    return { x: wrapUnit(uu + 0.5), y: 1 - vv };
  }

  function normalizedToSphereUv(point) {
    const x = finite(point?.x, 'normalized x');
    const y = finite(point?.y, 'normalized y');
    if (y < 0 || y > 1) throw new RangeError('normalized y must be between 0 and 1');
    return { u: wrapUnit(x - 0.5), v: 1 - y };
  }

  function geoToUv(longitude, latitude) {
    return normalizedToSphereUv(geoToNormalized(longitude, latitude));
  }

  function uvToGeo(u, v) {
    return normalizedToGeo(sphereUvToNormalized(u, v));
  }

  function geoToSphere(longitude, latitude, radius = 1) {
    const r = finite(radius, 'radius');
    if (r < 0) throw new RangeError('radius must be non-negative');
    const lon = normalizeLongitude(longitude) * Math.PI / 180;
    const lat = finite(latitude, 'latitude') * Math.PI / 180;
    if (latitude < -90 || latitude > 90) throw new RangeError('latitude must be between -90 and 90');
    const cosLat = Math.cos(lat);
    return { x: -r * cosLat * Math.cos(lon), y: r * Math.sin(lat), z: r * cosLat * Math.sin(lon) };
  }

  function sphereToGeo(point) {
    const x = finite(point?.x, 'sphere x');
    const y = finite(point?.y, 'sphere y');
    const z = finite(point?.z, 'sphere z');
    const radius = Math.hypot(x, y, z);
    if (radius <= EPSILON) throw new RangeError('sphere position must not be the origin');
    const latitude = Math.asin(Math.max(-1, Math.min(1, y / radius))) * 180 / Math.PI;
    // Longitude is undefined at the poles; choose zero deterministically there.
    const longitude = Math.hypot(x, z) <= EPSILON ? 0 : normalizeLongitude(Math.atan2(z, -x) * 180 / Math.PI);
    return { longitude, latitude };
  }

  function gridCellId(width, height, column, row) {
    const w = finite(width, 'grid width'), h = finite(height, 'grid height');
    const x = finite(column, 'column'), y = finite(row, 'row');
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= w || y < 0 || y >= h) {
      throw new RangeError('grid cell is outside the declared raster');
    }
    return `hylex-cell:v1:${w}x${h}:${x}:${y}`;
  }

  function featureId(seed, layer, key) {
    const parts = [seed, layer, key].map(value => String(value ?? '').trim());
    if (parts.some(value => !value)) throw new TypeError('seed, layer, and feature key are required');
    return `hylex-feature:v1:${parts.map(encodeURIComponent).join(':')}`;
  }

  function normalizedRing(points) {
    if (!Array.isArray(points)) throw new TypeError('ring must be an array');
    const ring = [];
    for (const point of points) {
      const rawX = finite(Array.isArray(point) ? point[0] : point?.x, 'ring x');
      const y = finite(Array.isArray(point) ? point[1] : point?.y, 'ring y');
      if (y < 0 || y > 1) throw new RangeError('ring y must be between 0 and 1');
      const p = { x: wrapUnit(rawX), y };
      const previous = ring[ring.length - 1];
      if (!previous || Math.abs(previous.x - p.x) > EPSILON || Math.abs(previous.y - p.y) > EPSILON) ring.push(p);
    }
    if (ring.length > 1 && Math.abs(ring[0].x - ring[ring.length - 1].x) <= EPSILON && Math.abs(ring[0].y - ring[ring.length - 1].y) <= EPSILON) ring.pop();
    if (ring.length < 3) throw new RangeError('ring needs at least three distinct points');
    return ring;
  }

  function validateNormalizedRing(points) {
    let ring;
    try { ring = normalizedRing(points); }
    catch (error) { return { valid: false, errors: [error.message], area: 0 }; }

    const errors = [];
    const unwrapped = unwrapNormalizedRing(ring);
    let closingDelta = ring[0].x - ring[ring.length - 1].x;
    if (closingDelta > 0.5) closingDelta -= 1;
    else if (closingDelta < -0.5) closingDelta += 1;
    const closing = { x: unwrapped[unwrapped.length - 1].x + closingDelta, y: ring[0].y };
    if (Math.abs(closing.x - unwrapped[0].x) > EPSILON) errors.push('ring winds around a pole or globe and needs explicit multipart geometry');

    const area = normalizedRingArea(ring);
    if (area <= EPSILON) errors.push('ring area must be non-zero');
    const edges = unwrapped.map((point, index) => ({ a: point, b: index === unwrapped.length - 1 ? closing : unwrapped[index + 1] }));
    const orientation = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const onSegment = (a, b, p) => Math.abs(orientation(a, b, p)) <= EPSILON
      && p.x >= Math.min(a.x, b.x) - EPSILON && p.x <= Math.max(a.x, b.x) + EPSILON
      && p.y >= Math.min(a.y, b.y) - EPSILON && p.y <= Math.max(a.y, b.y) + EPSILON;
    const intersects = (a, b, c, d) => {
      const abC = orientation(a, b, c), abD = orientation(a, b, d), cdA = orientation(c, d, a), cdB = orientation(c, d, b);
      if (((abC > EPSILON && abD < -EPSILON) || (abC < -EPSILON && abD > EPSILON))
        && ((cdA > EPSILON && cdB < -EPSILON) || (cdA < -EPSILON && cdB > EPSILON))) return true;
      return (Math.abs(abC) <= EPSILON && onSegment(a, b, c)) || (Math.abs(abD) <= EPSILON && onSegment(a, b, d))
        || (Math.abs(cdA) <= EPSILON && onSegment(c, d, a)) || (Math.abs(cdB) <= EPSILON && onSegment(c, d, b));
    };
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
      if (j === i + 1 || (i === 0 && j === edges.length - 1)) continue;
      if (intersects(edges[i].a, edges[i].b, edges[j].a, edges[j].b)) errors.push('ring self-intersects');
    }
    return { valid: errors.length === 0, errors: [...new Set(errors)], area };
  }

  function unwrapNormalizedRing(points) {
    const ring = normalizedRing(points);
    const minX = Math.min(...ring.map(point => point.x));
    const maxX = Math.max(...ring.map(point => point.x));
    const hasSeamVertices = minX < 0.05 || maxX > 0.95;
    // Legacy polygons may legitimately span most of the map. A long edge is
    // only interpreted as crossing the antimeridian when vertices reach the
    // seam neighborhood; otherwise preserve the authored planar winding.
    if (maxX - minX > 0.5 && !hasSeamVertices) return ring;
    const unwrapped = [ring[0]];
    for (let i = 1; i < ring.length; i++) {
      const previousWrapped = ring[i - 1].x;
      let delta = ring[i].x - previousWrapped;
      if (delta > 0.5) delta -= 1;
      else if (delta < -0.5) delta += 1;
      unwrapped.push({ x: unwrapped[i - 1].x + delta, y: ring[i].y });
    }
    return unwrapped;
  }

  function clipAtX(ring, edge, keepGreater) {
    const inside = point => keepGreater ? point.x >= edge - EPSILON : point.x <= edge + EPSILON;
    const output = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], aIn = inside(a), bIn = inside(b);
      if (aIn) output.push(a);
      if (aIn !== bIn) {
        const dx = b.x - a.x;
        if (Math.abs(dx) > EPSILON) {
          const t = (edge - a.x) / dx;
          output.push({ x: edge, y: a.y + (b.y - a.y) * t });
        }
      }
    }
    const clean = [];
    for (const point of output) {
      const previous = clean[clean.length - 1];
      if (!previous || Math.abs(previous.x - point.x) > EPSILON || Math.abs(previous.y - point.y) > EPSILON) clean.push(point);
    }
    if (clean.length > 1 && Math.abs(clean[0].x - clean[clean.length - 1].x) <= EPSILON && Math.abs(clean[0].y - clean[clean.length - 1].y) <= EPSILON) clean.pop();
    return clean;
  }

  // Split a normalized ring into Plate Carrée strips before it reaches a 2D path.
  // Each returned ring is inside [0,1] and no edge spans more than one map world.
  function splitNormalizedRing(points) {
    const ring = unwrapNormalizedRing(points);
    const minX = Math.min(...ring.map(point => point.x));
    const maxX = Math.max(...ring.map(point => point.x));
    const firstStrip = Math.floor(minX);
    const lastStrip = Math.floor(maxX - EPSILON);
    const pieces = [];
    for (let strip = firstStrip; strip <= lastStrip; strip++) {
      let clipped = clipAtX(ring, strip, true);
      clipped = clipAtX(clipped, strip + 1, false);
      if (clipped.length < 3) continue;
      const piece = clipped.map(point => ({ x: Math.max(0, Math.min(1, point.x - strip)), y: point.y }));
      if (Math.abs(ringArea(piece)) > EPSILON) pieces.push(piece);
    }
    return pieces;
  }

  function splitNormalizedLine(points) {
    if (!Array.isArray(points) || points.length < 2) return [];
    const line = points.map(point => {
      const x = finite(Array.isArray(point) ? point[0] : point?.x, 'line x');
      const y = finite(Array.isArray(point) ? point[1] : point?.y, 'line y');
      if (y < 0 || y > 1) throw new RangeError('line y must be between 0 and 1');
      return { x: wrapUnit(x), y };
    });
    const pieces = [];
    let current = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const from = line[i - 1], to = line[i];
      let delta = to.x - from.x;
      if (delta > 0.5) delta -= 1;
      else if (delta < -0.5) delta += 1;
      const endX = from.x + delta;
      if (endX > 1 + EPSILON) {
        const t = (1 - from.x) / delta;
        const y = from.y + (to.y - from.y) * t;
        current.push({ x: 1, y });
        if (current.length > 1) pieces.push(current);
        current = [{ x: 0, y }, to];
      } else if (endX < -EPSILON) {
        const t = (0 - from.x) / delta;
        const y = from.y + (to.y - from.y) * t;
        current.push({ x: 0, y });
        if (current.length > 1) pieces.push(current);
        current = [{ x: 1, y }, to];
      } else {
        current.push({ x: endX, y: to.y });
      }
    }
    if (current.length > 1) pieces.push(current);
    return pieces;
  }

  function ringArea(points) {
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      area += a.x * b.y - b.x * a.y;
    }
    return area / 2;
  }

  function normalizedRingArea(points) {
    return Math.abs(ringArea(unwrapNormalizedRing(points)));
  }

  function pointInNormalizedRing(point, points) {
    const ring = unwrapNormalizedRing(points);
    const rawX = finite(point?.x, 'point x'), y = finite(point?.y, 'point y');
    if (y < 0 || y > 1) return false;
    const meanX = ring.reduce((sum, p) => sum + p.x, 0) / ring.length;
    const x = wrapUnit(rawX) + Math.round(meanX - wrapUnit(rawX));
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function ringToGeoJson(points) {
    return points.map(point => {
      const geo = normalizedToGeo(point);
      return [geo.longitude, geo.latitude];
    }).concat([[normalizedToGeo(points[0]).longitude, normalizedToGeo(points[0]).latitude]]);
  }

  const api = Object.freeze({
    version: 1,
    projection: 'plate-carree-equirectangular',
    normalizedConvention: 'x=longitude-west-to-east; y=latitude-north-to-south; both in [0,1)',
    sphereConvention: 'unit sphere; +Y north; longitude 0 points to -X; longitude +90 points to +Z',
    normalizeLongitude,
    geoToNormalized,
    normalizedToGeo,
    sphereUvToNormalized,
    normalizedToSphereUv,
    geoToUv,
    uvToGeo,
    geoToSphere,
    sphereToGeo,
    gridCellId,
    featureId,
    normalizedRing,
    validateNormalizedRing,
    unwrapNormalizedRing,
    splitNormalizedRing,
    splitNormalizedLine,
    normalizedRingArea,
    pointInNormalizedRing,
    ringToGeoJson
  });

  root.HylexWorldGeo = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
