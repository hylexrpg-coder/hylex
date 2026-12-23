'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const server = fs.readFileSync('src/index.js', 'utf8');
const app = fs.readFileSync('public/app.js', 'utf8');

assert.match(server, /worldPointInPolygon\(\{x,y\},polygon\)/, 'new settlements must be placed inside their territory');
assert.match(server, /A posição do assentamento precisa ficar dentro do território selecionado/, 'invalid placement must be rejected');
assert.match(server, /Object\.prototype\.hasOwnProperty\.call\(d,'region_id'\)/, 'settlement updates must support territory reassignment');
assert.match(server, /UPDATE world_settlements SET region_id=\?,civilization_id=\?,name=\?,settlement_type=\?,surface_status=\?,concealment=\?,x=\?,y=\?/, 'updates must persist coordinates and ownership links');
assert.match(server, /world_settlement_updated'.*before:\{region_id:old\.region_id,x:old\.x,y:old\.y\}/, 'location changes must be audited');
assert.match(app, /Coordenada X \(opcional\)/, 'create form must expose optional X coordinate');
assert.match(app, /Coordenada Y \(opcional\)/, 'create form must expose optional Y coordinate');
assert.match(app, /selectField\('Território','region_id',regionOptions,s\.region_id\)/, 'edit form must allow territory reassignment');
assert.match(app, /toast\('Assentamento e localização atualizados\.'/, 'UI must report location updates');
console.log('Etapa 7: 9 contratos estáticos de assentamentos aprovados.');
