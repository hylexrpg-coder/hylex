const fs = require('node:fs');
const assert = require('node:assert/strict');
const app = fs.readFileSync('public/app.js', 'utf8');
const css = fs.readFileSync('public/styles.css', 'utf8');
const serverGenerator = fs.readFileSync('src/index.js', 'utf8');
const climateWorker = fs.readFileSync('public/world-generator.worker.js', 'utf8');
assert.match(app, /three@0\.180\.0\/build\/three\.module\.js/, 'Three.js must be loaded on demand');
assert.match(app, /new THREE\.WebGLRenderer/, '3D mode must use WebGLRenderer');
assert.match(app, /new THREE\.SphereGeometry\(1,256,160\)/, 'planet must use real sphere geometry');
assert.match(app, /pos\.setXYZ\(i,pos\.getX\(i\)\*radial/, 'physical height must displace sphere vertices');
assert.match(app, /PerspectiveCamera/, '3D mode must use a perspective camera');
assert.match(app, /root3d\.rotation\.x=THREE_DEG\(view\.rotation\[1\]\)/, 'vertical drag must tilt the 3D globe');
assert.match(app, /camera\.position\.z=5\.7\//, 'zoom must control camera distance');
assert.match(app, /Math\.min\(5\.3,view\.globeScale\)/, 'camera zoom must respect the outside-sphere safety bound');
assert.match(app, /renderer\.domElement\.remove\(\)/, 'WebGL resources must be removed when explorer is destroyed');
assert.match(app, /vertexColors:true/, 'terrain mesh must use elevation-aware vertex tinting');
assert.match(app, /const h=heights\[i\]/, 'vertex tinting must read altitude from the matching vertex, not an out-of-scope sampling variable');
assert.match(app, /Number\.isFinite\(h\)\|\|h<=0/, 'ocean and invalid elevation vertices must retain neutral tint');
assert.match(app, /requestAnimationFrame\(resize\)/, 'fullscreen fallback must recalculate renderer dimensions');
assert.match(app, /const landBounds=landPolys\.map/, 'land membership must use polygon bounds to reduce per-vertex geometry work');
assert.match(app, /Math\.hypot\(px,py,pz\)/, 'terrain slope tinting must avoid allocating a vector object per vertex');
assert.match(app, /Math\.min\(compactViewport\?1\.15:1\.5/, 'renderer pixel ratio must be capped more aggressively on compact screens');
assert.match(app, /forceContextLoss\?\.\(\)/, 'failed initialization must release a pending WebGL context');
assert.match(app, /view\.mode='map';canvas\.style\.opacity='1'/, 'failed 3D initialization must leave the 2D map usable');
assert.match(app, /function startOrbitInertia\(/, 'globe orbit must have inertial damping');
assert.match(app, /Math\.pow\(\.91,dt\)/, 'orbit inertia must decay over time');
assert.match(app, /atmosphereGeometry\.dispose\(\)/, 'atmosphere GPU geometry must be disposed');
assert.match(app, /starsGeo\.dispose\(\)/, 'starfield GPU geometry must be disposed');
assert.match(css, /\.world-globe-webgl/, 'WebGL canvas must have a dedicated stage layer');
assert.match(app, /function refreshGlobeOverlayTexture\(/, '3D overlays must be refreshable without rebuilding the planet');
assert.match(app, /overlayTexture\.needsUpdate=true/, 'overlay changes must upload the updated texture');
assert.match(app, /refreshGlobeOverlayTexture\(\);render\(\);/, 'population and special-region toggles must refresh WebGL overlays');
assert.match(app, /!config\.canSeeHidden&&\['hidden','secret'\]\.includes\(region\.visibility\)/, 'hidden and secret special regions must not leak into the 3D globe');
assert.match(app, /!config\.canSeeHidden&&\['hidden','secret'\]\.includes\(pop\.visibility\)/, 'hidden and secret population groups must not leak into the 3D globe');
assert.match(app, /!config\.canSeeHidden&&\['hidden','secret'\]\.includes\(culture\.visibility\)/, 'hidden and secret cultural regions must not leak into the 3D globe');
assert.match(app, /for\(const culture of config\.culturalRegions\|\|\[\]\)/, 'cultural regions must be rendered as a separate 3D overlay layer');
assert.match(app, /if\(view\.showSpecialRegions\)\{\s*const palette=/, 'special-region overlay must honor its visibility toggle');
assert.match(app, /if\(view\.showPopulations\)\{\s*for\(const pop of config\.populationRegions\|\|\[\]\)/, 'population overlay must honor its visibility toggle');
assert.match(app, /overlayMaterial\.dispose\(\)/, 'overlay material must be disposed with the WebGL scene');
assert.match(app, /let destroyed=false,resizeObserver=null,globeModeRequest=0/, 'globe mode changes must have a request token');
assert.match(app, /const requestId=\+\+globeModeRequest/, 'starting a 3D transition must capture the latest mode request');
assert.match(app, /destroyed\|\|requestId!==globeModeRequest/, 'stale 3D initialization must not override a newer map-mode request');
assert.match(app, /else\{globeModeRequest\+\+;stopOrbitInertia\(\)/, 'returning to 2D must invalidate any pending 3D mode request');
const globeInit = app.slice(app.indexOf('function ensureGlobe3D(){'), app.indexOf('function resizeGlobe3D(){'));
assert.ok(globeInit.length > 0, '3D initialization function must be present');
assert.doesNotMatch(globeInit, /canvas\.style\.opacity='0'/, '3D initialization must not hide the 2D canvas before the user confirms the 3D mode transition');

assert.match(app, /function worldMapDecodePhysical\(physical\)/, 'physical decoder must expose optional climate rasters');
assert.match(app, /seasonalTemperature:worldMapDecodeByteGrid\(physical\.seasonalTemperature\)/, 'seasonal temperature raster must be decoded');
assert.match(app, /oceanCurrentDirection:worldMapDecodeByteGrid\(physical\.oceanCurrentDirection\)/, 'ocean current direction raster must be decoded');
assert.match(app, /function worldMapBuildClimateRaster\(grid,layer\)/, 'climate rasters must be converted into reusable image overlays');
assert.match(app, /data-world-climate-layer/, 'map toolbar must expose climate layer selection');
assert.match(app, /option value="spring"/, 'spring climate view must be selectable');
assert.match(app, /option value="summer"/, 'summer climate view must be selectable');
assert.match(app, /option value="autumn"/, 'autumn climate view must be selectable');
assert.match(app, /option value="winter"/, 'winter climate view must be selectable');
assert.match(app, /option value="precipitation"/, 'precipitation view must be selectable');
assert.match(app, /option value="currents"/, 'ocean current view must be selectable');
assert.match(app, /ctx\.drawImage\(climate,0,0,1000,560\)/, '2D map must render the selected climate raster');
assert.match(app, /overlayContext\.drawImage\(climate,0,0,2048,1024\)/, '3D globe texture must render the selected climate raster');
assert.match(app, /function drawGlobeClimate\(/, 'D3 globe fallback must project climate cells onto the sphere');
assert.match(app, /climateRasterCache=new Map\(\)/, 'climate rasters must be cached between renders');
assert.match(css, /\.world-climate-control/, 'climate selector must have responsive styles');

assert.match(app, /world-climate-legend/, 'selected climate layer must include a matching map legend');
assert.match(app, /function updateClimateLegend\(\)/, 'climate legend must update when the selected layer changes');
const climateDraw2D = app.indexOf('drawFallbackLand(ctx,screenScale);');
const climateLandOverlay = app.indexOf('const landClimate=climateRaster()', climateDraw2D);
assert.ok(climateDraw2D >= 0 && climateLandOverlay > climateDraw2D, 'land climate raster must be drawn after the terrain fill so it remains visible');



assert.match(serverGenerator, /\(\(windDirection\[src\]>>6\)&3\)<<6/, 'server climate generator must pack the correct two high bits of the wind direction');
assert.match(climateWorker, /\(\(windDirection\[src\]>>6\)&3\)<<6/, 'worker climate generator must pack the correct two high bits of the wind direction');
const windSector = direction => (direction >> 6) & 3;
assert.deepEqual([32, 96, 160, 224].map(windSector), [0, 1, 2, 3], 'the four generated wind bearings must remain distinguishable after packing');
const serverClimateStart = serverGenerator.indexOf('// Motor climático v2:');
const serverClimateEnd = serverGenerator.indexOf('const physical={version:8', serverClimateStart);
const workerClimateStart = climateWorker.indexOf('// Motor climático v2:');
const workerClimateEnd = climateWorker.indexOf('const physical={version:8', workerClimateStart);
assert.ok(serverClimateStart >= 0 && workerClimateStart >= 0, 'server and worker must expose the climate v2 block');
assert.equal(serverGenerator.slice(serverClimateStart, serverClimateEnd), climateWorker.slice(workerClimateStart, workerClimateEnd), 'server and worker climate calculations must stay identical');


assert.match(serverGenerator, /oceanCurrentDirection','oceanCurrentStrength'/, 'prepared-world validation must validate optional ocean current rasters');
assert.ok(serverGenerator.includes('function worldV8ValidateClimateContract(physical,N)'), 'server must enforce a complete v2 climate payload contract');
assert.ok(climateWorker.includes('function worldV8ValidateClimateContract(physical,N)'), 'worker must enforce the same complete v2 climate payload contract');
const climateContract = source => source.slice(source.indexOf('function worldV8ValidateClimateContract('), source.indexOf('function worldV8ValidatePreparedWorld('));
assert.equal(climateContract(serverGenerator), climateContract(climateWorker), 'server and worker climate payload validation must remain identical');
assert.match(serverGenerator, /hasV2Fields=\['seasonalTemperature','windClimate','oceanCurrentDirection','oceanCurrentStrength','climateParameters'\]/, 'v2-only rasters must not bypass model identity validation');
assert.match(climateWorker, /hasV2Fields=\['seasonalTemperature','windClimate','oceanCurrentDirection','oceanCurrentStrength','climateParameters'\]/, 'worker must reject v2 rasters without their model identity');
assert.ok(serverGenerator.includes('worldV8ValidateClimateContract(prepared.physical,N)'), 'server must validate climate fields before accepting prepared payloads');
assert.ok(climateWorker.includes('worldV8ValidateClimateContract(prepared.physical,N)'), 'worker must validate climate fields before accepting prepared worlds');
assert.match(serverGenerator, /if\(prepared\.physical\.seasonalTemperature!==undefined\)\{[\s\S]{0,500}bytes\.length!==N\*4/, 'prepared-world validation must validate four seasonal temperature grids');
assert.match(serverGenerator, /seasonalTemperature:features\.seasonalTemperature/, 'prepared-world validation must preserve seasonal temperatures when sanitizing the physical payload');
assert.match(serverGenerator, /oceanCurrentDirection:features\.oceanCurrentDirection,oceanCurrentStrength:features\.oceanCurrentStrength/, 'prepared-world validation must preserve both ocean current rasters');


const climateClamp = (value,min=0,max=1) => Math.max(min,Math.min(max,value));
const seasonalPhase = [0,1,0,-1];
const seasonalTilt = Math.sin(23.4*Math.PI/180)*Math.sin(45*Math.PI/180)*.72;
const seasonalScenario = hemisphere => seasonalPhase.map(phase => climateClamp(.5+phase*hemisphere*seasonalTilt));
const northSeasons = seasonalScenario(1);
const southSeasons = seasonalScenario(-1);
assert.ok(northSeasons[1] > northSeasons[3], 'northern summer must be warmer than northern winter in a controlled 45-degree scenario');
assert.ok(southSeasons[3] > southSeasons[1], 'southern summer must be warmer than southern winter in a controlled 45-degree scenario');
assert.ok(Math.abs(northSeasons.reduce((sum,value)=>sum+value,0)-southSeasons.reduce((sum,value)=>sum+value,0))<1e-12, 'opposite hemispheres must preserve the same annual mean in a symmetric scenario');
const currentScenario = latitude => {
  const absLat=Math.abs(latitude)/90,hemisphere=latitude>=0?1:-1,belt=absLat<1/3?0:absLat<2/3?1:2;
  const zonal=belt===1?.55:-.38,meridional=belt===0?-hemisphere*.12:belt===1?hemisphere*.22:-hemisphere*.16;
  const coriolis=hemisphere*(.22+absLat*.38),u=climateClamp(zonal-meridional*coriolis*.35,-1,1),v=climateClamp(meridional+zonal*coriolis*.35,-1,1);
  return {direction:Math.round(((Math.atan2(v,u)/(Math.PI*2)+1)%1)*255),strength:Math.round(climateClamp(.18+Math.hypot(u,v)*.55+absLat*.10)*255)};
};
const currentSamples=[-89,-60,-30,0,30,60,89].map(currentScenario);
assert.ok(currentSamples.every(value=>Number.isInteger(value.direction)&&value.direction>=0&&value.direction<=255&&Number.isInteger(value.strength)&&value.strength>=0&&value.strength<=255), 'controlled ocean-current samples must remain in the encoded byte range');
assert.match(serverGenerator, /compact:\\[128,64\\],standard:\\[192,96\\],vast:\\[256,128\\]/, 'all three density presets must retain their expected climate grid dimensions');

console.log('Hylex Maps 3D engine and climate static contract tests passed.');
