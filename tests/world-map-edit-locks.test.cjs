'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const server=fs.readFileSync('src/index.js','utf8');
const start=server.indexOf('async function worldMapIdForAdminMutation(');
const end=server.indexOf('function stableAdminJson(',start);
assert(start>=0&&end>start,'world map lock resolver should exist');
const queries=[];
const context={
  safeText:(value,max=5000)=>String(value??'').trim().slice(0,max),
  env:{DB:{prepare(sql){return{bind(...args){return{first:async()=>{queries.push({sql,args});return{map_id:'map-locked'};}};}};}}}
};
vm.createContext(context);
vm.runInContext(server.slice(start,end),context);
(async()=>{
  assert.equal(await context.worldMapIdForAdminMutation(context.env,'/api/world/regions',{map_id:'map-from-body'}),'map-from-body');
  assert.equal(await context.worldMapIdForAdminMutation(context.env,'/api/world/maps/map-42',{map_id:'wrong-map'}),'map-42','map path must be authoritative over client-supplied map_id');
  const cases=[
    ['/api/world/biomes/biome-1','world_map_biomes'],
    ['/api/world/populations/pop-1','world_population_regions'],
    ['/api/world/cultural-regions/culture-1','world_cultural_regions'],
    ['/api/world/special-regions/special-1','world_special_regions'],
    ['/api/world/civilizations/civ-1','world_civilizations'],
    ['/api/world/civilization-stats/civ-1','world_civilizations'],
    ['/api/world/settlements/city-1','world_settlements'],
    ['/api/world/rune-networks/network-1','world_rune_networks'],
    ['/api/world/entities/entity-1/advance-cycle','world_entities'],
    ['/api/world/discoveries/discovery-1/record','world_discoveries'],
    ['/api/world/regions/region-1','world_map_regions'],
    ['/api/world/resources/resource-1','world_resources'],
    ['/api/world/rewards/reward-1','world_rewards'],
    ['/api/world/encounters/encounter-1/resolve','world_encounters'],
    ['/api/world/markers/marker-1','world_map_markers'],
    ['/api/world/wars/war-1/fronts','world_wars'],
    ['/api/world/biomend/job-1/step','world_biomend_jobs'],
    ['/api/world/biomend/findings/finding-1/apply','world_biomend_findings'],
    ['/api/world/political-relations/relation-1','world_political_relations']
  ];
  for(const [path,table] of cases){
    queries.length=0;
    assert.equal(await context.worldMapIdForAdminMutation(context.env,path,{map_id:'wrong-map'}),'map-locked',path+' should resolve its owning map instead of trusting client map_id');
    assert.ok(queries.some(q=>q.sql.includes('FROM '+table)),path+' should query '+table);
  }
  const creationRoutes=[
    '/api/world/regions','/api/world/biomes','/api/world/biomes/generate','/api/world/lore/generate',
    '/api/world/economy/generate','/api/world/ecology/generate','/api/world/ecology/advance-cycle',
    '/api/world/populations','/api/world/cultural-regions','/api/world/special-regions',
    '/api/world/civilizations','/api/world/settlements','/api/world/rune-networks','/api/world/wars',
    '/api/world/entities','/api/world/discoveries','/api/world/economy/advance-cycle',
    '/api/world/biomend/start','/api/world/political-relations','/api/world/territory-control',
    '/api/world/simulation/settings','/api/world/simulation/advance','/api/world/resources',
    '/api/world/rewards','/api/world/encounters','/api/world/markers'
  ];
  for(const path of creationRoutes){
    assert.equal(await context.worldMapIdForAdminMutation(context.env,path,{map_id:'new-map'}),'new-map',path+' should resolve the map from its creation payload');
  }
  queries.length=0;
  assert.equal(await context.worldMapIdForAdminMutation(context.env,'/api/world/war-fronts/front-1/resolve',{map_id:'wrong-map'}),'map-locked');
  assert.ok(queries.some(q=>q.sql.includes('JOIN world_wars')));
  const guard=server.slice(server.indexOf('// Toda mutação administrativa de conteúdo do Hylex World'),server.indexOf("if (path === '/api/admin/module-diagnostics'",server.indexOf('// Toda mutação administrativa de conteúdo do Hylex World')));
  assert.match(guard,/adminEditLockError\(env,user,'world_map',mapId\)/);
  assert.match(guard,/request\.clone\(\)\.json\(\)/);
  assert.match(guard,/world\/exploration\/attempt/);
  assert.match(guard,/resources.*harvest/);
  assert.match(guard,/world\/generator/);
  console.log('world-map-edit-locks: admin mutations resolve and validate parent map locks.');
})().catch(error=>{console.error(error);process.exitCode=1;});
