const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const files = ['src/index.js', 'public/world-generator.worker.js'];
function readSeedApi(path) {
  const source = fs.readFileSync(path, 'utf8');
  const hash = source.match(/function worldV8HashText\(text\)\{[^\n]*\}/);
  const modules = source.match(/const WORLD_SEED_MODULES = Object\.freeze\(\{[\s\S]*?\n\}\);/);
  const revisionState = source.match(/let WORLD_MODULE_SEED_REVISIONS = Object\.create\(null\);[\s\S]*?\n\}/);
  const derive = source.match(/function worldModuleSeed\(rootSeed, module, scope = 'world'\) \{[\s\S]*?\n\}/);
  const manifest = source.match(/function worldBuildModuleSeedManifest\(rootSeed\) \{[\s\S]*?\n\}/);
  const scoped = source.match(/function worldWithModuleSeedRevisions\(revisions,callback\)\{[\s\S]*?\n\}/);
  assert(hash && modules && revisionState && derive && manifest && (path === 'src/index.js' ? scoped : true), path + ': complete module seed API should exist');
  const context = {};
  vm.createContext(context);
  const scopedCode = scoped ? scoped[0] : '';
  const withRevisions = scoped ? 'withRevisions(value,callback) { return worldWithModuleSeedRevisions(value,callback); }' : 'withRevisions(value,callback) { return callback(); }';
  const code = hash[0] + '\n' + modules[0] + '\n' + revisionState[0] + '\n' + derive[0] + '\n' + manifest[0] + '\n' + scopedCode + '\nglobalThis.api = { worldModuleSeed, worldBuildModuleSeedManifest, ' + withRevisions + ', setRevisions(value) { WORLD_MODULE_SEED_REVISIONS = worldNormalizeModuleSeedRevisions(value); } };';
  vm.runInContext(code, context);
  return context.api;
}

const [server, worker] = files.map(readSeedApi);
const root = 'HYLEX-MODULE-SEED-REGRESSION';
const serverManifest = server.worldBuildModuleSeedManifest(root);
const workerManifest = worker.worldBuildModuleSeedManifest(root);
assert.deepEqual(JSON.parse(JSON.stringify(serverManifest)), JSON.parse(JSON.stringify(workerManifest)), 'server and worker seed manifests must match exactly');
assert.equal(serverManifest.root_seed, root, 'module derivation must not replace the root seed');
assert.equal(serverManifest.version, 1, 'seed manifest version');
assert.equal(serverManifest.algorithm, 'fnv1a32x2-scoped-v1', 'seed derivation algorithm');
const moduleKeys = Object.keys(serverManifest.modules);
assert.equal(moduleKeys.length, 14, 'all planned world modules must have a seed');
assert.equal(new Set(moduleKeys.map(key => serverManifest.modules[key].seed)).size, moduleKeys.length, 'module seeds must be independent');
for (const [key, entry] of Object.entries(serverManifest.modules)) {
  assert.match(entry.seed, /^HV1-[A-F0-9]{16}$/, key + ': stable seed format');
  for (const dependency of entry.dependencies) assert(moduleKeys.includes(dependency), key + ': dependency ' + dependency + ' must be registered');
}
assert.equal(server.worldModuleSeed(root, 'geology'), worker.worldModuleSeed(root, 'geology'), 'same inputs must yield same seed in server and worker');
assert.notEqual(server.worldModuleSeed(root, 'geology'), server.worldModuleSeed(root, 'climate'), 'different modules must not share a seed');
assert.notEqual(server.worldModuleSeed(root, 'peoples'), server.worldModuleSeed(root, 'civilizations'), 'peoples and civilizations must have independent seeds');
assert.notEqual(server.worldModuleSeed(root, 'cultures'), server.worldModuleSeed(root, 'civilizations'), 'cultures and civilizations must have independent seeds');
const basePeopleScopedSeed=server.worldModuleSeed(root,'peoples','territory:alpha');
const revisedPeopleScopedSeed=server.withRevisions({peoples:1},()=>server.worldModuleSeed(root,'peoples','territory:alpha'));
assert.notEqual(revisedPeopleScopedSeed,basePeopleScopedSeed,'lore generation must apply module revisions inside its generation scope');
assert.equal(server.worldModuleSeed(root,'peoples','territory:alpha'),basePeopleScopedSeed,'lore module revision scope must be restored after generation');

assert.deepEqual(Array.from(serverManifest.modules.peoples.dependencies), ['territories','biomes'], 'peoples depend on geograph');
assert.deepEqual(Array.from(serverManifest.modules.civilizations.dependencies), ['territories'], 'civilizations remain independent of optional people and settlement associations');

assert.deepEqual(Array.from(serverManifest.modules.cultures.dependencies), ['civilizations','peoples'], 'cultures can use optional civilization and people context');
assert.deepEqual(Array.from(serverManifest.modules.special_regions.dependencies), ['continents','biomes','climate','peoples','cultures'], 'special regions depend on geography, environment and lore layers');

