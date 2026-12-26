'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('public/app.js','utf8');
const server=fs.readFileSync('src/index.js','utf8');
assert(app.includes('mapPopulations=[...(selectedData.populationRegions||[])]'),'selected map populations must be retained');
assert(app.includes('mapPopulations.push(...(d.populationRegions||[]))'),'world overview must aggregate population regions from continent maps');
assert(app.includes('mapCultures.push(...(d.culturalRegions||[]))'),'world overview must aggregate cultural regions');
assert(app.includes('mapSpecialRegions.push(...(d.specialRegions||[]))'),'world overview must aggregate special regions');
assert(app.includes("x.visibility==='hinted'"),'hinted discoveries returned by the API must appear as anonymized map clues');
assert(app.includes('worldMapExplorerMarkup(current,selectedData.regions,mapRegions,mapMarkers,mapBiomes,mapPopulations,admin,mapCultures,mapSpecialRegions'),'all thematic overlays must reach the world renderer');

assert(app.includes('data-world-map-layer'),'the map must use one exclusive thematic-layer selector');
assert(app.includes('world-map-index-list'),'the selected layer must expose a clickable floating index');
assert(app.includes("panel.hidden=true"),'the floating index must disappear on the base map');
assert(css.includes('.world-map-index[hidden]{display:none}')&&css.includes('pointer-events:none'),'the index must float without an opaque panel or blocking map drags');
assert(css.includes('background:transparent')&&css.includes('box-shadow:none'),'the thematic index must not render as a large boxed sidebar');
assert(app.includes('data-world-index-item'),'side-index entries must be interactive');
assert(app.includes('function focusLayerItem(item)'),'selecting an index entry must navigate to that map area');
assert(app.includes('function worldMapBuildPopulationCells('),'population distribution must be partitioned into visible map areas');
assert(app.includes("if(view.activeLayer==='cultures'){ctx.fillStyle='#92999d';ctx.fillRect(0,0,1000,560);"),'unassigned culture areas must remain visibly marked in gray');
assert(app.includes("if(view.activeLayer==='territories')"),'territories must have a dedicated thematic rendering mode');
assert(app.includes("if(view.activeLayer==='biomes')"),'biomes must have a dedicated thematic rendering mode');
assert(!app.includes("target.bezierCurveTo(250,y-14,550,y+16,1000,y-4)"),'decorative planet-wide horizontal ocean lines must not cut across the map');
assert(!app.includes('const waves=Array.from({length:22}'),'legacy SVG cartography must not draw horizontal ocean waves');
assert(!app.includes('${waves}<g clip-path'),'legacy SVG map must not inject horizontal wave paths over the ocean');

assert(server.includes('worldGenerateSpecialRegionsWithRevisions(generated.seed,continentId,land'),'continent special regions must persist on the continent map so both continent and world views can load them');
console.log('world-map-layer-aggregation: world overview receives all generated layers.');
