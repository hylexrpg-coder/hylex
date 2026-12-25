const assert = require('node:assert/strict');
const fs = require('node:fs');

const server = fs.readFileSync('src/index.js', 'utf8');
const app = fs.readFileSync('public/app.js', 'utf8');
const worker = fs.readFileSync('public/world-generator.worker.js', 'utf8');
const migration = fs.readFileSync('migrations/0029_world_generation_previews.sql', 'utf8');

const previewRoute = server.indexOf("if(path==='/api/world/generator/preview'&&method==='POST')");
const discardRoute = server.indexOf("const worldPreviewDeleteMatch=");
const createRoute = server.indexOf("if(path==='/api/world/generator'&&method==='POST')");
const createEnd = server.indexOf("if (path === '/api/world/maps' && method === 'GET')", createRoute);
assert(previewRoute >= 0 && discardRoute > previewRoute && createRoute > discardRoute && createEnd > createRoute, 'preview, discard and approve routes must be registered in order');

const previewBlock = server.slice(previewRoute, discardRoute);
assert(previewBlock.includes("requireRole(user,'master')"), 'only Masters may create previews');
assert(previewBlock.indexOf('sha256(stableAdminJson(d.precomputedGeneration))') < previewBlock.indexOf('generateHylexWorld(d)'), 'hash original prepared payload before validator normalization');
assert(previewBlock.includes("status='pending'"), 'preview must be persisted as pending');
assert(previewBlock.includes("datetime('now','+30 minutes')"), 'preview must expire');
assert(previewBlock.includes('created_by=?'), 'preview update must be owner-scoped');
assert(previewBlock.includes('worldBuildGenerationLorePreview'), 'preview must generate peoples, cultures, civilizations and special regions before approval');
const lorePreviewBuilder=server.slice(server.indexOf('function worldBuildGenerationLorePreview('),server.indexOf('function worldGenerateTerritoryLoreWithRevisions('));
assert(lorePreviewBuilder.includes('worldGenerateCrossBorderCulturalRegionsWithRevisions'), 'preview must include cultures that cross political borders');
assert(previewBlock.includes('worldBuildGenerationLorePreview'), 'preview route must invoke the lore preview builder');
assert(previewBlock.includes('preview.lorePreview='), 'preview response must carry the generated lore layers');
assert(previewBlock.includes('lore_hash:loreHash'), 'preview must bind its lore output to the approval record');
assert(server.includes('function worldGenerationLoreFingerprint(lore={})'), 'preview/approval lore fingerprint must be deterministic and explicit');
const fingerprintSource=server.match(/function worldGenerationLoreFingerprint\(lore=\{\}\)\{[\s\S]*?\n\}/);
assert(fingerprintSource, 'lore fingerprint function source');
const fingerprint=new Function('stableAdminJson',fingerprintSource[0]+';return worldGenerationLoreFingerprint;')(value=>JSON.stringify(value));
const loreBase={entities:[{name:'Fênix',species:'Fênix',lifecycle_json:{return_in_days:30},egg_available_at:'2026-12-23T12:00:00.000Z'}]};
const loreLater={entities:[{name:'Fênix',species:'Fênix',lifecycle_json:{return_in_days:30},egg_available_at:'2026-12-23T12:30:00.000Z'}]};
assert.deepEqual(fingerprint(loreBase),fingerprint(loreLater),'wall-clock cycle timestamps must not invalidate an otherwise identical preview');
loreLater.entities[0].name='Fênix Ancestral';
assert.notDeepEqual(fingerprint(loreBase),fingerprint(loreLater),'actual lore changes must invalidate the preview fingerprint');




const approveBlock = server.slice(createRoute, createEnd);
assert(approveBlock.includes('worldGenerationLoreFingerprint(approvalLorePreview)'), 'approval must verify that lore still matches the preview');
assert(approveBlock.includes('preview_id'), 'world creation must require a preview ID');
assert(approveBlock.includes('pending.generation_hash'), 'world creation must verify the approved preview hash');
assert(approveBlock.includes("status='processing'"), 'approval must claim a preview exactly once');
assert(approveBlock.indexOf('const claim=')>approveBlock.indexOf('const statements=['), 'approval must claim the preview only after the complete write plan is prepared');
assert(approveBlock.includes("DELETE FROM world_maps WHERE id=?"), 'failed multi-batch generation must clean up a partially created world');
assert(approveBlock.includes("status=CASE WHEN expires_at>datetime('now') THEN 'pending' ELSE 'expired' END"), 'failed approval must release or expire the preview so it cannot remain stuck processing');