assert.notEqual(server.worldModuleSeed(root, 'geology'), server.worldModuleSeed(root, 'geology', 'continent:alpha'), 'scoped modules must receive independent seeds');
assert.notEqual(server.worldModuleSeed(root, 'geology'), server.worldModuleSeed('ANOTHER-ROOT', 'geology'), 'different root seeds must yield different module seeds');
const baseClimateSeed = server.worldModuleSeed(root, 'climate');
server.setRevisions({ climate: 1, unknown_module: 9, geology: -2 });
worker.setRevisions({ climate: 1, unknown_module: 9, geology: -2 });
assert.notEqual(server.worldModuleSeed(root, 'climate'), baseClimateSeed, 'incrementing a module revision must produce a new module seed');
assert.equal(server.worldModuleSeed(root, 'geology'), serverManifest.modules.geology.seed, 'unselected module seeds must remain unchanged');
assert.equal(server.worldModuleSeed(root, 'climate'), worker.worldModuleSeed(root, 'climate'), 'revision seeds must match between server and worker');
assert.equal(server.worldBuildModuleSeedManifest(root).modules.climate.revision, 1, 'manifest must persist the selected module revision');
assert.equal(server.worldBuildModuleSeedManifest(root).modules.geology.revision, 0, 'invalid revision values must be ignored');

for (const path of files) {
  const source = fs.readFileSync(path, 'utf8');
  assert(source.includes("worldModuleSeed(seed,'geology')"), path + ': geology must use its module seed');
  assert(source.includes("worldModuleSeed(seed,'continents','landmask-v1')"), path + ': continent mask must use its module seed');
  assert(source.includes("worldModuleSeed(seed,'climate')"), path + ': climate must use its module seed');
  assert(source.includes("worldModuleSeed(seed,'hydrology','drainage-v1')"), path + ': hydrology must use its module seed');
  assert(source.includes("worldModuleSeed(seed,'biomes','raster-v1')"), path + ': biome raster must use its module seed');
  assert(source.includes("worldModuleSeed(seed,'biomes',`${regionName}:${level}:patches`)"), path + ': biome patches must use their scoped module seed');
  assert(source.includes('moduleSeeds:worldBuildModuleSeedManifest(seed)'), path + ': generated payload must expose the module seed manifest');
}
const serverSource = fs.readFileSync('src/index.js', 'utf8');
assert(serverSource.includes("worldModuleSeed(seed,'civilizations',scope)"), 'initial civilization and lore generation must use a continent-scoped module seed');
assert(serverSource.includes("worldModuleSeed(seed,'settlements',scope)"), 'settlements must use their own independent seed');
assert(serverSource.includes("worldModuleSeed(seed,'ecology',scope)"), 'ecology entities must use their own independent seed');
assert(serverSource.includes("worldModuleSeed(seed,'discoveries',scope)"), 'discoveries must use their own independent seed');
assert(serverSource.includes("worldModuleSeed(seed,'civilizations',scope+':runes')"), 'rune networks must remain stable when settlements or ecology are regenerated');

assert(serverSource.includes("seed_scope:String(land.name)+':'+String(territory.name)"), 'same-named territories on different continents must not share lore seeds');
assert(serverSource.includes('worldGenerateTerritoryLoreWithRevisions'), 'lore generation routes must apply persisted module revisions');
assert(serverSource.includes('worldModuleSeedRevisionsFromManifest(meta.generator?.module_seeds)'), 'manual lore regeneration must restore the saved module revision manifest');

assert(serverSource.includes('module_seeds:generated.moduleSeeds.modules'), 'persisted world metadata must retain module seeds');
assert(serverSource.includes('HYLEX-WORLD-ENGINE-12-MODULE-SEEDS'), 'new worlds must identify the module-seed generator version');
const appSource = fs.readFileSync('public/app.js', 'utf8');
const appDependenciesMatch=appSource.match(/const dependencies=\{([^;]+)\};/);
assert(appDependenciesMatch,'UI module dependency map must exist');
const appDependencies=new Function('return ({'+appDependenciesMatch[1]+'})')();
assert.deepEqual(Object.keys(appDependencies).sort(),moduleKeys.slice().sort(),'UI must expose every server seed module');
for(const key of moduleKeys)assert.deepEqual(Array.from(appDependencies[key]),Array.from(serverManifest.modules[key].dependencies),'UI dependencies must match server manifest for '+key);

for (const [key,label] of [['peoples','Povos e raças'],['civilizations','Civilizações'],['ecology','Ecologia'],['cultures','Culturas'],['discoveries','Descobertas']]) {
  assert(appSource.includes("['"+key+"','"+label+"']"), 'preview must expose independent regeneration for '+key);
}
assert(appSource.includes("peoples:['territories','biomes']"), 'UI dependencies must match the peoples seed manifest');
assert(appSource.includes("civilizations:['territories']"), 'UI civilization regeneration must remain independent of people revisions');
assert(appSource.includes("cultures:['civilizations','peoples']"), 'UI culture regeneration must include peoples');
assert(appSource.includes("['special_regions','Regiões especiais']"), 'preview must expose special-region regeneration');
assert(appSource.includes("special_regions:['continents','biomes','climate','peoples','cultures']"), 'UI special-region dependencies must match the seed manifest');


console.log('Module seed contract: all assertions passed.');
