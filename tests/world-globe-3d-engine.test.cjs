const fs = require('node:fs');
const assert = require('node:assert/strict');
const app = fs.readFileSync('public/app.js', 'utf8');
const styles = fs.readFileSync('public/styles.css', 'utf8');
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
assert.match(app, /Math\.exp\(-5\.5\*dt\)/, 'orbit inertia must use time-based exponential damping independent of frame rate');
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
assert.match(serverGenerator, /compact:\[128,64\],standard:\[192,96\],vast:\[256,128\]/, 'all three density presets must retain their expected climate grid dimensions');

console.log('Hylex Maps 3D engine and climate static contract tests passed.');
assert.match(app, /showPopulations:false,showBiomes:true,showCultures:false,showRegions:true,showSpecialRegions:false/, 'dense influence overlays must start hidden while core geographic layers remain available');
assert.match(app, /data-world-biome-toggle/, 'biomes must have an independent visibility control');
assert.match(app, /data-world-culture-toggle/, 'cultures must have an independent visibility control');
assert.match(app, /data-world-region-toggle/, 'territories must have an independent visibility control');
assert.ok(app.includes('pop.id===view.selectedPopulationId?Math.max(7,Math.min(100,pop.radius*1000)):0'), 'population influence radius must be shown only for the selected population');
assert.match(app, /function worldMapNormalizedToGeo\(point\)/, 'normalized map coordinates must convert through canonical longitude and latitude');
assert.match(app, /function worldMapGeoToNormalized\(longitude,latitude\)/, 'geographic coordinates must convert back to the normalized map');
assert.match(app, /function worldMapGeoToSphere\(longitude,latitude,radius=1\)/, 'the globe must expose one canonical geographic-to-sphere transform');
assert.match(app, /if\(view\.showRegions\)for\(const region of config\.regions\|\|\[\]\)/, '3D territory overlay must follow the same visibility setting as the 2D map');
assert.match(app, /lastAt:ev\.timeStamp\|\|performance\.now\(\)/, 'globe drag velocity must be based on event timestamps');
assert.match(app, /Math\.max\(-90,Math\.min\(90,dx\*\.32\*1000\/elapsed\)\)/, 'angular velocity must be measured in degrees per second and capped');
assert.match(app, /orbitVelocity\.x\*\.35\+sampleX\*\.65/, 'drag samples must be smoothed to prevent release spikes');
assert.match(app, /globeScale:1\.22/, 'initial globe scale must use more of the available panel');
assert.match(app, /if\(h===null\)\{h=physicalTerrain\?\.seaLevel\?\?\.44;\}/, 'missing physical elevation must stay at sea level instead of inventing procedural peaks');
assert.ok(app.includes('PR\u00c9VIA PROCEDURAL') && app.includes('Territ\u00f3rios') && app.includes('Aumentar zoom'), 'primary map labels must retain UTF-8 Portuguese accents');
assert.ok(!app.includes('\uFFFD'), 'frontend source must not contain replacement characters from damaged encoding');
const geoNorm = (lon,lat) => ({x:(lon+180)/360,y:(90-lat)/180});
const geoSphere = (lon,lat) => {const a=lon*Math.PI/180,b=lat*Math.PI/180,c=Math.cos(b);return{x:-c*Math.cos(a),y:Math.sin(b),z:c*Math.sin(a)};};
for(const [lon,lat,expected] of [[0,0,{x:-1,y:0,z:0}],[-90,0,{x:0,y:0,z:-1}],[180,0,{x:1,y:0,z:0}],[0,90,{x:0,y:1,z:0}],[0,-90,{x:0,y:-1,z:0}]]){const p=geoSphere(lon,lat);for(const axis of ['x','y','z'])assert(Math.abs(p[axis]-expected[axis])<1e-9,`sphere projection ${lon},${lat} ${axis}`);const n=geoNorm(lon,lat);assert(Math.abs((n.x*360-180)-lon)<1e-9&&Math.abs((90-n.y*180)-lat)<1e-9,`map projection roundtrip ${lon},${lat}`);}

assert.match(app, /function worldMapSphereUvToNormalized\(u,v\)/, 'Three.js sphere UVs must map through the canonical normalized longitude system');
assert.match(app, /worldMapSphereUvToNormalized\(u,v\)/, 'geometry height sampling must use the same UV-to-geography conversion as its surface');
assert.match(app, /texture\.wrapS=THREE\.RepeatWrapping;texture\.offset\.x=\.5/, 'planet albedo must use the half-turn UV offset that aligns equirectangular longitude with SphereGeometry');
assert.match(app, /overlayTexture\.wrapS=THREE\.RepeatWrapping;overlayTexture\.offset\.x=\.5/, 'territorial overlays must share the same longitude UV offset as planet albedo');
const sphereUvToNormalized = (u,v) => ({x:((u+.5)%1+1)%1,y:1-v});
for (const [u,v,lon,lat] of [[0,.5,0,0],[.25,.5,90,0],[.5,.5,-180,0],[.75,.5,-90,0],[.25,1,90,90],[.25,0,90,-90]]) { const q=sphereUvToNormalized(u,v),g={longitude:q.x*360-180,latitude:90-q.y*180};assert(Math.abs(g.longitude-lon)<1e-9&&Math.abs(g.latitude-lat)<1e-9,`sphere UV ${u},${v} aligns to ${lon},${lat}`); }

assert.match(app, /1\+\(h-seaLevel\)\*\.1/, 'globe land and bathymetry must share one continuous radial heightfield');
assert.match(app, /worldMapSamplePhysical\(physicalTerrain,'slope',nx,ny\)/, 'fine terrain shading must use the generated slope raster');
assert.match(styles, /@media\(max-width:760px\)\{\.world-map-explorer \.world-explorer-controls\{background:#102538/, 'mobile map controls must use a solid brighter surface instead of translucent stacking');
assert.match(styles, /\.world-map-explorer \.world-control-btn\{background:#24465d;color:#f0f8fa/, 'mobile map options must retain readable contrast');

assert.match(app, /function worldMapSamplePhysicalNearest\(grid,field,x,y\)/, 'categorical biome IDs must not be bilinearly blended');
assert.match(app, /function worldMapBiomeColor\(code\)/, 'terrain texture must use the generated biome raster palette');
assert.match(app, /tx=tx\*tx\*\(3-2\*tx\);ty=ty\*ty\*\(3-2\*ty\)/, 'elevation sampling must smooth cell interpolation without inventing new values');