assert(approveBlock.includes("status='approved'"), 'successful world creation must finalize preview approval');
assert(approveBlock.includes('worldGenerateTerritoryLoreWithRevisions'), 'approved lore must use the same module revisions as preview');
assert(approveBlock.includes('worldGenerateSpecialRegionsWithRevisions'), 'special regions must be generated and persisted during approval');
assert(approveBlock.includes('worldGenerateCrossBorderCulturalRegionsWithRevisions'), 'approval must persist transregional cultures on the continent map');
assert(approveBlock.includes("seed_scope:String(land.name)+':'+String(territory.name)"), 'approval must use the same unique territory seed scope as preview');

assert(approveBlock.includes('loreTotals.specialRegions'), 'special-region generation must be included in approval summary');

assert(approveBlock.includes('approvalConfig') && approveBlock.includes('pending.config_json'), 'approval must bind all generation options to the preview');
assert(approveBlock.includes("created_by=?"), 'approval must be owner-scoped');

assert(migration.includes('CREATE TABLE IF NOT EXISTS world_generation_previews'), 'preview persistence table');
assert(migration.includes("CHECK(status IN ('pending','processing','approved','discarded','expired'))"), 'preview lifecycle states');
assert(migration.includes('generation_hash TEXT NOT NULL'), 'prepared generation integrity hash');
assert(migration.includes('expires_at TEXT NOT NULL'), 'preview expiry');

assert(app.includes('data-world-module-regenerate'), 'preview UI must expose module regeneration');
assert(app.includes('world-generation-lore-review'), 'preview UI must show the generated lore review before approval');
assert(app.includes("readOnly:true"), 'procedural preview map must be read-only');
assert(app.includes('config.canSeeHidden&&!config.readOnly'), 'Master visibility must not expose edit controls in a read-only preview');

assert(app.includes('lore.specialRegions||[]'), 'preview map must display generated special-region overlays');
assert(app.includes("['special_regions','Regiões especiais']"), 'preview UI must allow independent special-region regeneration');

assert(app.includes('data-world-preview-discard'), 'preview UI must expose discard');
assert(app.includes('Aprovar e criar mundo'), 'world creation must be an explicit approval action');
assert(app.includes("api('/api/world/generator/preview'"), 'UI must persist validated previews');
assert(app.includes("api('/api/world/generator',{method:'POST'"), 'UI must submit the approved preview');
assert(app.includes("api('/api/world/generator/preview/'+encodeURIComponent(previewId),{method:'DELETE'})"), 'UI must discard pending previews');
assert(app.includes("const dependencies={geology:[],hydrology:['geology','climate']"), 'module dependency cascade must be explicit');
assert(app.includes("revisions[module]=Math.min(9999,Number(revisions[module]||0)+1)"), 'regeneration must increment revisions only for selected module and dependents');
assert(app.includes("+'|modules:'+JSON.stringify(Object.fromEntries(Object.entries(payload.module_seed_revisions||{}).sort"), 'prepared worker cache key must include canonically sorted module revisions');

assert(server.includes("WORLD_MODULE_SEED_REVISIONS=worldNormalizeModuleSeedRevisions(input.module_seed_revisions)"), 'server must apply module revisions before validation');
assert(worker.includes('WORLD_MODULE_SEED_REVISIONS=worldNormalizeModuleSeedRevisions(payload.module_seed_revisions)'), 'worker must apply the same module revisions');
assert(server.includes("revision:Number(WORLD_MODULE_SEED_REVISIONS[key]||0)"), 'seed manifest must persist module revision numbers');
assert(worker.includes("revision:Number(WORLD_MODULE_SEED_REVISIONS[key]||0)"), 'worker manifest must persist module revision numbers');

console.log('World preview, approval and selective regeneration contract: all assertions passed.');
