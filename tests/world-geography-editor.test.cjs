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

assert(app.includes('data-world-geometry-toggle'), 'map toolbar must expose the direct geometry editor');
assert(app.includes('data-world-geometry-start') && app.includes('data-world-geometry-apply'), 'geometry editor must support start and apply actions');
assert(app.includes('geometryEditor.points.push({x:point.x,y:point.y})'), 'map pointer interaction must collect normalized vertices');
assert(app.includes('screenToMap(ev.clientX,ev.clientY)'), 'drawing must use the map camera transform rather than screen pixels');
assert(app.includes('geometryTargetForm(geometryEditor.target)'), 'drawn geometry must be routed into the selected editor form');
assert(app.includes("target==='edit-continent'"), 'existing continent boundaries must be editable from the map');
assert(server.includes("if(Object.prototype.hasOwnProperty.call(d,'polygon_text')){if(existing.level!=='continent')"), 'map PATCH must accept continent geometry only for continent records');
assert(server.includes('region_data_json=?,updated_at=datetime'), 'continent geometry must persist in region_data_json');

assert(app.includes("worldMapNormalizePolygon(worldMapMeta(current).generator?.boundary)"), 'existing continent edit form must preload its saved boundary');
assert(server.includes("split(/\\s+/).filter(Boolean),boundary=[]"), 'continent PATCH must tokenize whitespace-separated coordinates');

assert(app.includes('geometryEditor.dragVertexIndex!==null'), 'existing vertices must be draggable for direct boundary editing');
assert(app.includes('data-world-geometry-remove-vertex'), 'editor must allow removing a selected vertex');
assert(app.includes('geometryEditor.selectedVertexIndex===geometryEditor.points.indexOf(p)'), 'selected vertex must be visually distinguished');

assert(app.includes('const geometryTargetOptions=config.canSeeHidden&&!config.readOnly?'), 'editor target choices must be evaluated before rendering the panel');
assert(app.includes('<select data-world-geometry-target>${geometryTargetOptions}</select>'), 'editor panel must render the computed target choices');

assert(app.includes('continentBoundary:boundary||[]'), 'explorer must carry the selected continent boundary separately from fallback land polygons');
assert(app.includes("target==='edit-continent')return worldMapNormalizePolygon(config.continentBoundary||[])") , 'continent editor must preload only its own saved boundary');

assert(app.includes('childContinents:(childMaps||[]).filter(m=>m.level===\'continent\')'), 'parent atlas must load child continent outlines');
assert(app.includes("target.startsWith('continent:')"), 'existing child continents must be selectable for direct editing');
assert(app.includes("await api('/api/world/maps/'+encodeURIComponent(id),{method:'PATCH'"), 'drawing an existing child continent must persist through the map update route');
assert(app.includes('for(const continent of config.childContinents||[])'), 'child continent outlines must render on the parent map');

assert(server.includes('function worldPolygonIsSimple(polygon)'), 'server must reject self-intersecting or degenerate polygons');
assert(server.includes('function worldPolygonContainedBy(polygon,boundary)'), 'territory geometry must be contained by a parent continent');
assert(server.includes('worldPolygonContainedBy(polygon,boundary)'), 'automatic territory generation must respect concave continent boundaries');
assert(server.includes("const lockError=await adminEditLockError(env,user,'world_map',parentId)"), 'creating submaps must respect parent map edit locks');
assert(server.includes('worldPolygonInteriorsOverlap(regionData.generator.boundary,siblingBoundary)'), 'sibling continent boundaries must not overlap');
assert(server.includes("SELECT id,name,polygon_json FROM world_map_regions WHERE map_id=?"), 'continent boundary edits must inspect existing territories');
assert(server.includes('worldPolygonContainedBy(territoryPolygon,boundary)'), 'continent boundary edits must preserve containment of existing territories');
assert(server.includes('world_region_deleted'), 'territory deletion must be audited');

assert(server.includes('O território precisa permanecer dentro do contorno do continente.'), 'manual territory edits must remain inside the continent');

assert(server.includes('return true;\n}\nfunction worldPointOnPolygonBoundary'), 'containment helper must finish after sampling polygon edges');