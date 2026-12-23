'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const server=fs.readFileSync('src/index.js','utf8');
const specialMatch=server.match(/function worldGenerateSpecialRegions\(seed,mapId,land,biomeMix='varied',createdBy='',context=\{\}\)\{[\s\S]*?\n\}/);
assert(specialMatch,'procedural special-region generator must exist');
let uid=0;
const stubs=`
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const worldModuleSeed=(seed,module,scope)=>seed+'|'+module+'|'+scope;
const worldSeedRandom=()=>()=>0.1;
const worldPolygonArea=p=>{let a=0;for(let i=0;i<p.length;i++){const x=p[i],y=p[(i+1)%p.length];a+=x.x*y.y-y.x*x.y;}return a/2;};
const worldPolygonIsSimple=()=>true;
const worldVoronoiRegions=(rng,boundary,count,palette,nameMaker)=>Array.from({length:count},(_,i)=>({name:nameMaker(i),polygon:[{x:i/count,y:0},{x:(i+1)/count,y:0},{x:(i+1)/count,y:1},{x:i/count,y:1}],color:palette[i%palette.length]}));
let uidCounter=0;const uid=()=>String(++uidCounter);
`;
const generate=new Function(stubs+specialMatch[0]+';return worldGenerateSpecialRegions;')();
const boundary=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
const fantastic=generate('seed','world',{name:'Asterion',polygon:boundary},'fantastic','master',{biomes:[{family:'fantastic',subtype:'enchanted',label:'Floresta Arcana',magic_intensity:80}],populations:[{}],culturalRegions:[{religion:'Culto das Estrelas'}]});
assert.equal(fantastic.length,2,'fantastic worlds can generate multiple special regions');
for(const region of fantastic){
  assert.equal(region.region_id,null,'special regions must not be bound to a single political territory');
  assert.equal(region.rules_json.territory_independent,true);
  assert.equal(region.rules_json.overlaps_allowed,true);
  assert(['anomaly','cursed','divine','demonic','spatial_distortion','dimensional_overlap','forbidden','temporal','sacred','corrupted','physical_law','other'].includes(region.special_type));
  assert(['local','regional','continental','global'].includes(region.effect_scope));
  assert(['public','hinted','hidden','secret'].includes(region.visibility));
  const polygon=JSON.parse(region.polygon_json);
  assert(polygon.length>=3&&polygon.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1));
}
const natural=generate('seed','world',{name:'Asterion',polygon:boundary},'natural','master',{biomes:[{family:'natural'}],populations:[],culturalRegions:[]});
assert.equal(natural.length,0,'natural-only worlds should not receive frequent fantasy anomalies');
assert(server.includes("worldModuleSeed(seed,'special_regions',land.name||'continent')"),'special-region generation must use its independent module seed');
assert(server.includes('const racialSignal=populations.some'), 'special regions must consider racial/population context');
assert(server.includes('climate:biomes.some'), 'special regions must consider climate context');

assert(server.includes('worldGenerateSpecialRegionsWithRevisions'), 'special-region module revisions must be applied during preview and approval');
console.log('world-special-regions: seeded overlays, independent geometry and visibility passed.');
