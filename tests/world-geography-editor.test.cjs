const assert = require('node:assert/strict');
const fs = require('node:fs');

const server = fs.readFileSync('src/index.js', 'utf8');
const app = fs.readFileSync('public/app.js', 'utf8');
const hierarchy = fs.readFileSync('docs/HYLEX-GEOGRAPHIC-HIERARCHY-V1.md', 'utf8');

const mapCreate = server.indexOf("if (path === '/api/world/maps' && method === 'POST')");
const regionCreate = server.indexOf("if(path==='/api/world/regions'&&method==='POST')");
const regionUpdate = server.indexOf("const worldRegionUpdateMatch=path.match");
const biomeRoutes = server.indexOf("if(path==='/api/world/biomes/generate'&&method==='POST')");
assert(mapCreate >= 0 && regionCreate > mapCreate && regionUpdate > regionCreate && biomeRoutes > regionUpdate, 'map and territory editor routes must remain registered before thematic routes');

const mapBlock = server.slice(mapCreate, regionCreate);
assert(mapBlock.includes("level==='continent'&&d.polygon_text"), 'manual continent boundary must be accepted');
assert(mapBlock.includes('manual_geometry:true'), 'manual continent geometry must be marked');
assert(mapBlock.includes('boundary'), 'continent boundary must be persisted in region_data_json');

const regionBlock = server.slice(regionCreate, biomeRoutes);
assert(regionBlock.includes("raw.length<3||raw.length>200"), 'territory geometry must have 3 to 200 vertices');
assert(regionBlock.includes('x<0||x>1||y<0||y>1'), 'territory coordinates must remain normalized');
assert(regionBlock.includes('polygon_json=?'), 'territory geometry must be persisted in canonical polygon_json');
assert(regionBlock.includes("adminEditLockError(env,user,'world_map'"), 'territory editing must respect map edit locks');
assert(regionBlock.includes("world_region_updated"), 'territory geometry edits must be audited');
assert(regionBlock.includes('WHERE id=? AND map_id=?'), 'territory update must remain scoped to its owning map');

assert(app.includes("textarea('Vértices do contorno','polygon_text'"), 'continent editor must expose its boundary field');
assert(app.includes("textarea('Vértices do território','polygon_text'"), 'territory creation must expose geometry input');
assert(app.includes("textarea('Vértices do contorno','polygon_text',worldParsePolygon(r.polygon_json)"), 'territory editor must load the current geometry');
assert(app.includes('O ID do território será preservado'), 'UI must explain stable linked identity');
assert(hierarchy.includes('x em `[0,1]`') || hierarchy.includes('x em [0,1]'), 'geographic coordinate convention must remain normalized');

console.log('World continent and territory geometry editor contract: all assertions passed.');
