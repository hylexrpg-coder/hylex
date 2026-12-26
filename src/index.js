import '../public/world-geography-contract.js';
const worldGeoContract=globalThis.HylexWorldGeo;
const COOKIE_NAME = 'hv_session';
const SESSION_DAYS = 14;
// Cloudflare Workers production runtime rejects PBKDF2 iteration counts above 100,000.
const PASSWORD_ITERATIONS = 100_000;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
});
const fail = (message, status = 400) => json({ error: message }, status);
const uid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const safeText = (value, max = 5000) => String(value ?? '').trim().slice(0, max);
const safeHttpUrl = value => { try { const u = new URL(String(value || '')); return ['https:','http:'].includes(u.protocol) ? u.toString() : ''; } catch { return ''; } };
const safeImageUrl = value => { const text = safeText(value, 500); return ((text.startsWith('/api/media/') || text.startsWith('/race-art/')) && !text.includes('..') && !text.includes('\\')) ? text : safeHttpUrl(text); };
const asInt = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// HYLEX WORLD ENGINE v8: geração geológica, hidrológica e climática determinística por semente.
function worldPlayerEntityView(entity={}){
  if(entity.visibility==='hinted')return{id:entity.id,map_id:entity.map_id,region_id:entity.region_id,name:'Presença incomum',species:'Desconhecida',entity_kind:'unknown',classification:'Não identificada',threat_level:null,x:null,y:null,visibility:'hinted',player_description:entity.player_description||'Há sinais de uma presença incomum nesta região.'};
  return{id:entity.id,map_id:entity.map_id,region_id:entity.region_id,name:entity.player_name||entity.name,species:entity.species,entity_kind:entity.entity_kind,classification:entity.classification,threat_level:entity.threat_level,x:entity.x,y:entity.y,visibility:entity.visibility,player_description:entity.player_description};
}
function worldPlayerEcologyProfileView(profile={},entity={}){
  if(entity.visibility==='hinted')return{id:profile.id,map_id:profile.map_id,region_id:profile.region_id,biome_id:profile.biome_id,entity_id:profile.entity_id,entity_name:entity.name||'Presença incomum',species:'Desconhecida',entity_kind:'unknown',population_estimate:null,behavior:'unknown',activity_state:'unknown',diet:'unknown',tameness:null,population_trend:'unknown',public_summary:entity.player_description||'Há sinais de atividade ecológica não identificada.'};
  return{id:profile.id,map_id:profile.map_id,region_id:profile.region_id,biome_id:profile.biome_id,entity_id:profile.entity_id,entity_name:entity.name||profile.entity_name,species:profile.species,entity_kind:profile.entity_kind,population_estimate:profile.population_estimate,behavior:profile.behavior,activity_state:profile.activity_state,diet:profile.diet,tameness:profile.tameness,population_trend:profile.population_trend,public_summary:profile.public_summary};
}
function worldPlayerResourceView(resource={}){
  if(resource.visibility==='hinted')return{id:resource.id,map_id:resource.map_id,region_id:resource.region_id,biome_id:resource.biome_id,name:'Recurso não identificado',category:'misc',abundance:null,stock:null,max_stock:null,regeneration_per_day:null,extraction_difficulty:null,unit_value:null,visibility:'hinted',public_description:resource.public_description||'Há sinais de um recurso aproveitável nesta área.'};
  return{id:resource.id,map_id:resource.map_id,region_id:resource.region_id,biome_id:resource.biome_id,name:resource.name,category:resource.category,abundance:resource.abundance,stock:resource.stock,max_stock:resource.max_stock,regeneration_per_day:resource.regeneration_per_day,extraction_difficulty:resource.extraction_difficulty,unit_value:resource.unit_value,visibility:resource.visibility,public_description:resource.public_description};
}
function worldPlayerRewardView(reward={}){
  if(reward.visibility==='hinted')return{id:reward.id,map_id:reward.map_id,region_id:reward.region_id,name:'Recompensa não identificada',reward_type:'unknown',description:'Há sinais de uma recompensa ainda não identificada.',visibility:'hinted'};
  return{id:reward.id,map_id:reward.map_id,region_id:reward.region_id,name:reward.name,reward_type:reward.reward_type,description:reward.description,visibility:reward.visibility};
}
function worldPlayerMapView(map={}){
  let metadata={};
  try{metadata=JSON.parse(map.region_data_json||'{}')||{};}catch{metadata={};}
  const sourceGenerator=metadata.generator&&typeof metadata.generator==='object'?metadata.generator:{};
  const generator={};
  for(const key of ['kind','seed','scale','scale_label','extent'])if(sourceGenerator[key]!==undefined)generator[key]=sourceGenerator[key];
  if(Array.isArray(sourceGenerator.boundary)&&sourceGenerator.boundary.length>=3)generator.boundary=sourceGenerator.boundary;
  if(sourceGenerator.manual_geometry===true)generator.manual_geometry=true;
  const safeMetadata={};
  if(Object.keys(generator).length)safeMetadata.generator=generator;
  if(metadata.physical&&typeof metadata.physical==='object')safeMetadata.physical=metadata.physical;
  return{id:map.id,parent_id:map.parent_id,name:map.name,level:map.level,style:map.style,description:map.description,image_url:map.image_url,region_data_json:JSON.stringify(safeMetadata),sort_order:map.sort_order};
}
function worldPlayerMapMarkerView(marker={}){return{id:marker.id,map_id:marker.map_id,name:marker.name,category:marker.category,x:marker.x,y:marker.y,description:marker.description,created_at:marker.created_at};}
function worldPlayerMapRegionView(region={}){
  return{id:region.id,map_id:region.map_id,name:region.name,polygon_json:region.polygon_json,color:region.color,wealth:region.wealth,security:region.security,development:region.development,commerce:region.commerce,cost_of_living:region.cost_of_living,crime:region.crime,resources_text:region.resources_text,government:region.government,currency:region.currency};
}
function worldSeedRandom(seedText) {
  let seed = 2166136261;
  for (const ch of String(seedText || 'HYLEX')) { seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619); }
  return () => {
    seed += 0x6D2B79F5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function worldPolygonArea(points) {
  let area = 0;
  for (let i=0;i<points.length;i++) { const a=points[i], b=points[(i+1)%points.length]; area += a.x*b.y-b.x*a.y; }
  return area/2;
}
function worldMakeLandmass(rng, cx, cy, rx, ry, vertices=18, wobble=.12) {
  const raw=[];
  for(let i=0;i<vertices;i++) {
    const a=(Math.PI*2*i/vertices)+(rng()-.5)*.08;
    const radius=1-wobble/2+rng()*wobble;
    raw.push({x:clamp(cx+Math.cos(a)*rx*radius,.015,.985),y:clamp(cy+Math.sin(a)*ry*radius,.025,.975)});
  }
  // Convex hull keeps Voronoi clipping stable and avoids self-intersecting region borders.
  const pts=raw.sort((a,b)=>a.x-b.x||a.y-b.y);
  const cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
  const lower=[],upper=[];
  for(const point of pts){while(lower.length>=2&&cross(lower[lower.length-2],lower[lower.length-1],point)<=0)lower.pop();lower.push(point);}
  for(let i=pts.length-1;i>=0;i--){const point=pts[i];while(upper.length>=2&&cross(upper[upper.length-2],upper[upper.length-1],point)<=0)upper.pop();upper.push(point);}
  lower.pop();upper.pop();
  return lower.concat(upper);
}

function worldPolygonSegmentsIntersect(a,b,c,d){
  const orient=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  const on=(p,q,r)=>Math.min(p.x,r.x)-1e-9<=q.x&&q.x<=Math.max(p.x,r.x)+1e-9&&Math.min(p.y,r.y)-1e-9<=q.y&&q.y<=Math.max(p.y,r.y)+1e-9;
  const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
  if(((o1>1e-9&&o2< -1e-9)||(o1< -1e-9&&o2>1e-9))&&((o3>1e-9&&o4< -1e-9)||(o3< -1e-9&&o4>1e-9)))return true;
  return(Math.abs(o1)<=1e-9&&on(a,c,b))||(Math.abs(o2)<=1e-9&&on(a,d,b))||(Math.abs(o3)<=1e-9&&on(c,a,d))||(Math.abs(o4)<=1e-9&&on(c,b,d));
}
function worldPolygonsOverlap(a,b){
  if(!a?.length||!b?.length)return false;
  // Rejeição espacial O(n) antes da interseção exata de segmentos. Sem isso,
  // a auditoria de muitos arquipélagos compara cada aresta mesmo entre polígonos
  // em lados opostos do planeta (O(n²) desnecessário).
  let aminX=Infinity,aminY=Infinity,amaxX=-Infinity,amaxY=-Infinity;
  for(const p of a){aminX=Math.min(aminX,p.x);aminY=Math.min(aminY,p.y);amaxX=Math.max(amaxX,p.x);amaxY=Math.max(amaxY,p.y);}
  let bminX=Infinity,bminY=Infinity,bmaxX=-Infinity,bmaxY=-Infinity;
  for(const p of b){bminX=Math.min(bminX,p.x);bminY=Math.min(bminY,p.y);bmaxX=Math.max(bmaxX,p.x);bmaxY=Math.max(bmaxY,p.y);}
  const epsilon=1e-9;
  if(amaxX < bminX-epsilon || bmaxX < aminX-epsilon || amaxY < bminY-epsilon || bmaxY < aminY-epsilon)return false;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    const a1=a[i],a2=a[(i+1)%a.length],b1=b[j],b2=b[(j+1)%b.length];
    if(Math.max(a1.x,a2.x)<Math.min(b1.x,b2.x)-epsilon || Math.max(b1.x,b2.x)<Math.min(a1.x,a2.x)-epsilon || Math.max(a1.y,a2.y)<Math.min(b1.y,b2.y)-epsilon || Math.max(b1.y,b2.y)<Math.min(a1.y,a2.y)-epsilon)continue;
    if(worldPolygonSegmentsIntersect(a1,a2,b1,b2))return true;
  }
  return worldPointInPolygon(a[0],b)||worldPointInPolygon(b[0],a);
}
function worldPointInPolygon(point, polygon) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const a=polygon[i],b=polygon[j];
    if(((a.y>point.y)!==(b.y>point.y))&&(point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y+1e-12)+a.x)) inside=!inside;
  }
  return inside;
}
function worldPolygonIsSimple(polygon){
  if(!Array.isArray(polygon)||polygon.length<3||Math.abs(worldPolygonArea(polygon))<1e-7)return false;
  for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];if(Math.hypot(a.x-b.x,a.y-b.y)<1e-7)return false;}
  for(let i=0;i<polygon.length;i++)for(let j=i+1;j<polygon.length;j++){if((i+1)%polygon.length===j||(j+1)%polygon.length===i)continue;if(worldPolygonSegmentsIntersect(polygon[i],polygon[(i+1)%polygon.length],polygon[j],polygon[(j+1)%polygon.length]))return false;}
  return true;
}
function worldPolygonContainedBy(polygon,boundary){
  if(!Array.isArray(boundary)||boundary.length<3)return true;
  if(!worldPolygonIsSimple(polygon)||!worldPolygonIsSimple(boundary))return false;
  for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];for(let step=0;step<=8;step++){const t=step/8,point={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};if(!worldPointInPolygon(point,boundary))return false;}}
  return true;
}
function worldPointOnPolygonBoundary(point,polygon){
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],cross=(b.x-a.x)*(point.y-a.y)-(b.y-a.y)*(point.x-a.x);
    if(Math.abs(cross)<=1e-9&&point.x>=Math.min(a.x,b.x)-1e-9&&point.x<=Math.max(a.x,b.x)+1e-9&&point.y>=Math.min(a.y,b.y)-1e-9&&point.y<=Math.max(a.y,b.y)+1e-9)return true;
  }
  return false;
}
function worldPolygonInteriorsOverlap(a,b){
  if(!Array.isArray(a)||!Array.isArray(b)||a.length<3||b.length<3)return false;
  let aminX=Infinity,aminY=Infinity,amaxX=-Infinity,amaxY=-Infinity,bminX=Infinity,bminY=Infinity,bmaxX=-Infinity,bmaxY=-Infinity;
  for(const p of a){aminX=Math.min(aminX,p.x);aminY=Math.min(aminY,p.y);amaxX=Math.max(amaxX,p.x);amaxY=Math.max(amaxY,p.y);}
  for(const p of b){bminX=Math.min(bminX,p.x);bminY=Math.min(bminY,p.y);bmaxX=Math.max(bmaxX,p.x);bmaxY=Math.max(bmaxY,p.y);}
  if(amaxX<=bminX+1e-9||bmaxX<=aminX+1e-9||amaxY<=bminY+1e-9||bmaxY<=aminY+1e-9){
    // Bounding boxes may share an edge; that is an allowed common border.
    if(amaxX<bminX-1e-9||bmaxX<aminX-1e-9||amaxY<bminY-1e-9||bmaxY<aminY-1e-9)return false;
  }
  const orient=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    const a1=a[i],a2=a[(i+1)%a.length],b1=b[j],b2=b[(j+1)%b.length];
    const o1=orient(a1,a2,b1),o2=orient(a1,a2,b2),o3=orient(b1,b2,a1),o4=orient(b1,b2,a2);
    if(((o1>1e-9&&o2< -1e-9)||(o1< -1e-9&&o2>1e-9))&&((o3>1e-9&&o4< -1e-9)||(o3< -1e-9&&o4>1e-9)))return true;
  }
  const strictlyInside=(point,polygon)=>!worldPointOnPolygonBoundary(point,polygon)&&worldPointInPolygon(point,polygon);
  if(a.some(point=>strictlyInside(point,b))||b.some(point=>strictlyInside(point,a)))return true;
  const centroid=polygon=>({x:polygon.reduce((sum,p)=>sum+p.x,0)/polygon.length,y:polygon.reduce((sum,p)=>sum+p.y,0)/polygon.length});
  const ca=centroid(a),cb=centroid(b);
  if(strictlyInside(ca,b)||strictlyInside(cb,a))return true;
  const sameBoundary=Math.abs(Math.abs(worldPolygonArea(a))-Math.abs(worldPolygonArea(b)))<=1e-8&&a.every(p=>worldPointOnPolygonBoundary(p,b))&&b.every(p=>worldPointOnPolygonBoundary(p,a));
  return sameBoundary;
}
function worldFindOverlappingTerritory(polygon,regions,excludeId=''){
  for(const region of regions||[]){
    if(excludeId&&String(region.id)===String(excludeId))continue;
    let existing=[];try{existing=JSON.parse(region.polygon_json||'[]');}catch{}
    if(existing.length>=3&&worldPolygonIsSimple(existing)&&worldPolygonInteriorsOverlap(polygon,existing))return region;
  }
  return null;
}
function worldClipHalfPlane(poly,nx,ny,c) {
  if(!poly.length)return [];
  const out=[];
  for(let i=0;i<poly.length;i++) {
    const a=poly[i],b=poly[(i+1)%poly.length];
    const da=nx*a.x+ny*a.y-c, db=nx*b.x+ny*b.y-c;
    const ina=da<=1e-9, inb=db<=1e-9;
    if(ina)out.push(a);
    if(ina!==inb) { const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}); }
  }
  return out;
}
function worldClipConvex(subject, clip) {
  let out=subject;
  const orientation=worldPolygonArea(clip)>=0?1:-1;
  for(let i=0;i<clip.length&&out.length;i++) {
    const a=clip[i],b=clip[(i+1)%clip.length],dx=b.x-a.x,dy=b.y-a.y;
    // Interior is left of each edge for counter-clockwise polygons.
    const nx=orientation*dy,ny=orientation*-dx,c=nx*a.x+ny*a.y;
    out=worldClipHalfPlane(out,nx,ny,c);
  }
  return out;
}
function worldFanTriangulate(boundary,center){
  // Ear clipping: triangula polígonos côncavos sem criar triângulos que atravessem baías.
  if(!Array.isArray(boundary)||boundary.length<3)return[];
  const orientation=worldPolygonArea(boundary)>=0?1:-1,indices=boundary.map((_,i)=>i),triangles=[];let guard=0;
  const inTriangle=(p,a,b,c)=>{const cross=(u,v,w)=>(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x),a1=cross(a,b,p)*orientation,b1=cross(b,c,p)*orientation,c1=cross(c,a,p)*orientation;return a1>=-1e-10&&b1>=-1e-10&&c1>=-1e-10;};
  while(indices.length>3&&guard++<boundary.length*boundary.length){let clipped=false;for(let k=0;k<indices.length;k++){const ia=indices[(k+indices.length-1)%indices.length],ib=indices[k],ic=indices[(k+1)%indices.length],a=boundary[ia],b=boundary[ib],c=boundary[ic],cross=((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x))*orientation;if(cross<=1e-10)continue;let contains=false;for(const id of indices){if(id===ia||id===ib||id===ic)continue;if(inTriangle(boundary[id],a,b,c)){contains=true;break;}}if(contains)continue;let triangle=[{x:a.x,y:a.y},{x:b.x,y:b.y},{x:c.x,y:c.y}];if(worldPolygonArea(triangle)<0)triangle=[triangle[0],triangle[2],triangle[1]];triangles.push(triangle);indices.splice(k,1);clipped=true;break;}if(!clipped)break;}
  if(indices.length===3){const triangle=indices.map(i=>({x:boundary[i].x,y:boundary[i].y}));if(Math.abs(worldPolygonArea(triangle))>1e-10){if(worldPolygonArea(triangle)<0)triangle.reverse();triangles.push(triangle);}}
  if(triangles.length>=boundary.length-3)return triangles;
  // Fallback apenas para geometrias degeneradas; o caminho normal usa triangulação côncava.
  const fallback=[];for(let i=0;i<boundary.length;i++){const t=[{x:center.x,y:center.y},{x:boundary[i].x,y:boundary[i].y},{x:boundary[(i+1)%boundary.length].x,y:boundary[(i+1)%boundary.length].y}];if(Math.abs(worldPolygonArea(t))<1e-10)continue;if(worldPolygonArea(t)<0)t.reverse();fallback.push(t);}return fallback.length?fallback:triangles;
}
function worldMergePolygonFragments(fragments){
  const edges=new Map(),outgoing=new Map(),pointKey=p=>`${Math.round(p.x*1e8)},${Math.round(p.y*1e8)}`;
  const add=(edge)=>{edges.set(edge.key,edge);if(!outgoing.has(edge.startKey))outgoing.set(edge.startKey,new Set());outgoing.get(edge.startKey).add(edge.key);};
  const remove=(key)=>{const edge=edges.get(key);if(!edge)return;edges.delete(key);const set=outgoing.get(edge.startKey);set?.delete(key);if(set&&!set.size)outgoing.delete(edge.startKey);};
  for(const polygon of fragments){if(polygon.length<3)continue;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],startKey=pointKey(a),endKey=pointKey(b);if(startKey===endKey)continue;const key=`${startKey}>${endKey}`,reverse=`${endKey}>${startKey}`;if(edges.has(reverse))remove(reverse);else if(!edges.has(key))add({key,startKey,endKey,a:{x:a.x,y:a.y},b:{x:b.x,y:b.y}});}}
  const loops=[];let safety=0;
  while(edges.size&&safety++<12000){const first=edges.values().next().value;remove(first.key);const startKey=first.startKey,loop=[first.a];let current=first.b,currentKey=first.endKey,closed=false,steps=0;
    while(steps++<12000){if(currentKey===startKey){closed=true;break;}loop.push(current);const choices=[...(outgoing.get(currentKey)||[])];if(!choices.length)break;let nextKey=choices[0];if(choices.length>1){const prev=loop.length>1?loop[loop.length-2]:first.a,vin={x:current.x-prev.x,y:current.y-prev.y};let best=-Infinity;for(const candidate of choices){const edge=edges.get(candidate);if(!edge)continue;const vout={x:edge.b.x-edge.a.x,y:edge.b.y-edge.a.y};const score=Math.atan2(vin.x*vout.y-vin.y*vout.x,vin.x*vout.x+vin.y*vout.y);if(score>best){best=score;nextKey=candidate;}}}const next=edges.get(nextKey);if(!next)break;remove(nextKey);current=next.b;currentKey=next.endKey;}
    if(closed&&loop.length>=3){const area=Math.abs(worldPolygonArea(loop));if(area>1e-8)loops.push({polygon:loop,area});}}
  loops.sort((a,b)=>b.area-a.area);return loops[0]?.polygon||[];
}
function worldVoronoiRegions(rng, boundary, count, colors, nameMaker, centerHint=null) {
  // Células Voronoi são intersectadas com uma triangulação em leque da costa
  // orgânica. Isso preserva enseadas/penínsulas sem criar pontes sobre o mar.
  if(!Array.isArray(boundary)||boundary.length<3)return [];
  const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const center=centerHint&&worldPointInPolygon(centerHint,boundary)?centerHint:{x:boundary.reduce((n,p)=>n+p.x/boundary.length,0),y:boundary.reduce((n,p)=>n+p.y/boundary.length,0)};
  const triangles=worldFanTriangulate(boundary,center);
  if(!triangles.length)return [];
  const points=[];let tries=0;
  const minDistance=Math.max(.012,Math.min(.055,.18/Math.sqrt(Math.max(1,count))));
  while(points.length<count&&tries<12000){
    tries++;
    const point={x:minX+.025*(maxX-minX)+rng()*.95*(maxX-minX),y:minY+.025*(maxY-minY)+rng()*.95*(maxY-minY)};
    if(worldPointInPolygon(point,boundary)&&points.every(p=>Math.hypot(p.x-point.x,p.y-point.y)>minDistance))points.push(point);
  }
  if(points.length<count){
    for(let row=0;row<40&&points.length<count;row++)for(let col=0;col<40&&points.length<count;col++){
      const point={x:minX+(col+.5)/40*(maxX-minX),y:minY+(row+.5)/40*(maxY-minY)};
      if(worldPointInPolygon(point,boundary)&&points.every(p=>Math.hypot(p.x-point.x,p.y-point.y)>minDistance*.55))points.push(point);
    }
  }
  const actualCount=Math.min(count,points.length),regions=[];
  for(let i=0;i<actualCount;i++){
    const site=points[i];let cell=[{x:minX,y:minY},{x:maxX,y:minY},{x:maxX,y:maxY},{x:minX,y:maxY}];
    for(let j=0;j<actualCount&&cell.length;j++)if(i!==j){const other=points[j],nx=other.x-site.x,ny=other.y-site.y,c=(other.x*other.x+other.y*other.y-site.x*site.x-site.y*site.y)/2;cell=worldClipHalfPlane(cell,nx,ny,c);}
    if(cell.length<3)continue;
    const fragments=triangles.map(triangle=>worldClipConvex(triangle,cell)).filter(poly=>poly.length>=3&&Math.abs(worldPolygonArea(poly))>1e-9);
    const polygon=worldMergePolygonFragments(fragments);
    if(polygon.length>=3&&Math.abs(worldPolygonArea(polygon))>1e-7)regions.push({name:nameMaker(i),polygon,color:colors[i%colors.length],center:{x:site.x,y:site.y}});
  }
  return regions;
}
// Hylex World v2 — biblioteca de biomas e geração determinística de mosaicos ecológicos.
const WORLD_BIOME_PRESETS = [
  {id:'tropical-forest',family:'natural',label:'Floresta tropical',color:'#287451',climate:'Quente e úmido',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:8,dangerLevel:2,fertility:92,traits:['biodiversidade elevada','chuvas frequentes'],flora:['árvores de copa densa','cipós','frutas sazonais'],fauna:['aves','felinos','pequenos herbívoros'],resources:['madeira','frutas','ervas'],description:'Floresta quente, úmida e de grande biodiversidade.',hint:'A vegetação forma um dossel denso e o ar permanece úmido.',masterNotes:'Bioma tropical de alta produtividade ecológica.'},
  {id:'temperate-forest',family:'natural',label:'Floresta temperada',color:'#4f8057',climate:'Temperado e sazonal',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:5,dangerLevel:2,fertility:78,traits:['estações definidas','bosques mistos'],flora:['árvores caducifólias','arbustos','fungos'],fauna:['cervos','raposas','aves florestais'],resources:['madeira','ervas','caça'],description:'Bosques de clima sazonal e vegetação diversificada.',hint:'As árvores apresentam mudanças claras ao longo das estações.',masterNotes:'Floresta temperada com recursos renováveis e fauna sazonal.'},
  {id:'boreal-taiga',family:'natural',label:'Taiga boreal',color:'#47766f',climate:'Frio continental',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:6,dangerLevel:3,fertility:52,traits:['invernos longos','florestas de coníferas'],flora:['pinheiros','musgos','líquens'],fauna:['lobos','alces','corujas'],resources:['resinas','madeira','peles'],description:'Floresta fria de coníferas e longos invernos.',hint:'Coníferas dominam a paisagem e o solo permanece frio.',masterNotes:'Taiga com estação de crescimento curta.'},
  {id:'grassland',family:'natural',label:'Pradaria',color:'#8b9b55',climate:'Temperado e semiárido',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:3,dangerLevel:1,fertility:68,traits:['campos abertos','visibilidade ampla'],flora:['gramíneas','flores baixas','ervas resistentes'],fauna:['rebanhos','roedores','aves de rapina'],resources:['pastagens','grãos','ervas'],description:'Campos abertos de gramíneas e vegetação baixa.',hint:'A paisagem aberta permite observar grandes distâncias.',masterNotes:'Pradaria adequada a pastoreio e rotas terrestres.'},
  {id:'savanna',family:'natural',label:'Savana',color:'#ad9652',climate:'Quente com estação seca',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:4,dangerLevel:2,fertility:58,traits:['estação seca marcada','árvores espaçadas'],flora:['gramíneas altas','acácias','arbustos espinhosos'],fauna:['grandes herbívoros','predadores','aves corredoras'],resources:['madeira dura','fibras','caça'],description:'Planícies quentes com gramíneas altas e árvores espaçadas.',hint:'Árvores isoladas surgem entre extensos campos dourados.',masterNotes:'Savana sazonal com migração de grandes animais.'},
  {id:'arid-desert',family:'natural',label:'Deserto árido',color:'#c19a5d',climate:'Muito seco',ecologyScale:'normal',vegetationScale:'pequena',faunaScale:'normal',magicIntensity:5,dangerLevel:3,fertility:18,traits:['escassez de água','grandes amplitudes térmicas'],flora:['suculentas','arbustos xerófitos','raízes profundas'],fauna:['répteis','insetos','pequenos mamíferos'],resources:['cristais','minerais','resinas'],description:'Território árido com água escassa e vegetação resistente.',hint:'A vegetação é rara e se concentra perto de fontes de água.',masterNotes:'Deserto com pontos de água estratégicos e recursos minerais.'},
  {id:'wetlands',family:'natural',label:'Terras alagadas',color:'#3d8379',climate:'Úmido e alagadiço',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:10,dangerLevel:3,fertility:88,traits:['alagamentos sazonais','solo encharcado'],flora:['juncos','lírios aquáticos','raízes expostas'],fauna:['anfíbios','aves aquáticas','répteis'],resources:['plantas medicinais','peixes','fibras'],description:'Brejos e várzeas ricos em água e vida.',hint:'Canais rasos e vegetação aquática cortam o terreno.',masterNotes:'Área úmida com rotas dependentes da estação.'},
  {id:'alpine-mountains',family:'natural',label:'Montanhas alpinas',color:'#788798',climate:'Frio de altitude',ecologyScale:'normal',vegetationScale:'pequena',faunaScale:'normal',magicIntensity:7,dangerLevel:3,fertility:35,traits:['altitude elevada','encostas íngremes'],flora:['gramíneas alpinas','líquens','arbustos resistentes'],fauna:['cabras montesas','aves de altitude','felinos'],resources:['minérios','pedras raras','ervas'],description:'Cordilheiras de encostas íngremes e clima de altitude.',hint:'Picos e paredões dominam o horizonte.',masterNotes:'Terreno acidentado; deslocamento e clima são fatores relevantes.'},
  {id:'tundra',family:'natural',label:'Tundra',color:'#9aafa5',climate:'Polar e ventoso',ecologyScale:'normal',vegetationScale:'pequena',faunaScale:'normal',magicIntensity:8,dangerLevel:3,fertility:24,traits:['permafrost','ventos intensos'],flora:['musgos','líquens','flores rasteiras'],fauna:['raposas árticas','rebanhos migratórios','aves sazonais'],resources:['minerais','peles','ervas resistentes'],description:'Planícies frias com vegetação rasteira e ventos fortes.',hint:'O solo é frio e a vegetação cresce rente à superfície.',masterNotes:'Tundra com baixa produtividade vegetal e fauna adaptada.'},
  {id:'coastal-biome',family:'natural',label:'Litoral biodiverso',color:'#4a9299',climate:'Marítimo',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:6,dangerLevel:2,fertility:64,traits:['influência oceânica','marés'],flora:['vegetação costeira','algas','arbustos salinos'],fauna:['aves marinhas','peixes','crustáceos'],resources:['sal','pesca','pérolas'],description:'Faixa costeira influenciada pelas marés e pelo oceano.',hint:'A paisagem muda conforme o movimento das marés.',masterNotes:'Litoral com recursos marinhos e áreas sujeitas a tempestades.'},
  {id:'volcanic-caldera',family:'extreme',label:'Caldeira vulcânica',color:'#a94f37',climate:'Térmico e instável',ecologyScale:'normal',vegetationScale:'pequena',faunaScale:'normal',magicIntensity:42,dangerLevel:5,fertility:46,traits:['atividade geotérmica','gases e cinzas'],flora:['líquens térmicos','samambaias resistentes','fungos minerais'],fauna:['criaturas resistentes ao calor','insetos minerais'],resources:['enxofre','obsidiana','metais'],description:'Território vulcânico de calor intenso e atividade geotérmica.',hint:'Fumaça, calor e brilho avermelhado indicam atividade subterrânea.',masterNotes:'Risco de erupções e gases; solo pode ser fértil após estabilização.'},
  {id:'glacial-fields',family:'extreme',label:'Campos glaciais',color:'#81afc5',climate:'Glacial',ecologyScale:'normal',vegetationScale:'mínima',faunaScale:'normal',magicIntensity:22,dangerLevel:4,fertility:12,traits:['gelo permanente','fendas glaciais'],flora:['algas de gelo','líquens','musgos raros'],fauna:['fauna polar','predadores de neve'],resources:['gelo antigo','cristais','minerais'],description:'Extensão de gelo antigo, fendas e temperaturas extremas.',hint:'O gelo apresenta camadas antigas e profundas fissuras.',masterNotes:'Ambiente de sobrevivência difícil e mobilidade limitada.'},
  {id:'colossal-grove',family:'fantastic',label:'Bosque colossal',color:'#2f7650',climate:'Úmido e fértil',ecologyScale:'colossal',vegetationScale:'titânica',faunaScale:'gigantesca',magicIntensity:28,dangerLevel:3,fertility:100,traits:['flora gigantesca','frutos de escala colossal','microclimas sob as copas'],flora:['árvores do tamanho de montanhas','flores maiores que edifícios','frutos capazes de alimentar comunidades'],fauna:['insetos do tamanho de animais','herbívoros colossais','aves gigantes'],resources:['frutos abundantes','seiva rara','madeira colossal'],description:'Floresta de proporções extraordinárias, com árvores e flores gigantescas.',hint:'A vegetação cresce em escala muito superior à de florestas comuns.',masterNotes:'Escala ecológica colossal. A abundância de alimento não implica segurança: a fauna também pode ser gigantesca.'},
  {id:'giant-homeland',family:'habitat',label:'Terras dos Gigantes',color:'#657d48',climate:'Variável',ecologyScale:'titânica',vegetationScale:'gigantesca',faunaScale:'gigantesca',magicIntensity:18,dangerLevel:4,fertility:72,traits:['paisagem em escala titânica','vestígios de ocupação gigante'],flora:['árvores antigas enormes','gramíneas altas como torres'],fauna:['megafauna','criaturas territoriais'],resources:['madeira colossal','pedras monumentais','caça'],description:'Território cujas formas naturais e vestígios indicam uma escala gigantesca.',hint:'Marcas e estruturas sugerem habitantes de proporções incomuns.',masterNotes:'Habitat de escala titânica. A presença e organização dos gigantes ainda devem ser definida na etapa de civilizações.'},
  {id:'miniature-garden',family:'fantastic',label:'Jardim microscópico',color:'#8caa75',climate:'Microclima estável',ecologyScale:'microscópica',vegetationScale:'minúscula',faunaScale:'minúscula',magicIntensity:36,dangerLevel:2,fertility:95,traits:['escala ecológica diminuta','microclima próprio'],flora:['flores minúsculas','musgos cristalinos','árvores em miniatura'],fauna:['insetos minúsculos','pequenos espíritos','microfauna'],resources:['pólen raro','néctar','sementes incomuns'],description:'Uma área diminuta cuja ecologia possui escala muito menor que o ambiente ao redor.',hint:'Detalhes quase invisíveis parecem formar um ecossistema próprio.',masterNotes:'Bioma microscópico. Seu tamanho aparente no atlas pode exigir aproximação extrema.'},
  {id:'floating-isles',family:'fantastic',label:'Ilhas flutuantes',color:'#6f91ae',climate:'Aéreo e variável',ecologyScale:'grande',vegetationScale:'grande',faunaScale:'grande',magicIntensity:78,dangerLevel:4,fertility:61,traits:['ilhas suspensas','correntes de ar anômalas'],flora:['árvores de raízes suspensas','trepadeiras aéreas'],fauna:['aves planadoras','criaturas voadoras'],resources:['cristais de levitação','madeira leve'],description:'Formações de terra suspensas acima do terreno ou do oceano.',hint:'Sombras e fragmentos de rocha parecem flutuar no céu.',masterNotes:'Anomalia de sustentação; rotas de acesso precisam ser avaliadas.'},
  {id:'crystal-fields',family:'fantastic',label:'Campos de cristal',color:'#8c78b3',climate:'Mineral e seco',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:64,dangerLevel:3,fertility:31,traits:['cristalização natural','refração luminosa'],flora:['cristais vegetais','fungos vítreos'],fauna:['insetos de carapaça cristalina','predadores sensíveis à luz'],resources:['cristais arcanos','gemas','pó mineral'],description:'Campos de formações cristalinas que refletem a luz em múltiplas direções.',hint:'Reflexos coloridos surgem mesmo quando não há fontes de luz aparentes.',masterNotes:'Cristais podem ter propriedades mágicas variáveis.'},
  {id:'enchanted-forest',family:'mystical',label:'Floresta encantada',color:'#397c72',climate:'Mágico e úmido',ecologyScale:'normal',vegetationScale:'variável',faunaScale:'variável',magicIntensity:82,dangerLevel:3,fertility:84,traits:['flora reativa','luzes errantes','magia ambiental'],flora:['árvores luminosas','flores que reagem a emoções','raízes móveis'],fauna:['espíritos da mata','animais feéricos','guardiões naturais'],resources:['seiva encantada','ervas arcanas','pólen mágico'],description:'Floresta marcada por fenômenos mágicos visíveis na vegetação e na atmosfera.',hint:'Luzes naturais e plantas reativas aparecem entre as árvores.',masterNotes:'A floresta pode responder à presença de visitantes; comportamento específico depende da entidade ou força local.'},
  {id:'spirit-marsh',family:'mystical',label:'Brejo espiritual',color:'#527d87',climate:'Nebuloso',ecologyScale:'normal',vegetationScale:'normal',faunaScale:'normal',magicIntensity:88,dangerLevel:4,fertility:58,traits:['névoa persistente','ecos espirituais'],flora:['lírios fantasmagóricos','raízes azuladas','musgos luminescentes'],fauna:['espíritos errantes','anfíbios arcanos'],resources:['orvalho espectral','ervas espirituais'],description:'Brejo coberto por névoas e manifestações espirituais.',hint:'Vozes distantes e luzes suaves aparecem entre a névoa.',masterNotes:'Fenômenos espirituais frequentes; não presumir hostilidade de todas as manifestações.'},
  {id:'arcane-wastes',family:'mystical',label:'Ermos arcanos',color:'#7b5ca6',climate:'Instável',ecologyScale:'normal',vegetationScale:'baixa',faunaScale:'variável',magicIntensity:96,dangerLevel:5,fertility:20,traits:['fluxos mágicos instáveis','anomalias de energia'],flora:['ervas arcanas','cristais vivos'],fauna:['elementais','criaturas mutáveis'],resources:['essência arcana','fragmentos mágicos'],description:'Território onde a energia mágica altera o ambiente de maneira intensa.',hint:'O ar parece distorcer objetos e produzir fenômenos incomuns.',masterNotes:'Alta instabilidade arcana. Efeitos concretos e regras locais devem ser definidos pelos Mestres.'},
  {id:'temporal-rift',family:'anomalous',label:'Fenda temporal',color:'#6b6bab',climate:'Temporal anômalo',ecologyScale:'variável',vegetationScale:'variável',faunaScale:'variável',magicIntensity:100,dangerLevel:5,fertility:30,traits:['tempo irregular','ecos de outros períodos'],flora:['vegetação em estágios simultâneos','flores fora de estação'],fauna:['espécies deslocadas','ecos temporais'],resources:['fragmentos temporais','materiais anacrônicos'],description:'Área marcada por sinais de distorção temporal.',hint:'Ciclos naturais parecem ocorrer fora de ordem.',masterNotes:'Anomalia temporal. O sistema registra o fenômeno, mas não altera o relógio do RPG automaticamente.'},
  {id:'gravity-anomaly',family:'anomalous',label:'Zona de gravidade anômala',color:'#587ca7',climate:'Variável',ecologyScale:'normal',vegetationScale:'variável',faunaScale:'variável',magicIntensity:91,dangerLevel:5,fertility:42,traits:['gravidade irregular','objetos suspensos'],flora:['raízes aéreas','plantas aderentes a rochas'],fauna:['criaturas planadoras','organismos aderentes'],resources:['minerais leves','núcleos de gravidade'],description:'Região onde a gravidade se comporta de maneira irregular.',hint:'Pedras e fragmentos parecem pesar menos ou permanecer suspensos.',masterNotes:'Anomalia física; deslocamento e quedas precisam de regras específicas na etapa de exploração.'},
  {id:'phoenix-sanctuary',family:'legendary',label:'Santuário da Fênix',color:'#c46b38',climate:'Térmico e ígneo',ecologyScale:'normal',vegetationScale:'resistente ao fogo',faunaScale:'lendária',magicIntensity:100,dangerLevel:5,fertility:67,traits:['presença lendária','calor extremo','renascimento ígneo'],flora:['flores de cinza','árvores resistentes ao fogo'],fauna:['aves ígneas','criaturas atraídas por calor'],resources:['cinzas especiais','essência ígnea'],description:'Território de atividade ígnea extraordinária e sinais de uma criatura lendária.',hint:'O calor e as marcas de fogo indicam uma área de perigo extremo.',masterNotes:'Possível território de Fênix. Personalidade, ciclo de reprodução, ninho, ovo e comportamento do chefe serão detalhados na etapa de criaturas.' ,visibility:'hinted'},
  {id:'colossal-fungal-forest',family:'fantastic',label:'Floresta fúngica colossal',color:'#92739a',climate:'Úmido e subterrâneo',ecologyScale:'colossal',vegetationScale:'colossal',faunaScale:'grande',magicIntensity:45,dangerLevel:4,fertility:99,traits:['fungos gigantes','redes miceliais extensas'],flora:['cogumelos do tamanho de torres','redes miceliais','esporos luminosos'],fauna:['insetos gigantes','criaturas subterrâneas'],resources:['esporos raros','compostos medicinais','micélio arcano'],description:'Ecossistema de fungos gigantes e redes subterrâneas de grande extensão.',hint:'Estruturas semelhantes a cogumelos se erguem acima da vegetação.',masterNotes:'Ecossistema fúngico de escala colossal; esporos podem ser recurso ou risco.'},
  {id:'abyssal-chasm',family:'extreme',label:'Fossa abissal',color:'#315e80',climate:'Abissal',ecologyScale:'gigantesca',vegetationScale:'escassa',faunaScale:'gigantesca',magicIntensity:34,dangerLevel:5,fertility:44,traits:['pressão extrema','escuridão profunda'],flora:['algas abissais','colônias bioluminescentes'],fauna:['criaturas de profundidade','predadores abissais'],resources:['minerais profundos','pérolas raras','organismos bioluminescentes'],description:'Região de profundidade extrema e condições ambientais severas.',hint:'A água escurece rapidamente e sinais de vida surgem nas profundezas.',masterNotes:'Bioma abissal. Pressão e acesso precisam ser considerados em cenas futuras.'},
  {id:'subterranean-runic-domain',family:'habitat',label:'Domínio rúnico subterrâneo',color:'#70618c',climate:'Subterrâneo estável',ecologyScale:'normal',vegetationScale:'variável',faunaScale:'normal',magicIntensity:76,dangerLevel:3,fertility:54,traits:['cavernas habitáveis','runas de transporte','acessos disfarçados'],flora:['fungos cavernícolas','raízes profundas','jardins minerais'],fauna:['fauna cavernícola','criaturas domesticadas'],resources:['minérios','cristais rúnicos','fungos'],description:'Não há descrição pública confirmada para este local.',hint:'Pequenas irregularidades no terreno podem indicar estruturas escondidas.',masterNotes:'Camada subterrânea oculta pré-configurada. Não cria automaticamente uma civilização: habitantes, cidade, disfarce superficial e rede de runas serão instanciados na etapa de civilizações.',visibility:'secret'}
];
const WORLD_BIOME_PRESET_MAP = new Map(WORLD_BIOME_PRESETS.map(p=>[p.id,p]));
function worldBiomeCells(rng,boundary,count) {
  if(!Array.isArray(boundary)||boundary.length<3)return [];
  if(count<=1)return [boundary.map(p=>({x:p.x,y:p.y}))];
  const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const sites=[];let attempts=0;
  while(sites.length<count&&attempts<6000){attempts++;const p={x:minX+rng()*(maxX-minX),y:minY+rng()*(maxY-minY)};if(worldPointInPolygon(p,boundary)&&sites.every(s=>Math.hypot((s.x-p.x)/(maxX-minX||1),(s.y-p.y)/(maxY-minY||1))>.2))sites.push(p);}
  if(sites.length<2)return [boundary.map(p=>({x:p.x,y:p.y}))];
  return sites.map((point,i)=>{let poly=boundary.map(p=>({x:p.x,y:p.y}));for(let j=0;j<sites.length&&poly.length;j++)if(i!==j){const other=sites[j],nx=other.x-point.x,ny=other.y-point.y,c=(other.x*other.x+other.y*other.y-point.x*point.x-point.y*point.y)/2;poly=worldClipHalfPlane(poly,nx,ny,c);}return poly;}).filter(poly=>poly.length>=3&&Math.abs(worldPolygonArea(poly))>1e-7);
}
function worldPickBiomePreset(rng,centerY,mix='varied') {
  const specialChance={natural:.03,varied:.23,fantastic:.43}[mix]??.23;
  if(mix!=='natural'&&rng()<.015)return WORLD_BIOME_PRESET_MAP.get('subterranean-runic-domain');
  if(mix!=='natural'&&rng()<specialChance){
    const special=WORLD_BIOME_PRESETS.filter(p=>p.family!=='natural'&&p.id!=='subterranean-runic-domain');
    return special[Math.floor(rng()*special.length)];
  }
  let pool;
  if(centerY<.18||centerY>.82)pool=['tundra','glacial-fields','boreal-taiga','alpine-mountains'];
  else if(centerY<.34||centerY>.66)pool=['boreal-taiga','temperate-forest','grassland','arid-desert','alpine-mountains','savanna'];
  else pool=['tropical-forest','wetlands','temperate-forest','savanna','grassland','coastal-biome','arid-desert'];
  if(rng()<.12)pool=['volcanic-caldera','glacial-fields','alpine-mountains','wetlands'];
  const id=pool[Math.floor(rng()*pool.length)];
  return WORLD_BIOME_PRESET_MAP.get(id)||WORLD_BIOME_PRESETS[0];
}
function worldGenerateBiomePatches(seed,boundary,regionName,density='standard',mix='varied',level='regional',physical=null) {
  const rng=worldSeedRandom(worldModuleSeed(seed,'biomes',`${regionName}:${level}:patches`));
  const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),centerY=(Math.min(...ys)+Math.max(...ys))/2;
  const requested=level==='macro'?1:(density==='compact'?2:density==='vast'?3+(rng()<.4?1:0):2+(rng()<.55?1:0));
  const cells=worldBiomeCells(rng,boundary,requested);
  return cells.map((polygon,index)=>{
    const center=polygon.reduce((a,p)=>a+p.y,0)/polygon.length;
    const climate=worldClimateMetricsForPolygon(`${seed}:${regionName}:${index}`,polygon,physical);
    const preset=climate.sample_count?worldClimateBiomePreset(rng,climate,mix,center):worldPickBiomePreset(rng,center,mix);
    const visibility=preset.visibility||'public';
    const suffix=regionName?` de ${regionName}`:'';
    return {name:`${preset.label}${suffix}`,family:preset.family,subtype:preset.id,climate:climate.sample_count?`${climate.climate_class} · ${climate.climate_label}`:preset.climate,climate_class:climate.climate_class,mean_temperature:climate.mean_temperature,annual_precipitation:climate.annual_precipitation,moisture_index:climate.moisture_index,altitude_index:climate.altitude_index,slope_index:climate.slope_index,seasonal_variability:climate.seasonal_variability,transition_index:climate.transition_index,ecology_scale:preset.ecologyScale,vegetation_scale:preset.vegetationScale,fauna_scale:preset.faunaScale,magic_intensity:preset.magicIntensity,danger_level:preset.dangerLevel,fertility:preset.fertility,visibility,color:preset.color,polygon,traits:preset.traits,flora:preset.flora,fauna:preset.fauna,resources:preset.resources,player_description:preset.description,discovery_hint:preset.hint,master_notes:preset.masterNotes,is_primary:index===0?1:0};
  });
}
function worldBiomePresetForInput(subtype){return WORLD_BIOME_PRESET_MAP.get(safeText(subtype,80))||WORLD_BIOME_PRESET_MAP.get('temperate-forest');}

// HYLEX WORLD ENGINE v7 — geração planetária com placas, elevação e drenagem determinísticas.
function worldV8HashText(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}

const WORLD_SEED_MODULES = Object.freeze({
  geology: [],
  hydrology: ['geology', 'climate'],
  climate: ['geology'],
  continents: ['geology'],
  territories: ['continents'],
  geographic_regions: ['territories'],
  biomes: ['climate', 'geology'],
  settlements: ['territories', 'climate', 'biomes'],
  peoples: ['territories', 'biomes'],
  civilizations: ['territories'],
  ecology: ['biomes', 'climate'],
  cultures: ['civilizations', 'peoples'],
  discoveries: ['civilizations', 'ecology'],
  special_regions: ['continents', 'biomes', 'climate', 'peoples', 'cultures']
});
let WORLD_MODULE_SEED_REVISIONS = Object.create(null);
function worldNormalizeModuleSeedRevisions(value={}) {
  const revisions = Object.create(null);
  if(!value||typeof value!=='object'||Array.isArray(value))return revisions;
  for(const key of Object.keys(WORLD_SEED_MODULES)){
    const revision=Number(value[key]||0);
    if(Number.isInteger(revision)&&revision>=0&&revision<=9999&&revision>0)revisions[key]=revision;
  }
  return revisions;
}
function worldWithModuleSeedRevisions(revisions,callback){
  const previous=WORLD_MODULE_SEED_REVISIONS;
  WORLD_MODULE_SEED_REVISIONS=worldNormalizeModuleSeedRevisions(revisions);
  try{return callback();}finally{WORLD_MODULE_SEED_REVISIONS=previous;}
}
function worldModuleSeedRevisionsFromManifest(manifest={}){
  const revisions={};
  for(const [key,entry] of Object.entries(manifest||{})){const revision=Number(entry?.revision||0);if(Number.isInteger(revision)&&revision>0)revisions[key]=revision;}
  return worldNormalizeModuleSeedRevisions(revisions);
}
function worldModuleSeed(rootSeed, module, scope = 'world') {
  const key = String(module || '');
  if (!Object.prototype.hasOwnProperty.call(WORLD_SEED_MODULES, key)) throw new Error('Módulo de seed desconhecido.');
  const root = String(rootSeed || '').trim().slice(0, 80);
  if (!root) throw new Error('A seed principal é obrigatória.');
  const scoped = String(scope || 'world').trim().slice(0, 180) || 'world';
  const revision=Number(WORLD_MODULE_SEED_REVISIONS[key]||0);
  const token = 'HYLEX|module-seed|v1|' + root + '|' + key + '|' + scoped + (revision ? '|revision:' + revision : '');
  const first = worldV8HashText(token);
  const second = worldV8HashText(token + '|' + first + '|secondary');
  return ('HV1-' + first.toString(16).padStart(8, '0') + second.toString(16).padStart(8, '0')).toUpperCase();
}
function worldBuildModuleSeedManifest(rootSeed) {
  const root = String(rootSeed || '').trim().slice(0, 80);
  const modules = {};
  for (const [key, dependencies] of Object.entries(WORLD_SEED_MODULES)) {
    modules[key] = { seed: worldModuleSeed(root, key), revision:Number(WORLD_MODULE_SEED_REVISIONS[key]||0), dependencies: [...dependencies] };
  }
  return { version: 1, algorithm: 'fnv1a32x2-scoped-v1', root_seed: root, modules };
}
function worldV8Vector(rng){const z=rng()*2-1,a=rng()*Math.PI*2,r=Math.sqrt(Math.max(0,1-z*z));return{x:r*Math.cos(a),y:z,z:r*Math.sin(a)};}
function worldV8Dot(a,b){return a.x*b.x+a.y*b.y+a.z*b.z;}
function worldV8Normalize(v){const n=Math.hypot(v.x,v.y,v.z)||1;return{x:v.x/n,y:v.y/n,z:v.z/n};}
function worldV8BuildPlates(rng,count,geography,scale='planet'){
  const plates=Array.from({length:count},(_,i)=>{const center=worldV8Vector(rng),raw=worldV8Vector(rng),radial=worldV8Dot(raw,center),velocity=worldV8Normalize({x:raw.x-center.x*radial,y:raw.y-center.y*radial,z:raw.z-center.z*radial});return{id:i,center,velocity:{x:velocity.x*(.18+rng()*.5),y:velocity.y*(.18+rng()*.5),z:velocity.z*(.18+rng()*.5)},continental:false,continentGroup:-1};});
  const neighbors=plates.map((plate,i)=>plates.filter((_,j)=>j!==i).map(p=>({id:p.id,score:worldV8Dot(plate.center,p.center)})).sort((a,b)=>b.score-a.score).slice(0,5).map(v=>v.id));
  const groups=[];
  const grow=(start,amount,reserved=new Set())=>{const members=new Set([start]),queue=[start];while(queue.length&&members.size<amount){const current=queue.shift();for(const id of neighbors[current]){if(members.has(id)||reserved.has(id)||plates[id].continental)continue;members.add(id);queue.push(id);if(members.size>=amount)break;}}for(const id of members){plates[id].continental=true;plates[id].continentGroup=groups.length;}groups.push([...members]);};
  if(geography==='supercontinent')grow(Math.floor(rng()*count),Math.max(5,Math.round(count*.48)));
  else{
    const scaleOffset=scale==='large-planet'?1:scale==='small-planet'?-1:0,baseClusters=geography==='islands'?5:scale==='large-planet'?6:geography==='random'?5:4,clusters=Math.min(count-1,Math.max(2,baseClusters+scaleOffset)),ratio=geography==='islands'?.28:scale==='large-planet'?.54:.39,target=Math.min(count-1,Math.max(clusters,Math.round(count*ratio))),anchors=[];
    while(anchors.length<clusters){let choice=-1,bestSeparation=-Infinity;if(!anchors.length)choice=Math.floor(rng()*count);else for(const candidate of plates){if(anchors.includes(candidate.id))continue;const nearest=Math.max(...anchors.map(id=>worldV8Dot(candidate.center,plates[id].center))),separation=-nearest;if(separation>bestSeparation){bestSeparation=separation;choice=candidate.id;}}if(choice<0)break;anchors.push(choice);}
    const reserved=new Set(anchors),base=Math.floor(target/anchors.length),extra=target%anchors.length;anchors.forEach((anchor,index)=>grow(anchor,base+(index<extra?1:0),reserved));
  }
  return plates;
}
function worldV8Waves(rng){const waves=[];for(let octave=0;octave<4;octave++){const frequency=[2.3,5.1,11.7,25.4][octave],amp=[.105,.075,.045,.022][octave];for(let k=0;k<4;k++){const dir=worldV8Vector(rng);waves.push({x:dir.x*frequency,y:dir.y*frequency,z:dir.z*frequency,phase:rng()*Math.PI*2,amp:amp/2});}}return waves;}
function worldV8Noise(v,waves){let n=0;for(const w of waves)n+=Math.sin(v.x*w.x+v.y*w.y+v.z*w.z+w.phase)*w.amp;return n;}
function worldV8Heap(){const data=[];return{push(item){let i=data.length;data.push(item);while(i){const p=(i-1)>>1;if(data[p].value<=item.value)break;data[i]=data[p];i=p;}data[i]=item;},pop(){if(!data.length)return null;const root=data[0],last=data.pop();if(data.length){let i=0;while(true){let l=i*2+1,r=l+1;if(l>=data.length)break;let c=r<data.length&&data[r].value<data[l].value?r:l;if(data[c].value>=last.value)break;data[i]=data[c];i=c;}data[i]=last;}return root;},get length(){return data.length;}};}
function worldV8SmoothRing(points){if(points.length<8)return points;let out=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];out.push({x:a.x*.75+b.x*.25,y:a.y*.75+b.y*.25},{x:a.x*.25+b.x*.75,y:a.y*.25+b.y*.75});}return out;}
function worldV8ComponentPolygon(cells,mask,w,h){
  if(!Array.isArray(cells)||!cells.length||!mask||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)return[];
  const edges=[],key=(x,y)=>y*w+x;
  for(const index of cells){
    const x=index%w,y=Math.floor(index/w);
    if(y===0||!mask[index-w])edges.push({a:[x,y],b:[x+1,y]});
    if(x===w-1||!mask[index+1])edges.push({a:[x+1,y],b:[x+1,y+1]});
    if(y===h-1||!mask[index+w])edges.push({a:[x+1,y+1],b:[x,y+1]});
    if(x===0||!mask[index-1])edges.push({a:[x,y+1],b:[x,y]});
  }
  const outgoing=new Map();
  edges.forEach((edge,index)=>{const vertex=key(...edge.a);if(!outgoing.has(vertex))outgoing.set(vertex,[]);outgoing.get(vertex).push(index);});
  // Mantém a terra sempre à direita do percurso. Em vértices ambíguos
  // (contato diagonal), prioriza curva à direita, reta, curva à esquerda.
  const direction=edge=>edge.b[0]>edge.a[0]?0:edge.b[1]>edge.a[1]?1:edge.b[0]<edge.a[0]?2:3;
  const turnRank=turn=>turn===1?0:turn===0?1:turn===3?2:3;
  const used=new Uint8Array(edges.length),loops=[];
  for(let first=0;first<edges.length;first++){
    if(used[first])continue;
    const loop=[],start=key(...edges[first].a);
    let edgeIndex=first,closed=false,guard=0;
    while(edgeIndex>=0&&!used[edgeIndex]&&guard++<=edges.length){
      const edge=edges[edgeIndex];
      used[edgeIndex]=1;
      loop.push({x:edge.a[0]/w,y:edge.a[1]/h});
      const end=key(...edge.b);
      if(end===start){closed=true;break;}
      const incoming=direction(edge);
      const options=(outgoing.get(end)||[]).filter(index=>!used[index]);
      if(!options.length)break;
      options.sort((a,b)=>turnRank((direction(edges[a])-incoming+4)%4)-turnRank((direction(edges[b])-incoming+4)%4));
      edgeIndex=options[0];
    }
    // Um contorno aberto não pode ser fechado artificialmente pelo Canvas:
    // isso cria os grandes cortes retos que atravessam o oceano.
    if(!closed||loop.length<3)continue;
    const reduced=loop.filter((point,index)=>{
      const previous=loop[(index+loop.length-1)%loop.length],next=loop[(index+1)%loop.length];
      return Math.abs((point.x-previous.x)*(next.y-point.y)-(point.y-previous.y)*(next.x-point.x))>1e-10;
    });
    if(reduced.length<3)continue;
    const area=Math.abs(worldPolygonArea(reduced));
    if(area>1e-12)loops.push({polygon:reduced,area});
  }
  loops.sort((a,b)=>b.area-a.area);
  return loops[0]?.polygon||[];
}
function worldV8Components(mask,w,h){const visited=new Uint8Array(mask.length),components=[];for(let start=0;start<mask.length;start++){if(!mask[start]||visited[start])continue;const cells=[],queue=[start];visited[start]=1;for(let q=0;q<queue.length;q++){const idx=queue[q],x=idx%w,y=Math.floor(idx/w);cells.push(idx);const ns=[];if(x>0)ns.push(idx-1);if(x<w-1)ns.push(idx+1);if(y>0)ns.push(idx-w);if(y<h-1)ns.push(idx+w);for(const n of ns)if(mask[n]&&!visited[n]){visited[n]=1;queue.push(n);}}components.push(cells);}return components.sort((a,b)=>b.length-a.length);}
function worldV8PartitionTerritories(cells,w,h,count,seed,parentPolygon){
  if(!Array.isArray(cells)||cells.length<2)return[];
  const total=w*h,land=new Uint8Array(total),owner=new Int16Array(total);owner.fill(-1);for(const index of cells)land[index]=1;
  // Inclui células internas de lagos/baías fechadas na malha administrativa: elas pertencem ao país, embora continuem desenhadas como água.
  if(Array.isArray(parentPolygon)&&parentPolygon.length>=3){const xs=parentPolygon.map(p=>p.x),ys=parentPolygon.map(p=>p.y),minX=Math.max(0,Math.floor(Math.min(...xs)*w)-1),maxX=Math.min(w-1,Math.ceil(Math.max(...xs)*w)+1),minY=Math.max(0,Math.floor(Math.min(...ys)*h)-1),maxY=Math.min(h-1,Math.ceil(Math.max(...ys)*h)+1);for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const index=y*w+x;if(!land[index]&&worldPointInPolygon({x:(x+.5)/w,y:(y+.5)/h},parentPolygon))land[index]=1;}}
  const allCells=[];for(let i=0;i<total;i++)if(land[i])allCells.push(i);cells=allCells;
  const rng=worldSeedRandom(worldModuleSeed(seed,'territories','mesh')),sites=[];let first=cells[Math.floor(rng()*cells.length)];sites.push(first);
  // Farthest-point seeding spreads administrative centers across the actual landmass.
  const sampleStep=Math.max(1,Math.floor(cells.length/2400));
  while(sites.length<Math.min(count,cells.length/8)){
    let best=-1,bestDistance=-1;
    for(let k=0;k<cells.length;k+=sampleStep){const index=cells[k],x=index%w,y=Math.floor(index/w);let nearest=Infinity;for(const site of sites){const sx=site%w,sy=Math.floor(site/w),dx=x-sx,dy=y-sy;nearest=Math.min(nearest,dx*dx+dy*dy);}const tie=(worldV8HashText(`${seed}:${index}`)%1000)/1e6,distance=nearest+tie;if(distance>bestDistance){bestDistance=distance;best=index;}}
    if(best<0||sites.includes(best))break;sites.push(best);
  }
  const actual=Math.max(1,sites.length),queues=new Int32Array(cells.length);let head=0,tail=0;
  sites.forEach((index,id)=>{owner[index]=id;queues[tail++]=index;});
  // Multi-source geodesic flood: every land cell is assigned once, so provinces are contiguous and exhaustive.
  while(head<tail){const index=queues[head++],id=owner[index],x=index%w,y=Math.floor(index/w),neighbors=[];if(x>0)neighbors.push(index-1);if(x<w-1)neighbors.push(index+1);if(y>0)neighbors.push(index-w);if(y<h-1)neighbors.push(index+w);for(const next of neighbors)if(land[next]&&owner[next]===-1){owner[next]=id;queues[tail++]=next;}}
  const groups=Array.from({length:actual},()=>[]);for(const index of cells){const id=owner[index];if(id>=0)groups[id].push(index);}
  const results=[];for(let id=0;id<groups.length;id++){const group=groups[id];if(group.length<2)continue;const territoryMask=new Uint8Array(total);for(const index of group)territoryMask[index]=1;const polygon=worldV8ComponentPolygon(group,territoryMask,w,h);if(polygon.length<3)continue;let sx=0,sy=0;for(const index of group){sx+=(index%w+.5)/w;sy+=(Math.floor(index/w)+.5)/h;}const anchorCell=group.reduce((min,index)=>Math.min(min,index),total);results.push({spatial_id:worldGeoContract.featureId(seed,'territory',`${w}x${h}:${anchorCell}`),polygon,center:{x:sx/group.length,y:sy/group.length},cells:group.length});}
  return results;
}
function worldV8PlanetDiameterKm(extent={}){
  const value=Number(extent.value)||12742,unit=extent.unit||'km',factor=unit==='million-km'?1e6:unit==='au'?149597870.7:unit==='light-year'?9.4607e12:1;
  return Math.max(1000,Math.min(9.4607e15,value*factor));
}
function worldV8PolygonAreaKm2(polygon,diameterKm){
  if(!Array.isArray(polygon)||polygon.length<3)return 0;
  const planar=Math.abs(worldPolygonArea(polygon)),cy=polygon.reduce((n,p)=>n+p.y/polygon.length,0),latitude=Math.PI/2-cy*Math.PI;
  const sphereArea=4*Math.PI*Math.pow(diameterKm/2,2),latitudeCorrection=Math.max(.08,Math.cos(latitude));
  return planar*sphereArea*latitudeCorrection;
}
function worldV8CompactPolygon(polygon,maxPoints=22){
  if(!Array.isArray(polygon)||polygon.length<=maxPoints)return polygon;
  const distanceToSegment=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);};
  const simplify=(points,tolerance)=>{if(points.length<=2)return points;let best=-1,index=-1;for(let i=1;i<points.length-1;i++){const d=distanceToSegment(points[i],points[0],points[points.length-1]);if(d>best){best=d;index=i;}}if(best>tolerance){const left=simplify(points.slice(0,index+1),tolerance),right=simplify(points.slice(index),tolerance);return left.slice(0,-1).concat(right);}return[points[0],points[points.length-1]];};
  let tolerance=.00008,result=polygon;for(let pass=0;pass<9;pass++){const start=polygon[0],closed=[...polygon,start],reduced=simplify(closed,tolerance).slice(0,-1);result=reduced;if(result.length<=maxPoints)break;tolerance*=1.7;}
  if(result.length<3){const fallback=[];for(let i=0;i<maxPoints;i++)fallback.push(polygon[Math.floor(i*polygon.length/maxPoints)]);return fallback;}
  return result.map(p=>({x:Number(p.x),y:Number(p.y)}));
}
function worldV8GenerateGeographicRegions(parent,seed,diameterKm,nameMaker,level='region'){
  const area=worldV8PolygonAreaKm2(parent.polygon,diameterKm);if(area<1)return[];
  const scaleBoost=Math.max(0,Math.floor(Math.log10(Math.max(1,diameterKm/12742))));
  const targetArea=level==='region'?650000:90000;
  const minCount=2,maxCount=level==='region'?5:3;
  const count=Math.max(minCount,Math.min(maxCount,Math.ceil(Math.sqrt(area/targetArea))+Math.min(2,scaleBoost)));
  const palette=['#8da9a1','#b79a72','#8b91b5','#a77e79','#7996ad','#a2a16d'];
  const cells=worldVoronoiRegions(worldSeedRandom(worldModuleSeed(seed,'geographic_regions',level)),parent.polygon,count,palette,i=>nameMaker(`${seed}:${level}:${i}`),parent.center||null);
  return cells.map((cell,index)=>({
    id:`${parent.id||seed}:${level}:${index}`,spatial_id:worldGeoContract.featureId(seed,`geographic:${level}`,`${parent.id||seed}:${index}`),name:cell.name||nameMaker(`${seed}:${level}:${index}`),level,
    parentId:parent.id||null,polygon:worldV8CompactPolygon(cell.polygon,14),center:cell.center,
    estimatedAreaKm2:Math.round(worldV8PolygonAreaKm2(cell.polygon,diameterKm))
  }));
}
function worldV8EncodeBase64(bytes){const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let out='';for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=i+1<bytes.length?bytes[i+1]:0,c=i+2<bytes.length?bytes[i+2]:0,n=(a<<16)|(b<<8)|c;out+=chars[(n>>18)&63]+chars[(n>>12)&63]+(i+1<bytes.length?chars[(n>>6)&63]:'=')+(i+2<bytes.length?chars[n&63]:'=');}return out;}
function worldV8BuildOceanRegions(landMask,w,h,seed,density='standard'){
 const total=w*h,water=new Uint8Array(total),component=new Int16Array(total),seen=new Uint8Array(total);component.fill(-1);for(let i=0;i<total;i++)water[i]=landMask[i]?0:1;
 const discover=new Int32Array(total),components=[];for(let start=0;start<total;start++){if(!water[start]||seen[start])continue;let head=0,tail=0;discover[tail++]=start;seen[start]=1;const cells=[];while(head<tail){const i=discover[head++],x=i%w,y=Math.floor(i/w);cells.push(i);for(const n of [y?i-w:-1,y<h-1?i+w:-1,y*w+(x?x-1:w-1),y*w+(x<w-1?x+1:0)])if(n>=0&&water[n]&&!seen[n]){seen[n]=1;discover[tail++]=n;}}if(cells.length>=Math.max(8,Math.floor(total*.00025)))components.push(cells);}
 components.sort((a,b)=>b.length-a.length);if(components.length>12)components.length=12;if(!components.length)return{regions:[],borders:[]};
 const wanted={compact:4,standard:6,vast:8}[density]||6,target=Math.min(12,Math.max(components.length,wanted)),alloc=components.map(()=>1);let assigned=alloc.length;while(assigned<target){let best=0,bestScore=-1;for(let i=0;i<components.length;i++){const score=components[i].length/(alloc[i]+1);if(score>bestScore){bestScore=score;best=i;}}alloc[best]++;assigned++;}
 const owner=new Int16Array(total);owner.fill(-1);const regions=[],seeds=[];let id=0;for(let ci=0;ci<components.length;ci++){const cells=components[ci],sites=[cells[worldV8HashText(seed+':ocean-region:'+ci)%cells.length]];while(sites.length<alloc[ci]){let best=-1,distance=-1;for(const cell of cells){const x=cell%w,y=Math.floor(cell/w);let nearest=Infinity;for(const site of sites){const sx=site%w,sy=Math.floor(site/w),raw=Math.abs(x-sx),dx=Math.min(raw,w-raw),dy=y-sy;nearest=Math.min(nearest,dx*dx+dy*dy);}const d=nearest+(worldV8HashText(seed+':ocean-region:'+ci+':'+cell)%1000)/1e6;if(d>distance){distance=d;best=cell;}}if(best<0||sites.includes(best))break;sites.push(best);}for(const cell of cells)component[cell]=ci;seeds.push(sites);for(const site of sites){regions.push({id,cellCount:0,center:{x:.5,y:.5}});id++;}}
 let offset=0;for(let ci=0;ci<components.length;ci++){const sites=seeds[ci],queue=new Int32Array(components[ci].length);let head=0,tail=0;for(let i=0;i<sites.length;i++){owner[sites[i]]=offset+i;queue[tail++]=sites[i];}while(head<tail){const cur=queue[head++],x=cur%w,y=Math.floor(cur/w),ownerId=owner[cur];for(const n of [y?cur-w:-1,y<h-1?cur+w:-1,y*w+(x?x-1:w-1),y*w+(x<w-1?x+1:0)])if(n>=0&&water[n]&&component[n]===ci&&owner[n]===-1){owner[n]=ownerId;queue[tail++]=n;}}offset+=sites.length;}
 const sums=regions.map(()=>({n:0,s:0,c:0,y:0}));for(let i=0;i<total;i++){const k=owner[i];if(k<0)continue;const x=i%w,y=Math.floor(i/w),a=x/w*Math.PI*2,v=sums[k];v.n++;v.s+=Math.sin(a);v.c+=Math.cos(a);v.y+=y+.5;}for(const r of regions){const v=sums[r.id],a=Math.atan2(v.s,v.c);r.cellCount=v.n;r.center={x:((a/(Math.PI*2))+1)%1,y:v.n?v.y/v.n/h:.5};}
 const borders=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=owner[i];if(k<0)continue;if(x<w-1){const j=owner[i+1];if(j>=0&&j!==k)borders.push({a:{x:(x+1)/w,y:y/h},b:{x:(x+1)/w,y:(y+1)/h},regionA:k,regionB:j});}if(y<h-1){const j=owner[i+w];if(j>=0&&j!==k)borders.push({a:{x:x/w,y:(y+1)/h},b:{x:(x+1)/w,y:(y+1)/h},regionA:k,regionB:j});}}
 return{regions,borders};
}
function worldV8GeneratePhysical(seed,density,geography,onProgress=()=>{},scale='planet'){
  const dims={compact:[128,64],standard:[192,96],vast:[256,128]}[density]||[192,96],w=dims[0],h=dims[1],N=w*h,rng=worldSeedRandom(worldModuleSeed(seed,'geology')),basePlateCount=density==='compact'?13:density==='vast'?21:17,plateCount=Math.max(11,Math.min(30,basePlateCount+(scale==='large-planet'?4:scale==='small-planet'?-2:0))),plates=worldV8BuildPlates(rng,plateCount,geography,scale),waves=worldV8Waves(rng),coarseWaves=waves.slice(0,8),climateRng=worldSeedRandom(worldModuleSeed(seed,'climate')),climateWaves=worldV8Waves(climateRng).slice(0,12),elev=new Float32Array(N),plateAt=new Uint8Array(N),boundaryAt=new Float32Array(N),convergence=new Float32Array(N),positions=new Array(N);
  onProgress(1,8,'Projetando grade planetária e placas tectônicas');
  for(let y=0;y<h;y++){const lat=Math.PI/2-((y+.5)/h)*Math.PI,cl=Math.cos(lat),sy=Math.sin(lat);for(let x=0;x<w;x++){const lon=((x+.5)/w)*Math.PI*2,v=worldGeoContract.geoToSphere(lon*180/Math.PI,lat*180/Math.PI),idx=y*w+x;positions[idx]=v;let best=-2,second=-2,bi=0,si=0;for(let p=0;p<plates.length;p++){const score=worldV8Dot(v,plates[p].center);if(score>best){second=best;si=bi;best=score;bi=p;}else if(score>second){second=score;si=p;}}plateAt[idx]=bi;const gap=Math.max(0,best-second),edge=clamp(1-gap*22,0,1),a=plates[bi],b=plates[si],mid=worldV8Normalize({x:b.center.x-a.center.x,y:b.center.y-a.center.y,z:b.center.z-a.center.z}),rel=worldV8Dot({x:a.velocity.x-b.velocity.x,y:a.velocity.y-b.velocity.y,z:a.velocity.z-b.velocity.z},mid),conv=clamp(rel*1.6,0,1),div=clamp(-rel*1.6,0,1);boundaryAt[idx]=edge;convergence[idx]=conv*edge;const noise=worldV8Noise(v,waves);const polarBias=clamp((Math.abs(sy)-.94)/.06,0,1)*.22;let height=(a.continental?.24:-.31)+noise+(a.continental?.065:-.02)*Math.sin(lat*3.1+worldV8HashText(seed)%97)-polarBias;if(edge>.15){if(a.continental&&b.continental)height+=conv*edge*.25;else if(a.continental&&!b.continental)height+=conv*edge*.16;else if(!a.continental&&!b.continental)height+=conv*edge*(noise>.015?.27:.08);height-=div*edge*.13;}height+=(worldV8Noise(v,coarseWaves))*.17;elev[idx]=height;}if(y%8===0)onProgress(1,8,`Calculando interação das placas · ${Math.round((y+1)/h*100)}%`);}
  onProgress(2,8,'Definindo crosta continental e oceânica');
  // Um limiar de mar determina a cobertura global, mas mantém a estrutura das placas e os arcos vulcânicos.
  const continentHash=worldV8HashText(worldModuleSeed(seed,'continents','landmask-v2')),baseLandRatio=geography==='islands'?.235:geography==='supercontinent'?.39:geography==='random'?.31:scale==='large-planet'?.33:.32,landRatio=clamp(baseLandRatio+((continentHash%1201)-600)/100000,.22,.42),continentalElevation=[];for(let i=0;i<N;i++)if(plates[plateAt[i]].continental)continentalElevation.push(elev[i]);const sorted=continentalElevation.sort((a,b)=>a-b),continentalCoverage=continentalElevation.length/N,landInsideContinentalCrust=clamp(landRatio/Math.max(.001,continentalCoverage),.68,.96),sea=sorted[Math.max(0,Math.min(sorted.length-1,Math.floor(sorted.length*(1-landInsideContinentalCrust))))];const mask=new Uint8Array(N);for(let i=0;i<N;i++)mask[i]=plates[plateAt[i]].continental&&elev[i]>=sea?1:0;
  // Mantém uma pequena calota oceânica nos extremos da rasterização lat/long.
  // Sem isso, células em diferentes longitudes convergem no polo e viram um
  // polígono planar que atravessa o mapa inteiro, causando falsos continentes.
  const basePolarRows=Math.max(3,Math.ceil(h*.065));for(let y=0;y<basePolarRows;y++)for(let x=0;x<w;x++){mask[y*w+x]=0;mask[(h-1-y)*w+x]=0;}const clearPolarRing=fromNorth=>{for(let offset=basePolarRows;offset<Math.floor(h*.26);offset++){const y=fromNorth?offset:h-1-offset;let occupied=0;for(let x=0;x<w;x++)occupied+=mask[y*w+x];if(occupied/w<.18)break;for(let x=0;x<w;x++)mask[y*w+x]=0;}};clearPolarRing(true);clearPolarRing(false);const groupSeparated=new Uint8Array(mask);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!mask[i])continue;const group=plates[plateAt[i]].continentGroup,neighbors=[y>0?i-w:-1,y<h-1?i+w:-1,y*w+(x>0?x-1:w-1),y*w+(x<w-1?x+1:0)];for(const n of neighbors)if(n>=0&&mask[n]&&plates[plateAt[n]].continentGroup!==group){groupSeparated[i]=0;break;}}mask.set(groupSeparated);
  // Evita contatos apenas diagonais sem criar pontes artificiais entre massas terrestres.
  // Em um bloco 2x2 com apenas uma diagonal ocupada, remove a célula mais baixa.
  for(let pass=0;pass<2;pass++)for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    if(mask[a]&&mask[d]&&!mask[b]&&!mask[c]){if(elev[a]<=elev[d])mask[a]=0;else mask[d]=0;}
    else if(mask[b]&&mask[c]&&!mask[a]&&!mask[d]){if(elev[b]<=elev[c])mask[b]=0;else mask[c]=0;}
  }
  onProgress(3,8,'Modelando costas, continentes e arcos de ilhas');
  // Arcos de ilhas vulcânicas: cadeias pequenas em zonas oceânicas de convergência.
  // São fragmentos tectonicamente inspirados, mantidos longe dos continentes e de outros arcos.
  const arcTargets={compact:{islands:4,balanced:2,supercontinent:2,random:2},standard:{islands:6,balanced:4,supercontinent:3,random:3},vast:{islands:9,balanced:6,supercontinent:4,random:5}};
  const arcTarget=(arcTargets[density]||arcTargets.standard)[geography]||3;
  const arcShapes=[[[0,0],[1,0],[1,1],[2,1]],[[0,0],[0,1],[1,1],[1,2]],[[0,0],[1,0],[2,0],[2,-1]],[[0,0],[1,0],[1,-1],[2,-1]]];
  const raiseIslandArc=(centerIndex,shape,peak)=>{const cx=centerIndex%w,cy=Math.floor(centerIndex/w),points=shape.map(([dx,dy])=>[cx+dx,cy+dy]);const centerX=points.reduce((sum,p)=>sum+p[0],0)/points.length,centerY=points.reduce((sum,p)=>sum+p[1],0)/points.length;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=centerX+dx,y=centerY+dy;if(x<1||x>=w-1||y<1||y>=h-1)continue;const distance=Math.hypot(dx,dy),influence=Math.exp(-(distance*distance)/(2*2.15*2.15));if(influence<.025)continue;const index=Math.floor(y)*w+Math.floor(x),raised=sea+peak*influence;elev[index]=Math.max(elev[index],raised);}for(const [x,y] of points){const index=y*w+x;mask[index]=1;elev[index]=Math.max(elev[index],sea+peak*.82);}};
  const arcCandidates=[];
  const polarArcMargin=basePolarRows+5;for(let y=polarArcMargin;y<h-polarArcMargin;y++)for(let x=3;x<w-3;x++){
    const i=y*w+x;if(mask[i]||plates[plateAt[i]].continental)continue;
    const score=boundaryAt[i]*.48+convergence[i]*.42+(worldV8HashText(`${seed}:island-arc:${i}`)%1000)/100000;
    if(score>.055)arcCandidates.push({i,x,y,score});
  }
  arcCandidates.sort((a,b)=>b.score-a.score);
  let arcsAdded=0;
  for(const candidate of arcCandidates){
    if(arcsAdded>=arcTarget)break;
    const shape=arcShapes[worldV8HashText(`${seed}:arc-shape:${candidate.i}`)%arcShapes.length];
    const cells=shape.map(([dx,dy])=>candidate.i+dy*w+dx);
    if(cells.some(index=>index<0||index>=N||mask[index]))continue;
    const clear=cells.every(index=>{const cx=index%w,cy=Math.floor(index/w);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const nx=cx+dx,ny=cy+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;if(mask[ny*w+nx])return false;}return true;});
    if(!clear)continue;
    const uplift=.105+candidate.score*.08;
    raiseIslandArc(candidate.i,shape,uplift);
    arcsAdded++;
  }
  // Fallback determinístico raro para sementes com poucas fronteiras oceânicas convergentes.
  // Mantém ao menos um pequeno arquipélago isolado sem posicioná-lo sobre uma massa existente.
  if(!arcsAdded){
    for(let attempt=0;attempt<Math.min(N,4000)&&!arcsAdded;attempt++){
      const i=worldV8HashText(`${seed}:fallback-island:${attempt}`)%N,x=i%w,y=Math.floor(i/w);if(x<3||x>=w-3||y<polarArcMargin||y>=h-polarArcMargin)continue;
      const shape=arcShapes[attempt%arcShapes.length],cells=shape.map(([dx,dy])=>i+dy*w+dx);if(cells.some(index=>index<0||index>=N||mask[index]))continue;
      const clear=cells.every(index=>{const cx=index%w,cy=Math.floor(index/w);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const nx=cx+dx,ny=cy+dy;if(nx>=0&&nx<w&&ny>=0&&ny<h&&mask[ny*w+nx])return false;}return true;});if(!clear)continue;
      raiseIslandArc(i,shape,.11);arcsAdded++;
    }
  }
  // Suavização térmica inicial e erosão de encostas: transfere pequenas quantidades de material
  // das faces muito inclinadas para as células terrestres vizinhas, preservando o relevo de placas.
  const smoothed=new Float32Array(elev);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!mask[i])continue;let sum=0,count=0;for(const n of [i-1,i+1,i-w,i+w])if(mask[n]){sum+=elev[n];count++;}if(count)smoothed[i]=elev[i]*.82+(sum/count)*.18;}for(let i=0;i<N;i++)elev[i]=smoothed[i];
  for(let pass=0;pass<3;pass++){const delta=new Float32Array(N);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!mask[i])continue;for(const n of [i-1,i+1,i-w,i+w]){if(!mask[n])continue;const slope=elev[i]-elev[n],excess=slope-.095;if(excess>.0){const transfer=Math.min(.006,excess*.035);delta[i]-=transfer;delta[n]+=transfer;}}}for(let i=0;i<N;i++)if(mask[i])elev[i]+=delta[i];}
  onProgress(4,8,'Calculando elevação, depressões e drenagem');
  // Priority-Flood: resolve depressões e registra uma árvore de escoamento com destino sempre a jusante.
  const filled=new Float32Array(N),parent=new Int32Array(N);parent.fill(-1);const seen=new Uint8Array(N),heap=worldV8Heap(),order=[];for(let i=0;i<N;i++)if(!mask[i]){seen[i]=1;filled[i]=elev[i];heap.push({index:i,value:elev[i]});}
  if(!heap.length){const lowest=Array.from(elev).reduce((b,v,i)=>v<elev[b]?i:b,0);seen[lowest]=1;filled[lowest]=elev[lowest];heap.push({index:lowest,value:elev[lowest]});}
  while(heap.length){const item=heap.pop(),i=item.index;order.push(i);const x=i%w,y=Math.floor(i/w),ns=[];if(x>0)ns.push(i-1);if(x<w-1)ns.push(i+1);if(y>0)ns.push(i-w);if(y<h-1)ns.push(i+w);for(const n of ns)if(!seen[n]){seen[n]=1;parent[n]=i;filled[n]=Math.max(elev[n],filled[i]);heap.push({index:n,value:filled[n]});}if(order.length%2048===0)onProgress(4,8,`Resolvendo bacias hidrográficas · ${Math.round(order.length/N*100)}%`);}
  onProgress(5,8,'Calculando clima planetário, estações e circulação atmosférica');
  const temperature=new Uint8Array(N),seasonalTemperature=new Uint8Array(N*4),moisture=new Uint8Array(N),precipitation=new Uint8Array(N),heightBytes=new Uint8Array(N),rain=new Float32Array(N),flow=new Float32Array(N),seasonalAmplitude=new Uint8Array(N),windDirection=new Uint8Array(N),windStrength=new Uint8Array(N),climateZone=new Uint8Array(N),oceanCurrentDirection=new Uint8Array(N),oceanCurrentStrength=new Uint8Array(N),oceanCurrentThermal=new Float32Array(N);
  const maxHeight=Math.max(.12,...elev),minHeight=Math.min(-.5,...elev),coastDist=new Int16Array(N),nearestOcean=new Int32Array(N);coastDist.fill(32767);nearestOcean.fill(-1);const q=new Int32Array(N);let qh=0,qt=0;for(let i=0;i<N;i++)if(!mask[i]){coastDist[i]=0;nearestOcean[i]=i;q[qt++]=i;}while(qh<qt){const i=q[qh++],x=i%w,y=Math.floor(i/w),d=coastDist[i]+1;for(const n of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1])if(n>=0&&d<coastDist[n]){coastDist[n]=d;nearestOcean[n]=nearestOcean[i];q[qt++]=n;}}
  // Motor climático v2: insolação sazonal, circulação atmosférica,
  // transporte de vapor, correntes oceânicas e influência térmica costeira.
  const axialTilt=23.4,windMoisture=new Float32Array(N),orographicLift=new Float32Array(N),seasonPhase=[0,1,0,-1];
  for(let y=0;y<h;y++){
    const lat=90-((y+.5)/h)*180,absLat=Math.abs(lat),belt=absLat<30?0:absLat<60?1:2;
    const direction=belt===1?1:-1,hemisphere=lat>=0?1:-1;let vapor=.72;
    for(let step=0;step<w;step++){
      const x=direction>0?step:w-1-step,i=y*w+x,previousX=x-direction,previousIndex=previousX>=0&&previousX<w?y*w+previousX:-1;
      windDirection[i]=belt===0?(lat>=0?32:224):belt===1?(lat>=0?160:96):(lat>=0?32:224);
      windStrength[i]=Math.round(clamp((belt===2?.72:belt===1?.58:.48)+absLat/90*.18,0,1)*255);
      if(!mask[i]){vapor=.98;windMoisture[i]=vapor;continue;}
      const rise=previousIndex>=0&&mask[previousIndex]?Math.max(0,elev[i]-elev[previousIndex]):0;
      const lift=clamp(rise*8.5,0,1),condensation=clamp((.035+lift*.43)*(.3+vapor*.7),.018,.52);
      vapor=clamp(vapor-condensation+.009,.035,.99);windMoisture[i]=vapor;orographicLift[i]=lift;
      windStrength[i]=Math.round(clamp((belt===2?.72:belt===1?.58:.48)+absLat/90*.18+lift*.12,0,1)*255);
    }
  }
  // Correntes superficiais: ventos dominantes desviados pelo efeito de Coriolis.
  for(let y=0;y<h;y++){
    const lat=90-((y+.5)/h)*180,absLat=Math.abs(lat)/90,hemisphere=lat>=0?1:-1,belt=absLat<1/3?0:absLat<2/3?1:2;
    for(let x=0;x<w;x++){
      const i=y*w+x;if(mask[i])continue;
      const zonal=belt===1?.55:-.38,meridional=belt===0?-hemisphere*.12:belt===1?hemisphere*.22:-hemisphere*.16;
      const coriolis=hemisphere*(.22+absLat*.38);
      const u=clamp(zonal-meridional*coriolis*.35,-1,1),v=clamp(meridional+zonal*coriolis*.35,-1,1);
      oceanCurrentDirection[i]=Math.round(((Math.atan2(v,u)/(Math.PI*2)+1)%1)*255);
      oceanCurrentStrength[i]=Math.round(clamp(.18+Math.hypot(u,v)*.55+absLat*.10,0,1)*255);
      oceanCurrentThermal[i]=clamp(v*hemisphere*.34,-.12,.12);
    }
  }
  for(let y=0;y<h;y++){
    const lat=90-((y+.5)/h)*180,latRad=lat*Math.PI/180,absLat=Math.abs(lat)/90,hemisphere=lat>=0?1:-1;
    for(let x=0;x<w;x++){
      const i=y*w+x,nv=worldV8Noise(positions[i],climateWaves),alt=mask[i]?clamp((elev[i]-sea)/Math.max(.12,maxHeight-sea),0,1):0;
      const oceanInfluence=mask[i]?Math.exp(-coastDist[i]/15):1,continentality=mask[i]?1-oceanInfluence:0;
      const baseSolar=1-Math.pow(absLat,1.32)*.78,nearest=nearestOcean[i];
      const coastalCurrent=nearest>=0?oceanCurrentThermal[nearest]*Math.exp(-coastDist[i]/20):0;
      const currentThermal=mask[i]?coastalCurrent:oceanCurrentThermal[i];
      const annualBase=clamp(baseSolar-alt*.48-continentality*.055+nv*.035+currentThermal,.015,.99),seasonal=[];
      for(let season=0;season<4;season++){
        const seasonalSolar=seasonPhase[season]*hemisphere*Math.sin(axialTilt*Math.PI/180)*Math.sin(Math.abs(latRad));
        const value=clamp(annualBase+seasonalSolar*.72,0,1);
        seasonal.push(value);seasonalTemperature[season*N+i]=Math.round(value*255);
      }
      const temp=seasonal.reduce((sum,value)=>sum+value,0)/4;
      seasonalAmplitude[i]=Math.round(clamp(Math.max(...seasonal)-Math.min(...seasonal),0,1)*255);
      const coast=mask[i]?Math.exp(-coastDist[i]/24):1;
      const wet=clamp((.035+coast*.13+windMoisture[i]*.58+nv*.09+(1-absLat)*.13+currentThermal*.16)*(1-alt*.38),0,1);
      const rainfall=clamp(wet*(.42+temp*.24+orographicLift[i]*.58)*(1+Math.max(0,convergence[i])*.10),0,1);
      temperature[i]=Math.round(temp*255);moisture[i]=Math.round(wet*255);precipitation[i]=Math.round(rainfall*255);
      heightBytes[i]=Math.round(clamp((elev[i]+.48)/1.15,0,1)*255);rain[i]=mask[i]?.35+rainfall*1.25:0;flow[i]=rain[i];
      const coldest=Math.min(...seasonal),warmest=Math.max(...seasonal),dry=rainfall<.19;
      climateZone[i]=!mask[i]?0:alt>.70?6:coldest<.18?5:dry?2:warmest>.68?1:temp<.43?4:3;
    }
    if(y%8===0)onProgress(5,8,`Calculando estações, correntes e clima · ${Math.round((y+1)/h*100)}%`);
  }

  for(let k=order.length-1;k>=0;k--){const i=order[k],p=parent[i];if(p>=0)flow[p]+=flow[i];}
  onProgress(6,8,'Calculando acumulação de fluxo, rios e lagos');
  const landComponents=worldV8Components(mask,w,h),continentThreshold=Math.max(24,Math.floor(N*.0045)),continentComponents=landComponents.filter(c=>c.length>=continentThreshold),islandComponents=landComponents.filter(c=>c.length>=2&&c.length<continentThreshold);const hydrologyHash=worldV8HashText(worldModuleSeed(seed,'hydrology','drainage-v1')),riverLimit=Math.max(9,N*.0008)*(.95+(hydrologyHash%1001)/10000),stream=new Uint8Array(N);for(let i=0;i<N;i++)if(mask[i]&&flow[i]>=riverLimit)stream[i]=1;const upstream=new Uint16Array(N);for(let i=0;i<N;i++)if(stream[i]&&parent[i]>=0&&stream[parent[i]])upstream[parent[i]]++;
  const rivers=[],usedSources=new Set();for(let i=0;i<N&&rivers.length<70;i++){if(!stream[i]||upstream[i]!==0)continue;const points=[];let cur=i,steps=0;while(cur>=0&&steps++<N){if(!mask[cur])break;const x=cur%w,y=Math.floor(cur/w);points.push({x:(x+.5)/w,y:(y+.5)/h});const next=parent[cur];if(next<0||!stream[next])break;cur=next;}if(points.length>=5){const key=points[0].x.toFixed(3)+':'+points[0].y.toFixed(3);if(!usedSources.has(key)){usedSources.add(key);const peak=flow[i];rivers.push({points,width:clamp(.55+Math.log2(peak+1)*.22,.55,2.8),major:peak>riverLimit*3});}}}
  const hydrologyRaster=new Uint8Array(N);
  // A vazão define leitos de rios com largura real na malha.
  for(let i=0;i<N;i++)if(stream[i]){const ratio=flow[i]/Math.max(1,riverLimit),radius=ratio>=9?2:ratio>=2.5?1:0,x=i%w,y=Math.floor(i/w);for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){if(dx*dx+dy*dy>radius*radius+.35)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;const j=ny*w+nx;if(mask[j])hydrologyRaster[j]=1;}}
  const lakes=[],lakeMask=new Uint8Array(N);
  // First preserve closed depressions detected by Priority-Flood.
  for(let i=0;i<N;i++)if(mask[i]&&filled[i]-elev[i]>.022&&flow[i]<riverLimit*2.4)lakeMask[i]=1;
  for(const comp of worldV8Components(lakeMask,w,h)){
    if(comp.length<3||lakes.length>=80)continue;
    let sx=0,sy=0;
    for(const i of comp){sx+=i%w+.5;sy+=Math.floor(i/w)+.5;hydrologyRaster[i]=2;}
    lakes.push({x:sx/comp.length/w,y:sy/comp.length/h,rx:Math.max(.001,Math.sqrt(comp.length)/w*.6),ry:Math.max(.001,Math.sqrt(comp.length)/h*.6),cellCount:comp.length,basin:'closed-depression'});
  }
  // Add internally drained basins from broad lowlands. Natural lakes can be
  // glacial, tectonic, volcanic, fluvial or solution basins; this procedural
  // proxy favours moist interior low points rather than placing random blue dots.
  const targetLakes=density==='compact'?2:density==='vast'?8:5;
  const lakeCenters=lakes.map(lake=>({x:lake.x*w,y:lake.y*h}));
  const lakeCandidates=[];
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
    const i=y*w+x;
    if(!mask[i]||coastDist[i]<3||hydrologyRaster[i]===1||flow[i]>riverLimit*4)continue;
    let sum=0,count=0,lowest=Infinity;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;
      const j=(y+dy)*w+x+dx;
      if(!mask[j])continue;
      sum+=elev[j];count++;lowest=Math.min(lowest,elev[j]);
    }
    if(count<5)continue;
    const mean=sum/count,depression=Math.max(0,mean-elev[i]),localLow=elev[i]<=lowest+.012;
    const wet=moisture[i]/255,rain=precipitation[i]/255;
    const lowland=clamp(1-(elev[i]-sea)/.42,0,1);
    if(!(wet>.20&&rain>.12&&(localLow||depression>.004)))continue;
    const score=depression*4.2+wet*.20+rain*.16+lowland*.08+
      (worldV8HashText(seed+':lake-basin:'+i)%1000)/100000;
    lakeCandidates.push({index:i,x:x+.5,y:y+.5,score,wet,depression});
  }
  lakeCandidates.sort((a,b)=>b.score-a.score);
  for(const candidate of lakeCandidates){
    if(lakes.length>=targetLakes)break;
    const radius=density==='vast'?(candidate.score>.34?3:2):2;
    if(lakeCenters.some(center=>Math.hypot(center.x-candidate.x,center.y-candidate.y)<radius*3.1))continue;
    const cells=[];
    for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
      const dist=dx*dx+dy*dy;
      const jitter=(worldV8HashText(seed+':lake-edge:'+candidate.index+':'+dx+':'+dy)%100)/260;
      if(dist>radius*radius+.20-jitter)continue;
      const nx=Math.floor(candidate.x)+dx,ny=Math.floor(candidate.y)+dy;
      if(nx<0||nx>=w||ny<0||ny>=h)continue;
      const j=ny*w+nx;
      if(!mask[j]||coastDist[j]<2||hydrologyRaster[j]===1)continue;
      if(elev[j]>elev[candidate.index]+.055)continue;
      cells.push(j);
    }
    if(cells.length<4)continue;
    let sx=0,sy=0;
    for(const j of cells){hydrologyRaster[j]=2;sx+=j%w+.5;sy+=Math.floor(j/w)+.5;}
    const center={x:sx/cells.length,y:sy/cells.length};
    lakeCenters.push(center);
    lakes.push({x:center.x/w,y:center.y/h,rx:Math.max(.001,(Math.max(...cells.map(j=>j%w))-Math.min(...cells.map(j=>j%w))+1)/(2*w)),ry:Math.max(.001,(Math.max(...cells.map(j=>Math.floor(j/w)))-Math.min(...cells.map(j=>Math.floor(j/w)))+1)/(2*h)),cellCount:cells.length,basin:candidate.depression>.02?'erosional-lowland':'interior-basin'});
  }
  const mountains=[],forests=[];for(let i=0;i<N;i++){if(!mask[i])continue;const x=(i%w+.5)/w,y=(Math.floor(i/w)+.5)/h;if(elev[i]>sea+.22&&convergence[i]>.12&&mountains.length<900)mountains.push({x,y,size:1.2+clamp((elev[i]-sea)*5,.2,3),high:elev[i]>sea+.42});if(moisture[i]>174&&temperature[i]>48&&temperature[i]<235&&worldV8HashText(`${seed}:${i}:forest`)%100<9&&forests.length<1800)forests.push({x,y,size:1.2+(worldV8HashText(`${seed}:${i}:size`)%100)/60});}
  onProgress(7,8,'Organizando relevo, vegetação e feições geográficas');
  // Escolhe uma emenda cartográfica em coluna com menor cobertura terrestre; a esfera continua sem parede topológica na geração.
  let seam=0,minLand=Infinity;for(let x=0;x<w;x++){let count=0;for(let y=0;y<h;y++)count+=mask[y*w+x];if(count<minLand){minLand=count;seam=x;}}
  const rotateMask=new Uint8Array(N),rotateHydrology=new Uint8Array(N),rotateElev=new Float32Array(N),rotateHeight=new Uint8Array(N),rotatePlate=new Uint8Array(N),rotateBoundary=new Uint8Array(N),rotateUplift=new Uint8Array(N),rotateTemp=new Uint8Array(N),rotateMoist=new Uint8Array(N),rotateRain=new Uint8Array(N),rotateFlow=new Float32Array(N),rotateWindClimate=new Uint8Array(N),rotateSeasonalAmplitude=new Uint8Array(N),rotateSeasonalTemperature=new Uint8Array(N*4),rotateOceanCurrentDirection=new Uint8Array(N),rotateOceanCurrentStrength=new Uint8Array(N);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const src=y*w+((x+seam)%w),dst=y*w+x;rotateMask[dst]=mask[src];rotateHydrology[dst]=hydrologyRaster[src];rotateElev[dst]=elev[src];rotateHeight[dst]=heightBytes[src];rotatePlate[dst]=plateAt[src];rotateBoundary[dst]=Math.round(boundaryAt[src]*255);rotateUplift[dst]=Math.round(convergence[src]*255);rotateTemp[dst]=temperature[src];rotateMoist[dst]=moisture[src];rotateRain[dst]=precipitation[src];rotateFlow[dst]=flow[src];rotateWindClimate[dst]=((windDirection[src]>>6)&3)<<6 | (Math.round(windStrength[src]/255*7)<<3) | (climateZone[src]&7);rotateSeasonalAmplitude[dst]=seasonalAmplitude[src];rotateOceanCurrentDirection[dst]=oceanCurrentDirection[src];rotateOceanCurrentStrength[dst]=oceanCurrentStrength[src];for(let season=0;season<4;season++)rotateSeasonalTemperature[season*N+dst]=seasonalTemperature[season*N+src];}
  // Reserva uma coluna oceânica na costura cartográfica. A esfera não possui
  // parede física, mas o atlas 2D precisa de um meridiano de corte sem terra.
  for(let y=0;y<h;y++){const i=y*w;rotateMask[i]=0;rotateHydrology[i]=0;rotateHeight[i]=0;rotateBoundary[i]=0;rotateUplift[i]=0;rotateFlow[i]=0;}
  const oceanGeometry=worldV8BuildOceanRegions(rotateMask,w,h,seed,density);const components=worldV8Components(rotateMask,w,h);const polygons=components.map(c=>({cells:c,polygon:worldV8ComponentPolygon(c,rotateMask,w,h),area:c.length})).filter(c=>c.polygon.length>=3);const continents=polygons.filter(c=>c.area>=continentThreshold),islandCap=density==='compact'?90:density==='vast'?220:150;
  // Ilhotas cercadas por água dentro do contorno externo de um continente (por
  // exemplo, ilhas lacustres) não viram um segundo polígono administrativo que
  // se sobrepõe ao pai. A hidrografia continua mostrando o lago correspondente.
  const islands=[];for(const candidate of polygons.filter(c=>c.area>=2&&c.area<continentThreshold)){
    if(continents.some(parent=>worldPolygonsOverlap(parent.polygon,candidate.polygon)))continue;
    if(islands.some(other=>worldPolygonsOverlap(other.polygon,candidate.polygon)))continue;
    if(islands.length<islandCap)islands.push(candidate);
  }
  const encode=(a)=>worldV8EncodeBase64(a);
  // Deriva morfologia em escala de célula a partir do mesmo heightfield usado
  // pelo globo. slope: inclinação local; landform: classe geomorfológica;
  // erosion: proxy de erosão hídrica por declive e acumulação de fluxo.
  const rotateSlope=new Uint8Array(N),rotateLandform=new Uint8Array(N),rotateErosion=new Uint8Array(N);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;if(!rotateMask[i]){rotateLandform[i]=0;continue;}
    const left=rotateElev[y*w+Math.max(0,x-1)],right=rotateElev[y*w+Math.min(w-1,x+1)],up=rotateElev[Math.max(0,y-1)*w+x],down=rotateElev[Math.min(h-1,y+1)*w+x];
    const gx=(right-left)*.5,gy=(down-up)*.5,slope=clamp(Math.hypot(gx,gy)*3.8,0,1),height=rotateHeight[i]/255,flowValue=rotateFlow[i];
    rotateSlope[i]=Math.round(slope*255);
    let landform=1;if(height>.86)landform=5;else if(height>.70&&slope>.42)landform=4;else if(height>.60)landform=3;else if(slope>.30)landform=2;else if(height<.22&&flowValue>riverLimit*.8)landform=6;
    rotateLandform[i]=landform;
    rotateErosion[i]=Math.round(clamp(slope*.52+Math.log1p(flowValue)/Math.log1p(riverLimit*12)*.48,0,1)*255);
  }
  const physical={version:8,hydrologyRaster:encode(rotateHydrology),oceanRegions:oceanGeometry.regions,oceanBorders:oceanGeometry.borders,coordinateContract:worldGeoContract.version,gridCellModel:'row-major-cell-centers',tectonicModel:'multi-craton-rifted-plates-v1',worldScale:scale,terrainModel:'heightfield-geomorphology-v2-continuous-coast',width:w,height:h,seam,seaLevel:clamp((sea+.48)/1.15,0,1),elevation:encode(rotateHeight),slope:encode(rotateSlope),landform:encode(rotateLandform),erosion:encode(rotateErosion),plateMap:encode(rotatePlate),plateBoundaries:encode(rotateBoundary),uplift:encode(rotateUplift),moisture:encode(rotateMoist),temperature:encode(rotateTemp),seasonalTemperature:encode(rotateSeasonalTemperature),precipitation:encode(rotateRain),seasonalAmplitude:encode(rotateSeasonalAmplitude),windClimate:encode(rotateWindClimate),oceanCurrentDirection:encode(rotateOceanCurrentDirection),oceanCurrentStrength:encode(rotateOceanCurrentStrength),climateModel:'planetary-climate-v2',climateParameters:{axialTiltDegrees:23.4,seasons:4,seasonOrder:['spring','summer','autumn','winter'],hemisphereSeasonOffset:'opposite',windModel:'three-cell-zonal-moisture-transport-v2',oceanCurrentModel:'wind-driven-coriolis-v1',temperatureModel:'latitude-altitude-ocean-seasonal-current-v2',precipitationModel:'moisture-orographic-rain-shadow-v2',resolution:'terrain-grid'},rivers,lakes,mountains,forests,stats:{plates:plateCount,continentalPlates:plates.filter(p=>p.continental).length,continentalNuclei:new Set(plates.filter(p=>p.continental).map(p=>p.continentGroup)).size,continents:continents.length,landCells:mask.reduce((n,v)=>n+v,0),oceanCells:N-mask.reduce((n,v)=>n+v,0),oceanCurrentCells:oceanCurrentStrength.reduce((n,v)=>n+(v>0?1:0),0),riverSegments:rivers.length,lakeCells:rotateHydrology.reduce((n,v)=>n+(v===2?1:0),0),riverCells:rotateHydrology.reduce((n,v)=>n+(v===1?1:0),0),oceanRegions:oceanGeometry.regions.length,oceanDivisions:oceanGeometry.borders.length,watershedCells:flow.reduce((n,v)=>n+(v>=riverLimit?1:0),0),terrainCells:N,landformClasses:6,erosionModel:'slope-flow-proxy'}};
  for(const [layer,items] of Object.entries({river:physical.rivers,lake:physical.lakes,mountain:physical.mountains,forest:physical.forests}))for(let index=0;index<items.length;index++)items[index].spatial_id=worldGeoContract.featureId(seed,`${layer}:v8`,index);
  const biomeEngine=worldV8GenerateBiomeEngine(physical,seed);physical.biomeModel='climate-relief-biome-v1';physical.biomeRaster=biomeEngine.raster;physical.biomePatches=biomeEngine.patches;physical.biomeStats=biomeEngine.stats;physical.stats.biomePatches=biomeEngine.patches.length;physical.stats.biomeClasses=biomeEngine.stats.distribution.length;
  // Ajusta os polígonos de drenagem ao meridiano de costura usado na cartografia.
  for(const collection of [physical.rivers])for(const river of collection)for(const point of river.points)point.x=((point.x-seam/w)+1)%1;
  for(const item of [...physical.lakes,...physical.mountains,...physical.forests])item.x=((item.x-seam/w)+1)%1;
  onProgress(8,8,'Finalizando dados geográficos e índices cartográficos');
  const result={width:w,height:h,physical,continents:continents.map(c=>c.polygon),islands:islands.map(c=>c.polygon),continentAreas:continents.map(c=>c.area),islandAreas:islands.map(c=>c.area),continentCells:continents.map(c=>c.cells),islandCells:islands.map(c=>c.cells)};onProgress(8,8,'Geografia preparada',93);return result;
}
function worldClimateMetricsForPolygon(seed,polygon,physical){
  if(!Array.isArray(polygon)||polygon.length<3||!physical||!Number(physical.width)||!Number(physical.height))return{climate_class:'unknown',climate_label:'Clima não amostrado',mean_temperature:null,annual_precipitation:null,moisture_index:null,altitude_index:null,seasonal_variability:null,transition_index:0,sample_count:0};
  const width=Number(physical.width),height=Number(physical.height),size=width*height;
  const decode=value=>{try{const raw=atob(String(value||''));return Uint8Array.from(raw,ch=>ch.charCodeAt(0));}catch{return new Uint8Array(0);}};
  const fields={temperature:decode(physical.temperature),precipitation:decode(physical.precipitation),moisture:decode(physical.moisture),elevation:decode(physical.elevation),slope:decode(physical.slope),seasonalAmplitude:decode(physical.seasonalAmplitude)};
  for(const key of ['temperature','precipitation','moisture','elevation'])if(fields[key].length!==size)return{climate_class:'unknown',climate_label:'Clima não amostrado',mean_temperature:null,annual_precipitation:null,moisture_index:null,altitude_index:null,seasonal_variability:null,transition_index:0,sample_count:0};
  const xs=polygon.map(p=>Number(p.x)),ys=polygon.map(p=>Number(p.y)),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const rng=worldSeedRandom(seed+':climate-sample:'+polygon.length+':'+minX.toFixed(5)+':'+minY.toFixed(5));
  const samples=[],sum={temperature:0,precipitation:0,moisture:0,elevation:0,slope:0,seasonal:0};let count=0;
  for(let k=0;k<180;k++){
    const x=minX+rng()*(maxX-minX),y=minY+rng()*(maxY-minY),point={x,y};
    if(!worldPointInPolygon(point,polygon))continue;
    const ix=Math.max(0,Math.min(width-1,Math.floor(x*width))),iy=Math.max(0,Math.min(height-1,Math.floor(y*height))),index=iy*width+ix;
    const value={temperature:fields.temperature[index]/255,precipitation:fields.precipitation[index]/255,moisture:fields.moisture[index]/255,elevation:fields.elevation[index]/255,slope:fields.slope.length===size?fields.slope[index]/255:0,seasonal:fields.seasonalAmplitude.length===size?fields.seasonalAmplitude[index]/255:0};
    for(const key of Object.keys(sum))sum[key]+=value[key];samples.push(value);count++;
  }
  if(!count)return{climate_class:'unknown',climate_label:'Clima não amostrado',mean_temperature:null,annual_precipitation:null,moisture_index:null,altitude_index:null,seasonal_variability:null,transition_index:0,sample_count:0};
  for(const key of Object.keys(sum))sum[key]/=count;
  const variance=key=>samples.reduce((n,v)=>n+Math.pow(v[key]-sum[key],2),0)/count;
  const transition=clamp(Math.round((Math.sqrt(variance('temperature'))*.55+Math.sqrt(variance('moisture'))*.45)*260),0,100);
  const t=sum.temperature*100,p=sum.precipitation*100,m=sum.moisture*100,e=sum.elevation*100,season=sum.seasonal*100;
  let code='Cfb',label='Temperado oceânico';
  if(e>=78){code='H';label='Alpino de altitude';}
  else if(p<16&&m<28){code=t>=55?'BWh':'BWk';label=t>=55?'Desértico quente':'Desértico frio';}
  else if(p<30&&m<43){code='BS';label='Semiárido / estepe';}
  else if(t>=70){code=m>=70?'Af':m>=50?'Am':'Aw';label=m>=70?'Tropical úmido':m>=50?'Tropical de monção':'Tropical sazonal';}
  else if(t>=46){code=m>=62?'Cfa':season>=48?'Csa':'Cfb';label=code==='Cfa'?'Subtropical úmido':code==='Csa'?'Mediterrâneo':'Temperado oceânico';}
  else if(t>=25){code=m>=48?'Dfb':'Dfc';label=m>=48?'Continental frio':'Subártico';}
  else{code=t<11?'EF':'ET';label=t<11?'Gelo permanente':'Tundra polar';}
  return{climate_class:code,climate_label:label,mean_temperature:Number(t.toFixed(2)),annual_precipitation:Number(p.toFixed(2)),moisture_index:Number(m.toFixed(2)),altitude_index:Number(e.toFixed(2)),seasonal_variability:Number(season.toFixed(2)),transition_index:transition,sample_count:count,slope_index:Number((sum.slope*100).toFixed(2))};
}
function worldClimateBiomePreset(rng,metrics,mix='varied',centerY=.5){
  const specialChance={natural:.025,varied:.18,fantastic:.36}[mix]??.18;
  if(mix!=='natural'&&rng()<specialChance){const special=WORLD_BIOME_PRESETS.filter(p=>p.family!=='natural'&&p.id!=='subterranean-runic-domain');return special[Math.floor(rng()*special.length)];}
  let pool;
  const code=String(metrics?.climate_class||'');
  if(code==='H')pool=['alpine-mountains','glacial-fields','tundra'];
  else if(code.startsWith('A'))pool=code==='Aw'?['savanna','tropical-forest','grassland']:['tropical-forest','wetlands','coastal-biome'];
  else if(code.startsWith('B'))pool=code==='BS'?['grassland','savanna','arid-desert']:['arid-desert','grassland'];
  else if(code.startsWith('C'))pool=code==='Csa'?['grassland','arid-desert','temperate-forest']:['temperate-forest','grassland','wetlands','coastal-biome'];
  else if(code.startsWith('D'))pool=['boreal-taiga','tundra','temperate-forest','alpine-mountains'];
  else if(code==='ET'||code==='EF')pool=['tundra','glacial-fields','alpine-mountains'];
  else if(centerY<.18||centerY>.82)pool=['tundra','glacial-fields','boreal-taiga','alpine-mountains'];
  else pool=['tropical-forest','temperate-forest','grassland','savanna','wetlands'];
  const id=pool[Math.floor(rng()*pool.length)];
  return WORLD_BIOME_PRESET_MAP.get(id)||WORLD_BIOME_PRESETS[0];
}

function worldV8ClimateBiome(seed,polygon,physical){
  const presetFor=(temp,wet,alt)=>{if(alt>.72)return 'alpine-mountains';if(temp<.18)return 'glacial-fields';if(temp<.33)return wet>.48?'tundra':'glacial-fields';if(wet<.2)return 'arid-desert';if(wet<.34)return temp>.62?'savanna':'grassland';if(wet>.72&&temp>.58)return 'tropical-forest';if(wet>.68)return 'wetlands';if(temp<.48)return 'boreal-taiga';return 'temperate-forest';};
  const rng=worldSeedRandom(`${seed}:climate-biome:${polygon.length}`),w=physical?.width||1,h=physical?.height||1,decode=v=>{try{const bin=atob(v);return Uint8Array.from(bin,c=>c.charCodeAt(0));}catch{return new Uint8Array(w*h);}},t=decode(physical.temperature),m=decode(physical.moisture),e=decode(physical.elevation),biomeRaster=physical?.biomeRaster?decode(physical.biomeRaster):null;const xs=polygon.map(p=>p.x),ys=polygon.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);let temp=0,wet=0,alt=0,count=0;
  for(let k=0;k<220;k++){const x=minX+rng()*(maxX-minX),y=minY+rng()*(maxY-minY);if(!worldPointInPolygon({x,y},polygon))continue;const ix=Math.max(0,Math.min(w-1,Math.floor(x*w))),iy=Math.max(0,Math.min(h-1,Math.floor(y*h))),i=iy*w+ix;if(i>=t.length)continue;temp+=t[i]/255;wet+=m[i]/255;alt+=e[i]/255;count++;}
  temp/=Math.max(1,count);wet/=Math.max(1,count);alt/=Math.max(1,count);let natural=presetFor(temp,wet,alt);if(biomeRaster){const tally=new Uint32Array(WORLD_BIOME_CLASSES.length);for(let k=0;k<Math.min(220,Math.max(1,count));k++){const x=minX+rng()*(maxX-minX),y=minY+rng()*(maxY-minY);if(!worldPointInPolygon({x,y},polygon))continue;const ix=Math.max(0,Math.min(w-1,Math.floor(x*w))),iy=Math.max(0,Math.min(h-1,Math.floor(y*h))),code=biomeRaster[iy*w+ix];if(code>0&&code<tally.length)tally[code]++;}let best=0;for(let i=1;i<tally.length;i++)if(tally[i]>tally[best])best=i;if(best>0){const key=WORLD_BIOME_CLASSES[best].key,lookup={'tropical-rainforest':'tropical-forest','tropical-seasonal-forest':'tropical-forest','temperate-rainforest':'temperate-forest','temperate-deciduous-forest':'temperate-forest','temperate-conifer-forest':'boreal-taiga','boreal-forest':'boreal-taiga','polar-desert':'glacial-fields','hot-desert':'arid-desert','cold-desert':'arid-desert','tropical-grassland':'savanna','temperate-grassland':'grassland','steppe':'grassland','shrubland':'grassland','mangrove':'wetlands','alpine-meadow':'alpine-mountains','alpine-rock':'alpine-mountains','volcanic-barren':'volcanic-caldera'};natural=lookup[key]||key;}}const specialChance=physical?.biomeMix==='fantastic'?.42:physical?.biomeMix==='varied'?.2:.025;return rng()<specialChance?null:WORLD_BIOME_PRESET_MAP.get(natural)||WORLD_BIOME_PRESET_MAP.get('temperate-forest');
}

const WORLD_BIOME_CLASSES = [
  {id:0,key:'ocean',label:'Oceano',family:'aquatic',color:'#356b91'},
  {id:1,key:'tropical-rainforest',label:'Floresta tropical úmida',family:'natural',color:'#176b3a'},
  {id:2,key:'tropical-seasonal-forest',label:'Floresta tropical sazonal',family:'natural',color:'#43813b'},
  {id:3,key:'temperate-rainforest',label:'Floresta temperada úmida',family:'natural',color:'#34745a'},
  {id:4,key:'temperate-deciduous-forest',label:'Floresta temperada caducifólia',family:'natural',color:'#668b48'},
  {id:5,key:'temperate-conifer-forest',label:'Floresta de coníferas',family:'natural',color:'#356b55'},
  {id:6,key:'boreal-forest',label:'Floresta boreal',family:'natural',color:'#54765b'},
  {id:7,key:'tundra',label:'Tundra',family:'natural',color:'#9ba98b'},
  {id:8,key:'polar-desert',label:'Deserto polar',family:'natural',color:'#c4d0d2'},
  {id:9,key:'hot-desert',label:'Deserto quente',family:'natural',color:'#d7b36c'},
  {id:10,key:'cold-desert',label:'Deserto frio',family:'natural',color:'#b9a98d'},
  {id:11,key:'savanna',label:'Savana',family:'natural',color:'#b5a34e'},
  {id:12,key:'tropical-grassland',label:'Campos tropicais',family:'natural',color:'#9caa4e'},
  {id:13,key:'temperate-grassland',label:'Pradaria temperada',family:'natural',color:'#8e9b5d'},
  {id:14,key:'steppe',label:'Estepe',family:'natural',color:'#b6a56c'},
  {id:15,key:'shrubland',label:'Vegetação arbustiva',family:'natural',color:'#8d8954'},
  {id:16,key:'wetlands',label:'Áreas úmidas',family:'natural',color:'#477f78'},
  {id:17,key:'mangrove',label:'Manguezal',family:'natural',color:'#397d69'},
  {id:18,key:'alpine-meadow',label:'Pradaria alpina',family:'natural',color:'#91a77d'},
  {id:19,key:'alpine-rock',label:'Rocha alpina',family:'extreme',color:'#858b91'},
  {id:20,key:'volcanic-barren',label:'Terreno vulcânico estéril',family:'extreme',color:'#665b58'}
];
function worldV8ClassifyBiome(temp,moist,rain,elev,slope,landform,season,climate,noise){
  if(climate===0)return 0;
  if(landform===5&&elev>.84&&temp<.38)return 19;
  if(landform===5&&noise>.91&&elev>.78)return 20;
  if(elev>.78)return temp<.28?19:18;
  if(temp<.13)return moist<.35?8:7;
  if(temp<.27)return moist<.24?10:7;
  if(moist<.13)return temp>.55?9:10;
  if(rain>.78&&moist>.66&&temp>.48)return climate===1?1:3;
  if(moist>.76&&rain>.58)return 16;
  if(climate===1&&moist>.53)return season>.48?2:1;
  if(temp>.64&&moist<.43)return moist<.25?9:11;
  if(temp>.57&&moist<.58)return 11;
  if(temp>.48&&moist>.48&&rain>.45)return 4;
  if(temp>.42&&moist>.35)return 5;
  if(temp<.43&&moist>.35)return 6;
  if(moist<.22)return temp>.42?15:14;
  if(moist<.36)return 14;
  if(temp>.58)return 12;
  if(slope>.66&&moist<.4)return 15;
  return 13;
}
function worldV8SmoothBiomeRaster(source,climate,w,h){let current=source.slice();for(let pass=0;pass<2;pass++){const next=current.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!current[i]||!(climate[i]&7))continue;const counts=new Uint8Array(21);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=(y+dy)*w+x+dx,code=current[j];if(code>0&&(climate[j]&7))counts[code]++;}const own=current[i];let winner=own,best=counts[own];for(let code=1;code<21;code++)if(counts[code]>best){winner=code;best=counts[code];}if(winner!==own&&counts[own]<=2&&best>=6)next[i]=winner;}current=next;}return current;}
function worldV8GenerateBiomeEngine(physical,seed){
  const w=physical.width,h=physical.height,N=w*h,decode=v=>{try{const bin=atob(v);return Uint8Array.from(bin,c=>c.charCodeAt(0));}catch{return new Uint8Array(N);}};
  const elevation=decode(physical.elevation),moisture=decode(physical.moisture),temperature=decode(physical.temperature),precipitation=decode(physical.precipitation),slope=decode(physical.slope),landform=decode(physical.landform),windClimate=decode(physical.windClimate),seasonal=decode(physical.seasonalAmplitude);
  const biome=new Uint8Array(N),counts=new Uint32Array(WORLD_BIOME_CLASSES.length),hash=worldV8HashText(worldModuleSeed(seed,'biomes','raster-v1'));
  for(let i=0;i<N;i++){
    const climate=windClimate[i]&7,noise=((Math.imul((i+1)^hash,1597334677)>>>0)%1000)/1000;
    const code=worldV8ClassifyBiome(temperature[i]/255,moisture[i]/255,precipitation[i]/255,elevation[i]/255,slope[i]/255,landform[i],seasonal[i]/255,climate,noise);
    biome[i]=code;
  }
  const smoothRaster=worldV8SmoothBiomeRaster(biome,windClimate,w,h);biome.set(smoothRaster);for(let i=0;i<N;i++)counts[biome[i]]++;
  const patches=[];let patchCount=0;
  for(let code=1;code<WORLD_BIOME_CLASSES.length;code++){
    const mask=new Uint8Array(N);for(let i=0;i<N;i++)if(biome[i]===code)mask[i]=1;
    const components=worldV8Components(mask,w,h);
    for(const cells of components){if(cells.length<3)continue;if(patchCount>=180)break;let minX=w,minY=h,maxX=0,maxY=0,sumX=0,sumY=0;for(const index of cells){const x=index%w,y=Math.floor(index/w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);sumX+=x;sumY+=y;}const inset=.5;let polygon=worldV8ComponentPolygon(cells,mask,w,h);if(polygon.length<3)continue;polygon=worldV8CompactPolygon(polygon,48);const type=WORLD_BIOME_CLASSES[code];patches.push({id:`${seed}:biome:${code}:${patchCount}`,code,key:type.key,name:type.label,family:type.family,color:type.color,cellCount:cells.length,geometryQuality:'raster-boundary',center:{x:(sumX/cells.length+inset)/w,y:(sumY/cells.length+inset)/h},polygon});patchCount++;}
    if(patchCount>=180)break;
  }
  return {raster:worldV8EncodeBase64(biome),patches,stats:{model:'climate-relief-biome-v1',classes:WORLD_BIOME_CLASSES.length-1,landCells:N-counts[0],patches:patches.length,distribution:WORLD_BIOME_CLASSES.map(x=>({code:x.id,key:x.key,cells:counts[x.id]})).filter(x=>x.cells>0)}};
}

function worldV8ValidateClimateContract(physical,N){
  const hasV2Fields=['seasonalTemperature','windClimate','oceanCurrentDirection','oceanCurrentStrength','climateParameters'].some(field=>physical?.[field]!==undefined);
  if(physical?.climateModel===undefined&&!hasV2Fields)return;
  if(physical?.climateModel!=='planetary-climate-v2')throw new Error('Identificador do modelo climático incompatível com os campos físicos enviados.');
  const expectedByteLength=Math.ceil(N/3)*4;
  const fields=['temperature','moisture','precipitation','seasonalAmplitude','windClimate','oceanCurrentDirection','oceanCurrentStrength'];
  for(const field of fields){
    const value=physical[field];
    const decoded=typeof value==='string'&&value.length===expectedByteLength&&/^[A-Za-z0-9+/]+={0,2}$/.test(value)?atob(value):null;
    if(!decoded||decoded.length!==N){
      if(field==='seasonalAmplitude')throw new Error('Amplitude sazonal inválida ou com resolução incorreta.');
      if(field==='oceanCurrentDirection'||field==='oceanCurrentStrength')throw new Error(`Campo de corrente oceânica inválido: ${field}.`);
      throw new Error(`Campo climático inválido ou com resolução incorreta: ${field}.`);
    }
  }
  const seasonal=physical.seasonalTemperature,expectedSeasonalLength=Math.ceil((N*4)/3)*4;
  const seasonalBytes=typeof seasonal==='string'&&seasonal.length===expectedSeasonalLength&&/^[A-Za-z0-9+/]+={0,2}$/.test(seasonal)?atob(seasonal):null;
  if(!seasonalBytes||seasonalBytes.length!==N*4)throw new Error('Temperaturas sazonais inválidas ou com resolução incorreta.');
  const parameters=physical.climateParameters;
  if(!parameters||parameters.seasons!==4||parameters.axialTiltDegrees!==23.4||parameters.hemisphereSeasonOffset!=='opposite'||parameters.windModel!=='three-cell-zonal-moisture-transport-v2'||parameters.oceanCurrentModel!=='wind-driven-coriolis-v1'||parameters.temperatureModel!=='latitude-altitude-ocean-seasonal-current-v2'||parameters.precipitationModel!=='moisture-orographic-rain-shadow-v2'||parameters.resolution!=='terrain-grid'||!Array.isArray(parameters.seasonOrder)||parameters.seasonOrder.join('|')!=='spring|summer|autumn|winter')throw new Error('Parâmetros do modelo climático v2 inválidos.');
  if(!['heightfield-geomorphology-v1','heightfield-geomorphology-v2-continuous-coast'].includes(physical.terrainModel))throw new Error('Modelo de relevo incompatível com o clima planetário v2.');
}

function worldV8ValidatePreparedWorld(prepared,seed,density,geography){
  if(!prepared||typeof prepared!=='object')throw new Error('Dados geográficos pré-calculados ausentes. Gere novamente a prévia.');
  const dims={compact:[128,64],standard:[192,96],vast:[256,128]}[density]||[192,96],w=dims[0],h=dims[1],N=w*h;
  if(Number(prepared.width)!==w||Number(prepared.height)!==h||!prepared.physical||prepared.physical.version!==8)throw new Error('A resolução ou versão do mapa pré-calculado não corresponde às opções selecionadas. Gere novamente a prévia.');worldV8ValidateClimateContract(prepared.physical,N);
  const b64Fields=['elevation','plateMap','plateBoundaries','uplift','moisture','temperature','precipitation'];for(const field of ['slope','landform','erosion','windClimate','biomeRaster','hydrologyRaster','oceanCurrentDirection','oceanCurrentStrength'])if(prepared.physical[field]!==undefined)b64Fields.push(field);
  for(const field of b64Fields){const value=prepared.physical[field];if(typeof value!=='string'||value.length>Math.ceil(N*4/3)+8)throw new Error(`Campo geográfico inválido: ${field}.`);let bytes;try{bytes=atob(value);}catch{throw new Error(`Campo geográfico corrompido: ${field}.`);}if(bytes.length!==N)throw new Error(`Resolução inconsistente no campo geográfico: ${field}.`);}if(prepared.physical.seasonalAmplitude!==undefined){let bytes;try{bytes=atob(prepared.physical.seasonalAmplitude);}catch{throw new Error('Campo sazonal corrompido.');}if(bytes.length!==N)throw new Error('Resolução inconsistente na amplitude sazonal.');}if(prepared.physical.seasonalTemperature!==undefined){if(typeof prepared.physical.seasonalTemperature!=='string'||prepared.physical.seasonalTemperature.length>Math.ceil(N*4*4/3)+8)throw new Error('Campo de temperaturas sazonais inválido.');let bytes;try{bytes=atob(prepared.physical.seasonalTemperature);}catch{throw new Error('Campo de temperaturas sazonais corrompido.');}if(bytes.length!==N*4)throw new Error('Resolução inconsistente nas temperaturas sazonais.');}
  if(prepared.physical.biomeRaster!==undefined){const biomeBytes=Uint8Array.from(atob(prepared.physical.biomeRaster),c=>c.charCodeAt(0));if(biomeBytes.some(code=>code>20))throw new Error('Código de bioma inválido no raster.');}
  if(prepared.physical.hydrologyRaster!==undefined){const waterBytes=Uint8Array.from(atob(prepared.physical.hydrologyRaster),c=>c.charCodeAt(0));if(waterBytes.some(code=>code>2))throw new Error('Raster hidrológico inválido.');}
  const validPoint=p=>p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))&&Number(p.x)>=0&&Number(p.x)<=1&&Number(p.y)>=0&&Number(p.y)<=1;
  if(prepared.physical.oceanRegions!==undefined&&(!Array.isArray(prepared.physical.oceanRegions)||prepared.physical.oceanRegions.length>12||!prepared.physical.oceanRegions.every(region=>region&&validPoint(region.center)&&Number(region.cellCount)>0)))throw new Error('Regiões oceânicas inválidas.');
  if(prepared.physical.oceanBorders!==undefined&&(!Array.isArray(prepared.physical.oceanBorders)||prepared.physical.oceanBorders.length>5000||!prepared.physical.oceanBorders.every(edge=>validPoint(edge?.a)&&validPoint(edge?.b))))throw new Error('Fronteiras oceânicas inválidas.');
  const validatePolygons=(items,label,maxItems)=>{if(!Array.isArray(items)||items.length>maxItems)throw new Error(`Lista de ${label} inválida.`);for(const poly of items){if(!Array.isArray(poly)||poly.length<3||poly.length>Math.min(N*2,10000)||!poly.every(validPoint))throw new Error(`Geometria inválida em ${label}.`);}};
  validatePolygons(prepared.continents,'continentes',24);validatePolygons(prepared.islands,'ilhas',400);
  const validateCells=(items,count,label)=>{if(!Array.isArray(items)||items.length!==count)throw new Error(`Índices de células inconsistentes: ${label}.`);let total=0;for(const group of items){if(!Array.isArray(group)||group.length>N)throw new Error(`Grupo de células inválido: ${label}.`);total+=group.length;if(total>N)throw new Error(`Quantidade de células excedida: ${label}.`);for(const index of group)if(!Number.isInteger(index)||index<0||index>=N)throw new Error(`Índice de célula fora da malha: ${label}.`);}};
  validateCells(prepared.continentCells,prepared.continents.length,'continentes');validateCells(prepared.islandCells,prepared.islands.length,'ilhas');
  if(!Array.isArray(prepared.continentAreas)||prepared.continentAreas.length!==prepared.continents.length||!Array.isArray(prepared.islandAreas)||prepared.islandAreas.length!==prepared.islands.length)throw new Error('Áreas geográficas inconsistentes.');
  const features=prepared.physical;if(!Array.isArray(features.rivers)||features.rivers.length>100||!Array.isArray(features.lakes)||features.lakes.length>100||!Array.isArray(features.mountains)||features.mountains.length>1200||!Array.isArray(features.forests)||features.forests.length>2400)throw new Error('Quantidade de feições geográficas inválida.');
  if(features.biomePatches!==undefined&&(!Array.isArray(features.biomePatches)||features.biomePatches.length>180))throw new Error('Lista de manchas de bioma inválida.');
  for(const patch of features.biomePatches||[]){if(!patch||!Number.isInteger(Number(patch.code))||Number(patch.code)<1||Number(patch.code)>20)throw new Error('Código de mancha de bioma inválido.');if(!Array.isArray(patch.polygon)||patch.polygon.length<3||patch.polygon.length>72||!patch.polygon.every(validPoint))throw new Error(`Geometria de mancha de bioma inválida (${patch?.polygon?.length||0} pontos).`);if(!Number.isFinite(Number(patch.cellCount))||Number(patch.cellCount)<1||Number(patch.cellCount)>N)throw new Error('Área de mancha de bioma inválida.');}
  for(const river of features.rivers){if(!river||!Array.isArray(river.points)||river.points.length<2||river.points.length>N||!river.points.every(validPoint))throw new Error('Rede fluvial inválida.');}
  for(const group of [features.lakes,features.mountains,features.forests])for(const item of group)if(!validPoint(item))throw new Error('Ponto de feição geográfica inválido.');
  const safePhysical={version:8,hydrologyRaster:features.hydrologyRaster||null,oceanRegions:Array.isArray(features.oceanRegions)?features.oceanRegions:[],oceanBorders:Array.isArray(features.oceanBorders)?features.oceanBorders:[],coordinateContract:features.coordinateContract,gridCellModel:features.gridCellModel,terrainModel:features.terrainModel||null,tectonicModel:features.tectonicModel||null,worldScale:features.worldScale||null,width:w,height:h,seam:clamp(asInt(features.seam),0,w-1),seaLevel:Number.isFinite(Number(features.seaLevel))?clamp(Number(features.seaLevel),0,1):undefined,elevation:features.elevation,slope:features.slope,landform:features.landform,erosion:features.erosion,plateMap:features.plateMap,plateBoundaries:features.plateBoundaries,uplift:features.uplift,moisture:features.moisture,temperature:features.temperature,precipitation:features.precipitation,seasonalAmplitude:features.seasonalAmplitude,seasonalTemperature:features.seasonalTemperature,windClimate:features.windClimate,oceanCurrentDirection:features.oceanCurrentDirection,oceanCurrentStrength:features.oceanCurrentStrength,biomeModel:features.biomeModel,biomeRaster:features.biomeRaster,biomePatches:Array.isArray(features.biomePatches)?features.biomePatches:[],biomeStats:features.biomeStats||null,climateModel:features.climateModel,climateParameters:features.climateParameters,rivers:features.rivers,lakes:features.lakes,mountains:features.mountains,forests:features.forests,stats:features.stats&&typeof features.stats==='object'?features.stats:{}};
  // Reconfere que as opções da requisição e os dados preparados compartilham a mesma identidade de semente e geografia.
  if(prepared.seed&&prepared.seed!==seed)throw new Error('A semente mudou depois da geração. Gere a prévia novamente.');
  if(prepared.geography&&prepared.geography!==geography)throw new Error('A distribuição geográfica mudou. Gere a prévia novamente.');
  return{width:w,height:h,physical:safePhysical,continents:prepared.continents,islands:prepared.islands,continentAreas:prepared.continentAreas,islandAreas:prepared.islandAreas,continentCells:prepared.continentCells,islandCells:prepared.islandCells};
}
function worldV8ValidatePreparedGeneration(prepared,input={}){
  if(!prepared||typeof prepared!=='object')throw new Error('Geração planetária ausente. Gere novamente o mapa.');
  const scale=['small-planet','planet','large-planet','small-star','star','giant-star','solar-system'].includes(input.scale)?input.scale:'planet';
  const geography=['islands','balanced','supercontinent','random'].includes(input.geography)?input.geography:'balanced';
  const density=['compact','standard','vast'].includes(input.density)?input.density:'standard';
  const biomeMix=['natural','varied','fantastic'].includes(input.biome_mix)?input.biome_mix:'varied';
  const seed=safeText(input.seed,80),dims={compact:[128,64],standard:[192,96],vast:[256,128]}[density]||[192,96],w=dims[0],h=dims[1],N=w*h;
  if(!seed||prepared.seed!==seed||prepared.geography!==geography||prepared.density!==density||prepared.scale!==scale||prepared.biomeMix!==biomeMix)throw new Error('As opções da geração mudaram. Gere novamente a prévia para continuar.');
  if(!prepared.physical||prepared.physical.version!==8||prepared.physical.width!==w||prepared.physical.height!==h)throw new Error('A malha geográfica não corresponde à densidade selecionada.');worldV8ValidateClimateContract(prepared.physical,N);
  const expectedBase64Length=Math.ceil(N/3)*4;const rasterFields=['elevation','plateMap','plateBoundaries','uplift','moisture','temperature','precipitation'];for(const field of ['slope','landform','erosion','windClimate','biomeRaster','hydrologyRaster','oceanCurrentDirection','oceanCurrentStrength'])if(prepared.physical[field]!==undefined)rasterFields.push(field);for(const field of rasterFields){const value=prepared.physical[field];if(typeof value!=='string'||value.length!==expectedBase64Length||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error(`Campo geográfico inválido ou com resolução incorreta: ${field}.`);}if(prepared.physical.seasonalAmplitude!==undefined){const value=prepared.physical.seasonalAmplitude;if(typeof value!=='string'||value.length!==expectedBase64Length||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error('Amplitude sazonal inválida ou com resolução incorreta.');}if(prepared.physical.climateModel==='planetary-climate-v2'){const value=prepared.physical.seasonalTemperature,expectedSeasonalLength=Math.ceil((N*4)/3)*4;if(typeof value!=='string'||value.length!==expectedSeasonalLength||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error('Temperaturas sazonais inválidas ou com resolução incorreta.');for(const field of ['oceanCurrentDirection','oceanCurrentStrength'])if(typeof prepared.physical[field]!=='string'||prepared.physical[field].length!==expectedBase64Length||!/^[A-Za-z0-9+/]+={0,2}$/.test(prepared.physical[field]))throw new Error(`Campo de corrente oceânica inválido: ${field}.`);}
  if(prepared.physical.biomeRaster!==undefined){const biomeBytes=Uint8Array.from(atob(prepared.physical.biomeRaster),c=>c.charCodeAt(0));if(biomeBytes.some(code=>code>20))throw new Error('Código de bioma inválido no raster.');}
  const validPoint=p=>p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))&&Number(p.x)>=0&&Number(p.x)<=1&&Number(p.y)>=0&&Number(p.y)<=1;
  const validatePolygon=(poly,label)=>{if(!Array.isArray(poly)||poly.length<3||poly.length>Math.min(N*2,10000)||!poly.every(validPoint))throw new Error(`Geometria inválida em ${label}.`);};
  const validateBiome=(biome,label,parentPolygon)=>{if(!biome||typeof biome!=='object')throw new Error(`Bioma inválido em ${label}.`);if(!biome.polygon)biome.polygon=parentPolygon;else if(biome.polygon!==parentPolygon)validatePolygon(biome.polygon,`${label}/bioma`);for(const key of ['name','family','subtype','climate','ecology_scale','vegetation_scale','fauna_scale','player_description','discovery_hint','master_notes'])if(typeof biome[key]==='string'&&biome[key].length>3000)throw new Error(`Campo de bioma excedido: ${key}.`);const climateClasses=['unknown','Af','Am','Aw','BWh','BWk','BS','Cfa','Cfb','Csa','Dfb','Dfc','ET','EF','H'];if(biome.climate_class!==undefined&&!climateClasses.includes(String(biome.climate_class)))throw new Error(`Classe climática inválida em ${label}.`);for(const key of ['mean_temperature','annual_precipitation','moisture_index','altitude_index','slope_index','seasonal_variability'])if(biome[key]!==undefined&&biome[key]!==null&&(!Number.isFinite(Number(biome[key]))||Number(biome[key])<0||Number(biome[key])>100))throw new Error(`Métrica climática fora do intervalo: ${key}.`);if(biome.transition_index!==undefined&&(!Number.isInteger(Number(biome.transition_index))||Number(biome.transition_index)<0||Number(biome.transition_index)>100))throw new Error('Índice de heterogeneidade ambiental inválido.');};
  if(!Array.isArray(prepared.landmasses)||prepared.landmasses.length<1||prepared.landmasses.length>24||!Array.isArray(prepared.islands)||prepared.islands.length>400)throw new Error('Quantidade de continentes ou ilhas inválida.');
  for(const [index,land] of prepared.landmasses.entries()){
    if(!land||typeof land.name!=='string'||land.name.length>120)throw new Error(`Continente inválido: ${index+1}.`);validatePolygon(land.polygon,`continente ${index+1}`);
    if(!Array.isArray(land.territories)||land.territories.length>12||!Array.isArray(land.biomes)||land.biomes.length>6)throw new Error(`Divisões do continente inválidas: ${index+1}.`);
    for(const biome of land.biomes)validateBiome(biome,land.name,land.polygon);
    for(const [ti,territory] of land.territories.entries()){
      if(!territory||typeof territory.name!=='string'||territory.name.length>120)throw new Error(`Território inválido em ${land.name}.`);validatePolygon(territory.polygon,`${land.name}/${territory.name}`);
      if(!Array.isArray(territory.biomes)||territory.biomes.length>6)throw new Error(`Biomas inválidos em ${territory.name}.`);for(const biome of territory.biomes)validateBiome(biome,territory.name,territory.polygon);
      if(!Array.isArray(territory.geographicRegions)||territory.geographicRegions.length>5)throw new Error(`Regiões geográficas inválidas em ${territory.name}.`);
      for(const [ri,region] of territory.geographicRegions.entries()){
        if(!region||typeof region.name!=='string'||region.name.length>120)throw new Error(`Região geográfica inválida em ${territory.name}.`);validatePolygon(region.polygon,`${territory.name}/${region.name}`);
        if(!Array.isArray(region.localAreas)||region.localAreas.length>3)throw new Error(`Áreas locais inválidas em ${region.name}.`);
        for(const local of region.localAreas){if(!local||typeof local.name!=='string'||local.name.length>120)throw new Error(`Área local inválida em ${region.name}.`);validatePolygon(local.polygon,`${region.name}/${local.name}`);}
      }
      if(territory.anchorPoint&&!validPoint(territory.anchorPoint))throw new Error(`Ponto de assentamento inválido em ${territory.name}.`);
    }
  }
  for(const [index,island] of prepared.islands.entries()){if(!island||typeof island.name!=='string'||island.name.length>120)throw new Error(`Ilha inválida: ${index+1}.`);validatePolygon(island.polygon,`ilha ${index+1}`);}
  const p=prepared.physical;if(!Array.isArray(p.rivers)||p.rivers.length>100||!Array.isArray(p.lakes)||p.lakes.length>100||!Array.isArray(p.mountains)||p.mountains.length>1200||!Array.isArray(p.forests)||p.forests.length>2400)throw new Error('Quantidade de feições geográficas inválida.');
  if(p.biomePatches!==undefined&&(!Array.isArray(p.biomePatches)||p.biomePatches.length>180))throw new Error('Lista de manchas de bioma inválida.');
  if(p.hydrologyRaster!==undefined){const water=Uint8Array.from(atob(p.hydrologyRaster),c=>c.charCodeAt(0));if(water.length!==N||water.some(code=>code>2))throw new Error('Raster hidrológico inválido.');}
  if(p.oceanRegions!==undefined&&(!Array.isArray(p.oceanRegions)||p.oceanRegions.length>12||!p.oceanRegions.every(region=>region&&validPoint(region.center)&&Number(region.cellCount)>0)))throw new Error('Regiões oceânicas inválidas.');
  if(p.oceanBorders!==undefined&&(!Array.isArray(p.oceanBorders)||p.oceanBorders.length>5000||!p.oceanBorders.every(edge=>validPoint(edge?.a)&&validPoint(edge?.b))))throw new Error('Fronteiras oceânicas inválidas.');
  for(const patch of p.biomePatches||[]){if(!patch||!Number.isInteger(Number(patch.code))||Number(patch.code)<1||Number(patch.code)>20||!Array.isArray(patch.polygon)||patch.polygon.length<3||patch.polygon.length>72||!patch.polygon.every(validPoint)||!Number.isFinite(Number(patch.cellCount))||Number(patch.cellCount)<1||Number(patch.cellCount)>N)throw new Error('Mancha de bioma inválida.');}
  for(const river of p.rivers)if(!river||!Array.isArray(river.points)||river.points.length<2||river.points.length>N||!river.points.every(validPoint))throw new Error('Rede fluvial inválida.');
  for(const group of [p.lakes,p.mountains,p.forests])for(const item of group)if(!validPoint(item))throw new Error('Ponto de feição geográfica inválido.');
  const scaleLabels={'small-planet':'Planeta Pequeno',planet:'Planeta','large-planet':'Planeta Grande','small-star':'Estrela Pequena',star:'Estrela','giant-star':'Estrela Gigante','solar-system':'Sistema Solar'};
  const extentValue=Number(input.extent_value),extentUnit=['km','million-km','au','light-year'].includes(input.extent_unit)?input.extent_unit:'km';
  const defaults={'small-planet':{value:6000,unit:'km'},planet:{value:12742,unit:'km'},'large-planet':{value:25000,unit:'km'},'small-star':{value:500000,unit:'km'},star:{value:1392700,unit:'km'},'giant-star':{value:100000000,unit:'km'},'solar-system':{value:50000,unit:'million-km'}};
  const extent={value:Number.isFinite(extentValue)&&extentValue>0?Math.min(extentValue,1e15):defaults[scale].value,unit:input.extent_unit?extentUnit:defaults[scale].unit};
  const landmasses=prepared.landmasses,islands=prepared.islands,biomes=landmasses.flatMap(l=>[...(l.biomes||[]),...(l.territories||[]).flatMap(t=>t.biomes||[])]);
  const summary={landmasses:landmasses.length,continents:landmasses.length,islands:islands.length,territories:landmasses.reduce((n,l)=>n+l.territories.length,0),geographicRegions:landmasses.reduce((n,l)=>n+l.territories.reduce((m,t)=>m+(t.geographicRegions||[]).length,0),0),localAreas:landmasses.reduce((n,l)=>n+l.territories.reduce((m,t)=>m+(t.geographicRegions||[]).reduce((k,r)=>k+(r.localAreas||[]).length,0),0),0),biomes:biomes.length,biomePatches:p.biomePatches?.length||0,biomeClasses:p.biomeStats?.distribution?.length||0,specialBiomes:biomes.filter(b=>!['natural','extreme'].includes(b.family)).length,hiddenBiomes:biomes.filter(b=>['hidden','secret'].includes(b.visibility)).length,plates:clamp(asInt(p.stats?.plates),1,64),continentalPlates:clamp(asInt(p.stats?.continentalPlates),0,64),riverSegments:p.rivers.length,watershedCells:clamp(asInt(p.stats?.watershedCells),0,N),terrainModel:p.terrainModel||'legacy-heightfield',landformClasses:asInt(p.stats?.landformClasses),grid:`${w}×${h}`};
  const physical={...p,biomeMix};
  return{name:safeText(input.name,100)||safeText(prepared.name,100)||'Mundo sem nome',seed,moduleSeeds:worldBuildModuleSeedManifest(seed),scale,scaleLabel:scaleLabels[scale],geography,density,biomeMix,extent,landmassLabel:'Continente / Região',landmasses,islands,physical,physicalFeatures:{rivers:p.rivers,lakes:p.lakes,mountains:p.mountains,forests:p.forests,roads:[]},summary};
}
function generateHylexWorld(input={}) {
  const previousModuleSeedRevisions=WORLD_MODULE_SEED_REVISIONS;
  WORLD_MODULE_SEED_REVISIONS=worldNormalizeModuleSeedRevisions(input.module_seed_revisions);
  try{
  if(input.precomputedGeneration)return worldV8ValidatePreparedGeneration(input.precomputedGeneration,input);
  const scale=['small-planet','planet','large-planet','small-star','star','giant-star','solar-system'].includes(input.scale)?input.scale:'planet';
  const geography=['islands','balanced','supercontinent','random'].includes(input.geography)?input.geography:'balanced';
  const density=['compact','standard','vast'].includes(input.density)?input.density:'standard';
  const biomeMix=['natural','varied','fantastic'].includes(input.biome_mix)?input.biome_mix:'varied';
  const extentValue=Number(input.extent_value),extentUnit=['km','million-km','au','light-year'].includes(input.extent_unit)?input.extent_unit:'km';
  const scaleDefaults={'small-planet':{value:6000,unit:'km'},planet:{value:12742,unit:'km'},'large-planet':{value:25000,unit:'km'},'small-star':{value:500000,unit:'km'},star:{value:1392700,unit:'km'},'giant-star':{value:100000000,unit:'km'},'solar-system':{value:50000,unit:'million-km'}};
  const extent={value:Number.isFinite(extentValue)&&extentValue>0?Math.min(extentValue,1e15):scaleDefaults[scale].value,unit:input.extent_unit?extentUnit:scaleDefaults[scale].unit};
  const planetDiameterKm=worldV8PlanetDiameterKm(extent);
  const seed=safeText(input.seed,80)||`HYLEX-${uid().replace(/-/g,'').slice(0,12).toUpperCase()}`;
  const rng=worldSeedRandom(worldModuleSeed(seed,'continents','names')),syllablesA=['Ael','Vor','Kha','Ery','Thal','Nym','Or','Zha','Vel','Ar','Dra','Ith','Mor','Syl','Kael','Ul','Vael','Rha','Tor','Sha','Eld','Xan','My','Oth'],syllablesB=['oria','andor','yss','heim','ara','eth','uun','gard','elis','hane','dria','oth','mere','anth','ael','yra','oriah','dun','esh','amir','ath','yion','os'];
  const usedNames=new Set(),makeName=()=>{let candidate='',attempts=0;do{candidate=`${syllablesA[Math.floor(rng()*syllablesA.length)]}${syllablesB[Math.floor(rng()*syllablesB.length)]}`;attempts++;}while(usedNames.has(candidate)&&attempts<100);if(usedNames.has(candidate))candidate+=`-${usedNames.size+1}`;usedNames.add(candidate);return candidate;};
  const colorSet=['#668c74','#8f9a62','#a17a55','#657fa1','#8b719e','#b18b58','#4e8c8b','#9a6e69','#7791a8','#8a8659'];
  const world=input.precomputedWorld?worldV8ValidatePreparedWorld(input.precomputedWorld,seed,density,geography):worldV8GeneratePhysical(seed,density,geography,()=>{},scale),physical=world.physical;physical.biomeMix=biomeMix;
  const majorOceanIds=new Set([...(physical.oceanRegions||[])].sort((a,b)=>b.cellCount-a.cellCount).slice(0,Math.max(1,Math.ceil((physical.oceanRegions||[]).length*.42))).map(region=>region.id));
  physical.oceanRegions=(physical.oceanRegions||[]).map(region=>{const type=majorOceanIds.has(region.id)?'ocean':'sea';return{...region,type,name:(type==='ocean'?'Oceano':'Mar')+' de '+makeName()};});
  const makeLand=(polygon,index,kind='continent',area=0,cells=[])=>{const name=kind==='continent'?`${makeName()}`:`Arquipélago de ${makeName()}`,xs=polygon.map(p=>p.x),ys=polygon.map(p=>p.y),center={x:xs.reduce((a,b)=>a+b,0)/xs.length,y:ys.reduce((a,b)=>a+b,0)/ys.length};const count=kind==='continent'?Math.max(3,({compact:3,standard:5,vast:7}[density]||5)):1;const partitions=worldV8PartitionTerritories(cells,world.width,world.height,count,`${seed}:${name}:regions`,polygon);const territories=partitions.map((part,i)=>({id:`${seed}:${name}:country:${i}`,spatial_id:part.spatial_id,name:`${kind==='continent'?'País':'Região natural'} de ${makeName()}`,polygon:part.polygon,color:colorSet[(index+i)%colorSet.length],center:part.center,cellCount:part.cells}));if(kind==='continent')for(const territory of territories){territory.geographicRegions=worldV8GenerateGeographicRegions(territory,`${seed}:${name}:${territory.id}`,planetDiameterKm,token=>{const localRng=worldSeedRandom(token);return `${['Vale','Bosque','Serra','Baixada','Costa','Chapada','Pântano','Campina','Passagem','Terras'][Math.floor(localRng()*10)]} de ${makeName()}`;},'region');for(const region of territory.geographicRegions){region.localAreas=worldV8GenerateGeographicRegions(region,`${seed}:${region.id}`,planetDiameterKm,token=>{const localRng=worldSeedRandom(token);return `${['Recanto','Enseada','Bosque','Vale','Lago','Colina','Clareira','Cânion'][Math.floor(localRng()*8)]} de ${makeName()}`;},'local');}}const baseBiome=worldV8ClimateBiome(seed,polygon,physical);const makeBiome=(region,regionName,idx)=>{const climate=worldClimateMetricsForPolygon(seed+':'+idx,region,physical);let selected=worldV8ClimateBiome(seed+':'+idx,region,physical);if(!selected)selected=worldClimateBiomePreset(worldSeedRandom(seed+':'+idx+':special'),climate,biomeMix,center.y);if(biomeMix==='natural'&&selected.family!=='natural')selected=worldBiomePresetForInput('temperate-forest');return{name:`${selected.label} de ${regionName}`,family:selected.family,subtype:selected.id,climate:climate.sample_count?`${climate.climate_class} · ${climate.climate_label}`:selected.climate,climate_class:climate.climate_class,mean_temperature:climate.mean_temperature,annual_precipitation:climate.annual_precipitation,moisture_index:climate.moisture_index,altitude_index:climate.altitude_index,slope_index:climate.slope_index,seasonal_variability:climate.seasonal_variability,transition_index:climate.transition_index,ecology_scale:selected.ecologyScale,vegetation_scale:selected.vegetationScale,fauna_scale:selected.faunaScale,magic_intensity:selected.magicIntensity,danger_level:selected.dangerLevel,fertility:selected.fertility,visibility:selected.visibility||'public',color:selected.color,polygon:region,traits:selected.traits,flora:selected.flora,fauna:selected.fauna,resources:selected.resources,player_description:selected.description,discovery_hint:selected.hint,master_notes:selected.masterNotes,is_primary:1};};
    const biomes=kind==='continent'?[makeBiome(polygon,name,`macro:${index}`)]:[];for(let i=0;i<territories.length&&kind==='continent';i++){territories[i].biomes=[makeBiome(territories[i].polygon,territories[i].name,`territory:${index}:${i}`)];territories[i].anchorPoint=worldV8FindSettlementAnchor(territories[i].polygon,physical,seed);}
    return{spatial_id:worldGeoContract.featureId(seed,kind,`${world.width}x${world.height}:${cells.reduce((min,cell)=>Math.min(min,cell),world.width*world.height)}`),name,type:kind==='continent'?'continente':'ilha',kind,polygon,color:colorSet[index%colorSet.length],boundary:polygon,territories,biomes,areaCells:area};};
  const landmasses=world.continents.map((p,i)=>makeLand(p,i,'continent',world.continentAreas[i]||0,world.continentCells[i]||[]));
  const islands=world.islands.map((p,i)=>{const island=makeLand(p,i+landmasses.length,'island',world.islandAreas[i]||0,world.islandCells[i]||[]);return{spatial_id:island.spatial_id,name:`Ilha de ${makeName()}`,kind:'island',type:'ilha',polygon:island.polygon,color:colorSet[(i+3)%colorSet.length],territories:island.territories,areaCells:island.areaCells};});
  const biomeList=landmasses.flatMap(l=>[...(l.biomes||[]),...l.territories.flatMap(t=>t.biomes||[])]);
  const label=({'small-planet':'Planeta Pequeno',planet:'Planeta','large-planet':'Planeta Grande','small-star':'Estrela Pequena',star:'Estrela','giant-star':'Estrela Gigante','solar-system':'Sistema Solar'})[scale];
  const physicalFeatures={rivers:physical.rivers,lakes:physical.lakes,mountains:physical.mountains,forests:physical.forests,roads:[]};
  return{name:safeText(input.name,100)||`Mundo de ${makeName()}`,seed,moduleSeeds:worldBuildModuleSeedManifest(seed),scale,scaleLabel:label,geography,density,biomeMix,extent,landmassLabel:'Continente / Região',landmasses,islands,physical,physicalFeatures,summary:{landmasses:landmasses.length,continents:landmasses.length,islands:islands.length,territories:landmasses.reduce((n,l)=>n+l.territories.length,0),geographicRegions:landmasses.reduce((n,l)=>n+l.territories.reduce((m,t)=>m+(t.geographicRegions||[]).length,0),0),localAreas:landmasses.reduce((n,l)=>n+l.territories.reduce((m,t)=>m+(t.geographicRegions||[]).reduce((k,r)=>k+(r.localAreas||[]).length,0),0),0),biomes:biomeList.length,biomePatches:physical.biomePatches?.length||0,biomeClasses:physical.biomeStats?.distribution?.length||0,specialBiomes:biomeList.filter(b=>!['natural','extreme'].includes(b.family)).length,hiddenBiomes:biomeList.filter(b=>['hidden','secret'].includes(b.visibility)).length,plates:physical.stats.plates,continentalPlates:physical.stats.continentalPlates,riverSegments:physical.stats.riverSegments,watershedCells:physical.stats.watershedCells,terrainModel:physical.terrainModel||'legacy-heightfield',landformClasses:Number(physical.stats?.landformClasses)||0,grid:`${physical.width}×${physical.height}`}};
  }finally{WORLD_MODULE_SEED_REVISIONS=previousModuleSeedRevisions;}
}
function worldV8FindSettlementAnchor(polygon,physical,rootSeed='HYLEX-ANCHOR'){
  if(!polygon||polygon.length<3||!physical)return worldRandomPointInPolygon(worldSeedRandom(worldModuleSeed(rootSeed,'settlements','fallback')),polygon);
  const decode=v=>{try{const bin=atob(v);return Uint8Array.from(bin,c=>c.charCodeAt(0));}catch{return new Uint8Array(0);}},w=physical.width,h=physical.height,e=decode(physical.elevation),m=decode(physical.moisture),p=decode(physical.precipitation);const xs=polygon.map(v=>v.x),ys=polygon.map(v=>v.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),rng=worldSeedRandom(worldModuleSeed(rootSeed,'settlements',`${polygon.length}:${minX.toFixed(4)}:${minY.toFixed(4)}`));let best=null,bestScore=-Infinity;
  for(let k=0;k<260;k++){const point={x:minX+rng()*(maxX-minX),y:minY+rng()*(maxY-minY)};if(!worldPointInPolygon(point,polygon))continue;const ix=Math.max(0,Math.min(w-1,Math.floor(point.x*w))),iy=Math.max(0,Math.min(h-1,Math.floor(point.y*h))),i=iy*w+ix;if(i>=e.length)continue;const elevation=e[i]/255,moisture=m[i]/255,rain=p[i]/255;if(elevation<.12||elevation>.82)continue;const score=(1-Math.abs(elevation-.4))*.38+moisture*.34+rain*.26;if(score>bestScore){bestScore=score;best=point;}}
  return best||worldRandomPointInPolygon(worldSeedRandom(`anchor-fallback:${polygon.length}`),polygon);
}
function bytesToBase64(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToBase64(new Uint8Array(digest));
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = PASSWORD_ITERATIONS;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return `pbkdf2$${iterations}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}
async function verifyPassword(password, stored) {
  try {
    const [kind, iterationsRaw, saltRaw, expectedRaw] = stored.split('$');
    if (kind !== 'pbkdf2') return false;
    const iterations = Number(iterationsRaw);
    // Reject malformed or excessive stored parameters instead of triggering a runtime error.
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > PASSWORD_ITERATIONS) return false;
    const salt = base64ToBytes(saltRaw);
    const expected = base64ToBytes(expectedRaw);
    if (salt.length !== 16 || expected.length !== 32) return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
    if (bits.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
    return diff === 0;
  } catch { return false; }
}
function cookieValue(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}
function cookieHeader(value, maxAge) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
async function bodyJson(request) {
  try {
    if (request.headers.get('x-hylex-content-encoding') === 'gzip') {
      if (typeof DecompressionStream !== 'function' || !request.body) return null;
      const decompressed = request.body.pipeThrough(new DecompressionStream('gzip'));
      return await new Response(decompressed).json();
    }
    return await request.json();
  } catch { return null; }
}
async function getAuth(request, env) {
  const token = cookieValue(request, COOKIE_NAME);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(`SELECT u.id, u.username, u.display_name,
    CASE WHEN EXISTS(SELECT 1 FROM hv_platform_admins pa WHERE pa.user_id=u.id AND pa.status='active') THEN 'master' ELSE 'player' END AS role,
    EXISTS(SELECT 1 FROM hv_platform_admins pa WHERE pa.user_id=u.id AND pa.status='active') AS is_platform_admin,
    EXISTS(SELECT 1 FROM hv_platform_admins pa WHERE pa.user_id=u.id AND pa.status='active' AND pa.access_level='owner') AS is_platform_owner,
    u.status, u.must_change_password, u.temporary_password_used
    FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at > datetime('now') AND u.status='active'`).bind(tokenHash).first();
  return row || null;
}
function requireRole(user, role = 'player') {
  if (!user) return fail('Autenticação necessária.', 401);
  if (role === 'master' && user.role !== 'master') return fail('Acesso exclusivo do Mestre.', 403);
  return null;
}
function requirePlatformOwner(user) {
  const authError=requireRole(user,'master');
  if(authError)return authError;
  if(!user.is_platform_owner)return fail('Somente o responsável principal pode administrar os acessos de Mestre.',403);
  return null;
}
async function adminEditLockError(env,user,targetType,targetId) {
  const existing=await env.DB.prepare(`SELECT l.id,l.holder_user_id,u.display_name FROM hv_admin_edit_locks l JOIN users u ON u.id=l.holder_user_id
    WHERE l.target_type=? AND l.target_id=? AND l.expires_at>datetime('now')`).bind(targetType,targetId).first();
  if(existing&&existing.holder_user_id!==user?.id)return fail(`Este registro está reservado para edição por ${existing.display_name}. A reserva expira automaticamente.`,423);
  const proposedId=uid(),token=uid();
  await env.DB.prepare(`INSERT INTO hv_admin_edit_locks(id,target_type,target_id,holder_user_id,lock_token,expires_at)
    VALUES(?,?,?,?,?,datetime('now','+12 minutes'))
    ON CONFLICT(target_type,target_id) DO UPDATE SET
      id=CASE WHEN hv_admin_edit_locks.holder_user_id=excluded.holder_user_id THEN hv_admin_edit_locks.id ELSE excluded.id END,
      holder_user_id=excluded.holder_user_id,lock_token=excluded.lock_token,
      expires_at=excluded.expires_at,updated_at=datetime('now')
    WHERE hv_admin_edit_locks.expires_at<=datetime('now') OR hv_admin_edit_locks.holder_user_id=excluded.holder_user_id`)
    .bind(proposedId,targetType,targetId,user.id,token).run();
  const lock=await env.DB.prepare(`SELECT id,holder_user_id FROM hv_admin_edit_locks
    WHERE target_type=? AND target_id=? AND expires_at>datetime('now')`).bind(targetType,targetId).first();
  if(!lock||lock.holder_user_id!==user.id){
    const holder=await env.DB.prepare('SELECT display_name FROM users WHERE id=?').bind(lock?.holder_user_id||'').first();
    return fail(`Este registro está reservado para edição por ${holder?.display_name||'outro Mestre'}. A reserva expira automaticamente.`,423);
  }
  if(!existing)await audit(env,user,'admin_lock',lock.id,'admin_edit_lock_acquired',{targetType,targetId,expiresAt:'12 minutes'});
  return null;
}

async function adminEditLockOwnedError(env,user,targetType,targetId) {
  const lock=await env.DB.prepare(`SELECT id FROM hv_admin_edit_locks
    WHERE target_type=? AND target_id=? AND holder_user_id=? AND expires_at>datetime('now')`)
    .bind(targetType,targetId,user?.id||'').first();
  if(!lock)return fail('Adquira a reserva de edição deste registro antes de reverter a alteração. A reserva expira automaticamente.',423);
  return null;
}

// Resolve o mapa proprietário de um registro administrativo para aplicar o lock
// do mapa de forma uniforme, inclusive em rotas que recebem apenas o ID do item.
async function worldMapIdForAdminMutation(env,path,data={}) {
  const supplied=safeText(data?.map_id,80);
  const mapMatch=path.match(/^\/api\/world\/maps\/([^/]+)$/);
  if(mapMatch)return decodeURIComponent(mapMatch[1]);
  if(path==='\/api\/world\/biomes\/generate')return supplied||null;
  const specs=[
    [/^\/api\/world\/biomes\/([^/]+)$/, 'world_map_biomes'],
    [/^\/api\/world\/populations\/([^/]+)$/, 'world_population_regions'],
    [/^\/api\/world\/cultural-regions\/([^/]+)$/, 'world_cultural_regions'],
    [/^\/api\/world\/special-regions\/([^/]+)$/, 'world_special_regions'],
    [/^\/api\/world\/civilizations\/([^/]+)$/, 'world_civilizations'],
    [/^\/api\/world\/civilization-stats\/([^/]+)$/, 'world_civilizations'],
    [/^\/api\/world\/settlements\/([^/]+)$/, 'world_settlements'],
    [/^\/api\/world\/rune-networks\/([^/]+)$/, 'world_rune_networks'],
    [/^\/api\/world\/entities\/([^/]+)(?:\/advance-cycle)?$/, 'world_entities'],
    [/^\/api\/world\/discoveries\/([^/]+)(?:\/record)?$/, 'world_discoveries'],
    [/^\/api\/world\/regions\/([^/]+)$/, 'world_map_regions'],
    [/^\/api\/world\/resources\/([^/]+)(?:\/harvest)?$/, 'world_resources'],
    [/^\/api\/world\/rewards\/([^/]+)$/, 'world_rewards'],
    [/^\/api\/world\/encounters\/([^/]+)(?:\/resolve)?$/, 'world_encounters'],
    [/^\/api\/world\/markers\/([^/]+)$/, 'world_map_markers'],
    [/^\/api\/world\/wars\/([^/]+)(?:\/status|\/fronts)?$/, 'world_wars'],
    [/^\/api\/world\/war-fronts\/([^/]+)\/fronts$/, 'world_wars'],
    [/^\/api\/world\/biomend\/([^/]+)\/step$/, 'world_biomend_jobs'],
    [/^\/api\/world\/biomend\/findings\/([^/]+)\/(?:apply|dismiss)$/, 'world_biomend_findings'],
    [/^\/api\/world\/political-relations\/([^/]+)$/, 'world_political_relations']
  ];
  for(const [pattern,table] of specs){
    const match=path.match(pattern);if(!match)continue;
    const row=await env.DB.prepare(`SELECT map_id FROM ${table} WHERE id=?`).bind(decodeURIComponent(match[1])).first();
    if(row?.map_id)return row.map_id;
    if(table==='world_wars')return null;
    break;
  }
  const frontMatch=path.match(/^\/api\/world\/war-fronts\/([^/]+)(?:\/resolve)?$/);
  if(frontMatch){
    const row=await env.DB.prepare('SELECT w.map_id FROM world_war_fronts f JOIN world_wars w ON w.id=f.war_id WHERE f.id=?').bind(decodeURIComponent(frontMatch[1])).first();
    return row?.map_id||null;
  }
  return supplied||null;
}
function stableAdminJson(value) {
  if(Array.isArray(value))return `[${value.map(stableAdminJson).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${stableAdminJson(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
function sortAdminPermissions(items) {
  return [...items].sort((a,b)=>{for(const key of ['module','action','mode_scope']){if(a[key]===b[key])continue;return a[key]<b[key]?-1:1;}return 0;});
}
async function hasPermission(env, user, module, action, mode = 'both') {
  if (!user) return false;
  if (user.role === 'master') return true;
  const row = await env.DB.prepare(`SELECT 1 AS allowed
    FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id
    JOIN hv_role_permissions p ON p.role_id=r.id
    WHERE ur.user_id=? AND r.active=1 AND p.module=? AND p.action=?
      AND (p.mode_scope='both' OR p.mode_scope=?)
      AND (ur.mode='shared' OR ur.mode=? OR ?='both')
      AND (r.mode_scope='both' OR r.mode_scope=? OR ?='both')
    LIMIT 1`).bind(user.id,module,action,mode,mode,mode,mode,mode).first();
  return !!row;
}
async function hasOrganizationPermission(env,user,module,action,mode,organizationKey='shared') {
  if(!user)return false;if(user.role==='master')return true;
  const row=await env.DB.prepare(`SELECT 1 AS allowed FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id JOIN hv_role_permissions p ON p.role_id=r.id
    WHERE ur.user_id=? AND r.active=1 AND p.module=? AND p.action=? AND (p.mode_scope='both' OR p.mode_scope=?)
    AND (ur.mode='shared' OR ur.mode=?) AND (r.mode_scope='both' OR r.mode_scope=?)
    AND (ur.organization_key='shared' OR ur.organization_key=?) LIMIT 1`).bind(user.id,module,action,mode,mode,mode,organizationKey).first();return !!row;
}
async function canManageRules(env, user) {
  return hasPermission(env,user,'rules','manage','both');
}
async function getAccountRoles(env,userId,mode='both') {
  const result=await env.DB.prepare(`SELECT ur.id AS assignment_id,ur.mode,ur.organization_key,
    r.id,r.name,r.description,r.category,r.mode_scope,r.hierarchy_order,r.display_section,r.is_functional,
    r.daily_salary,r.stack_salary
    FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id
    WHERE ur.user_id=? AND r.active=1 AND (ur.mode='shared' OR ur.mode=? OR ?='both')
      AND (r.mode_scope='both' OR r.mode_scope=? OR ?='both')
    ORDER BY r.hierarchy_order,r.name`).bind(userId,mode,mode,mode,mode).all();
  return result.results||[];
}
async function audit(env, actor, targetType, targetId, action, details = {}) {
  await env.DB.prepare(`INSERT INTO audit_logs (id, actor_user_id, target_type, target_id, action, details_json)
    VALUES (?, ?, ?, ?, ?, ?)`).bind(uid(), actor?.id || null, targetType, targetId, action, JSON.stringify(details)).run();
}
async function getOrCreateWallets(env, userId) {
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO scene_wallets (user_id,balance) VALUES (?,0)').bind(userId),
    env.DB.prepare('INSERT OR IGNORE INTO card_wallets (user_id,balance) VALUES (?,0)').bind(userId)
  ]);
}

function addDaysIso(value, days) {
  const raw = String(value || '').replace(' ', 'T') + (String(value || '').includes('Z') ? '' : 'Z');
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return new Date(Date.now() + days * 86400000).toISOString();
  return new Date(date.getTime() + days * 86400000).toISOString();
}
async function activateCardForUser(env, userId, cardId, actorId) {
  const owned = await env.DB.prepare('SELECT id,purchase_price,refunded_at FROM card_ownership WHERE user_id=? AND card_id=?').bind(userId, cardId).first();
  if (!owned) throw new Error('O jogador não possui esse card.');
  const previous = await env.DB.prepare(`SELECT a.card_id,a.updated_at,c.name AS card_name,o.id AS ownership_id,o.purchase_price,o.refunded_at
    FROM active_cards a JOIN card_catalog c ON c.id=a.card_id
    LEFT JOIN card_ownership o ON o.user_id=a.user_id AND o.card_id=a.card_id WHERE a.user_id=?`).bind(userId).first();
  if (previous?.card_id === cardId) return { changed:false, refundAmount:0, penaltyApplied:false, nextFreeSwitchAt:addDaysIso(previous.updated_at,30) };
  if (!previous) {
    await env.DB.prepare('INSERT INTO active_cards (user_id,card_id) VALUES (?,?)').bind(userId,cardId).run();
    await audit(env, { id:actorId }, 'active_card', userId, 'active_card_first_set', { cardId });
    return { changed:true, firstActivation:true, refundAmount:0, penaltyApplied:false, nextFreeSwitchAt:addDaysIso(new Date().toISOString(),30) };
  }
  const nextFree = addDaysIso(previous.updated_at,30);
  const eligible = Date.now() >= new Date(nextFree).getTime();
  let refundAmount = 0;
  if (previous.ownership_id && !previous.refunded_at && eligible) refundAmount = Math.floor(Math.max(0,Number(previous.purchase_price||0))*0.5);
  const penaltyApplied = !eligible;
  const switchId = uid();
  const statements = [
    env.DB.prepare('UPDATE active_cards SET card_id=?,updated_at=datetime(\'now\') WHERE user_id=?').bind(cardId,userId),
    env.DB.prepare(`INSERT INTO card_switch_history (id,user_id,from_card_id,to_card_id,last_switch_at,next_free_switch_at,refund_amount,penalty_applied) VALUES (?,?,?,?,?,?,?,?)`)
      .bind(switchId,userId,previous.card_id,cardId,previous.updated_at,nextFree,refundAmount,penaltyApplied?1:0)
  ];
  if (previous.ownership_id && !previous.refunded_at) {
    statements.push(env.DB.prepare('UPDATE card_ownership SET refunded_at=datetime(\'now\'),refund_amount=? WHERE id=?').bind(refundAmount,previous.ownership_id));
  }
  if (refundAmount > 0) {
    statements.push(env.DB.prepare('INSERT OR IGNORE INTO card_wallets (user_id,balance) VALUES (?,0)').bind(userId));
    statements.push(env.DB.prepare("UPDATE card_wallets SET balance=balance+?,updated_at=datetime('now') WHERE user_id=?").bind(refundAmount,userId));
    statements.push(env.DB.prepare(`INSERT INTO wallet_transactions (id,user_id,mode,delta,balance_after,reason,created_by)
      VALUES (?,?, 'card', ?, (SELECT balance FROM card_wallets WHERE user_id=?), ?, ?)`)
      .bind(uid(),userId,refundAmount,userId,`Reembolso de 50% pela troca do card ${previous.card_name}`,actorId));
  }
  await env.DB.batch(statements);
  await audit(env, { id:actorId }, 'active_card', userId, 'active_card_changed', { fromCardId:previous.card_id,toCardId:cardId,refundAmount,penaltyApplied,nextFreeSwitchAt:nextFree });
  return { changed:true, refundAmount, penaltyApplied, nextFreeSwitchAt:addDaysIso(new Date().toISOString(),30) };
}
function validImageBytes(bytes) {
  if (bytes.length >= 3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return { ext:'jpg', mime:'image/jpeg' };
  if (bytes.length >= 8 && bytes[0]===0x89 && bytes[1]===0x50 && bytes[2]===0x4e && bytes[3]===0x47) return { ext:'png', mime:'image/png' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP') return { ext:'webp', mime:'image/webp' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4,8))==='ftyp' && /avif|avis/.test(String.fromCharCode(...bytes.slice(8,16)))) return { ext:'avif', mime:'image/avif' };
  return null;
}
function currentWeek() {
  const date = new Date();
  const day = (date.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - day));
  const next = new Date(monday); next.setUTCDate(next.getUTCDate() + 7);
  const end = new Date(next.getTime() - 1);
  return { start: monday.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
function randomBelow(maxExclusive) {
  const range = 0x100000000;
  const limit = range - (range % maxExclusive);
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= limit);
  return value[0] % maxExclusive;
}
function secureShuffle(array) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function generateTemporaryPassword(characterName = 'Hylex') {
  // Senha provisória intencionalmente simples: nome do personagem + três dígitos.
  // Ela é de uso único e o primeiro login exige a definição de uma senha pessoal forte.
  const base = safeText(characterName, 40).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || 'Hylex';
  return `${base}${String(100 + randomBelow(900))}`;
}
async function ensureArenaSeason(env) {
  const week = currentWeek();
  let season = await env.DB.prepare('SELECT * FROM arena_seasons WHERE week_start=?').bind(week.start).first();
  if (season) {
    // If the weekly order was created before the Master account was included,
    // add any newly eligible active accounts without disturbing existing positions.
    const [activeRows, existingRows, maxRow] = await Promise.all([
      env.DB.prepare("SELECT id FROM users WHERE status='active' ORDER BY id").all(),
      env.DB.prepare('SELECT user_id FROM arena_entries WHERE season_id=?').bind(season.id).all(),
      env.DB.prepare('SELECT COALESCE(MAX(position),0) AS max_position FROM arena_entries WHERE season_id=?').bind(season.id).first()
    ]);
    const existing = new Set((existingRows.results || []).map(row => row.user_id));
    const missing = secureShuffle((activeRows.results || []).filter(row => !existing.has(row.id)));
    if (missing.length) {
      const startAt = Number(maxRow?.max_position || 0);
      await env.DB.batch(missing.map((row, index) => env.DB.prepare('INSERT OR IGNORE INTO arena_entries (season_id,user_id,position) VALUES (?,?,?)').bind(season.id,row.id,startAt+index+1)));
    }
    return season;
  }
  const players = await env.DB.prepare(`SELECT id FROM users WHERE status='active' ORDER BY id`).all();
  const shuffled = secureShuffle(players.results || []);
  const id = uid();
  try {
    const statements = [env.DB.prepare('INSERT INTO arena_seasons (id,week_start,week_end) VALUES (?,?,?)').bind(id, week.start, week.end),
      ...shuffled.map((p, index) => env.DB.prepare('INSERT INTO arena_entries (season_id,user_id,position) VALUES (?,?,?)').bind(id, p.id, index + 1))];
    await env.DB.batch(statements);
  } catch (error) {
    // A simultaneous first request may have created the same weekly season.
    season = await env.DB.prepare('SELECT * FROM arena_seasons WHERE week_start=?').bind(week.start).first();
    if (season) return season;
    throw error;
  }
  return env.DB.prepare('SELECT * FROM arena_seasons WHERE id=?').bind(id).first();
}
async function encryptContact(value, env) {
  if (!value) return null;
  if (!env.CONTACT_ENCRYPTION_KEY) throw new Error('Configure CONTACT_ENCRYPTION_KEY antes de salvar WhatsApp.');
  const rawKey = base64ToBytes(env.CONTACT_ENCRYPTION_KEY);
  if (rawKey.length !== 32) throw new Error('CONTACT_ENCRYPTION_KEY precisa ser uma chave Base64 de 32 bytes.');
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(value));
  return `${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
}
async function decryptContact(value, env) {
  if (!value || !env.CONTACT_ENCRYPTION_KEY) return '';
  try {
    const [ivRaw, dataRaw] = value.split('.');
    const key = await crypto.subtle.importKey('raw', base64ToBytes(env.CONTACT_ENCRYPTION_KEY), 'AES-GCM', false, ['decrypt']);
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(ivRaw) }, key, base64ToBytes(dataRaw));
    return new TextDecoder().decode(clear);
  } catch { return ''; }
}

function saoPauloDateKey(date = new Date()) {
  const local = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return local.toISOString().slice(0, 10);
}
function saoPauloBoundaryUtc(dayOffset, hour = 20, now = new Date()) {
  const local = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const d = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset, hour, 0, 0));
  return new Date(d.getTime() + 3 * 60 * 60 * 1000);
}
function sqlUtc(date) { return date.toISOString().replace('T', ' ').slice(0, 19); }
async function getPayRolesForUser(env, userId) {
  const r = await env.DB.prepare(`SELECT r.id,r.name,r.display_section AS section_name,r.hierarchy_order,r.daily_salary,r.stack_salary
    FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id
    WHERE ur.user_id=? AND r.active=1 AND r.category='hierarchical'
      AND (ur.mode IN ('card','shared')) AND (r.mode_scope IN ('card','both'))
    ORDER BY r.hierarchy_order ASC,r.daily_salary DESC,r.name`).bind(userId).all();
  return r.results || [];
}
async function processDailyCardPayroll(env, at = new Date()) {
  const periodKey = saoPauloDateKey(at);
  const users = await env.DB.prepare("SELECT id FROM users WHERE status='active' ORDER BY id").all();
  let paidUsers = 0;
  for (const u of users.results || []) {
    const roles = await getPayRolesForUser(env, u.id);
    if (!roles.length) continue;
    const highest = [...roles].sort((a,b) => Number(b.daily_salary)-Number(a.daily_salary) || Number(a.hierarchy_order)-Number(b.hierarchy_order))[0];
    const amount = Math.max(0, Number(highest.daily_salary || 0) + roles.filter(r => r.id !== highest.id && Number(r.stack_salary) === 1).reduce((n,r) => n + Number(r.daily_salary || 0), 0));
    if (!amount) continue;
    const paymentId = `salary-${periodKey}-${u.id}`;
    const details = JSON.stringify(roles.map(r => ({id:r.id,name:r.name,section:r.section_name,salary:Number(r.daily_salary||0),stack:Number(r.stack_salary||0)})));
    await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO harex_salary_payments(id,user_id,period_key,amount,roles_json) VALUES(?,?,?,?,?)`).bind(paymentId,u.id,periodKey,amount,details),
      env.DB.prepare(`INSERT OR IGNORE INTO card_wallets(user_id,balance) VALUES(?,0)`).bind(u.id),
      env.DB.prepare(`UPDATE card_wallets SET balance=balance+(SELECT amount FROM harex_salary_payments WHERE id=? AND applied=0),updated_at=datetime('now') WHERE user_id=? AND EXISTS(SELECT 1 FROM harex_salary_payments WHERE id=? AND applied=0)`).bind(paymentId,u.id,paymentId),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key)
        SELECT ?,p.user_id,'card',p.amount,w.balance,'Salário diário · '||p.period_key,NULL,'salary:'||p.id
        FROM harex_salary_payments p JOIN card_wallets w ON w.user_id=p.user_id WHERE p.id=? AND p.applied=0`).bind(uid(),paymentId),
      env.DB.prepare(`UPDATE harex_salary_payments SET applied=1 WHERE id=? AND applied=0`).bind(paymentId)
    ]);
    const paid = await env.DB.prepare('SELECT applied FROM harex_salary_payments WHERE id=?').bind(paymentId).first();
    if (paid?.applied) paidUsers++;
  }
  return {periodKey, paidUsers};
}
async function createDailyCardClosing(env, at = new Date()) {
  const periodKey = saoPauloDateKey(at);
  const start = saoPauloBoundaryUtc(-1,20,at), end = saoPauloBoundaryUtc(0,20,at);
  const closingId = `card-close-${periodKey}`;
  await env.DB.prepare(`INSERT OR IGNORE INTO harex_bank_closings(id,mode,period_key,period_start,period_end) VALUES(?,'card',?,?,?)`)
    .bind(closingId,periodKey,sqlUtc(start),sqlUtc(end)).run();
  const users = await env.DB.prepare("SELECT id,username,display_name FROM users WHERE status='active' ORDER BY display_name").all();
  for (const u of users.results || []) {
    const roles = await getPayRolesForUser(env,u.id);
    const primary = roles[0] || {name:'Membro',section_name:'Membros',hierarchy_order:999};
    const wallet = await env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(u.id).first();
    await env.DB.prepare(`INSERT OR IGNORE INTO harex_bank_closing_rows(id,closing_id,user_id,display_name,username,section_name,display_role,hierarchy_order,balance,roles_json)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(uid(),closingId,u.id,u.display_name,u.username,primary.section_name||'Membros',primary.name||'Membro',Number(primary.hierarchy_order||999),Number(wallet?.balance||0),JSON.stringify(roles)).run();
  }
  return {closingId,periodKey,periodStart:sqlUtc(start),periodEnd:sqlUtc(end)};
}

function worldRandomPointInPolygon(rng,polygon){
  if(!Array.isArray(polygon)||polygon.length<3)return {x:.5,y:.5};
  const xs=polygon.map(p=>Number(p.x)),ys=polygon.map(p=>Number(p.y)),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  for(let i=0;i<1500;i++){const p={x:minX+rng()*(maxX-minX||.001),y:minY+rng()*(maxY-minY||.001)};if(worldPointInPolygon(p,polygon))return p;}
  return {x:clamp(polygon.reduce((n,p)=>n+Number(p.x||0),0)/polygon.length,0,1),y:clamp(polygon.reduce((n,p)=>n+Number(p.y||0),0)/polygon.length,0,1)};
}
function worldLoreJson(value,fallback={}){try{if(typeof value==='string'){const parsed=JSON.parse(value);return parsed&&typeof parsed==='object'?parsed:fallback;}return value&&typeof value==='object'?value:fallback;}catch{return fallback;}}
function worldLoreDateAfter(days){return new Date(Date.now()+Math.max(0,days)*86400000).toISOString();}
function worldCheckChance(attributeValue,difficulty){
  const attribute=clamp(asInt(attributeValue,10),1,1000);
  return clamp(55+Math.floor((attribute-10)*0.6)-Math.floor(clamp(asInt(difficulty,10),0,100)*0.35),5,95);
}
function worldResourceKey(value){
  return safeText(value,100).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90)||`resource-${uid().slice(0,8)}`;
}
function worldResourceCategory(name){
  const n=String(name||'').toLowerCase();
  if(/frut|gr[aã]o|alimento|pesca|carne|comida|mel|peixe/.test(n))return 'food';
  if(/erva|planta|flor|medic|raiz|folha/.test(n))return 'herb';
  if(/madeira|lenha|tronco|fibra|madeira/.test(n))return 'wood';
  if(/cristal|gema|pedra preciosa/.test(n))return 'crystal';
  if(/mana|arcano|ess[eê]ncia|m[aá]gic|r[uú]nic/.test(n))return 'arcane';
  if(/[aá]gua|fonte|nascente|sal/.test(n))return 'water';
  if(/min[eé]rio|ferro|cobre|ouro|prata|carv[aã]o|metal/.test(n))return 'mineral';
  return 'misc';
}
async function worldRewardRequirementsMet(env,reward,character,context={}){
  const conditions=worldLoreJson(reward?.conditions_json,{});
  const minAttributes=conditions.min_attributes&&typeof conditions.min_attributes==='object'?conditions.min_attributes:{};
  const attributeKeys=['strength','vigor','perception','intelligence'];
  const requestedAttributes=Object.entries(minAttributes).filter(([key,value])=>attributeKeys.includes(key)&&Number(value)>0);
  if(requestedAttributes.length){
    const attributes=await env.DB.prepare('SELECT strength,vigor,perception,intelligence FROM scene_attributes WHERE character_id=?').bind(character.id).first()||{};
    const missing=requestedAttributes.filter(([key,value])=>Number(attributes[key]||0)<Number(value));
    if(missing.length)return {ok:false,reason:`Atributos mínimos não atendidos: ${missing.map(([key,value])=>`${key} ${value}`).join(', ')}.`};
  }
  const requiredDiscoveries=Array.isArray(conditions.required_discovery_ids)?conditions.required_discovery_ids.map(x=>safeText(x,80)).filter(Boolean):[];
  if(requiredDiscoveries.length){
    const placeholders=requiredDiscoveries.map(()=>'?').join(',');
    const rows=await env.DB.prepare(`SELECT DISTINCT discovery_id FROM world_exploration_attempts WHERE character_id=? AND outcome='success' AND discovery_id IN (${placeholders})`).bind(character.id,...requiredDiscoveries).all();
    const found=new Set((rows.results||[]).map(x=>x.discovery_id));
    const missing=requiredDiscoveries.filter(id=>!found.has(id));
    if(missing.length)return {ok:false,reason:'Ainda existem descobertas obrigatórias não realizadas.'};
  }
  const requiredItems=Array.isArray(conditions.required_items)?conditions.required_items:[];
  for(const requirement of requiredItems){
    const itemName=safeText(typeof requirement==='string'?requirement:requirement?.name,140);
    const quantity=Math.max(1,asInt(typeof requirement==='object'?requirement.quantity:1,1));
    if(!itemName)continue;
    const inventory=await env.DB.prepare('SELECT quantity FROM scene_inventory WHERE character_id=? AND item_name=?').bind(character.id,itemName).first();
    if(Number(inventory?.quantity||0)<quantity)return {ok:false,reason:`É necessário possuir ${quantity} × ${itemName}.`};
  }
  if(Number(conditions.min_encounter_difficulty||0)>0&&context.encounterId){
    const encounter=await env.DB.prepare('SELECT difficulty FROM world_encounters WHERE id=?').bind(context.encounterId).first();
    if(Number(encounter?.difficulty||0)<Number(conditions.min_encounter_difficulty))return {ok:false,reason:'A dificuldade mínima do encontro não foi atingida.'};
  }
  return {ok:true,reason:''};
}
async function worldDeliverReward(env,reward,character,userId,context={}){
  if(!reward||!character)return {status:'pending',message:'Recompensa sem personagem associado.'};
  const requirements=await worldRewardRequirementsMet(env,reward,character,context);
  if(!requirements.ok)return {status:'conditions-not-met',message:requirements.reason};
  const claimId=uid(),quantity=clamp(asInt(reward.quantity,1),0,1000000),type=reward.reward_type,isRepeatable=Number(reward.repeatable)?1:0;
  // Reserva antes de creditar o item/moeda. O índice único impede duplicidade mesmo
  // quando duas requisições chegam praticamente ao mesmo tempo.
  const reservation=await env.DB.prepare(`INSERT OR IGNORE INTO world_reward_claims(id,reward_id,encounter_id,discovery_id,user_id,character_id,quantity,delivery_status,delivery_note,is_repeatable) VALUES(?,?,?,?,?,?,?,'pending','Processando entrega.',?)`)
    .bind(claimId,reward.id,context.encounterId||null,context.discoveryId||null,userId,character.id,quantity,isRepeatable).run();
  if(!(Number(reservation?.meta?.changes||0)>0))return {status:'already-claimed',message:'Esta recompensa já foi recebida ou reservada por este personagem.'};
  let status='issued',note='';
  try{
    if(type==='currency'){
      const amount=clamp(asInt(reward.currency_amount,0),0,2147483647);
      if(amount>0){
        const transactionId=uid(),reason=`Recompensa do Hylex World: ${safeText(reward.name,120)}`;
        await env.DB.batch([
          env.DB.prepare(`INSERT INTO scene_wallets(user_id,balance) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET balance=scene_wallets.balance+excluded.balance,updated_at=datetime('now')`).bind(userId,amount),
          env.DB.prepare(`INSERT INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by) SELECT ?,user_id,'scene',?,balance,?,? FROM scene_wallets WHERE user_id=?`).bind(transactionId,amount,reason,userId,userId)
        ]);
        note=`${amount} moedas adicionadas à carteira de Fichas.`;
      }else{status='pending';note='Valor de moeda não configurado.';}
    }else if(type==='item'||type==='resource'){
      const itemName=safeText(reward.item_name,140)||safeText(reward.name,140);
      if(!itemName||quantity<=0){status='pending';note='Item ou quantidade da recompensa não configurado.';}
      else{
        const itemCategory=type==='resource'?'Recurso':'Recompensa',description=safeText(reward.description,1000)||'Recompensa obtida no Hylex World.';
        await env.DB.batch([
          env.DB.prepare('INSERT OR IGNORE INTO scene_items(id,name,category,description,stackable) VALUES(?,?,?,?,1)').bind(uid(),itemName,itemCategory,description),
          env.DB.prepare(`INSERT INTO scene_inventory(id,character_id,item_id,item_name,category,quantity,description) SELECT ?,?,id,?,?,?,? FROM scene_items WHERE name=? ON CONFLICT(character_id,item_name) DO UPDATE SET quantity=scene_inventory.quantity+excluded.quantity,updated_at=datetime('now')`).bind(uid(),character.id,itemName,itemCategory,quantity,description,itemName)
        ]);
        note=`${quantity} × ${itemName} adicionado ao inventário.`;
      }
    }else{
      status='pending';note=type==='unlock'?'Desbloqueio registrado para integração com a progressão.':'Recompensa personalizada aguardando entrega pelo Mestre.';
    }
  }catch(error){
    await env.DB.prepare("UPDATE world_reward_claims SET delivery_status='revoked',delivery_note='Entrega interrompida por erro; pode ser tentada novamente.' WHERE id=?").bind(claimId).run();
    throw error;
  }
  // Se a entrega foi concluída, manter a reserva em caso de falha ao registrar o status
  // é mais seguro do que liberar uma segunda entrega acidental.
  await env.DB.prepare('UPDATE world_reward_claims SET delivery_status=?,delivery_note=? WHERE id=?').bind(status,note,claimId).run();
  return {status,message:note,claim_id:claimId};
}
function worldGenerateTerritoryLore(seed,mapId,regionId,territory,biomes=[],createdBy='',raceCatalog=[]){
  const scope=territory.seed_scope||territory.name,rng=worldSeedRandom(worldModuleSeed(seed,'civilizations',scope)),settlementRng=worldSeedRandom(worldModuleSeed(seed,'settlements',scope)),ecologyRng=worldSeedRandom(worldModuleSeed(seed,'ecology',scope)),discoveryRng=worldSeedRandom(worldModuleSeed(seed,'discoveries',scope)),networkRng=worldSeedRandom(worldModuleSeed(seed,'civilizations',scope+':runes')),polygon=territory.polygon||[];
  const makeName=(random=rng)=>{const a=['Ael','Vor','Kha','Ery','Thal','Nym','Or','Zha','Vel','Ar','Dra','Ith','Mor','Syl','Kael','Ul','Vael','Rha','Tor','Sha'];const b=['oria','andor','yss','heim','ara','eth','uun','gard','elis','hane','dria','oth','mere','anth','ael','yra','dun','esh'];return a[Math.floor(random()*a.length)]+b[Math.floor(random()*b.length)];};
  const point=(random=rng)=>worldRandomPointInPolygon(random,polygon),settlementPoint=()=>territory.anchorPoint&&worldPointInPolygon(territory.anchorPoint,polygon)?territory.anchorPoint:point(settlementRng),primary=[...(biomes||[])].sort((a,b)=>(b.is_primary?1:0)-(a.is_primary?1:0))[0]||{};
  const subtype=primary.subtype||'temperate-forest',danger=Math.max(1,...(biomes||[]).map(b=>Number(b.danger_level||1))),biomeId=primary.id||null;
  const civilizations=[],settlements=[],networks=[],nodes=[],entities=[],discoveries=[],populations=[],culturalRegions=[];
  const fallbackRaces=['Humano','Elfo','Elfo Negro','Fera','Orc','Anão','Gigante','Draconato','Inseto','Espírito','Construto','Demônio','Celestial','Dragão','Lizardfolk'];
  const raceNames=[...new Set((raceCatalog||[]).map(r=>safeText(r.race,80)).filter(Boolean))];
  const speciesPool=(raceNames.length?raceNames:fallbackRaces).map(r=>[r,/anão|anões/i.test(r)?'underground':/nômade/i.test(r)?'nomadic':'surface']);
  const subracesFor=race=>(raceCatalog||[]).filter(r=>r.race===race).map(r=>safeText(r.name,100)).filter(Boolean);

  // Povos usam uma seed própria, independente da seed de civilizações.
  const peopleRng=worldSeedRandom(worldModuleSeed(seed,'peoples',territory.seed_scope||territory.name));
  const peoplePoint=()=>worldRandomPointInPolygon(peopleRng,polygon);
  const populationTotal=Math.floor(12000+peopleRng()*188000),popCenter=peoplePoint();
  const environmentText=(biomes||[]).map(b=>[b.subtype,b.label,b.climate_class,b.climate?.class,b.family].filter(Boolean).join(' ')).join(' ').toLowerCase()+' '+String(primary.label||'').toLowerCase();
  const moistureValues=(biomes||[]).map(b=>Number(b.moisture_index)).filter(Number.isFinite),altitudeValues=(biomes||[]).map(b=>Number(b.altitude_index)).filter(Number.isFinite),temperatureValues=(biomes||[]).map(b=>Number(b.mean_temperature)).filter(Number.isFinite);
  const meanMoisture=moistureValues.length?moistureValues.reduce((a,b)=>a+b,0)/moistureValues.length:null,meanAltitude=altitudeValues.length?altitudeValues.reduce((a,b)=>a+b,0)/altitudeValues.length:null,meanTemperature=temperatureValues.length?temperatureValues.reduce((a,b)=>a+b,0)/temperatureValues.length:null;
  const suitability=race=>{const key=String(race).toLowerCase();let score=.42;
    if(/an[aã]o|dwarf/.test(key)&&/alpine|mountain|subterranean|underground|volcanic|cave/.test(environmentText))score+=.42;
    if(/elf|fae|silvestre/.test(key)&&/forest|rainforest|woodland|temperate|enchanted|grove/.test(environmentText))score+=.34;
    if(/gigante|giant|colosso/.test(key)&&/alpine|mountain|tundra|glacial|giant-homeland|colossal/.test(environmentText))score+=.36;
    if(/fera|beast|reptiliano|lizard|dracon/.test(key)&&/tropical|savanna|wetland|mangrove|desert|volcanic/.test(environmentText))score+=.28;
    if(/inseto|insect|aracn|beetle/.test(key)&&/forest|wetland|tropical|savanna|fungal|grove/.test(environmentText))score+=.26;
    if(/orc|goblin/.test(key)&&/steppe|grassland|savanna|arid|badland/.test(environmentText))score+=.24;
    if(/esp[ií]rito|spirit|elemental/.test(key)&&/mystic|arcane|spirit|enchanted|magical|anomal/.test(environmentText))score+=.3;
    if(/dem[oô]nio|demon|celestial|angel/.test(key)&&/infernal|divine|sacred|cursed|volcanic|arcane/.test(environmentText))score+=.25;
    if(/aqu[aá]tico|merfolk|sereia|trit[aã]o|aquatic/.test(key)&&(/coast|ocean|marine|wetland|submerged|reef/.test(environmentText)||(meanMoisture!==null&&meanMoisture>=68)))score+=.42;
    if(/gelo|neve|frost|ice|polar|glacial/.test(key)&&(meanTemperature!==null&&meanTemperature<=35||/tundra|glacial|polar|alpine/.test(environmentText)))score+=.24;
    if(/fogo|flame|magma|lava|fire|ash/.test(key)&&(meanTemperature!==null&&meanTemperature>=68||/volcanic|caldera|lava|fire/.test(environmentText)))score+=.22;
    if(/desert|duna|areia|sand|xeric/.test(key)&&meanMoisture!==null&&meanMoisture<=28)score+=.18;
    if(/a[eé]reo|voador|sky|winged|avi[aá]rio/.test(key)&&meanAltitude!==null&&meanAltitude>=58)score+=.18;
    return score;};
  const weightedSpecies=speciesPool.map(entry=>({entry,weight:suitability(entry[0])})),weightTotal=weightedSpecies.reduce((sum,item)=>sum+item.weight,0);
  let speciesRoll=peopleRng()*weightTotal,chosen=weightedSpecies[0]?.entry||['Humano','surface'];for(const item of weightedSpecies){speciesRoll-=item.weight;if(speciesRoll<=0){chosen=item.entry;break;}}
  const [species,speciesType]=chosen;
  const addPopulation=(race,type,share,visibility='public',forcedSubrace='')=>{
    const subs=subracesFor(race),subrace=forcedSubrace||(subs.length?subs[Math.floor(peopleRng()*subs.length)]:'');
    const angle=peopleRng()*Math.PI*2,dist=type==='majority'||type==='indigenous'?.025:.07+peopleRng()*.22;
    const candidate={x:Math.max(0,Math.min(1,popCenter.x+Math.cos(angle)*dist)),y:Math.max(0,Math.min(1,popCenter.y+Math.sin(angle)*dist*.65))};
    const position=worldPointInPolygon(candidate,polygon)?candidate:peoplePoint(),x=position.x,y=position.y;
    const count=['nomadic','seasonal','isolated'].includes(type)?Math.round(populationTotal*(type==='isolated'?.002+peopleRng()*.012:.025+peopleRng()*.055)):Math.max(0,Math.round(populationTotal*share/100));
    const groupName=type==='majority'?'Terras de '+race+' — '+territory.name:type==='indigenous'?'Território ancestral de '+race+' — '+territory.name:type==='minority'?'Enclave de '+race+' em '+territory.name:type==='diaspora'?'Diáspora de '+race+' em '+territory.name:type==='nomadic'?'Rotas nômades de '+race+' — '+territory.name:type==='seasonal'?'Terras sazonais de '+race+' — '+territory.name:'Núcleo isolado de '+race+' — '+territory.name;
    populations.push({id:uid(),map_id:mapId,region_id:regionId,civilization_id:null,name:groupName,race,subrace,distribution_type:type,population_estimate:count,share_percent:share,x,y,influence_radius:type==='majority'?.15:type==='indigenous'?.2:type==='nomadic'?.22:type==='seasonal'?.13:type==='isolated'?.035:.045+peopleRng()*.075,adaptation:'Adaptação regional influenciada por '+((biomes||[]).map(b=>b.label||b.subtype).filter(Boolean).slice(0,3).join(', ')||primary.label||'o ambiente local')+'; não determina características individuais.',culture_note:type==='minority'?'Comunidade minoritária com identidade e práticas próprias.':type==='diaspora'?'Comunidade migrante ligada a rotas, deslocamentos e redes de parentesco.':type==='nomadic'?'Povo móvel com rotas e áreas de passagem que podem atravessar fronteiras políticas.':type==='seasonal'?'Presença temporária que ocupa esta área em períodos específicos do ciclo ambiental.':type==='isolated'?'Pequena comunidade isolada, sem exigir cidade ou estrutura estatal.':type==='indigenous'?'Povo com presença ancestral e vínculo histórico com esta área.':'Presença populacional contínua; não implica uma única cultura ou organização política.',visibility,created_by:createdBy});
  };
  const secondaryPool=speciesPool.filter(([race])=>race!==species).sort((a,b)=>suitability(b[0])-suitability(a[0]));
  const mainShare=secondaryPool.length?Math.round(50+peopleRng()*20):100,mainType=suitability(species)>=.82&&peopleRng()<.52?'indigenous':'majority';
  addPopulation(species,mainType,mainShare);
  const diasporaRace=secondaryPool.length>=3&&peopleRng()<.48?secondaryPool.pop()[0]:null,diasporaShare=diasporaRace?Math.round(3+peopleRng()*5):0;
  const minorityCount=Math.min(secondaryPool.length,secondaryPool.length>1?1+Math.floor(peopleRng()*2):secondaryPool.length);
  let remainingShare=Math.max(0,100-mainShare-diasporaShare);
  for(let i=0;i<minorityCount;i++){const [race]=secondaryPool.splice(0,1)[0];if(!race)continue;const share=i===minorityCount-1?remainingShare:Math.max(1,Math.round(remainingShare*(.48+peopleRng()*.18)));remainingShare=Math.max(0,remainingShare-share);addPopulation(race,'minority',share,peopleRng()<.1?'hinted':'public');}
  if(diasporaRace)addPopulation(diasporaRace,'diaspora',diasporaShare,'public');else if(remainingShare>0&&populations[0])populations[0].share_percent+=remainingShare;
  const mobileEnvironment=/steppe|grassland|savanna|tundra|coastal|wetland|arid|glacial|floating/i.test(environmentText);
  if(mobileEnvironment&&peopleRng()<.58)addPopulation(species,'nomadic',0,'hinted');
  if(/tundra|glacial|coastal|wetland|savanna|monsoon|seasonal/i.test(environmentText)&&peopleRng()<.32)addPopulation(species,'seasonal',0,'hinted');
  if(secondaryPool.length&&peopleRng()<.14)addPopulation(secondaryPool[0][0],'isolated',0,'hidden');
  const addDiscovery=(data)=>discoveries.push({id:uid(),map_id:mapId,region_id:regionId,biome_id:biomeId,...data,point:point(discoveryRng)});
  const hiddenDwarves=subtype==='subterranean-runic-domain'||(rng()<.085&&primary.family!=='natural');
  let civilizationId=null;
  if(hiddenDwarves){
    civilizationId=uid();
    civilizations.push({id:civilizationId,map_id:mapId,region_id:regionId,biome_id:biomeId,name:`Clã Rúnico de ${makeName()}`,species:'Anões subterrâneos',civilization_type:'underground',population_estimate:Math.floor(1800+rng()*18200),government:'Conselho dos Salões',social_structure:'Clãs de ofício e casas ancestrais',culture:'Tradição rúnica; arquitetura e ferramentas construídas em escala deliberadamente monumental para disfarçar a proporção de seus habitantes.',disposition:'wary',technology_level:'rúnica avançada',visibility:'secret',player_name:'',player_description:'',reveal_conditions_json:{observation_dc:18,investigation_dc:16,magic_dc:20,conditions:['Encontrar marcas rúnicas em posição específica','Compreender ou obter uma pedra rúnica compatível']},master_notes:'A cidade superficial funciona como disfarce. A civilização vive em salões subterrâneos e utiliza uma rede de runas pareadas para teletransporte.',created_by:createdBy});
    settlements.push({id:uid(),map_id:mapId,region_id:regionId,biome_id:biomeId,civilization_id:null,name:`Cidade Antiga de ${makeName(settlementRng)}`,settlement_type:'ruins',surface_status:'abandoned',concealment:'disguised',...point(settlementRng),population_estimate:0,infrastructure:38,prosperity:0,visibility:'public',player_name:'Cidade antiga aparentemente abandonada',player_description:'Uma cidade de pedra tomada pela vegetação. Não há sinais evidentes de moradores, embora algumas construções pareçam receber manutenção ocasional.',access_conditions:'A exploração superficial não revela a entrada real.',master_notes:'Disfarce deliberado da cidade subterrânea dos anões. Algumas estruturas são cenográficas e outras escondem os acessos.',created_by:createdBy});
    const undergroundName=`Salões de ${makeName(settlementRng)}`;
    const undergroundId=uid();
    settlements.push({id:undergroundId,map_id:mapId,region_id:regionId,biome_id:biomeId,civilization_id:civilizationId,name:undergroundName,settlement_type:'underground-city',surface_status:'underground',concealment:'underground',...point(settlementRng),population_estimate:civilizations[0].population_estimate,infrastructure:91,prosperity:76,visibility:'secret',player_name:'',player_description:'',access_conditions:'Acesso por runas de teletransporte pareadas e ativadas por pedra rúnica no ponto correto.',master_notes:'Cidade subterrânea ativa. Não revelar aos jogadores antes de uma descoberta válida.',created_by:createdBy});
    const networkId=uid(),networkName=`Rede Rúnica ${makeName(networkRng)}`;
    networks.push({id:networkId,map_id:mapId,region_id:regionId,civilization_id:civilizationId,name:networkName,network_type:'teleportation',activation_requirement:'Pedra rúnica compatível posicionada sobre a inscrição e ativação na orientação correta.',access_rule:'As duas runas formam um par. O toque no ponto correto transporta o portador para a runa correspondente.',visibility:'secret',master_notes:'Rede de teletransporte dos anões. Nós pareados permanecem estáveis; cada par tem um código compartilhado.',created_by:createdBy});
    const pairKey=`pair-${makeName(networkRng)}`;
    nodes.push({id:uid(),network_id:networkId,map_id:mapId,settlement_id:null,name:'Runa da Cidade Superficial',pair_key:pairKey,...point(networkRng),status:'active',activation_hint:'A pedra deve tocar o centro da inscrição e ser girada até alinhar os símbolos.',master_notes:'Ponto de origem escondido na cidade aparentemente abandonada.'});
    nodes.push({id:uid(),network_id:networkId,map_id:mapId,settlement_id:undergroundId,name:'Runa dos Salões Subterrâneos',pair_key:pairKey,...point(networkRng),status:'active',activation_hint:'A runa responde à mesma pedra rúnica utilizada na superfície.',master_notes:'Destino pareado dentro da cidade dos anões.'});
    addDiscovery({title:'A passagem sob a cidade abandonada',discovery_type:'runic-gateway',reveals_json:{civilization_ids:[civilizationId],settlement_ids:[undergroundId],network_ids:[networkId]},status:'undiscovered',visibility:'hidden',observation_dc:18,investigation_dc:16,magic_dc:20,conditions_json:{tests:['observation','investigation','arcana'],requirements:['examinar a inscrição','possuir ou obter uma pedra rúnica compatível']},reward_json:{type:'access',description:'Acesso à cidade subterrânea e à rede de teletransporte.'},player_hint:'Algumas pedras da cidade possuem marcas regulares demais para serem desgaste natural.',master_notes:'Revela os anões subterrâneos, a entrada e a mecânica das runas.'});
  } else {
    const hasCivilization=rng()<.82;
    if(hasCivilization){
      civilizationId=uid();const popBase=Math.floor(900+rng()*95000),government=['Monarquia','Conselho de anciãos','República mercantil','Clãs tribais','Teocracia','Confederação'][Math.floor(rng()*6)];
      civilizations.push({id:civilizationId,map_id:mapId,region_id:regionId,biome_id:biomeId,name:`${species} de ${makeName()}`,species,civilization_type:subtype==='giant-homeland'?'surface':speciesType,population_estimate:subtype==='giant-homeland'?Math.floor(250+rng()*4200):popBase,government,social_structure:['Casas familiares','Cidades-estado','Clãs regionais','Ordens e guildas'][Math.floor(rng()*4)],culture:`Cultura moldada por ${primary.label||'este território'} e seus recursos.`,disposition:['friendly','neutral','wary','hostile'][Math.floor(rng()*4)],technology_level:['artesanal','medieval','arcana comum','magitech','ancestral'][Math.floor(rng()*5)],visibility:rng()<.12?'hinted':'public',player_name:`${species} de ${territory.name}`,player_description:`${species} habitam esta região. Suas comunidades se adaptaram às condições ambientais locais.`,reveal_conditions_json:{known_by_default:rng()<.75,discovery:'Contato, exploração ou informação histórica local.'},master_notes:`População estimada: ${popBase.toLocaleString('pt-BR')}. Perfil sociocultural gerado para ser refinado pelo Mestre.`,created_by:createdBy});
    }
    if(civilizationId||settlementRng()<.7){
      const giant=subtype==='giant-homeland',settlementType=giant?'town':(settlementRng()<.12?'city':settlementRng()<.45?'town':settlementRng()<.75?'village':'outpost');
      const settlementName=giant?`Salão dos Passos Altos de ${makeName(settlementRng)}`:`${['Porto','Vila','Cidade','Refúgio','Bastião','Povoado'][Math.floor(settlementRng()*6)]} ${makeName(settlementRng)}`;
      settlements.push({id:uid(),map_id:mapId,region_id:regionId,biome_id:biomeId,civilization_id:civilizationId,name:settlementName,settlement_type:settlementType,surface_status:'inhabited',concealment:'none',...settlementPoint(),population_estimate:giant?Math.floor(300+settlementRng()*4000):Math.floor(100+settlementRng()*26000),infrastructure:Math.floor(15+settlementRng()*80),prosperity:Math.floor(10+settlementRng()*85),visibility:'public',player_name:settlementName,player_description:`${giant?'Assentamento de proporções monumentais.':'Assentamento'} integrado ao ambiente local.`,access_conditions:'Acesso por rotas regionais.',master_notes:'Assentamento gerado automaticamente; valores iniciais podem ser ajustados pelo Mestre.',created_by:createdBy});
    }
  }
  if(subtype==='phoenix-sanctuary'){
    const returnDays=Math.floor(12+ecologyRng()*34),eggDays=returnDays+Math.floor(2+ecologyRng()*7),postReturnDays=eggDays-returnDays,incubationDays=Math.floor(28+ecologyRng()*42);
    const phoenixId=uid();entities.push({id:phoenixId,map_id:mapId,region_id:regionId,biome_id:biomeId,name:`Fênix Primordial de ${makeName(ecologyRng)}`,species:'Fênix',entity_kind:'boss',classification:'Lendária',threat_level:10,temperament:'Protetora e territorial',...point(ecologyRng),personality_json:{temperament:'protetora e territorial',intelligence:'ancestral',attitude_to_intruders:'observa a distância e reage à aproximação do ninho',bonding:'não aceita submissão; reconhece respeito e conduta',nest_care:'retorna para proteger o ovo durante o período de incubação'},behavior_json:{territorial:true,patrol:'circular',nest_guarding:true,aggression:'escalonada conforme aproximação e ameaça',retreat:'pode abandonar temporariamente o território para buscar energia'},lifecycle_json:{phase:'away-from-nest',phase_index:0,phases:[{id:'away-from-nest',label:'Afastada do ninho',duration_days:returnDays},{id:'returned-to-nest',label:'Retorno ao ninho',duration_days:postReturnDays},{id:'egg-laid',label:'Postura do ovo',duration_days:1},{id:'protecting-egg',label:'Protegendo o ovo',duration_days:incubationDays},{id:'incubation-complete',label:'Incubação concluída',duration_days:30}],return_in_days:returnDays,egg_available_in_days:eggDays,incubation_days:incubationDays,egg_care:'A Fênix retorna e protege o ovo; a presença de intrusos altera sua reação.',cycle:'afastamento → retorno → postura → proteção → eclosão'},cycle_state:'away-from-nest',next_cycle_at:worldLoreDateAfter(returnDays),egg_available_at:worldLoreDateAfter(eggDays),reward_json:{type:'unique-egg',name:'Ovo de Fênix',availability:'condicional ao ciclo de reprodução e à sobrevivência da criatura'},visibility:'hinted',player_name:'Presença ígnea lendária',player_description:'O território apresenta sinais de uma criatura de poder extraordinário. A recompensa potencial é incerta e o risco é extremo.',master_notes:'A Fênix está temporariamente afastada do ninho. Retorno estimado em '+returnDays+' dias; postura/ovo disponível em aproximadamente '+eggDays+' dias. O ovo não é garantido: depende do ciclo e da decisão do Mestre.',created_by:createdBy});
    addDiscovery({title:'O ninho da Fênix Primordial',discovery_type:'legendary-entity',status:'undiscovered',visibility:'hinted',reveals_json:{entity_ids:[phoenixId]},observation_dc:25,investigation_dc:23,magic_dc:24,conditions_json:{requirements:['alcançar o território sem provocar uma reação fatal','observar os sinais de retorno','sobreviver até o momento adequado']},reward_json:{type:'legendary-egg',description:'Possível ovo de Fênix, condicionado ao ciclo de reprodução e à resolução narrativa.'},player_hint:'Há sinais de que uma entidade ígnea lendária retorna periodicamente a este território.',master_notes:'A identidade, o ciclo de reprodução e a condição do ovo são revelados apenas depois da descoberta validada.'});
  } else if(danger>=4&&ecologyRng()<.72){
    const names=['Guardião das Profundezas','Colosso de Cinzas','Predador Ancestral','Sentinela do Véu','Devorador de Cristais'];
    entities.push({id:uid(),map_id:mapId,region_id:regionId,biome_id:biomeId,name:`${names[Math.floor(ecologyRng()*names.length)]} de ${makeName(ecologyRng)}`,species:'Entidade territorial',entity_kind:ecologyRng()<.65?'boss':'guardian',classification:'Ameaça regional',threat_level:Math.max(5,Math.ceil(danger*1.5)),temperament:['territorial','hostil','protetor','indiferente'][Math.floor(ecologyRng()*4)],...point(ecologyRng),personality_json:{temperament:'territorial',intelligence:'instintiva ou elevada',motivation:'proteger território, ninho ou recurso'},behavior_json:{territorial:true,warning_signs:['rastros','alterações ambientais','vocalizações'],reaction:'varia conforme invasão do território'},lifecycle_json:{phase:'stable',seasonal_activity:'variável'},cycle_state:'stable',reward_json:{type:'materials',description:'Recursos e recompensas definidos pelo Mestre após a resolução do encontro.'},visibility:'hinted',player_name:'Presença hostil de grande porte',player_description:'Há sinais de uma criatura ou guardião extremamente perigoso na região.',master_notes:'Entidade gerada automaticamente. O perfil pode ser desenvolvido pelo Mestre antes de um encontro.',created_by:createdBy});
  }
  if(!discoveries.length||discoveryRng()<.78){
    const mentor=discoveryRng()<.22;
    addDiscovery({title:mentor?`O mestre oculto de ${makeName(discoveryRng)}`:`Segredo esquecido de ${makeName(discoveryRng)}`,discovery_type:mentor?'hidden-mentor':'secret-site',status:'undiscovered',visibility:discoveryRng()<.35?'hinted':'hidden',observation_dc:mentor?22:Math.floor(12+discoveryRng()*9),investigation_dc:mentor?20:Math.floor(12+discoveryRng()*9),magic_dc:mentor?18:Math.floor(discoveryRng()*16),conditions_json:mentor?{tests:['observation','investigation'],requirements:['explorar o ponto isolado','demonstrar disciplina ou curiosidade'] }:{tests:['observation','investigation','survival'],requirements:['inspecionar sinais locais','encontrar a entrada ou mecanismo']},reward_json:mentor?{type:'unique-teaching',description:'Aprendizado de uma arte marcial ou técnica singular, sujeito à aprovação do Mestre.'}:{type:'secret-discovery',description:'Local, conhecimento ou recurso incomum.'},player_hint:mentor?'Um ponto aparentemente sem importância parece guardar vestígios de uma presença antiga.':'Há um detalhe discreto na paisagem que não combina com o restante do ambiente.',master_notes:mentor?'Exemplo de descoberta improvável: um mestre isolado no alto de uma elevação modesta ensina uma arte rara. Não revelar sem teste e condição narrativa.':'Segredo gerado proceduralmente; ajustar recompensa e consequências conforme a campanha.'});
  }
  // Culturas também têm seed independente: variar tradições não desloca povos nem civilizações.
  const cultureRng=worldSeedRandom(worldModuleSeed(seed,'cultures',territory.seed_scope||territory.name));
  const cultureName=()=>{const a=['Ael','Vor','Kha','Ery','Thal','Nym','Or','Zha','Vel','Ar','Dra','Ith','Mor','Syl','Kael','Ul','Vael','Rha','Tor','Sha'];const b=['oria','andor','yss','heim','ara','eth','uun','gard','elis','hane','dria','oth','mere','anth','ael','yra','dun','esh'];return a[Math.floor(cultureRng()*a.length)]+b[Math.floor(cultureRng()*b.length)];};
  // Cultura e influência cultural não são sinônimos de fronteira política. Cada civilização recebe uma área cultural própria, menor e potencialmente sobreposta a outras.
  for(const civ of civilizations){
    const cx=popCenter.x,cy=popCenter.y,rx=.055+cultureRng()*.075,ry=rx*(.55+cultureRng()*.7),polygon=[];
    for(let i=0;i<18;i++){const a=(Math.PI*2*i)/18,warp=.78+cultureRng()*.38;polygon.push({x:Math.max(0,Math.min(1,cx+Math.cos(a)*rx*warp)),y:Math.max(0,Math.min(1,cy+Math.sin(a)*ry*warp))});}
    const language=`${cultureName()}ico`,religion=['Tradição dos Ancestrais','Caminho das Três Chamas','Culto das Estrelas','Fé das Águas','Panteão dos Guardiões','Pluralidade de crenças'][Math.floor(cultureRng()*6)];
    const traditionPool=['festivais sazonais','transmissão oral de histórias','artesanato regional','assembleias comunitárias','rotas de peregrinação','hospitalidade ritualizada','memória dos antepassados','celebrações de colheita','navegação por estrelas','cantos de trabalho','juramentos entre clãs','preservação de nascentes','mercados itinerantes','arquitetura adaptada ao clima','observação de ciclos celestes','guarda coletiva de trilhas'];
    const traditions=[];while(traditions.length<3){const candidate=traditionPool[Math.floor(cultureRng()*traditionPool.length)];if(!traditions.includes(candidate))traditions.push(candidate);}
    const culturalScope=['local','regional','regional','transregional'][Math.floor(cultureRng()*4)],cultureIdentity=civ.species+' de '+cultureName();
    culturalRegions.push({id:uid(),map_id:mapId,region_id:regionId,civilization_id:civ.id,name:`Área cultural ${cultureName()}`,culture_name:cultureIdentity,language,religion,traditions_json:traditions,cultural_scope:culturalScope,polygon_json:JSON.stringify(polygon),visibility:civ.visibility,player_description:`Tradições e costumes de ${cultureIdentity}, associados a ${civ.name}.`,master_notes:'Área de influência cultural procedural. Idioma, crenças e tradições são rascunhos revisáveis; não representam soberania nem fronteira política.',created_by:createdBy});
  }
  const primaryCivilization=civilizations[0]||null;if(primaryCivilization){const majority=populations.find(population=>['majority','indigenous'].includes(population.distribution_type)&&(primaryCivilization.civilization_type==='underground'||population.race===primaryCivilization.species));if(majority){majority.civilization_id=primaryCivilization.id;if(primaryCivilization.civilization_type==='underground'){majority.race=primaryCivilization.species;majority.subrace='Anão Subterrâneo';majority.distribution_type='indigenous';}}}
  return {civilizations,settlements,networks,nodes,entities,discoveries,populations,culturalRegions};
}
function worldGenerateCrossBorderPopulations(seed,mapId,land,createdBy='',raceCatalog=[],context={}){
  const territories=land?.territories||[],boundary=land?.polygon||[];if(territories.length<2||boundary.length<3)return[];
  const rng=worldSeedRandom(worldModuleSeed(seed,'peoples',String(land.name||mapId)+':transregional'));
  if(rng()>.58)return[];
  const fallback=[{race:'Humano',name:'Povos das Fronteiras'},{race:'Elfo',name:'Elfos Errantes'},{race:'Anão',name:'Clãs Itinerantes'},{race:'Dracônico',name:'Sangue Nômade'}];
  const catalog=raceCatalog?.length?raceCatalog:fallback,count=rng()>.82?2:1,out=[];
  const environments=(context.biomes||land.biomes||[]).map(b=>[b.subtype,b.family,b.climate_class,b.climate].filter(Boolean).join(' ')).join(' ').toLowerCase();
  for(let i=0;i<count;i++){
    const selected=catalog[Math.floor(rng()*catalog.length)]||fallback[0],distributionPool=['nomadic','seasonal','diaspora','isolated','indigenous'];
    const distribution_type=distributionPool[Math.floor(rng()*distributionPool.length)],point=worldRandomPointInPolygon(rng,boundary);
    const radius=clamp(.035+rng()*.12,.02,.2),population_estimate=Math.round(600+rng()*48000);
    const name=(distribution_type==='nomadic'?'Caravana':distribution_type==='seasonal'?'Povo Sazonal':distribution_type==='diaspora'?'Diáspora':distribution_type==='isolated'?'Enclave Isolado':'Povo Originário')+' de '+['Ael','Vor','Kha','Ery','Thal','Nym','Or','Zha'][Math.floor(rng()*8)]+['oria','andor','yss','heim','ara','eth','uun','gard'][Math.floor(rng()*8)];
    out.push({id:uid(),map_id:mapId,region_id:null,civilization_id:null,name,race:selected.race||'Humano',subrace:selected.name||'',distribution_type,population_estimate,share_percent:0,x:point.x,y:point.y,influence_radius:radius,adaptation:/polar|glacial|tundra/.test(environments)?'Migração e abrigo adaptados a ambientes frios.':/desert|arid|savanna/.test(environments)?'Rotas móveis adaptadas a ambientes secos e sazonais.':'Mobilidade territorial que atravessa fronteiras políticas.',culture_note:'Grupo transregional independente de cidades, reinos e civilizações; sua área de influência pode cruzar vários territórios.',visibility:rng()<.16?'hinted':'public',created_by:createdBy});
  }
  return out;
}
function worldGenerateCrossBorderPopulationsWithRevisions(seed,mapId,land,createdBy,raceCatalog,context,revisions={}){
  return worldWithModuleSeedRevisions(revisions,()=>worldGenerateCrossBorderPopulations(seed,mapId,land,createdBy,raceCatalog,context));
}
function worldGenerateCrossBorderCulturalRegions(seed,mapId,land,createdBy='',context={}){
  const territories=land?.territories||[],boundary=land?.polygon||[];
  if(territories.length<2||boundary.length<3)return[];
  const rng=worldSeedRandom(worldModuleSeed(seed,'cultures',String(land.name||mapId)+':transregional'));
  if(rng()>.62)return[];
  const palette=['#8b72a8','#a27c9c','#6e91a8','#9b8b62'];
  const cells=worldVoronoiRegions(rng,boundary,Math.max(4,Math.min(7,territories.length)),palette,i=>'Área cultural '+(i+1));
  const candidates=cells.map(cell=>({cell,area:Math.abs(worldPolygonArea(cell.polygon)),territoryCount:territories.filter(t=>worldPolygonInteriorsOverlap(cell.polygon,t.polygon||[])).length})).filter(item=>item.cell.polygon?.length>=3&&item.territoryCount>=2&&worldPolygonIsSimple(item.cell.polygon)).sort((a,b)=>b.territoryCount-a.territoryCount||a.area-b.area);
  const chosen=candidates[0]?.cell||{polygon:boundary};
  const populations=context.populations||[],cultures=context.culturalRegions||[];
  const leading=[...populations].sort((a,b)=>Number(b.share_percent||0)-Number(a.share_percent||0))[0];
  const sourceCulture=cultures.find(c=>String(c.religion||'').trim())||cultures[0]||{};
  const name=String(land.name||'Região')+' — Tradição Transregional';
  const cultureName=leading?.race?'Tradição '+leading.race+' de '+land.name:'Cultura Transregional de '+land.name;
  const language=sourceCulture.language||'Língua '+['Ael','Vor','Kha','Ery','Thal','Nym','Or','Zha'][Math.floor(rng()*8)]+['ori','andor','yss','heim','ara','eth','uun','gard'][Math.floor(rng()*8)];
  const religion=sourceCulture.religion||'Tradições espirituais locais';
  const traditions=['Rotas de troca e parentesco que atravessam fronteiras políticas','Celebrações sazonais compartilhadas por comunidades de diferentes reinos','Narrativas orais preservadas por comunidades migrantes'];
  if(rng()<.5)traditions.push('Santuários e locais de memória mantidos por comunidades de mais de um território');
  return[{id:uid(),map_id:mapId,region_id:null,civilization_id:null,name,culture_name:cultureName,language,religion,traditions_json:traditions,cultural_scope:leading?.distribution_type==='diaspora'?'diaspora':'transregional',polygon_json:JSON.stringify(chosen.polygon),visibility:rng()<.18?'hinted':'public',player_description:'Uma tradição cultural que atravessa fronteiras políticas e conecta comunidades de diferentes territórios.',master_notes:'Área cultural gerada independentemente da soberania. A geometria cobre pelo menos dois territórios quando possível; pode atravessar reinos e coexistir com outras camadas.',created_by:createdBy}];
}
function worldGenerateCrossBorderCulturalRegionsWithRevisions(seed,mapId,land,createdBy,context,revisions={}){
  return worldWithModuleSeedRevisions(revisions,()=>worldGenerateCrossBorderCulturalRegions(seed,mapId,land,createdBy,context));
}
function worldGenerateSpecialRegions(seed,mapId,land,biomeMix='varied',createdBy='',context={}){
  const boundary=land?.polygon||[];if(boundary.length<3)return[];
  const rng=worldSeedRandom(worldModuleSeed(seed,'special_regions',land.name||'continent'));
  const biomes=context.biomes||land.biomes||[],populations=context.populations||[],cultures=context.culturalRegions||[];
  const environment=biomes.map(b=>[b.subtype,b.family,b.label,b.climate_class,b.climate].filter(Boolean).join(' ')).join(' ').toLowerCase();
  const faithSignal=cultures.some(c=>String(c.religion||'').trim());
  const racialSignal=populations.some(p=>String(p.race||'').trim()||['indigenous','isolated','diaspora'].includes(p.distribution_type));
  const magicSignal=biomes.some(b=>b.family!=='natural'||Number(b.magic_intensity||0)>=35);
  const chance=clamp((biomeMix==='natural'?.055:biomeMix==='fantastic'?.62:.28)+(magicSignal?.16:0)+(faithSignal?.07:0)+(racialSignal?.04:0),.02,.88);
  if(rng()>chance)return[];
  const count=biomeMix==='fantastic'&&rng()<.34?2:1;
  const palette=['#8e65b5','#a45c73','#5479a5','#8c8050','#6f8f75','#a46b48'];
  const cells=worldVoronoiRegions(rng,boundary,Math.max(7,count*6),palette,i=>'Região incomum '+(i+1));
  if(!cells.length)return[];
  const landArea=Math.max(1e-9,Math.abs(worldPolygonArea(boundary)));
  const candidates=cells.map(cell=>({...cell,area:Math.abs(worldPolygonArea(cell.polygon))})).filter(cell=>cell.polygon?.length>=3&&worldPolygonIsSimple(cell.polygon)).sort((a,b)=>a.area-b.area);
  if(!candidates.length)return[];
  const types=['anomaly','cursed','divine','demonic','spatial_distortion','dimensional_overlap','forbidden','temporal','sacred','corrupted','physical_law','other'];
  const labels={anomaly:'Anomalia de',cursed:'Terras Amaldiçoadas de',divine:'Domínio Divino de',demonic:'Domínio Demoníaco de',spatial_distortion:'Distorção Espacial de',dimensional_overlap:'Sobreposição Dimensional de',forbidden:'Terras Proibidas de',temporal:'Anomalia Temporal de',sacred:'Terras Sagradas de',corrupted:'Terras Corrompidas de',physical_law:'Zona de Leis Alteradas de',other:'Região Singular de'};
  const names=['A Velha','Eclipse','Véu','Coroa','Silêncio','Cicatriz','Limiar','Abismo','Aurora','Último'];
  const out=[];
  for(let i=0;i<count;i++){
    const pick=Math.min(candidates.length-1,Math.floor((.08+rng()*.72)*candidates.length)),cell=candidates.splice(pick,1)[0]||candidates[0];if(!cell)break;
    let type;
    if(/infernal|demonic|volcanic|magma|lava/.test(environment)&&rng()<.65)type='demonic';
    else if(faithSignal&&rng()<.55)type='sacred';
    else if(racialSignal&&rng()<.18)type='anomaly';
    else if(/glacial|polar|tundra|temporal/.test(environment)&&rng()<.35)type='temporal';
    else if(magicSignal&&rng()<.5)type=['anomaly','dimensional_overlap','spatial_distortion','physical_law'][Math.floor(rng()*4)];
    else type=types[Math.floor(rng()*types.length)];
    const ratio=cell.area/landArea,scope=ratio>.24?'continental':ratio>.075?'regional':'local';
    const intensity=clamp(Math.round(24+rng()*72),0,100),danger=clamp(Math.round((type==='demonic'||type==='cursed'||type==='forbidden'?4:2)+rng()*6),0,10);
    const visibilityRoll=rng(),visibility=['cursed','demonic','forbidden','corrupted'].includes(type)&&visibilityRoll<.58?'secret':visibilityRoll<.2?'hidden':visibilityRoll<.48?'hinted':'public';
    const title=labels[type]+' '+names[Math.floor(rng()*names.length)]+' '+(land.name||'do continente');
    const playerDescription=visibility==='public'?'Uma área marcada por '+(type==='sacred'?'uma influência sagrada':type==='temporal'?'alterações no fluxo temporal':type==='demonic'?'uma presença demoníaca':type==='divine'?'uma influência divina':'fenômenos incomuns')+'. Os efeitos variam conforme a região.':visibility==='hinted'?'Há sinais de fenômenos incomuns nesta área, mas sua natureza ainda não foi identificada.':'';
    out.push({id:uid(),map_id:mapId,region_id:null,name:title,special_type:type,effect_scope:scope,intensity,danger_level:danger,polygon_json:JSON.stringify(cell.polygon),rules_json:{generation:'special-regions-v1',scope,overlaps_allowed:true,territory_independent:true,signals:{biome:magicSignal,climate:biomes.some(b=>!!(b.climate_class||b.climate)),faith:faithSignal,race:racialSignal,population:populations.length>0}},effects_json:{type,intensity,danger_level:danger,environmental_modifier:'procedural-lore',mechanics:'requires-master-definition'},entry_conditions:visibility==='secret'?'Condições de descoberta definidas pelo Mestre.':'Investigar os sinais e compreender a natureza da região.',visibility,player_description:playerDescription,master_notes:'Gerada proceduralmente na camada independente de regiões especiais. Pode atravessar fronteiras políticas e sobrepor biomas, culturas e povos. Sinais ambientais: '+(environment||'não especificados')+'. Grupos populacionais considerados: '+populations.length+'.',created_by:createdBy});
  }
  return out;
}
function worldGenerateSpecialRegionsWithRevisions(seed,mapId,land,biomeMix,createdBy,context,revisions={}){
  return worldWithModuleSeedRevisions(revisions,()=>worldGenerateSpecialRegions(seed,mapId,land,biomeMix,createdBy,context));
}
function worldGenerationLoreFingerprint(lore={}){
  const project=(rows,keys)=>(rows||[]).map(row=>Object.fromEntries(keys.map(key=>[key,row[key]??null]))).sort((a,b)=>stableAdminJson(a).localeCompare(stableAdminJson(b)));
  return {
    civilizations:project(lore.civilizations,['name','species','civilization_type','population_estimate','government','social_structure','culture','disposition','technology_level','visibility','player_name','player_description','reveal_conditions_json','master_notes']),
    culturalRegions:project(lore.culturalRegions,['name','culture_name','language','religion','traditions_json','cultural_scope','polygon_json','visibility','player_description','master_notes']),
    populations:project(lore.populations,['name','race','subrace','distribution_type','population_estimate','share_percent','x','y','influence_radius','adaptation','culture_note','visibility']),
    settlements:project(lore.settlements,['name','settlement_type','surface_status','concealment','x','y','population_estimate','infrastructure','prosperity','visibility','player_name','player_description','access_conditions','master_notes']),
    networks:project(lore.networks,['name','network_type','activation_requirement','access_rule','visibility','master_notes']),
    nodes:project(lore.nodes,['name','pair_key','x','y','status','activation_hint','master_notes']),
    entities:project(lore.entities,['name','species','entity_kind','classification','threat_level','x','y','temperament','personality_json','behavior_json','lifecycle_json','cycle_state','reward_json','visibility','player_name','player_description','master_notes']),
    discoveries:project(lore.discoveries,['title','discovery_type','status','visibility','point','observation_dc','investigation_dc','magic_dc','conditions_json','reward_json','player_hint','master_notes']),
    specialRegions:project(lore.specialRegions,['name','special_type','effect_scope','intensity','danger_level','polygon_json','rules_json','effects_json','entry_conditions','visibility','player_description','master_notes'])
  };
}
function worldBuildGenerationLorePreview(generated,mapId,createdBy,raceCatalog,revisions={}){
  const preview={civilizations:[],culturalRegions:[],populations:[],settlements:[],networks:[],nodes:[],entities:[],discoveries:[],specialRegions:[]};
  for(const land of generated.landmasses||[]){
    const context={biomes:[...(land.biomes||[])],populations:[],culturalRegions:[],civilizations:[]};
    for(const territory of land.territories||[]){
      const regionId='preview-region:'+String(land.name)+':'+String(territory.name);
      const lore=worldGenerateTerritoryLoreWithRevisions(generated.seed,mapId,regionId,{...territory,seed_scope:String(land.name)+':'+String(territory.name)},territory.biomes||[],createdBy,raceCatalog,revisions);
      for(const key of ['civilizations','culturalRegions','populations','settlements','networks','nodes','entities','discoveries'])preview[key].push(...(lore[key]||[]));
      context.biomes.push(...(territory.biomes||[]));context.populations.push(...(lore.populations||[]));context.culturalRegions.push(...(lore.culturalRegions||[]));context.civilizations.push(...(lore.civilizations||[]));
    }
    const crossBorderPopulations=worldGenerateCrossBorderPopulationsWithRevisions(generated.seed,mapId,land,createdBy,raceCatalog,context,revisions);
    preview.populations.push(...crossBorderPopulations);context.populations.push(...crossBorderPopulations);
    const crossBorderCultures=worldGenerateCrossBorderCulturalRegionsWithRevisions(generated.seed,mapId,land,createdBy,context,revisions);
    preview.culturalRegions.push(...crossBorderCultures);context.culturalRegions.push(...crossBorderCultures);
    preview.specialRegions.push(...worldGenerateSpecialRegionsWithRevisions(generated.seed,mapId,land,generated.biomeMix,createdBy,context,revisions));
  }
  for(const island of generated.islands||[])preview.specialRegions.push(...worldGenerateSpecialRegionsWithRevisions(generated.seed,mapId,island,generated.biomeMix,createdBy,{biomes:[],populations:[],culturalRegions:[]},revisions));
  return preview;
}
function worldGenerateTerritoryLoreWithRevisions(seed,mapId,regionId,territory,biomes,createdBy,raceCatalog,revisions={}){
  return worldWithModuleSeedRevisions(revisions,()=>worldGenerateTerritoryLore(seed,mapId,regionId,territory,biomes,createdBy,raceCatalog));
}
function worldLoreInsertStatements(env,lore,createdBy){
  const out=[];
  for(const c of lore.civilizations||[])out.push(env.DB.prepare(`INSERT INTO world_civilizations(id,map_id,region_id,biome_id,name,species,civilization_type,population_estimate,government,social_structure,culture,disposition,technology_level,visibility,player_name,player_description,reveal_conditions_json,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(c.id,c.map_id,c.region_id,c.biome_id,c.name,c.species,c.civilization_type,c.population_estimate,c.government,c.social_structure,c.culture,c.disposition,c.technology_level,c.visibility,c.player_name,c.player_description,JSON.stringify(c.reveal_conditions_json||{}),c.master_notes,createdBy));
  for(const c of lore.culturalRegions||[])out.push(env.DB.prepare(`INSERT INTO world_cultural_regions(id,map_id,region_id,civilization_id,name,culture_name,language,religion,traditions_json,cultural_scope,polygon_json,visibility,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(c.id,c.map_id,c.region_id,c.civilization_id,c.name,c.culture_name,c.language,c.religion,JSON.stringify(c.traditions_json||[]),c.cultural_scope,c.polygon_json,c.visibility,c.player_description,c.master_notes,createdBy));
  for(const p of lore.populations||[])out.push(env.DB.prepare(`INSERT INTO world_population_regions(id,map_id,region_id,civilization_id,name,race,subrace,distribution_type,population_estimate,share_percent,x,y,influence_radius,adaptation,culture_note,visibility,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(p.id,p.map_id,p.region_id,p.civilization_id,p.name,p.race,p.subrace,p.distribution_type,p.population_estimate,p.share_percent,p.x,p.y,p.influence_radius,p.adaptation,p.culture_note,p.visibility,createdBy));
  for(const s of lore.settlements||[])out.push(env.DB.prepare(`INSERT INTO world_settlements(id,map_id,region_id,biome_id,civilization_id,name,settlement_type,surface_status,concealment,x,y,population_estimate,infrastructure,prosperity,visibility,player_name,player_description,access_conditions,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(s.id,s.map_id,s.region_id,s.biome_id,s.civilization_id,s.name,s.settlement_type,s.surface_status,s.concealment,s.x,s.y,s.population_estimate,s.infrastructure,s.prosperity,s.visibility,s.player_name,s.player_description,s.access_conditions,s.master_notes,createdBy));
  for(const n of lore.networks||[])out.push(env.DB.prepare(`INSERT INTO world_rune_networks(id,map_id,region_id,civilization_id,name,network_type,activation_requirement,access_rule,visibility,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(n.id,n.map_id,n.region_id,n.civilization_id,n.name,n.network_type,n.activation_requirement,n.access_rule,n.visibility,n.master_notes,createdBy));
  for(const n of lore.nodes||[])out.push(env.DB.prepare(`INSERT INTO world_rune_nodes(id,network_id,map_id,settlement_id,name,pair_key,x,y,status,activation_hint,master_notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(n.id,n.network_id,n.map_id,n.settlement_id,n.name,n.pair_key,n.x,n.y,n.status,n.activation_hint,n.master_notes));
  for(const e of lore.entities||[])out.push(env.DB.prepare(`INSERT INTO world_entities(id,map_id,region_id,biome_id,name,species,entity_kind,classification,threat_level,x,y,temperament,personality_json,behavior_json,lifecycle_json,cycle_state,next_cycle_at,egg_available_at,reward_json,visibility,player_name,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(e.id,e.map_id,e.region_id,e.biome_id,e.name,e.species,e.entity_kind,e.classification,e.threat_level,e.x,e.y,e.temperament,JSON.stringify(e.personality_json||{}),JSON.stringify(e.behavior_json||{}),JSON.stringify(e.lifecycle_json||{}),e.cycle_state,e.next_cycle_at||null,e.egg_available_at||null,JSON.stringify(e.reward_json||{}),e.visibility,e.player_name,e.player_description,e.master_notes,createdBy));
  for(const d of lore.discoveries||[])out.push(env.DB.prepare(`INSERT INTO world_discoveries(id,map_id,region_id,biome_id,title,discovery_type,status,visibility,x,y,observation_dc,investigation_dc,magic_dc,conditions_json,reward_json,reveals_json,player_hint,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(d.id,d.map_id,d.region_id,d.biome_id,d.title,d.discovery_type,d.status,d.visibility,d.point.x,d.point.y,d.observation_dc,d.investigation_dc,d.magic_dc,JSON.stringify(d.conditions_json||{}),JSON.stringify(d.reward_json||{}),JSON.stringify(d.reveals_json||{}),d.player_hint,d.master_notes,createdBy));
  for(const r of lore.specialRegions||[])out.push(env.DB.prepare(`INSERT INTO world_special_regions(id,map_id,region_id,name,special_type,effect_scope,intensity,danger_level,polygon_json,rules_json,effects_json,entry_conditions,visibility,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(r.id,r.map_id,r.region_id,r.name,r.special_type,r.effect_scope,r.intensity,r.danger_level,r.polygon_json,JSON.stringify(r.rules_json||{}),JSON.stringify(r.effects_json||{}),r.entry_conditions,r.visibility,r.player_description,r.master_notes,createdBy));
  return out;
}

async function worldMapPhysicalForBiome(env,map){
  let current=map,depth=0;
  while(current&&depth++<12){
    try{const meta=JSON.parse(current.region_data_json||'{}');if(meta?.physical?.temperature&&meta?.physical?.width&&meta?.physical?.height)return meta.physical;}catch{}
    if(!current.parent_id)break;
    current=await env.DB.prepare('SELECT id,parent_id,region_data_json FROM world_maps WHERE id=?').bind(current.parent_id).first();
  }
  return null;
}

function worldBioMendHabitatScore(values={}){
  const fertility=clamp(asInt(values.fertility,50),0,100),climateFit=clamp(asInt(values.climateFit,65),0,100),resourceScore=clamp(asInt(values.resourceScore,55),0,100),biodiversity=clamp(asInt(values.biodiversity,35),0,100),danger=clamp(asInt(values.danger,1),1,5),declinePenalty=clamp(asInt(values.declinePenalty,0),0,25);
  return clamp(Math.round(fertility*.28+climateFit*.25+resourceScore*.18+biodiversity*.17+(100-danger*12)*.12-declinePenalty),0,100);
}
function worldBioMendSeverity(score){
  const value=clamp(asInt(score,0),0,100);
  return value>=75?'stable':value>=55?'watch':value>=35?'stressed':'critical';
}
function worldBioMendClimateFit(subtype,family,climateClass){
  const code=String(climateClass||'unknown');
  if(!code||code==='unknown')return 65;
  if(['fantastic','mystical','anomalous','legendary','habitat'].includes(family))return 82;
  const rules={
    'tropical-forest':c=>c.startsWith('A')?100:c.startsWith('C')?65:30,
    'temperate-forest':c=>c.startsWith('C')?100:c.startsWith('D')?75:45,
    'boreal-taiga':c=>c.startsWith('D')?100:(c==='ET'||c==='EF')?70:35,
    'grassland':c=>c.startsWith('B')||c.startsWith('C')||c.startsWith('D')?92:65,
    'savanna':c=>c==='Aw'||c==='BS'||c.startsWith('A')?96:50,
    'arid-desert':c=>c.startsWith('B')?100:25,
    'wetlands':c=>c.startsWith('A')||c.startsWith('C')?96:42,
    'alpine-mountains':c=>c==='H'||c.startsWith('D')||c==='ET'?100:55,
    'tundra':c=>c==='ET'||c==='EF'||c.startsWith('D')?100:35,
    'glacial-fields':c=>c==='EF'||c==='ET'?100:30,
    'volcanic-caldera':c=>c==='H'?92:75,
    'abyssal-chasm':c=>80,
    'coastal-biome':c=>c.startsWith('A')||c.startsWith('C')?90:60
  };
  const score=rules[subtype];
  return score?score(code):72;
}

function buildWorldBiomeInsert(env,id,mapId,regionId,biome,createdBy){
  return env.DB.prepare(`INSERT INTO world_map_biomes(id,map_id,region_id,name,family,subtype,climate,climate_class,mean_temperature,annual_precipitation,moisture_index,altitude_index,slope_index,seasonal_variability,transition_index,ecology_scale,vegetation_scale,fauna_scale,magic_intensity,danger_level,fertility,visibility,color,polygon_json,traits_json,flora_json,fauna_json,resources_json,player_description,discovery_hint,master_notes,is_primary,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id,mapId,regionId,safeText(biome.name,120)||'Bioma sem nome',safeText(biome.family,40)||'natural',safeText(biome.subtype,80)||'temperate-forest',safeText(biome.climate,100),safeText(biome.climate_class,12)||'unknown',biome.mean_temperature!==null&&biome.mean_temperature!==undefined&&Number.isFinite(Number(biome.mean_temperature))?Number(biome.mean_temperature):null,biome.annual_precipitation!==null&&biome.annual_precipitation!==undefined&&Number.isFinite(Number(biome.annual_precipitation))?Number(biome.annual_precipitation):null,biome.moisture_index!==null&&biome.moisture_index!==undefined&&Number.isFinite(Number(biome.moisture_index))?Number(biome.moisture_index):null,biome.altitude_index!==null&&biome.altitude_index!==undefined&&Number.isFinite(Number(biome.altitude_index))?Number(biome.altitude_index):null,biome.slope_index!==null&&biome.slope_index!==undefined&&Number.isFinite(Number(biome.slope_index))?Number(biome.slope_index):null,biome.seasonal_variability!==null&&biome.seasonal_variability!==undefined&&Number.isFinite(Number(biome.seasonal_variability))?Number(biome.seasonal_variability):null,clamp(asInt(biome.transition_index),0,100),safeText(biome.ecology_scale,40)||'normal',safeText(biome.vegetation_scale,40)||'normal',safeText(biome.fauna_scale,40)||'normal',clamp(asInt(biome.magic_intensity),0,100),clamp(asInt(biome.danger_level,1),1,5),clamp(asInt(biome.fertility),0,100),['public','hinted','hidden','secret'].includes(biome.visibility)?biome.visibility:'public',/^#[0-9a-f]{6}$/i.test(biome.color||'')?biome.color:'#5b8065',JSON.stringify(Array.isArray(biome.polygon)?biome.polygon:[]),JSON.stringify(Array.isArray(biome.traits)?biome.traits:[]),JSON.stringify(Array.isArray(biome.flora)?biome.flora:[]),JSON.stringify(Array.isArray(biome.fauna)?biome.fauna:[]),JSON.stringify(Array.isArray(biome.resources)?biome.resources:[]),safeText(biome.player_description,1600),safeText(biome.discovery_hint,1000),safeText(biome.master_notes,3000),biome.is_primary?1:0,createdBy);
}

function worldSimulationStatDefaults(civilization){
  const population=Math.max(0,Number(civilization?.population_estimate||0));
  return {population,military_power:Math.max(100,Math.round(population*.025)),treasury:Math.max(1000,Math.round(population*.5)),morale:55,supplies:60,stability:55};
}

async function worldAdvanceSimulationCycle(env,mapId,days,actorId=null,source='manual',at=new Date()){
  days=clamp(asInt(days,1),1,365);
  const map=await env.DB.prepare('SELECT id,name FROM world_maps WHERE id=?').bind(mapId).first();
  if(!map)return {ok:false,status:404,message:'Mapa não encontrado.'};
  await env.DB.prepare(`INSERT OR IGNORE INTO world_simulation_state(map_id,world_day,current_cycle,mode,days_per_tick,interval_minutes) VALUES(?,1,0,'paused',1,60)`).bind(mapId).run();
  const state=await env.DB.prepare('SELECT * FROM world_simulation_state WHERE map_id=?').bind(mapId).first();
  const dayStart=Math.max(1,Number(state.world_day||1)),dayEnd=dayStart+days,cycleNumber=Number(state.current_cycle||0)+1;
  let cycleId=uid();
  const existingCycle=await env.DB.prepare('SELECT id,status,created_at FROM world_simulation_cycles WHERE map_id=? AND cycle_number=?').bind(mapId,cycleNumber).first();
  if(existingCycle){
    const ageMs=Date.now()-Date.parse(String(existingCycle.created_at||'' ).replace(' ','T')+'Z');
    if(existingCycle.status==='completed')return {ok:false,status:409,message:'Este ciclo já foi concluído. Atualize o mapa para carregar o calendário mais recente.'};
    if(existingCycle.status==='processing'&&Number.isFinite(ageMs)&&ageMs<10*60*1000)return {ok:false,status:409,message:'Outro ciclo está sendo processado para este mundo. Aguarde a conclusão e atualize a página.'};
    cycleId=existingCycle.id;
    const takeover=await env.DB.prepare(`UPDATE world_simulation_cycles SET day_start=?,day_end=?,days_advanced=?,source=?,status='processing',summary_json='{}',created_by=?,completed_at=NULL,created_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=? AND status=? AND created_at=?`)
      .bind(dayStart,dayEnd,days,source,actorId,cycleId,existingCycle.status,existingCycle.created_at).run();
    if(!(Number(takeover?.meta?.changes||0)>0))return {ok:false,status:409,message:'Outro ciclo assumiu o processamento deste mundo. Atualize a página e tente novamente.'};
  }else{
    const reservation=await env.DB.prepare(`INSERT OR IGNORE INTO world_simulation_cycles(id,map_id,cycle_number,day_start,day_end,days_advanced,source,status,summary_json,created_by) VALUES(?,?,?,?,?,?,?,'processing','{}',?)`)
      .bind(cycleId,mapId,cycleNumber,dayStart,dayEnd,days,source,actorId).run();
    if(!(Number(reservation?.meta?.changes||0)>0))return {ok:false,status:409,message:'Outro ciclo está sendo processado para este mundo. Atualize a página e tente novamente.'};
  }

  const statements=[];
  const addEvent=(warId,frontId,regionId,eventType,visibility,publicSummary,masterNotes)=>{
    statements.push(env.DB.prepare(`INSERT INTO world_world_events(id,map_id,war_id,front_id,region_id,event_type,world_day,visibility,public_summary,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(uid(),mapId,warId||null,frontId||null,regionId||null,eventType,dayEnd,visibility||'public',safeText(publicSummary,1000),safeText(masterNotes,3000),actorId));
  };
  const summary={days,dayStart,dayEnd,warsUpdated:0,frontsUpdated:0,territoriesCaptured:0,regionsAffected:0,diplomaticRelationsUpdated:0,eventsCreated:0,resourcesRegenerated:0,populationsIncreased:0,populationsDecreased:0,populationsExtinct:0};
  const affectedRegionIds=new Set();
  try{
    // Leituras em lote: evita uma consulta D1 por recurso/espécie e respeita os limites por invocação.
    const [resources,profiles,economyRows,resourceStockRows]=await Promise.all([
      env.DB.prepare('SELECT id,stock,max_stock,regeneration_per_day FROM world_resources WHERE map_id=? AND active=1').bind(mapId).all(),
      env.DB.prepare(`SELECT ep.*,b.fertility,b.magic_intensity,b.danger_level FROM world_ecology_profiles ep LEFT JOIN world_map_biomes b ON b.id=ep.biome_id WHERE ep.map_id=?`).bind(mapId).all(),
      env.DB.prepare('SELECT region_id,food_security,resource_availability FROM world_region_economy WHERE map_id=?').bind(mapId).all(),
      env.DB.prepare(`SELECT region_id,COALESCE(SUM(stock),0) AS stock,COALESCE(SUM(max_stock),0) AS cap FROM world_resources WHERE map_id=? AND active=1 AND category IN ('food','herb','water') GROUP BY region_id`).bind(mapId).all()
    ]);
    const economyByRegion=new Map((economyRows.results||[]).map(row=>[row.region_id,row]));
    const resourceStockByRegion=new Map((resourceStockRows.results||[]).map(row=>[row.region_id,row]));
    for(const resource of resources.results||[]){
      const stock=Math.min(Number(resource.max_stock||0),Number(resource.stock||0)+Number(resource.regeneration_per_day||0)*days);
      if(stock!==Number(resource.stock||0)){statements.push(env.DB.prepare(`UPDATE world_resources SET stock=?,updated_at=datetime('now') WHERE id=?`).bind(stock,resource.id));summary.resourcesRegenerated++;}
    }
    for(const profile of profiles.results||[]){
      const economy=economyByRegion.get(profile.region_id),resourceStock=resourceStockByRegion.get(profile.region_id);
      const food=Number(economy?.food_security??50),cap=Number(resourceStock?.cap||0),stock=Number(resourceStock?.stock||0),foodSupply=cap>0?clamp(Math.round(stock/cap*100),0,100):food;
      const fertility=Number(profile.fertility??50),danger=Number(profile.danger_level??0),magic=Number(profile.magic_intensity??0);
      const habitat=clamp(Math.round(fertility*.42+food*.28+foodSupply*.2+Math.min(100,magic)*.1-danger*2),0,100);
      const before=Math.max(0,Number(profile.population_estimate||0)),rate=clamp(Number(profile.reproduction_rate||0),0,100)/10000;
      const factor=clamp((habitat-22)/45,-1,1.6),stress=habitat<28?before*((28-habitat)/10000)*days:0;
      let after=clamp(Math.round(before+before*rate*factor*days-stress),0,2147483647);
      if(before>0&&after===before&&habitat<18)after=Math.max(0,before-1);
      const delta=after-before,trend=delta>0?'growing':delta<0?'declining':'stable';
      let activity=profile.activity_state;if(after===0){activity='extinct';summary.populationsExtinct++;}else if(habitat<20&&delta<0)activity='declining';else if(activity==='declining'&&habitat>=45)activity='active';
      if(delta>0)summary.populationsIncreased++;else if(delta<0)summary.populationsDecreased++;
      const note=habitat<25?'Estresse ambiental durante o avanço do calendário mundial.':habitat>72?'Habitat favorável durante o avanço do calendário mundial.':'Condições ecológicas relativamente estáveis.';
      statements.push(env.DB.prepare(`UPDATE world_ecology_profiles SET population_estimate=?,population_trend=?,activity_state=?,last_simulated_at=datetime('now'),updated_at=datetime('now') WHERE id=?`).bind(after,trend,activity,profile.id));
      statements.push(env.DB.prepare(`INSERT INTO world_ecology_history(id,map_id,profile_id,entity_id,days_advanced,population_before,population_after,population_delta,habitat_score,trend_before,trend_after,simulation_note,advanced_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(uid(),mapId,profile.id,profile.entity_id,days,before,after,delta,habitat,profile.population_trend||'stable',trend,note,actorId));
    }

    const [warRows,civilizationRows,frontRows,controlRows,relationRows]=await Promise.all([
      env.DB.prepare(`SELECT * FROM world_wars WHERE map_id=? AND status='active' ORDER BY created_at,id`).bind(mapId).all(),
      env.DB.prepare(`SELECT c.*,s.id AS stats_id,s.population AS stats_population,s.military_power,s.treasury,s.morale,s.supplies,s.stability FROM world_civilizations c LEFT JOIN world_civilization_stats s ON s.civilization_id=c.id WHERE c.map_id=?`).bind(mapId).all(),
      env.DB.prepare(`SELECT * FROM world_war_fronts WHERE map_id=? AND status IN ('active','attacker_advance','defender_advance') ORDER BY id`).bind(mapId).all(),
      env.DB.prepare(`SELECT region_id,controller_civilization_id FROM world_territory_control WHERE map_id=?`).bind(mapId).all(),
      env.DB.prepare(`SELECT * FROM world_political_relations WHERE map_id=? AND relation_type<>'war'`).bind(mapId).all()
    ]);
    const civMap=new Map((civilizationRows.results||[]).map(c=>[c.id,{row:c,population:Number(c.stats_population??c.population_estimate??0),military_power:Number(c.military_power??worldSimulationStatDefaults(c).military_power),treasury:Number(c.treasury??worldSimulationStatDefaults(c).treasury),morale:Number(c.morale??55),supplies:Number(c.supplies??60),stability:Number(c.stability??55)}]));
    const frontsByWar=new Map();for(const front of frontRows.results||[]){if(!frontsByWar.has(front.war_id))frontsByWar.set(front.war_id,[]);frontsByWar.get(front.war_id).push(front);}
    const controlByRegion=new Map((controlRows.results||[]).map(row=>[row.region_id,row.controller_civilization_id]));
    const statsTouched=new Set();
    for(const war of warRows.results||[]){
      const attacker=civMap.get(war.aggressor_civilization_id),defender=civMap.get(war.defender_civilization_id);
      if(!attacker||!defender)continue;
      const fronts=frontsByWar.get(war.id)||[];
      if(!fronts.length){
        statements.push(env.DB.prepare(`UPDATE world_wars SET status='ceasefire',ended_world_day=?,updated_at=datetime('now') WHERE id=? AND status='active'`).bind(dayEnd,war.id));
        statements.push(env.DB.prepare(`UPDATE world_political_relations SET relation_type='rivalry',tension=MAX(tension,65),updated_at=datetime('now') WHERE map_id=? AND ((civilization_a_id=? AND civilization_b_id=?) OR (civilization_a_id=? AND civilization_b_id=?))`).bind(mapId,war.aggressor_civilization_id,war.defender_civilization_id,war.defender_civilization_id,war.aggressor_civilization_id));
        addEvent(war.id,null,null,'war_fronts_exhausted',war.visibility==='public'?'public':'hidden',`Os pontos de conflito de ${war.name} foram encerrados.`, 'A guerra não possuía frentes ativas e foi colocada em cessar-fogo automático.');
        summary.warsUpdated++;summary.eventsCreated++;
        continue;
      }
      let intensitySum=0,activeCount=0,frontPressure=0,activeRemaining=0;
      for(const front of fronts){
        intensitySum+=Number(front.intensity||1);activeCount++;
        const totalPower=Math.max(1,attacker.military_power+defender.military_power);
        const strength=(attacker.military_power-defender.military_power)/totalPower*28;
        const logistics=(attacker.supplies-defender.supplies)*.12;
        const morale=(attacker.morale-defender.morale)*.09;
        const stability=(attacker.stability-defender.stability)*.045;
        const rng=worldSeedRandom(`${mapId}:${war.id}:${front.id}:${dayEnd}:${cycleNumber}`);
        const uncertainty=(rng()-.5)*8;
        const scale=Math.sqrt(days/7)*(0.72+Number(front.intensity||1)*.1);
        const delta=clamp(Math.round((strength+logistics+morale+stability+uncertainty)*scale),-22,22);
        const score=clamp(Number(front.frontline_score||0)+delta,-100,100);
        const previousStatus=front.status;
        let status=score>=22?'attacker_advance':score<=-22?'defender_advance':'active';
        let controlSide=front.control_side||'defender';
        if(score>=95){status='resolved';controlSide='attacker';}
        else if(score<=-95){status='resolved';controlSide='defender';}
        statements.push(env.DB.prepare(`UPDATE world_war_fronts SET frontline_score=?,status=?,control_side=?,updated_at=datetime('now') WHERE id=?`).bind(score,status,controlSide,front.id));
        if(['active','attacker_advance','defender_advance'].includes(status))activeRemaining++;
        summary.frontsUpdated++;frontPressure+=delta;
        if(status==='resolved'&&previousStatus!=='resolved'){
          const newController=controlSide==='attacker'?war.aggressor_civilization_id:war.defender_civilization_id;
          const previousController=controlByRegion.get(front.region_id)||null;
          const territorialVisibility=front.is_public&&war.visibility==='public'?'public':'hidden';
          statements.push(env.DB.prepare(`INSERT INTO world_territory_control(id,map_id,region_id,controller_civilization_id,control_status,visibility,changed_world_day,notes,updated_by) VALUES(?,?,?,?,'occupied',?,?,?,?) ON CONFLICT(map_id,region_id) DO UPDATE SET controller_civilization_id=excluded.controller_civilization_id,control_status='occupied',visibility=excluded.visibility,changed_world_day=excluded.changed_world_day,notes=excluded.notes,updated_by=excluded.updated_by,updated_at=datetime('now')`)
            .bind(uid(),mapId,front.region_id,newController,territorialVisibility,dayEnd,`Território conquistado durante ${war.name}.`,actorId));
          statements.push(env.DB.prepare(`INSERT INTO world_territory_history(id,map_id,region_id,previous_controller_id,new_controller_id,control_status,reason,world_day,changed_by) VALUES(?,?,?,?,?,'occupied',?,?,?)`)
            .bind(uid(),mapId,front.region_id,previousController,newController,`Conquista automática na frente ${front.name} da guerra ${war.name}.`,dayEnd,actorId));
          const winner=controlSide==='attacker'?'agressor':'defensor';
          addEvent(war.id,front.id,front.region_id,'territory_captured',territorialVisibility,`${front.name}: o controle territorial mudou após o conflito.`,`${winner} venceu a frente. Score final: ${score}.`);
          summary.territoriesCaptured++;summary.eventsCreated++;
        }else if(Math.abs(delta)>=8||status!==previousStatus){
          addEvent(war.id,front.id,front.region_id,'frontline_shift',front.is_public&&war.visibility==='public'?'public':'hidden',`${front.name}: a linha de conflito se deslocou.`,`Variação ${delta}; score ${score}; intensidade ${front.intensity}.`);summary.eventsCreated++;
        }
        // O território em conflito sofre consequências econômicas graduais.
        const damage=Math.max(1,Math.round(days*Number(front.intensity||1)*.16));
        statements.push(env.DB.prepare(`UPDATE world_region_economy SET prosperity_index=MAX(0,prosperity_index-?),food_security=MAX(0,food_security-?),stability_index=MAX(0,stability_index-?),crime_index=MIN(100,crime_index+?),price_modifier=MIN(500,price_modifier+?),updated_at=datetime('now') WHERE map_id=? AND region_id=?`)
          .bind(damage,Math.max(1,Math.round(damage*.7)),damage,Math.max(1,Math.round(damage*.4)),Math.max(1,Math.round(damage*.6)),mapId,front.region_id));
        // Uma frente ativa também afeta a segurança pública e a criminalidade do território.
        const safetyLoss=Math.max(1,Math.round(days*Number(front.intensity||1)*.12));
        statements.push(env.DB.prepare(`UPDATE world_map_regions SET security=MAX(0,security-?),crime=MIN(100,crime+?) WHERE map_id=? AND id=?`)
          .bind(safetyLoss,Math.max(1,Math.round(safetyLoss*.45)),mapId,front.region_id));
        if(!affectedRegionIds.has(front.region_id)){affectedRegionIds.add(front.region_id);summary.regionsAffected++;}
      }
      const avgIntensity=intensitySum/Math.max(1,activeCount),loss=Math.max(1,Math.round(days*avgIntensity*.28));
      const attackerLoss=Math.max(0,Math.round(loss*(frontPressure<0?1.2:.85))),defenderLoss=Math.max(0,Math.round(loss*(frontPressure>0?1.2:.85)));
      attacker.military_power=Math.max(0,attacker.military_power-attackerLoss);defender.military_power=Math.max(0,defender.military_power-defenderLoss);
      attacker.supplies=clamp(attacker.supplies-Math.round(days*(1+avgIntensity*.3)),0,100);defender.supplies=clamp(defender.supplies-Math.round(days*(1+avgIntensity*.3)),0,100);
      attacker.morale=clamp(attacker.morale+(frontPressure>0?1:-2)*Math.min(5,days),0,100);defender.morale=clamp(defender.morale+(frontPressure<0?1:-2)*Math.min(5,days),0,100);
      attacker.population=Math.max(0,attacker.population-Math.round(attacker.population*Math.min(.02,days*avgIntensity*.00008)));
      defender.population=Math.max(0,defender.population-Math.round(defender.population*Math.min(.02,days*avgIntensity*.00008)));
      attacker.treasury=Math.max(0,attacker.treasury-Math.round(days*avgIntensity*25));defender.treasury=Math.max(0,defender.treasury-Math.round(days*avgIntensity*25));
      statsTouched.add(war.aggressor_civilization_id);statsTouched.add(war.defender_civilization_id);
      if(activeRemaining===0){
        statements.push(env.DB.prepare(`UPDATE world_wars SET status='ceasefire',ended_world_day=?,updated_at=datetime('now') WHERE id=? AND status='active'`).bind(dayEnd,war.id));
        statements.push(env.DB.prepare(`UPDATE world_political_relations SET relation_type='rivalry',tension=MAX(tension,65),updated_at=datetime('now') WHERE map_id=? AND ((civilization_a_id=? AND civilization_b_id=?) OR (civilization_a_id=? AND civilization_b_id=?))`).bind(mapId,war.aggressor_civilization_id,war.defender_civilization_id,war.defender_civilization_id,war.aggressor_civilization_id));
        addEvent(war.id,null,null,'war_fronts_exhausted',war.visibility==='public'?'public':'hidden',`Os pontos de conflito de ${war.name} foram encerrados.`, 'A guerra foi colocada em cessar-fogo automático; o Mestre ainda pode encerrá-la formalmente.');summary.eventsCreated++;
      }else{
        const escalation=clamp(Number(war.escalation_level||0)+Math.round(days*avgIntensity*.15),0,100);
        statements.push(env.DB.prepare(`UPDATE world_wars SET escalation_level=?,updated_at=datetime('now') WHERE id=?`).bind(escalation,war.id));
      }
      summary.warsUpdated++;
    }
    // Relações políticas evoluem lentamente conforme estabilidade e natureza do vínculo.
    for(const relation of relationRows.results||[]){
      const a=civMap.get(relation.civilization_a_id),b=civMap.get(relation.civilization_b_id);
      if(!a||!b)continue;
      const avgStability=(a.stability+b.stability)/2;
      const instability=clamp((60-avgStability)/60,0,1);
      let drift=0;
      if(relation.relation_type==='alliance')drift=-(0.12*days)*(1-instability*.75);
      else if(relation.relation_type==='trade')drift=-(0.08*days)*(1-instability*.6);
      else if(relation.relation_type==='rivalry')drift=(0.10*days)+(instability*.10*days);
      else if(relation.relation_type==='hostile')drift=(0.14*days)+(instability*.12*days);
      else if(relation.relation_type==='vassal')drift=(avgStability<40?0.12:-0.035)*days;
      else if(relation.relation_type==='neutral')drift=(Number(relation.tension||25)>25?-0.035:0.025)*days;
      const tension=clamp(Math.round(Number(relation.tension||0)+drift),0,100);
      let relationType=relation.relation_type;
      if(relationType==='rivalry'&&tension>=85)relationType='hostile';
      else if(relationType==='hostile'&&tension<=35)relationType='rivalry';
      if(tension!==Number(relation.tension||0)||relationType!==relation.relation_type){
        statements.push(env.DB.prepare(`UPDATE world_political_relations SET tension=?,relation_type=?,updated_at=datetime('now') WHERE id=?`).bind(tension,relationType,relation.id));
        summary.diplomaticRelationsUpdated++;
        if(relationType!==relation.relation_type){
          const visible=a.row.visibility==='public'&&b.row.visibility==='public';
          addEvent(null,null,null,'diplomatic_tension',visible?'public':'hidden',visible?`A relação entre ${a.row.name} e ${b.row.name} mudou para ${relationType==='hostile'?'hostilidade':'rivalidade'}.`:'Há uma alteração nas relações diplomáticas deste mundo.',`Relação ${relation.id}: ${relation.relation_type} → ${relationType}; tensão ${relation.tension} → ${tension}.`);
          summary.eventsCreated++;
        }
      }
    }
    for(const civilizationId of statsTouched){
      const s=civMap.get(civilizationId);if(!s)continue;
      if(s.row.stats_id){
        statements.push(env.DB.prepare(`UPDATE world_civilization_stats SET population=?,military_power=?,treasury=?,morale=?,supplies=?,stability=?,updated_at=datetime('now') WHERE civilization_id=?`).bind(s.population,s.military_power,s.treasury,s.morale,s.supplies,s.stability,civilizationId));
      }else{
        statements.push(env.DB.prepare(`INSERT OR IGNORE INTO world_civilization_stats(id,civilization_id,population,military_power,treasury,morale,supplies,stability) VALUES(?,?,?,?,?,?,?,?)`).bind(uid(),civilizationId,s.population,s.military_power,s.treasury,s.morale,s.supplies,s.stability));
      }
    }
    const nextTick=state.mode==='automatic'?new Date(at.getTime()+Number(state.interval_minutes||60)*60000).toISOString():null;
    const summaryJson=JSON.stringify(summary);
    statements.push(env.DB.prepare(`UPDATE world_simulation_state SET world_day=?,current_cycle=?,last_tick_at=?,next_tick_at=?,updated_by=?,updated_at=datetime('now') WHERE map_id=? AND world_day=? AND current_cycle=?`)
      .bind(dayEnd,cycleNumber,at.toISOString(),nextTick,actorId,mapId,dayStart,Number(state.current_cycle||0)));
    statements.push(env.DB.prepare(`UPDATE world_simulation_cycles SET status='completed',summary_json=?,completed_at=datetime('now') WHERE id=?`).bind(summaryJson,cycleId));
    // Um único batch D1 é transacional: se qualquer escrita falhar, todo o ciclo é revertido.
    await env.DB.batch(statements);
    return {ok:true,cycle_id:cycleId,cycle_number:cycleNumber,day_start:dayStart,day_end:dayEnd,days_advanced:days,summary};
  }catch(error){
    try{await env.DB.batch([
      env.DB.prepare(`UPDATE world_simulation_cycles SET status='failed',summary_json=?,completed_at=datetime('now') WHERE id=?`).bind(JSON.stringify({error:String(error?.message||error).slice(0,500)}),cycleId),
      ...(source==='automatic'?[env.DB.prepare(`UPDATE world_simulation_state SET mode='paused',next_tick_at=NULL,updated_at=datetime('now') WHERE map_id=?`).bind(mapId)]:[])
    ]);}catch{}
    throw error;
  }
}

async function processWorldAutomaticCycles(env,at=new Date()){
  const due=await env.DB.prepare(`SELECT * FROM world_simulation_state WHERE mode='automatic' AND next_tick_at IS NOT NULL ORDER BY next_tick_at LIMIT 5`).all();
  let processed=0,skipped=0;
  for(const state of due.results||[]){
    const dueAt=Date.parse(state.next_tick_at||'');if(!Number.isFinite(dueAt)||dueAt>at.getTime())continue;
    try{const result=await worldAdvanceSimulationCycle(env,state.map_id,Number(state.days_per_tick||1),null,'automatic',at);if(result.ok)processed++;else skipped++;}
    catch(error){skipped++;console.error(JSON.stringify({component:'hylex-world-auto-simulation',mapId:state.map_id,error:String(error?.message||error).slice(0,300)}));}
  }
  return {processed,skipped};
}

async function api(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  const method = request.method.toUpperCase();

  if (path === '/api/status' && method === 'GET') {
    // Report only the presence of required tables; never expose credentials or secret values.
    const requiredTables = ['users','sessions','scene_characters','scene_attributes','survival_bars','scene_inventory','scene_items','scene_wallets','card_wallets','wallet_transactions','card_catalog','card_ownership','active_cards','card_switch_history','audit_logs','scene_character_abilities','auth_login_attempts','card_character_attributes','card_character_abilities','card_character_items','arena_seasons','arena_entries','recipes','recipe_ingredients','unlocked_recipes','crafting_history','creatures','missions','mission_participants','pets','character_pets','pet_abilities','race_subraces','scenes','scene_participants','scene_rounds','rules_pages','rules_categories','card_requirements','card_skill_sheets','card_catalog_skill_sheets','card_skill_trees','card_skill_tree_nodes','card_skill_tree_edges','teams','team_members','events','event_participants','notifications','secret_attributes','secret_observations','user_preferences','world_maps','world_map_regions','world_map_markers','world_map_biomes','world_civilizations','world_population_regions','world_cultural_regions','world_special_regions','world_settlements','world_rune_networks','world_rune_nodes','world_entities','world_discoveries','world_discovery_records','world_region_economy','world_resources','world_resource_harvests','world_ecology_profiles','world_ecology_history','world_rewards','world_encounters','world_reward_claims','world_exploration_attempts','world_exploration_progress','world_simulation_state','world_simulation_cycles','world_civilization_stats','world_political_relations','world_wars','world_war_fronts','world_territory_control','world_territory_history','world_world_events','harex_banks','harex_bank_memberships','harex_credit_criteria','harex_credit_profiles','harex_credit_factors','harex_loans','harex_loan_installments','harex_ledger','harex_pay_roles','harex_user_pay_roles','harex_salary_payments','harex_bank_closings','harex_bank_closing_rows','hv_roles','hv_user_roles','hv_role_permissions','hv_platform_admins','hv_admin_edit_locks','hv_admin_change_sets','scene_skill_sheets','scene_skill_sheet_characters','scene_skill_sheet_history','card_skill_sheet_requests','card_skill_sheet_access_requests','card_skill_sheet_access','card_gedo_orders','hv_task_rewards'];
    const tableRows = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const presentTables = new Set((tableRows.results || []).map(row => row.name));
    const missingTables = requiredTables.filter(name => !presentTables.has(name));
    let missingColumns = [];
    if (presentTables.has('users')) {
      try { await env.DB.prepare('SELECT must_change_password, temporary_password_used FROM users LIMIT 0').all(); }
      catch { missingColumns.push('users.must_change_password', 'users.temporary_password_used'); }
      for (const column of ['avatar_url','cover_url']) {
        try { await env.DB.prepare(`SELECT ${column} FROM users LIMIT 0`).all(); }
        catch { missingColumns.push(`users.${column} (migration 0010)`); }
      }
    }
    if (presentTables.has('card_ownership')) {
      try { await env.DB.prepare('SELECT custom_name FROM card_ownership LIMIT 0').all(); }
      catch { missingColumns.push('card_ownership.custom_name'); }
    }
    if (presentTables.has('scene_characters')) {
      try { await env.DB.prepare('SELECT profile_visibility,world_known_json,world_known_stage,world_known_next_at,inventory_visibility,approximate_age,appearance,fame,preferred_fighting_style FROM scene_characters LIMIT 0').all(); }
      catch { missingColumns.push('scene_characters.profile_visibility / progressive world knowledge / profile fields (migration 0009)'); }
      try { await env.DB.prepare('SELECT cover_image_url FROM scene_characters LIMIT 0').all(); }
      catch { missingColumns.push('scene_characters.cover_image_url (migration 0010)'); }
    }
    if (presentTables.has('card_ownership')) {
      try { await env.DB.prepare('SELECT purchase_price,refunded_at,refund_amount FROM card_ownership LIMIT 0').all(); }
      catch { missingColumns.push('card_ownership.purchase_price / refund fields'); }
    }
    if (presentTables.has('wallet_transactions')) {
      try { await env.DB.prepare('SELECT source_key FROM wallet_transactions LIMIT 0').all(); }
      catch { missingColumns.push('wallet_transactions.source_key (migration 0015)'); }
    }
    if (presentTables.has('card_skill_sheets')) { try { await env.DB.prepare('SELECT price FROM card_skill_sheets LIMIT 0').all(); } catch { missingColumns.push('card_skill_sheets.price (migration 0018)'); } }
    if (presentTables.has('teams')) { try { await env.DB.prepare('SELECT mode,organization_key,vice_leader_user_id FROM teams LIMIT 0').all(); } catch { missingColumns.push('teams.mode / organization_key / vice_leader_user_id (migration 0018)'); } }
    if (presentTables.has('scene_inventory')) {
      try { await env.DB.prepare('SELECT is_public FROM scene_inventory LIMIT 0').all(); }
      catch { missingColumns.push('scene_inventory.is_public'); }
    }
    if (presentTables.has('scene_character_abilities')) {
      try { await env.DB.prepare('SELECT is_public FROM scene_character_abilities LIMIT 0').all(); }
      catch { missingColumns.push('scene_character_abilities.is_public'); }
    }
    if (presentTables.has('character_pets')) {
      try { await env.DB.prepare('SELECT is_public FROM character_pets LIMIT 0').all(); }
      catch { missingColumns.push('character_pets.is_public'); }
    }
    if (presentTables.has('scene_items')) {
      try { await env.DB.prepare('SELECT image_url,rarity,effects_text,restrictions_text FROM scene_items LIMIT 0').all(); }
      catch { missingColumns.push('scene_items image/detail fields'); }
    }
    if (presentTables.has('pets')) {
      try { await env.DB.prepare('SELECT image_url FROM pets LIMIT 0').all(); }
      catch { missingColumns.push('pets.image_url'); }
    }
    if (presentTables.has('race_subraces')) {
      try { await env.DB.prepare('SELECT image_url,description,is_active,sort_order FROM race_subraces LIMIT 0').all(); }
      catch { missingColumns.push('race_subraces image/catalog fields'); }
    }
    if (presentTables.has('pets')) {
      try { await env.DB.prepare('SELECT image_url,capabilities_text,restrictions_text FROM pets LIMIT 0').all(); }
      catch { missingColumns.push('pets profile fields'); }
    }
    if (presentTables.has('character_pets')) {
      try { await env.DB.prepare('SELECT is_public,relationship FROM character_pets LIMIT 0').all(); }
      catch { missingColumns.push('character_pets visibility/relationship fields'); }
    }
    let initialized = false;
    if (!missingTables.includes('users')) {
      const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first();
      initialized = Number(row?.count || 0) > 0;
    }
    return json({
      initialized,
      schemaReady: missingTables.length === 0 && missingColumns.length === 0,
      missingTables,
      missingColumns,
      academyUrl: env.ACADEMY_URL || '',
      bootstrapConfigured: Boolean(env.BOOTSTRAP_SECRET),
      mediaConfigured: Boolean(env.MEDIA)
    });
  }

  if (path === '/api/setup' && method === 'POST') {
    const diagnosticId = uid();
    const logSetup = (event, details = {}) => console.log(JSON.stringify({
      component: 'hylex-initial-setup', event, diagnosticId, ...details, at: nowIso()
    }));
    logSetup('attempt_started');
    try {
      const requiredTables = ['users','sessions','scene_characters','scene_attributes','survival_bars','scene_inventory','scene_items','scene_wallets','card_wallets','wallet_transactions','card_catalog','card_ownership','active_cards','card_switch_history','audit_logs','scene_character_abilities','auth_login_attempts','card_character_attributes','card_character_abilities','card_character_items','arena_seasons','arena_entries','recipes','recipe_ingredients','unlocked_recipes','crafting_history','creatures','missions','mission_participants','pets','character_pets','pet_abilities','race_subraces','scenes','scene_participants','scene_rounds','rules_pages','rules_categories','card_requirements','card_skill_sheets','card_catalog_skill_sheets','card_skill_trees','card_skill_tree_nodes','card_skill_tree_edges','teams','team_members','events','event_participants','notifications','secret_attributes','secret_observations','user_preferences','world_maps','world_map_regions','world_map_markers','world_map_biomes','world_civilizations','world_population_regions','world_cultural_regions','world_special_regions','world_settlements','world_rune_networks','world_rune_nodes','world_entities','world_discoveries','world_discovery_records','world_region_economy','world_resources','world_resource_harvests','world_ecology_profiles','world_ecology_history','world_rewards','world_encounters','world_reward_claims','world_exploration_attempts','world_exploration_progress','world_simulation_state','world_simulation_cycles','world_civilization_stats','world_political_relations','world_wars','world_war_fronts','world_territory_control','world_territory_history','world_world_events','harex_banks','harex_bank_memberships','harex_credit_criteria','harex_credit_profiles','harex_credit_factors','harex_loans','harex_loan_installments','harex_ledger','harex_pay_roles','harex_user_pay_roles','harex_salary_payments','harex_bank_closings','harex_bank_closing_rows','hv_roles','hv_user_roles','hv_role_permissions','hv_platform_admins','hv_admin_edit_locks','hv_admin_change_sets','scene_skill_sheets','scene_skill_sheet_characters','scene_skill_sheet_history','card_skill_sheet_requests','card_skill_sheet_access_requests','card_skill_sheet_access','card_gedo_orders','hv_task_rewards'];
      const tableRows = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
      const presentTables = new Set((tableRows.results || []).map(row => row.name));
      const missingTables = requiredTables.filter(name => !presentTables.has(name));
      let missingColumns = [];
      if (presentTables.has('users')) {
        try { await env.DB.prepare('SELECT must_change_password, temporary_password_used FROM users LIMIT 0').all(); }
        catch { missingColumns.push('users.must_change_password', 'users.temporary_password_used'); }
      }
      if (presentTables.has('card_ownership')) {
        try { await env.DB.prepare('SELECT custom_name FROM card_ownership LIMIT 0').all(); }
        catch { missingColumns.push('card_ownership.custom_name'); }
      }
      if (presentTables.has('scene_characters')) {
        try { await env.DB.prepare('SELECT profile_visibility,world_known_json,inventory_visibility FROM scene_characters LIMIT 0').all(); }
        catch { missingColumns.push('scene_characters profile/privacy columns'); }
      }
      if (presentTables.has('card_ownership')) {
        try { await env.DB.prepare('SELECT purchase_price,refunded_at,refund_amount FROM card_ownership LIMIT 0').all(); }
        catch { missingColumns.push('card_ownership purchase/refund columns'); }
      }
      if (missingTables.length || missingColumns.length) {
        logSetup('failed_schema_incomplete', { missingTables, missingColumns });
        return json({
          error: `O banco D1 está incompleto. Tabelas ausentes: ${missingTables.join(', ') || 'nenhuma'}. Colunas ausentes: ${missingColumns.join(', ') || 'nenhuma'}.`,
          code: 'SETUP_SCHEMA_INCOMPLETE', diagnosticId, missingTables, missingColumns
        }, 503);
      }

      const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first();
      if (Number(count?.count || 0) > 0) {
        logSetup('rejected_already_initialized');
        return json({ error: 'A configuração inicial já foi concluída.', code: 'SETUP_ALREADY_INITIALIZED', diagnosticId }, 409);
      }
      if (!env.BOOTSTRAP_SECRET) {
        logSetup('rejected_secret_not_configured');
        return json({ error: 'O segredo inicial BOOTSTRAP_SECRET não foi configurado nos Secrets do Worker.', code: 'SETUP_SECRET_MISSING', diagnosticId }, 503);
      }
      const data = await bodyJson(request);
      if (!data || data.secret !== env.BOOTSTRAP_SECRET) {
        logSetup('rejected_invalid_secret');
        return json({ error: 'Chave de configuração inválida. Confira se o valor digitado é exatamente igual ao Secret BOOTSTRAP_SECRET da Cloudflare.', code: 'SETUP_SECRET_INVALID', diagnosticId }, 403);
      }
      const username = safeText(data.username, 40);
      const displayName = safeText(data.display_name, 80);
      const password = String(data.password || '');
      if (!/^[-A-Za-z0-9_.]{3,40}$/.test(username)) {
        logSetup('rejected_invalid_username');
        return json({ error: 'Usuário deve ter de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou -.', code: 'SETUP_USERNAME_INVALID', diagnosticId }, 400);
      }
      if (password.length < 12) {
        logSetup('rejected_short_password');
        return json({ error: 'A senha do Mestre precisa ter pelo menos 12 caracteres.', code: 'SETUP_PASSWORD_TOO_SHORT', diagnosticId }, 400);
      }
      const existingUser = await env.DB.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE').bind(username).first();
      if (existingUser) {
        logSetup('rejected_username_exists');
        return json({ error: 'Este nome de usuário já está cadastrado. Escolha outro.', code: 'SETUP_USERNAME_EXISTS', diagnosticId }, 409);
      }

      const id = uid();
      logSetup('password_hash_started');
      const passwordHash = await hashPassword(password);
      logSetup('database_write_started');
      // Create the master, both wallets and the audit entry atomically.
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (id,username,display_name,password_hash,role)
          VALUES (?,?,?,?, 'master')`).bind(id, username, displayName || username, passwordHash),
        env.DB.prepare('INSERT INTO scene_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare('INSERT INTO card_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare(`INSERT INTO hv_platform_admins(id,user_id,access_level,status) VALUES(?,?,'owner','active')`).bind('platform-admin-'+id,id),
        env.DB.prepare(`INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,details_json)
          VALUES (?,?,'user',?,'initial_master_created','{}')`).bind(uid(), id, id)
      ]);
      logSetup('created_successfully', { username });
      return json({ ok: true, message: 'Conta de Mestre criada. Agora entre pela tela de login.', diagnosticId }, 201);
    } catch (error) {
      // Log the actual exception on the Worker, but never log passwords or bootstrap secrets.
      console.error(JSON.stringify({
        component: 'hylex-initial-setup', event: 'failed_unexpectedly', diagnosticId,
        errorName: error?.name || 'Error', errorMessage: String(error?.message || error).slice(0, 500),
        at: nowIso()
      }));
      return json({
        error: 'O Worker encontrou um erro interno durante a criação do administrador. Confira o diagnóstico no painel e informe este código ao suporte.',
        code: 'SETUP_INTERNAL_ERROR', diagnosticId
      }, 500);
    }
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const data = await bodyJson(request);
    const username = safeText(data?.username, 80);
    const password = String(data?.password || '');
    const usernameKey = await sha256(username.toLowerCase());
    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const ipKey = await sha256(clientIp);
    await env.DB.prepare(`DELETE FROM auth_login_attempts WHERE attempted_at < datetime('now','-1 day')`).run();
    const attempts = await env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM auth_login_attempts WHERE username_key=? AND attempted_at > datetime('now','-15 minutes')) AS username_attempts,
      (SELECT COUNT(*) FROM auth_login_attempts WHERE ip_key=? AND attempted_at > datetime('now','-15 minutes')) AS ip_attempts`).bind(usernameKey, ipKey).first();
    if (Number(attempts?.username_attempts || 0) >= 8 || Number(attempts?.ip_attempts || 0) >= 30) {
      return fail('Muitas tentativas de acesso. Aguarde 15 minutos antes de tentar novamente.', 429);
    }
    const user = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,u.password_hash,
      CASE WHEN EXISTS(SELECT 1 FROM hv_platform_admins pa WHERE pa.user_id=u.id AND pa.status='active') THEN 'master' ELSE 'player' END AS role,
      EXISTS(SELECT 1 FROM hv_platform_admins pa WHERE pa.user_id=u.id AND pa.status='active') AS is_platform_admin,
      EXISTS(SELECT 1 FROM hv_platform_admins pa WHERE pa.user_id=u.id AND pa.status='active' AND pa.access_level='owner') AS is_platform_owner,
      u.status,u.must_change_password,u.temporary_password_used FROM users u WHERE u.username=? COLLATE NOCASE`).bind(username).first();
    if (!user || user.status !== 'active' || !(await verifyPassword(password, user.password_hash))) {
      await env.DB.prepare('INSERT INTO auth_login_attempts (id,username_key,ip_key) VALUES (?,?,?)').bind(uid(), usernameKey, ipKey).run();
      return fail('Usuário ou senha inválidos.', 401);
    }
    if (user.must_change_password && user.temporary_password_used) return fail('Esta senha provisória já foi utilizada. Solicite ao Mestre uma nova senha provisória.', 409);
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = bytesToBase64(tokenBytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const tokenHash = await sha256(token);
    const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
    if (user.must_change_password) {
      const consumed = await env.DB.prepare('UPDATE users SET temporary_password_used=1 WHERE id=? AND must_change_password=1 AND temporary_password_used=0').bind(user.id).run();
      if (Number(consumed?.meta?.changes || 0) !== 1) return fail('Esta senha provisória já foi utilizada. Solicite ao Mestre uma nova senha provisória.', 409);
    }
    try {
      await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(tokenHash, user.id, expires).run();
    } catch (error) {
      if (user.must_change_password) await env.DB.prepare('UPDATE users SET temporary_password_used=0 WHERE id=? AND must_change_password=1').bind(user.id).run();
      throw error;
    }
    await getOrCreateWallets(env, user.id);
    await env.DB.prepare('DELETE FROM auth_login_attempts WHERE username_key=?').bind(usernameKey).run();
    const { password_hash, ...safeUser } = user;
    return json({ ok: true, user: safeUser, mustChangePassword: Boolean(user.must_change_password) }, 200, { 'set-cookie': cookieHeader(token, SESSION_DAYS * 86400) });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    const token = cookieValue(request, COOKIE_NAME);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
  }

  const user = await getAuth(request, env);

  // Toda mutação administrativa de conteúdo do Hylex World herda o lock do mapa.
  // Ações de jogador (coleta e tentativa de exploração) não são edição administrativa.
  if(user?.role==='master' && path.startsWith('/api/world/') && ['POST','PATCH','PUT','DELETE'].includes(method)
    && !['/api/world/exploration/attempt'].includes(path)
    && !/^\/api\/world\/resources\/[^/]+\/harvest$/.test(path)
    && !['/api/world/generator','/api/world/generator/preview'].includes(path)
    && !/^\/api\/world\/generator\/preview\/[^/]+$/.test(path)
    && path!=='/api/world/maps' ) {
    let mutationData={};
    try{mutationData=await request.clone().json()||{};}catch{}
    const mapId=await worldMapIdForAdminMutation(env,path,mutationData);
    if(mapId){
      const mapLockError=await adminEditLockError(env,user,'world_map',mapId);
      if(mapLockError)return mapLockError;
    }else if(!/^\/api\/world\/maps\/[^/]+$/.test(path)){
      return fail('Não foi possível identificar o mapa desta alteração para validar a reserva de edição. Atualize o mapa e tente novamente.',409);
    }
  }

  if (path === '/api/admin/module-diagnostics' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const checks = [
      ['Receitas','SELECT COUNT(*) AS total FROM recipes'],
      ['Ingredientes das receitas','SELECT COUNT(*) AS total FROM recipe_ingredients'],
      ['Desbloqueios de receitas','SELECT COUNT(*) AS total FROM unlocked_recipes'],
      ['Criaturas e bosses','SELECT COUNT(*) AS total FROM creatures'],
      ['Missões','SELECT COUNT(*) AS total FROM missions'],
      ['Participantes de missões','SELECT COUNT(*) AS total FROM mission_participants'],
      ['Pets','SELECT COUNT(*) AS total FROM pets'],
      ['Habilidades de pets','SELECT COUNT(*) AS total FROM pet_abilities'],
      ['Inventários','SELECT COUNT(*) AS total FROM scene_inventory'],
      ['Itens do catálogo','SELECT COUNT(*) AS total FROM scene_items'],
      ['Personagens de Cena','SELECT COUNT(*) AS total FROM scene_characters'],
      ['Sub-raças','SELECT COUNT(*) AS total FROM race_subraces']
    ];
    const modules=[];
    for (const [module,sql] of checks) {
      try { const row=await env.DB.prepare(sql).first(); modules.push({module,ok:true,total:Number(row?.total||0),message:`${Number(row?.total||0)} registro(s)`}); }
      catch (error) { modules.push({module,ok:false,total:null,message:'Tabela ou estrutura indisponível. Confira a migration correspondente.'}); console.error(JSON.stringify({component:'hylex-module-diagnostic',module,errorName:error?.name||'Error',errorMessage:String(error?.message||'').slice(0,180)})); }
    }
    return json({modules,mediaConfigured:Boolean(env.MEDIA)});
  }
  if (user?.must_change_password && !['/api/me', '/api/auth/change-password'].includes(path)) {
    return fail('Antes de continuar, você precisa trocar sua senha provisória.', 428);
  }

  if (path === '/api/media' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    if (!env.MEDIA) return fail('O armazenamento de imagens R2 ainda não está vinculado ao Worker (binding MEDIA).',503);
    const form = await request.formData();
    const file = form.get('file');
    const kind = safeText(form.get('kind'),40) || 'scene-profile';
    const accountImageKinds = new Set(['account-avatar','account-cover']);
    const characterImageKinds = new Set(['scene-profile','scene-cover']);
    const catalogKinds = new Set(['item','pet','race-subrace','card','world-map']);
    if (!accountImageKinds.has(kind) && !characterImageKinds.has(kind) && !catalogKinds.has(kind)) return fail('Categoria de imagem inválida.');
    if (!file || typeof file.arrayBuffer !== 'function') return fail('Selecione uma imagem.');
    if (Number(file.size || 0) < 1 || Number(file.size || 0) > 5 * 1024 * 1024) return fail('A imagem deve ter até 5 MB.');
    if (catalogKinds.has(kind) && user.role !== 'master') return fail('Somente o Mestre pode enviar imagens de catálogo.',403);
    const isOwnedProfileImage = accountImageKinds.has(kind) || characterImageKinds.has(kind);
    const ownerId = isOwnedProfileImage && user.role === 'master' && form.get('owner_user_id') ? safeText(form.get('owner_user_id'),80) : user.id;
    if (isOwnedProfileImage && ownerId !== user.id) {
      if (user.role !== 'master') return fail('Você só pode enviar imagens para seus próprios perfis.',403);
      const owner = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(ownerId).first();
      if (!owner) return fail('Conta de destino não encontrada.',404);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = validImageBytes(bytes);
    if (!detected) return fail('Formato não reconhecido. Envie JPEG, PNG, WebP ou AVIF.');
    const prefix = kind === 'scene-profile' ? `scene-profile/${ownerId}`
      : kind === 'scene-cover' ? `scene-profile/${ownerId}/cover`
      : kind === 'account-avatar' ? `account-profile/${ownerId}/avatar`
      : kind === 'account-cover' ? `account-profile/${ownerId}/cover`
      : `catalog/${kind}/${user.id}`;
    const key = `${prefix}/${uid()}.${detected.ext}`;
    await env.MEDIA.put(key, bytes, { httpMetadata:{ contentType:detected.mime, cacheControl:'private, max-age=3600' }, customMetadata:{ ownerId, kind } });
    await audit(env,user,'media',key,'image_uploaded',{kind,ownerId,size:bytes.length,mime:detected.mime});
    return json({ok:true,key,url:`/api/media/${key.split('/').map(encodeURIComponent).join('/')}`,mime:detected.mime,size:bytes.length},201);
  }
  if (path.startsWith('/api/media/') && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    if (!env.MEDIA) return fail('O armazenamento de imagens R2 não está configurado.',503);
    let key = '';
    try { key = path.slice('/api/media/'.length).split('/').map(decodeURIComponent).join('/'); } catch { return fail('Caminho de imagem inválido.',400); }
    if (!key || key.includes('..') || key.startsWith('/') || key.includes('\\')) return fail('Caminho de imagem inválido.',400);
    if (key.startsWith('scene-profile/')) {
      const imagePath = `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
      const owner = key.split('/')[1];
      const character = await env.DB.prepare('SELECT user_id,profile_visibility,world_known_json,image_url,cover_image_url FROM scene_characters WHERE user_id=? AND (image_url=? OR cover_image_url=?)').bind(owner,imagePath,imagePath).first();
      if (!character) return fail('Imagem não encontrada.',404);
      let knownImage = '';
      try { knownImage = JSON.parse(character.world_known_json || '{}').image_url || ''; } catch {}
      if (user.role !== 'master' && character.user_id !== user.id && character.profile_visibility !== 'public' && knownImage !== imagePath) return fail('Imagem privada.',403);
    }
    if (key.startsWith('account-profile/')) {
      const imagePath = `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
      const owner = key.split('/')[1];
      const profile = await env.DB.prepare('SELECT id FROM users WHERE id=? AND (avatar_url=? OR cover_url=?)').bind(owner,imagePath,imagePath).first();
      if (!profile) return fail('Imagem não encontrada.',404);
    }
    const object = await env.MEDIA.get(key);
    if (!object) return fail('Imagem não encontrada.',404);
    const headers = new Headers();
    if (object.writeHttpMetadata) object.writeHttpMetadata(headers);
    headers.set('etag',object.httpEtag);
    headers.set('cache-control','private, max-age=3600');
    headers.set('x-content-type-options','nosniff');
    return new Response(object.body,{status:200,headers});
  }

  if (path === '/api/auth/change-password' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    if (!user.must_change_password || !user.temporary_password_used) return fail('Esta sessão não está autorizada a concluir a troca da senha provisória.', 409);
    const data = await bodyJson(request);
    const newPassword = String(data?.new_password || '');
    const confirmation = String(data?.confirm_password || '');
    if (newPassword.length < 12) return fail('A nova senha precisa ter pelo menos 12 caracteres.');
    if (newPassword.length > 128) return fail('A nova senha ultrapassa o limite de 128 caracteres.');
    if (newPassword !== confirmation) return fail('A confirmação da nova senha não corresponde.');
    const newHash = await hashPassword(newPassword);
    const token = cookieValue(request, COOKIE_NAME);
    const tokenHash = token ? await sha256(token) : '';
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash=?, must_change_password=0, temporary_password_used=0 WHERE id=? AND must_change_password=1').bind(newHash, user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').bind(user.id, tokenHash)
    ]);
    await audit(env, user, 'user', user.id, 'temporary_password_changed', {});
    return json({ ok: true, message: 'Senha atualizada. Sua conta está liberada.' });
  }

  if (path === '/api/me' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const profile = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,CASE WHEN pa.user_id IS NOT NULL THEN 'master' ELSE 'player' END AS role,
      CASE WHEN pa.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_platform_admin,CASE WHEN pa.access_level='owner' THEN 1 ELSE 0 END AS is_platform_owner,
      u.status,u.whatsapp,u.whatsapp_visible,u.avatar_url,u.cover_url,u.created_at FROM users u LEFT JOIN hv_platform_admins pa ON pa.user_id=u.id AND pa.status='active' WHERE u.id=?`).bind(user.id).first();
    if (profile.whatsapp) profile.whatsapp = await decryptContact(profile.whatsapp, env);
    const scene = await env.DB.prepare('SELECT * FROM scene_characters WHERE user_id=?').bind(user.id).first();
    const card = await env.DB.prepare(`SELECT c.*,COALESCE(NULLIF(o.custom_name,''),c.name) AS player_card_name FROM active_cards a JOIN card_catalog c ON c.id=a.card_id LEFT JOIN card_ownership o ON o.user_id=a.user_id AND o.card_id=a.card_id WHERE a.user_id=?`).bind(user.id).first();
    await env.DB.prepare("INSERT OR IGNORE INTO user_preferences (user_id) VALUES (?)").bind(user.id).run();
    const preferences = await env.DB.prepare('SELECT theme_key,accent_color,ui_zoom FROM user_preferences WHERE user_id=?').bind(user.id).first();
    return json({ user: profile, sceneCharacter: scene, activeCard: card, preferences: preferences || {theme_key:'crimson',accent_color:'',ui_zoom:100}, mustChangePassword: Boolean(user.must_change_password) });
  }

  if (path === '/api/profile' && method === 'PATCH') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request);
    const username = safeText(data?.username, 40);
    const displayName = safeText(data?.display_name, 80);
    const phone = safeText(data?.whatsapp, 30).replace(/[^+0-9]/g, '');
    const visible = data?.whatsapp_visible === true ? 1 : 0;
    const avatarUrl = Object.prototype.hasOwnProperty.call(data || {}, 'avatar_url') ? safeImageUrl(data.avatar_url) : null;
    const coverUrl = Object.prototype.hasOwnProperty.call(data || {}, 'cover_url') ? safeImageUrl(data.cover_url) : null;
    if (avatarUrl?.startsWith('/api/media/account-profile/') && !avatarUrl.startsWith(`/api/media/account-profile/${user.id}/avatar/`)) return fail('A foto de perfil não pertence a esta conta.',403);
    if (coverUrl?.startsWith('/api/media/account-profile/') && !coverUrl.startsWith(`/api/media/account-profile/${user.id}/cover/`)) return fail('A capa do perfil não pertence a esta conta.',403);
    if (username && !/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) return fail('Nome de usuário inválido. Use de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou hífen.');
    if (username) {
      const duplicate = await env.DB.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE AND id<>?').bind(username, user.id).first();
      if (duplicate) return fail('Este nome de usuário já está em uso. Escolha outro.', 409);
    }
    let encrypted = null;
    if (phone) {
      try { encrypted = await encryptContact(phone, env); } catch (e) { return fail(e.message, 503); }
    }
    try {
      await env.DB.prepare(`UPDATE users SET username=?, display_name=?, whatsapp=?, whatsapp_visible=?,avatar_url=COALESCE(?,avatar_url),cover_url=COALESCE(?,cover_url) WHERE id=?`)
        .bind(username || user.username, displayName || user.display_name, encrypted, visible, avatarUrl, coverUrl, user.id).run();
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e?.message || ''))) return fail('Este nome de usuário já está em uso. Escolha outro.', 409);
      throw e;
    }
    await audit(env, user, 'user', user.id, 'profile_updated', { username: username || user.username, display_name: displayName, whatsapp_visible: !!visible });
    return json({ ok: true });
  }

  if (path === '/api/preferences' && method === 'PATCH') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const themes = new Set(['crimson','dark','violet','blue','cyan','red','gold','green']);
    const theme = themes.has(String(data.theme_key || '')) ? String(data.theme_key) : 'crimson';
    const accent = safeText(data.accent_color,7);
    if (accent && !/^#[0-9a-fA-F]{6}$/.test(accent)) return fail('A cor personalizada precisa estar no formato hexadecimal #RRGGBB.');
    const zoom = asInt(data.ui_zoom,100);
    if (zoom < 50 || zoom > 180 || zoom % 5 !== 0) return fail('O zoom deve ficar entre 50% e 180%, em intervalos de 5%.');
    await env.DB.prepare(`INSERT INTO user_preferences (user_id,theme_key,accent_color,ui_zoom,updated_at) VALUES (?,?,?,?,datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET theme_key=excluded.theme_key,accent_color=excluded.accent_color,ui_zoom=excluded.ui_zoom,updated_at=datetime('now')`)
      .bind(user.id,theme,accent,zoom).run();
    await audit(env,user,'user',user.id,'appearance_preferences_updated',{theme_key:theme,ui_zoom:zoom,custom_accent:Boolean(accent)});
    return json({ok:true,preferences:{theme_key:theme,accent_color:accent,ui_zoom:zoom}});
  }

  if (path === '/api/dashboard' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const isMaster = user.role === 'master';
    const [players, chars, scenes, cards, events, rules] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE status='active'").first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM scene_characters').first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM scenes WHERE status='active'").first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM card_catalog WHERE available=1').first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE status IN ('scheduled','ongoing')").first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM rules_pages WHERE is_published=1').first()
    ]);
    const recent = await env.DB.prepare(`SELECT a.id,a.target_type,a.target_id,a.action,a.details_json,a.created_at,u.display_name AS actor
      FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 8`).all();
    return json({ counts: { players: players.n, sceneCharacters: chars.n, activeScenes: scenes.n, cards: cards.n, upcomingEvents: events.n, rules }, recent: recent.results || [], role: user.role, master: isMaster });
  }

  if (path === '/api/players' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,u.role,u.status,u.whatsapp,u.whatsapp_visible,u.avatar_url,u.cover_url,
      sc.id AS scene_character_id,sc.name AS scene_name,sc.race AS scene_race,sc.sub_race AS scene_sub_race,sc.profile_visibility AS scene_profile_visibility, COALESCE(NULLIF(co.custom_name,''),cc.name) AS card_name, t.name AS team_name
      FROM users u LEFT JOIN scene_characters sc ON sc.user_id=u.id
      LEFT JOIN active_cards ac ON ac.user_id=u.id LEFT JOIN card_catalog cc ON cc.id=ac.card_id LEFT JOIN card_ownership co ON co.user_id=u.id AND co.card_id=ac.card_id
      LEFT JOIN team_members tm ON tm.user_id=u.id LEFT JOIN teams t ON t.id=tm.team_id
      WHERE (u.status='active' OR ?='master') ORDER BY u.display_name`).bind(user.role).all();
    const result = [];
    for (const r of (rows.results || [])) {
      const item = { ...r };
      if (user.role !== 'master' && r.id !== user.id && !r.whatsapp_visible) item.whatsapp = null;
      else if (r.whatsapp) item.whatsapp = await decryptContact(r.whatsapp, env);
      delete item.whatsapp_visible;
      result.push(item);
    }
    return json({ players: result });
  }

  if (path === '/api/admin/players' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,CASE WHEN pa.user_id IS NOT NULL THEN 'master' ELSE 'player' END AS role,u.status,u.created_at,u.must_change_password FROM users u LEFT JOIN hv_platform_admins pa ON pa.user_id=u.id AND pa.status='active' ORDER BY CASE WHEN pa.user_id IS NOT NULL THEN 0 WHEN u.role='master' THEN 0 ELSE 1 END,u.created_at DESC`).all();
    return json({ players: rows.results || [] });
  }

  const adminPlayerMatch = path.match(/^\/api\/admin\/players\/([^/]+)$/);
  if (adminPlayerMatch && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(adminPlayerMatch[1]);
    const target = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,CASE WHEN pa.user_id IS NOT NULL THEN 'master' ELSE 'player' END AS role,u.status,u.whatsapp,u.whatsapp_visible,u.avatar_url,u.cover_url,u.created_at,u.must_change_password FROM users u LEFT JOIN hv_platform_admins pa ON pa.user_id=u.id AND pa.status='active' WHERE u.id=?`).bind(playerId).first();
    if (!target) return fail('Conta não encontrada.', 404);
    if (target.whatsapp) target.whatsapp = await decryptContact(target.whatsapp, env);
    const scene = await env.DB.prepare(`SELECT sc.*,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,sb.hunger,sb.thirst,sb.sleep
      FROM scene_characters sc LEFT JOIN scene_attributes sa ON sa.character_id=sc.id
      LEFT JOIN survival_bars sb ON sb.character_id=sc.id WHERE sc.user_id=?`).bind(playerId).first();
    const sceneAbilities = scene ? await env.DB.prepare('SELECT * FROM scene_character_abilities WHERE character_id=? ORDER BY created_at DESC').bind(scene.id).all() : { results: [] };
    const sceneItems = scene ? await env.DB.prepare('SELECT i.*,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name').bind(scene.id).all() : { results: [] };
    const ownedRows = await env.DB.prepare(`SELECT o.id AS ownership_id,o.acquired_at,o.acquisition_note,o.custom_name,o.purchase_price,o.refunded_at,o.refund_amount,COALESCE(NULLIF(o.custom_name,''),c.name) AS display_name,c.id AS card_id,c.name,c.franchise,c.description,c.image_url,c.ficha,c.rarity,
      CASE WHEN a.card_id IS NULL THEN 0 ELSE 1 END AS active
      FROM card_ownership o JOIN card_catalog c ON c.id=o.card_id LEFT JOIN active_cards a ON a.user_id=o.user_id AND a.card_id=o.card_id
      WHERE o.user_id=? ORDER BY c.name`).bind(playerId).all();
    const ownedCards = [];
    for (const card of (ownedRows.results || [])) {
      const [attributes, abilities, items] = await Promise.all([
        env.DB.prepare('SELECT * FROM card_character_attributes WHERE ownership_id=? ORDER BY sort_order,name').bind(card.ownership_id).all(),
        env.DB.prepare('SELECT * FROM card_character_abilities WHERE ownership_id=? ORDER BY created_at DESC').bind(card.ownership_id).all(),
        env.DB.prepare('SELECT * FROM card_character_items WHERE ownership_id=? ORDER BY name').bind(card.ownership_id).all()
      ]);
      ownedCards.push({ ...card, attributes: attributes.results || [], abilities: abilities.results || [], items: items.results || [] });
    }
    const [catalog,cardWallet,cardTotals,lastSwitch,activeCardRow] = await Promise.all([
      env.DB.prepare('SELECT id,name,franchise,rarity FROM card_catalog WHERE available=1 ORDER BY name').all(),
      env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(playerId).first(),
      env.DB.prepare('SELECT COUNT(*) AS owned_count,COALESCE(SUM(purchase_price),0) AS total_spent,COALESCE(SUM(refund_amount),0) AS total_refunded FROM card_ownership WHERE user_id=?').bind(playerId).first(),
      env.DB.prepare('SELECT * FROM card_switch_history WHERE user_id=? ORDER BY created_at DESC LIMIT 1').bind(playerId).first(),
      env.DB.prepare('SELECT a.card_id,a.updated_at,c.name,c.franchise FROM active_cards a JOIN card_catalog c ON c.id=a.card_id WHERE a.user_id=?').bind(playerId).first()
    ]);
    return json({ player: target, sceneCharacter: scene || null, sceneAbilities: sceneAbilities.results || [], sceneItems: sceneItems.results || [], ownedCards, cardCatalog: catalog.results || [], cardWallet:Number(cardWallet?.balance||0), cardTotals:{ownedCount:Number(cardTotals?.owned_count||0),totalSpent:Number(cardTotals?.total_spent||0),totalRefunded:Number(cardTotals?.total_refunded||0),netSpent:Math.max(0,Number(cardTotals?.total_spent||0)-Number(cardTotals?.total_refunded||0))}, cardLastSwitchAt:lastSwitch?.created_at||activeCardRow?.updated_at||null, cardNextFreeSwitchAt:activeCardRow?.updated_at?addDaysIso(activeCardRow.updated_at,30):null, cardSwitchHistory:lastSwitch?await env.DB.prepare(`SELECT h.*,a.name AS from_name,b.name AS to_name FROM card_switch_history h LEFT JOIN card_catalog a ON a.id=h.from_card_id LEFT JOIN card_catalog b ON b.id=h.to_card_id WHERE h.user_id=? ORDER BY h.created_at DESC LIMIT 20`).bind(playerId).all().then(x=>x.results||[]):[] });
  }

  const adminPlayerProfileMatch = path.match(/^\/api\/admin\/players\/([^/]+)\/profile$/);
  if (adminPlayerProfileMatch && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(adminPlayerProfileMatch[1]);
    const lockError=await adminEditLockError(env,user,'user',playerId);if(lockError)return lockError;
    const target = await env.DB.prepare('SELECT id,username,display_name,status FROM users WHERE id=?').bind(playerId).first();
    if (!target) return fail('Conta não encontrada.', 404);
    const platformAdmin=await env.DB.prepare('SELECT access_level,status FROM hv_platform_admins WHERE user_id=?').bind(playerId).first();
    const data = await bodyJson(request) || {};
    if(platformAdmin && (safeText(data.status,20)||target.status)!=='active')return fail('Remova o acesso administrativo pela página Mestres e acesso antes de alterar o estado desta conta.',403);
    const username = safeText(data.username, 40);
    const displayName = safeText(data.display_name, 80);
    const status = safeText(data.status, 20) || target.status;
    const avatarUrl = Object.prototype.hasOwnProperty.call(data, 'avatar_url') ? safeImageUrl(data.avatar_url) : null;
    const coverUrl = Object.prototype.hasOwnProperty.call(data, 'cover_url') ? safeImageUrl(data.cover_url) : null;
    if (avatarUrl?.startsWith('/api/media/account-profile/') && !avatarUrl.startsWith(`/api/media/account-profile/${playerId}/avatar/`)) return fail('A foto de perfil não pertence a esta conta.',403);
    if (coverUrl?.startsWith('/api/media/account-profile/') && !coverUrl.startsWith(`/api/media/account-profile/${playerId}/cover/`)) return fail('A capa do perfil não pertence a esta conta.',403);
    if (username && !/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) return fail('Nome de usuário inválido. Use de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou hífen.');
    if (displayName.length < 2) return fail('O nome de exibição precisa ter pelo menos 2 caracteres.');
    if (!['active','suspended','archived'].includes(status)) return fail('Estado da conta inválido.');
    if (playerId === user.id && status !== 'active') return fail('Você não pode suspender ou arquivar sua própria conta de Mestre.');
    if (username) {
      const duplicate = await env.DB.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE AND id<>?').bind(username, playerId).first();
      if (duplicate) return fail('Este nome de usuário já está em uso.', 409);
    }
    const updates = ['username=?','display_name=?','status=?'];
    const values = [username || target.username, displayName, status];
    if (Object.prototype.hasOwnProperty.call(data, 'whatsapp')) {
      const phone = safeText(data.whatsapp, 30).replace(/[^+0-9]/g, '');
      let encrypted = null;
      if (phone) { try { encrypted = await encryptContact(phone, env); } catch (e) { return fail(e.message, 503); } }
      updates.push('whatsapp=?'); values.push(encrypted);
    }
    if (Object.prototype.hasOwnProperty.call(data, 'whatsapp_visible')) {
      updates.push('whatsapp_visible=?'); values.push(data.whatsapp_visible === true ? 1 : 0);
    }
    if (avatarUrl !== null) { updates.push('avatar_url=?'); values.push(avatarUrl); }
    if (coverUrl !== null) { updates.push('cover_url=?'); values.push(coverUrl); }
    values.push(playerId);
    try {
      await env.DB.prepare(`UPDATE users SET ${updates.join(',')} WHERE id=?`).bind(...values).run();
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e?.message || ''))) return fail('Este nome de usuário já está em uso.', 409);
      throw e;
    }
    await audit(env, user, 'user', playerId, 'admin_profile_updated', { username: username || target.username, display_name: displayName, status });
    return json({ ok: true });
  }

  const adminPlayerSceneMatch = path.match(/^\/api\/admin\/players\/([^/]+)\/scene$/);
  if (adminPlayerSceneMatch && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(adminPlayerSceneMatch[1]);
    const target = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(playerId).first();
    if (!target) return fail('Conta não encontrada.', 404);
    const lockError=await adminEditLockError(env,user,'user',playerId);if(lockError)return lockError;
    const data = await bodyJson(request) || {};
    const name = safeText(data.name, 100);
    if (!name) return fail('Informe o nome do personagem de Cena.');
    const existing = await env.DB.prepare('SELECT id,state,character_class,power_category FROM scene_characters WHERE user_id=?').bind(playerId).first();
    const race=safeText(data.race,80), subRace=safeText(data.sub_race,100);
    const raceType=['Puro','Híbrido','Artificial','Alterado'].includes(data.race_type)?data.race_type:'Puro';
    const powerCategories=['F-','F','F+','E-','E','E+','D-','D','D+','C-','C','C+','B-','B','B+','A-','A','A+','S-','S','S+','SS-','SS','SS+','SSS-','SSS','SSS+','X','HX'];
    const currentCategory=existing?.power_category||'F-';
    const category=powerCategories.includes(String(data.power_category))?String(data.power_category):currentCategory;
    if (!race || !subRace) return fail('Informe a raça e a sub-raça do personagem.');
    const validSubrace=await env.DB.prepare('SELECT id FROM race_subraces WHERE race=? AND name=? AND is_active=1').bind(race,subRace).first();
    if(!validSubrace) return fail('A sub-raça selecionada não pertence à raça escolhida.');
    if (existing) {
      const visibility=data.profile_visibility==='public'?'public':'private';
      const inventoryVisibility=['hidden','all','selected'].includes(data.inventory_visibility)?data.inventory_visibility:'hidden';
      const coverImageUrl = Object.prototype.hasOwnProperty.call(data,'cover_image_url') ? safeImageUrl(data.cover_image_url) : null;
      if (coverImageUrl?.startsWith('/api/media/scene-profile/') && !coverImageUrl.startsWith(`/api/media/scene-profile/${playerId}/cover/`)) return fail('A capa do personagem não pertence a esta conta.',403);
      await env.DB.prepare(`UPDATE scene_characters SET name=?,race=?,sub_race=?,race_type=?,power_category=?,character_class=?,backstory=?,image_url=?,cover_image_url=COALESCE(?,cover_image_url),state=?,approximate_age=?,appearance=?,fame=?,preferred_fighting_style=?,profile_visibility=?,show_attributes_public=?,show_abilities_public=?,show_pets_public=?,inventory_visibility=?,world_known_next_at=CASE WHEN ?='public' THEN NULL ELSE datetime('now','+30 days') END,updated_at=datetime('now') WHERE id=?`)
        .bind(name, race, subRace, raceType, category, safeText(data.character_class,80), safeText(data.backstory,5000), safeImageUrl(data.image_url), coverImageUrl, safeText(data.state,40) || existing.state || 'active', safeText(data.approximate_age,60), safeText(data.appearance,1200), safeText(data.fame,500), safeText(data.preferred_fighting_style,300), visibility, data.show_attributes_public===true?1:0, data.show_abilities_public===true?1:0, data.show_pets_public===true?1:0, inventoryVisibility, visibility, existing.id).run();
      await audit(env, user, 'scene_character', existing.id, 'admin_scene_profile_updated', { playerId, name, race, subRace, raceType, category, visibility, inventoryVisibility });
      return json({ ok:true, id:existing.id, created:false });
    }
    if (!race || !subRace) return fail('Informe a raça e a sub-raça do personagem.');
    const characterId = uid();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO scene_characters (id,user_id,name,race,sub_race,race_type,power_category,character_class,backstory,image_url,cover_image_url,state,world_known_next_at) VALUES (?,?,?,?,?,?, 'F-',?,?,?,?,?,datetime('now','+30 days'))`)
        .bind(characterId, playerId, name, race, subRace, raceType, safeText(data.character_class,80), safeText(data.backstory,5000), safeImageUrl(data.image_url), safeImageUrl(data.cover_image_url), safeText(data.state,40) || 'active'),
      env.DB.prepare('INSERT INTO scene_attributes (character_id) VALUES (?)').bind(characterId),
      env.DB.prepare('INSERT INTO survival_bars (character_id) VALUES (?)').bind(characterId)
    ]);
    await audit(env, user, 'scene_character', characterId, 'admin_scene_profile_created', { playerId, name });
    return json({ ok:true, id:characterId, created:true }, 201);
  }
  if (path === '/api/admin/players' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const username = safeText(data?.username, 40);
    const displayName = safeText(data?.display_name, 80);
    if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) return fail('Nome de usuário inválido.');
    if (!displayName) return fail('Informe o nome de exibição.');
    // Generate a one-time credential on the server; it is returned only in this response.
    const temporaryPassword = generateTemporaryPassword(data?.temporary_name || displayName);
    const id = uid();
    try {
      const passwordHash = await hashPassword(temporaryPassword);
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (id,username,display_name,password_hash,role,must_change_password) VALUES (?,?,?,?, 'player',1)`)
          .bind(id, username, displayName, passwordHash),
        env.DB.prepare('INSERT INTO scene_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare('INSERT INTO card_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare(`INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,details_json) VALUES (?,?,'user',?,'player_created_with_temporary_password',?)`)
          .bind(uid(), user.id, id, JSON.stringify({ username, mustChangePassword: true }))
      ]);
      return json({ ok: true, id, username, temporaryPassword, requiresPasswordChange: true }, 201);
    } catch (e) {
      const message = String(e?.message || '');
      if (/UNIQUE|constraint/i.test(message)) return fail('Este nome de usuário já está cadastrado. Escolha outro.', 409);
      console.error(JSON.stringify({ component:'player-provisioning', event:'create_failed', errorName:e?.name||'Error', errorMessage:message.slice(0,300) }));
      return fail('Não foi possível criar a conta. Confira os logs do Worker.', 500);
    }
  }


  const temporaryResetMatch = path.match(/^\/api\/admin\/players\/([^/]+)\/temporary-password$/);
  if (temporaryResetMatch && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(temporaryResetMatch[1]);
    const target = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,
      COALESCE(NULLIF(sc.name,''),NULLIF(cc.name,''),u.display_name) AS temporary_name
      FROM users u LEFT JOIN scene_characters sc ON sc.user_id=u.id
      LEFT JOIN active_cards ac ON ac.user_id=u.id LEFT JOIN card_catalog cc ON cc.id=ac.card_id
      WHERE u.id=? AND u.role='player'`).bind(playerId).first();
    if (!target) return fail('Jogador não encontrado.', 404);
    const lockError=await adminEditLockError(env,user,'user',playerId);if(lockError)return lockError;
    const temporaryPassword = generateTemporaryPassword(target.temporary_name);
    const passwordHash = await hashPassword(temporaryPassword);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET password_hash=?,must_change_password=1,temporary_password_used=0 WHERE id=? AND role='player'").bind(passwordHash, playerId),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(playerId),
      env.DB.prepare(`INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,details_json) VALUES (?,?,'user',?,'temporary_password_reissued',?)`)
        .bind(uid(), user.id, playerId, JSON.stringify({ username: target.username }))
    ]);
    return json({ ok:true, id:playerId, username:target.username, displayName:target.display_name, temporaryPassword, requiresPasswordChange:true });
  }

  if (path === '/api/scene-characters/profile' && method === 'GET') {
    const authError=requireRole(user); if(authError) return authError;
    const id=safeText(url.searchParams.get('id'),80);
    if(!id) return fail('Informe o personagem.',400);
    const scene=await env.DB.prepare(`SELECT sc.*,u.display_name AS player_name FROM scene_characters sc JOIN users u ON u.id=sc.user_id WHERE sc.id=?`).bind(id).first();
    if(!scene) return fail('Personagem não encontrado.',404);
    const ownerOrMaster=user.role==='master'||scene.user_id===user.id;
    let access=ownerOrMaster?'full':scene.profile_visibility==='public'?'public':'hidden';
    let rumor={};
    if(!ownerOrMaster && access==='hidden'){
      try{rumor=JSON.parse(scene.world_known_json||'{}')||{};}catch{rumor={};}
      const due=scene.world_known_next_at && Date.parse(String(scene.world_known_next_at).replace(' ','T')+'Z')<=Date.now();
      if(due){
        const currentStage=Math.max(0,Math.min(3,Number(scene.world_known_stage||0)));
        const nextStage=currentStage>=3?3:currentStage+1;
        const publicFacts={
          name:scene.name,
          race:scene.race,
          sub_race:scene.sub_race,
          approximate_age:scene.approximate_age,
          appearance:scene.appearance,
          fame:scene.fame,
          preferred_fighting_style:scene.preferred_fighting_style,
          image_url:scene.image_url
        };
        const stageFields=nextStage===1
          ? ['name','race']
          : nextStage===2
            ? ['name','race','sub_race','approximate_age','appearance']
            : Object.keys(publicFacts);
        for(const fieldName of stageFields) rumor[fieldName]=publicFacts[fieldName]||'';
        const nextAt=nextStage<3?`datetime('now','+30 days')`:'NULL';
        await env.DB.prepare(`UPDATE scene_characters SET world_known_json=?,world_known_stage=?,world_known_updated_at=datetime('now'),world_known_next_at=${nextAt} WHERE id=?`)
          .bind(JSON.stringify(rumor),nextStage,id).run();
      }
      if(Object.values(rumor).some(value=>String(value||'').trim())) access='rumor';
    }
    const phrases=['Tome cuidado com o inesperado.','É bom ter cautela com o que este personagem prefere esconder.','Há mais sobre ele do que se comenta em público.','Algumas histórias sobre este personagem ainda não foram confirmadas.'];
    if(access==='hidden') return json({access,character:null,attributes:[],abilities:[],pets:[],inventory:[],rumorText:phrases[(Date.now()>>>4)%phrases.length],message:'Este personagem mantém sua identidade reservada. Ainda não existem informações suficientes conhecidas pelo mundo.'});
    let character;
    if(access==='rumor') character={name:rumor.name,approximate_age:rumor.approximate_age,appearance:rumor.appearance,race:rumor.race,sub_race:rumor.sub_race,fame:rumor.fame,preferred_fighting_style:rumor.preferred_fighting_style,image_url:rumor.image_url||''};
    else character={id:scene.id,name:scene.name,race:scene.race,sub_race:scene.sub_race,race_type:scene.race_type,power_category:scene.power_category,character_class:scene.character_class,approximate_age:scene.approximate_age,appearance:scene.appearance,fame:scene.fame,preferred_fighting_style:scene.preferred_fighting_style,backstory:scene.backstory,image_url:scene.image_url,cover_image_url:scene.cover_image_url,profile_visibility:scene.profile_visibility,inventory_visibility:scene.inventory_visibility,show_attributes_public:!!scene.show_attributes_public,show_abilities_public:!!scene.show_abilities_public,show_pets_public:!!scene.show_pets_public};
    let attributes=[],abilities=[],pets=[],inventory=[];
    if(ownerOrMaster || (access==='public'&&scene.show_attributes_public)){
      const row=await env.DB.prepare('SELECT hp,hp_max,strength,physical_resistance,vigor,intelligence,perception FROM scene_attributes WHERE character_id=?').bind(id).first();
      if(row) attributes=Object.entries(row).map(([name,value])=>({name,value}));
    }
    if(ownerOrMaster || (access==='public'&&scene.show_abilities_public)){
      const rows=ownerOrMaster
        ? await env.DB.prepare('SELECT id,name,category,description,is_public FROM scene_character_abilities WHERE character_id=? ORDER BY created_at DESC').bind(id).all()
        : await env.DB.prepare('SELECT id,name,category,description,is_public FROM scene_character_abilities WHERE character_id=? AND is_public=1 ORDER BY created_at DESC').bind(id).all();
      abilities=rows.results||[];
    }
    if(ownerOrMaster || (access==='public'&&scene.show_pets_public)){
      const rows=ownerOrMaster
        ? await env.DB.prepare(`SELECT p.id,p.name,p.species,p.description,p.image_url,p.capabilities_text,p.restrictions_text,cp.relationship,cp.is_public FROM character_pets cp JOIN pets p ON p.id=cp.pet_id WHERE cp.character_id=? ORDER BY p.name`).bind(id).all()
        : await env.DB.prepare(`SELECT p.id,p.name,p.species,p.description,p.image_url,p.capabilities_text,p.restrictions_text,cp.relationship,cp.is_public FROM character_pets cp JOIN pets p ON p.id=cp.pet_id WHERE cp.character_id=? AND cp.is_public=1 ORDER BY p.name`).bind(id).all();
      pets=rows.results||[];
      for(const pet of pets){const pa=await env.DB.prepare('SELECT name,category,description FROM pet_abilities WHERE pet_id=? ORDER BY created_at DESC').bind(pet.id).all();pet.abilities=pa.results||[];}
    }
    if(ownerOrMaster){
      const rows=await env.DB.prepare(`SELECT i.*,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name`).bind(id).all();inventory=rows.results||[];
    } else if(access==='public' && scene.inventory_visibility!=='hidden'){
      const sql=scene.inventory_visibility==='all'
        ? `SELECT i.id,i.item_name,i.category,i.quantity,i.description,i.is_public,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name`
        : `SELECT i.id,i.item_name,i.category,i.quantity,i.description,i.is_public,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? AND i.is_public=1 ORDER BY i.item_name`;
      inventory=(await env.DB.prepare(sql).bind(id).all()).results||[];
    }
    return json({access,character,attributes,abilities,pets,inventory,rumorText:access==='rumor'?'O mundo conhece fragmentos desta história, mas nem todos os detalhes foram confirmados.':'',inventoryHidden:!ownerOrMaster&&(access!=='public'||scene.inventory_visibility==='hidden'),inventoryMessage:phrases[(Date.now()>>>5)%phrases.length]});
  }

  const sceneProfileMatch=path.match(/^\/api\/scene-characters\/([^/]+)\/profile$/);
  if(sceneProfileMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const id=decodeURIComponent(sceneProfileMatch[1]);
    const scene=await env.DB.prepare('SELECT id,user_id,world_known_json FROM scene_characters WHERE id=?').bind(id).first();
    if(!scene)return fail('Personagem não encontrado.',404);
    if(user.role!=='master'&&scene.user_id!==user.id)return fail('Sem permissão para editar este perfil.',403);
    const data=await bodyJson(request)||{};
    const visibility=data.profile_visibility==='public'?'public':'private';
    const inventoryVisibility=['hidden','all','selected'].includes(data.inventory_visibility)?data.inventory_visibility:'hidden';
    const imageUrl=safeImageUrl(data.image_url);
    const coverImageUrl=Object.prototype.hasOwnProperty.call(data,'cover_image_url')?safeImageUrl(data.cover_image_url):null;
    if(imageUrl.startsWith('/api/media/scene-profile/')&&!imageUrl.startsWith(`/api/media/scene-profile/${scene.user_id}/`))return fail('A imagem enviada não pertence a esta conta.',403);
    if(coverImageUrl?.startsWith('/api/media/scene-profile/')&&!coverImageUrl.startsWith(`/api/media/scene-profile/${scene.user_id}/cover/`))return fail('A capa do personagem não pertence a esta conta.',403);
    const fields={approximate_age:safeText(data.approximate_age,60),appearance:safeText(data.appearance,1200),fame:safeText(data.fame,500),preferred_fighting_style:safeText(data.preferred_fighting_style,300),backstory:safeText(data.backstory,5000)};
    await env.DB.prepare(`UPDATE scene_characters SET approximate_age=?,appearance=?,fame=?,preferred_fighting_style=?,backstory=?,image_url=?,cover_image_url=COALESCE(?,cover_image_url),profile_visibility=?,show_attributes_public=?,show_abilities_public=?,show_pets_public=?,inventory_visibility=?,world_known_next_at=CASE WHEN ?='public' THEN NULL ELSE datetime('now','+30 days') END,updated_at=datetime('now') WHERE id=?`)
      .bind(fields.approximate_age,fields.appearance,fields.fame,fields.preferred_fighting_style,fields.backstory,imageUrl,coverImageUrl,visibility,data.show_attributes_public===true?1:0,data.show_abilities_public===true?1:0,data.show_pets_public===true?1:0,inventoryVisibility,visibility,id).run();
    await audit(env,user,'scene_character',id,'scene_public_profile_updated',{visibility,inventoryVisibility});
    return json({ok:true});
  }

  if (path === '/api/characters' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT sc.*,u.display_name AS player_name,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,sb.hunger,sb.thirst,sb.sleep
        FROM scene_characters sc JOIN users u ON u.id=sc.user_id LEFT JOIN scene_attributes sa ON sa.character_id=sc.id
        LEFT JOIN survival_bars sb ON sb.character_id=sc.id ORDER BY sc.name`).all()
      : await env.DB.prepare(`SELECT sc.*,u.display_name AS player_name,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,sb.hunger,sb.thirst,sb.sleep
        FROM scene_characters sc JOIN users u ON u.id=sc.user_id LEFT JOIN scene_attributes sa ON sa.character_id=sc.id
        LEFT JOIN survival_bars sb ON sb.character_id=sc.id WHERE sc.user_id=?`).bind(user.id).all();
    return json({ characters: rows.results || [] });
  }

  if (path === '/api/characters/scene' && method === 'PUT') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request);
    const ownerId = user.role === 'master' && data?.user_id ? safeText(data.user_id, 80) : user.id;
    if (user.role === 'master' && data?.user_id) {
      const exists = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(ownerId).first();
      if (!exists) return fail('Jogador não encontrado.', 404);
    }
    const name = safeText(data?.name, 100);
    if (!name) return fail('Informe o nome do personagem.');
    const race=safeText(data.race,80); const subRace=safeText(data.sub_race,100); const raceType=['Puro','Híbrido','Artificial','Alterado'].includes(data.race_type)?data.race_type:'Puro';
    if (!race || !subRace) return fail('Escolha uma raça e uma sub-raça antes de criar a ficha.');
    const validSubrace=await env.DB.prepare('SELECT id FROM race_subraces WHERE race=? AND name=? AND is_active=1').bind(race,subRace).first();
    if(!validSubrace) return fail('A sub-raça selecionada não pertence à raça escolhida. Atualize o catálogo e tente novamente.');
    const existing = await env.DB.prepare('SELECT id,character_class FROM scene_characters WHERE user_id=?').bind(ownerId).first();
    if (existing) {
      if (user.role !== 'master' && ownerId !== user.id) return fail('Sem permissão.', 403);
      const classValue = user.role==='master' ? safeText(data.character_class,80) : existing.character_class;
      await env.DB.prepare(`UPDATE scene_characters SET name=?,race=?,sub_race=?,race_type=?,character_class=?,backstory=?,image_url=?,updated_at=datetime('now') WHERE id=?`)
        .bind(name,race,subRace,raceType,classValue,safeText(data.backstory,5000),safeImageUrl(data.image_url),existing.id).run();
      await audit(env,user,'scene_character',existing.id,'character_profile_updated',{name,race,subRace,raceType});
      return json({ok:true,id:existing.id,updated:true});
    }
    const id = uid();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO scene_characters (id,user_id,name,race,sub_race,race_type,power_category,character_class,backstory,image_url,world_known_next_at) VALUES (?,?,?,?,?,?,'F-',?,?,?,datetime('now','+30 days'))`)
        .bind(id,ownerId,name,race,subRace,raceType,user.role==='master'?safeText(data.character_class,80):'',safeText(data.backstory,5000),safeImageUrl(data.image_url)),
      env.DB.prepare('INSERT INTO scene_attributes (character_id) VALUES (?)').bind(id),
      env.DB.prepare('INSERT INTO survival_bars (character_id) VALUES (?)').bind(id)
    ]);
    await audit(env, user, 'scene_character', id, 'scene_character_created', { ownerId, name });
    return json({ ok: true, id, created: true }, 201);
  }

  if (path.startsWith('/api/admin/characters/') && path.endsWith('/attributes') && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = path.split('/')[4];
    const data = await bodyJson(request);
    const fields = ['hp','hp_max','strength','physical_resistance','vigor','intelligence','perception'];
    const bars = ['hunger','thirst','sleep'];
    const sets = []; const values = [];
    for (const f of fields) if (data && data[f] !== undefined) { const v = asInt(data[f], -1); if (v < 0 || (f === 'vigor' && v > 100) || (f === 'hp' && data.hp_max !== undefined && v > asInt(data.hp_max, 0))) return fail(`Valor inválido para ${f}.`); sets.push(`${f}=?`); values.push(v); }
    const barSets = []; const barValues = [];
    for (const f of bars) if (data && data[f] !== undefined) { const v = asInt(data[f], -1); if (v < 0 || v > 100) return fail(`Valor inválido para ${f}.`); barSets.push(`${f}=?`); barValues.push(v); }
    if (!sets.length && !barSets.length) return fail('Nenhuma alteração informada.');
    const exists = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(id).first();
    if (!exists) return fail('Personagem não encontrado.', 404);
    const statements = [];
    if (sets.length) statements.push(env.DB.prepare(`UPDATE scene_attributes SET ${sets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...values, id));
    if (barSets.length) statements.push(env.DB.prepare(`UPDATE survival_bars SET ${barSets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...barValues, id));
    await env.DB.batch(statements);
    await audit(env, user, 'scene_character', id, 'attributes_updated', data);
    return json({ ok: true });
  }

  const adjustCharacterMatch = path.match(/^\/api\/admin\/characters\/([^/]+)\/adjust$/);
  if (adjustCharacterMatch && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const characterId = decodeURIComponent(adjustCharacterMatch[1]);
    const data = await bodyJson(request);
    const field = safeText(data?.field, 40);
    const delta = asInt(data?.delta, NaN);
    const attributeFields = new Set(['hp','hp_max','strength','physical_resistance','vigor','intelligence','perception']);
    const survivalFields = new Set(['hunger','thirst','sleep']);
    const table = attributeFields.has(field) ? 'scene_attributes' : survivalFields.has(field) ? 'survival_bars' : '';
    if (!table || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) return fail('Atributo ou quantidade inválida.');
    const exists = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!exists) return fail('Personagem não encontrado.', 404);
    const currentRow = await env.DB.prepare(`SELECT ${field} AS current_value${field === 'hp' ? ',hp_max' : ''} FROM ${table} WHERE character_id=?`).bind(characterId).first();
    if (!currentRow) return fail('Ficha do personagem não encontrada.', 404);
    let next = Number(currentRow.current_value) + delta;
    if (field === 'vigor' || survivalFields.has(field)) next = clamp(next, 0, 100);
    else if (field === 'hp_max') next = Math.max(1, next);
    else if (field === 'hp') next = clamp(next, 0, Number(currentRow.hp_max || 100));
    else next = Math.max(0, next);
    if (field === 'hp_max') {
      await env.DB.prepare(`UPDATE scene_attributes SET hp_max=?, hp=MIN(hp,?), updated_at=datetime('now') WHERE character_id=?`).bind(next, next, characterId).run();
    } else {
      await env.DB.prepare(`UPDATE ${table} SET ${field}=?, updated_at=datetime('now') WHERE character_id=?`).bind(next, characterId).run();
    }
    await audit(env, user, 'scene_character', characterId, 'character_value_adjusted', { field, previous: Number(currentRow.current_value), next, delta });
    return json({ ok: true, field, previous: Number(currentRow.current_value), value: next, delta });
  }

  if (path === '/api/character-abilities' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT a.*,sc.name AS character_name,u.display_name AS player_name FROM scene_character_abilities a JOIN scene_characters sc ON sc.id=a.character_id JOIN users u ON u.id=sc.user_id ORDER BY sc.name,a.created_at DESC`).all()
      : await env.DB.prepare(`SELECT a.*,sc.name AS character_name FROM scene_character_abilities a JOIN scene_characters sc ON sc.id=a.character_id WHERE sc.user_id=? ORDER BY a.created_at DESC`).bind(user.id).all();
    return json({ abilities: rows.results || [] });
  }

  if (path === '/api/admin/character-abilities' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const name = safeText(data?.name, 120);
    if (!characterId || !name) return fail('Personagem e nome da habilidade são obrigatórios.');
    const character = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!character) return fail('Personagem não encontrado.', 404);
    const id = uid();
    await env.DB.prepare(`INSERT INTO scene_character_abilities (id,character_id,name,category,description,created_by) VALUES (?,?,?,?,?,?)`)
      .bind(id, characterId, name, safeText(data?.category, 60) || 'Habilidade', safeText(data?.description, 2000), user.id).run();
    await audit(env, user, 'scene_character_ability', id, 'character_ability_added', { characterId, name });
    return json({ ok: true, id }, 201);
  }

  const sceneAbilityDeleteMatch = path.match(/^\/api\/admin\/character-abilities\/([^/]+)$/);
  if (sceneAbilityDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = decodeURIComponent(sceneAbilityDeleteMatch[1]);
    const ability = await env.DB.prepare('SELECT id,character_id,name FROM scene_character_abilities WHERE id=?').bind(id).first();
    if (!ability) return fail('Habilidade não encontrada.', 404);
    await env.DB.prepare('DELETE FROM scene_character_abilities WHERE id=?').bind(id).run();
    await audit(env, user, 'scene_character_ability', id, 'character_ability_removed', { characterId:ability.character_id, name:ability.name });
    return json({ ok:true });
  }

  // Hylex World — all map editing is restricted to the Master.
  if(path==='/api/world/generator/preview'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    await env.DB.prepare("UPDATE world_generation_previews SET status='expired',updated_at=datetime('now') WHERE status='pending' AND expires_at<=datetime('now')").run();
    const d=await bodyJson(request)||{};
    if(!d.precomputedGeneration)return fail('A geração planetária deve ser preparada no navegador antes da validação. Abra o gerador atualizado e tente novamente.',400);
    // O payload foi serializado pelo cliente em ordem determinística. Ordenar
    // recursivamente cada chave aqui duplicava trabalho sobre rasters e centenas
    // de milhares de pontos, excedendo o orçamento de CPU do Worker.
    const generationHash=await sha256(JSON.stringify(d.precomputedGeneration));
    const preview=generateHylexWorld(d),seed=preview.seed,revisions=worldNormalizeModuleSeedRevisions(d.module_seed_revisions);
    const raceCatalogRows=await env.DB.prepare('SELECT race,name FROM race_subraces WHERE is_active=1 ORDER BY race,sort_order,name').all(),raceCatalog=raceCatalogRows.results||[];
    preview.lorePreview=worldBuildGenerationLorePreview(preview,'preview:'+seed,user.id,raceCatalog,revisions);
    const loreHash=await sha256(stableAdminJson(worldGenerationLoreFingerprint(preview.lorePreview)));
    preview.summary={...preview.summary,populationGroups:preview.lorePreview.populations.length,civilizations:preview.lorePreview.civilizations.length,culturalRegions:preview.lorePreview.culturalRegions.length,settlements:preview.lorePreview.settlements.length,specialRegions:preview.lorePreview.specialRegions.length,entities:preview.lorePreview.entities.length,discoveries:preview.lorePreview.discoveries.length};
    const config={name:safeText(d.name,100),seed,scale:preview.scale,geography:preview.geography,density:preview.density,biome_mix:preview.biomeMix,extent_value:d.extent_value??'',extent_unit:d.extent_unit||'',module_seed_revisions:revisions,lore_hash:loreHash};
    let previewId=safeText(d.preview_id,80),existing=null;
    if(previewId){
      existing=await env.DB.prepare("SELECT id,status,generation_hash FROM world_generation_previews WHERE id=? AND created_by=? AND expires_at>datetime('now')").bind(previewId,user.id).first();
      if(!existing||existing.status!=='pending')return fail('Esta prévia não está mais pendente. Gere uma nova prévia.',409);
      const refreshed=await env.DB.prepare("UPDATE world_generation_previews SET seed=?,config_json=?,module_seed_revisions_json=?,generation_hash=?,expires_at=datetime('now','+30 minutes'),updated_at=datetime('now') WHERE id=? AND created_by=? AND status='pending' AND generation_hash=?").bind(seed,JSON.stringify(config),JSON.stringify(revisions),generationHash,previewId,user.id,existing.generation_hash).run();
      if(!(refreshed.meta?.changes>0))return fail('A prévia foi atualizada em outra solicitação. Gere uma nova prévia antes de continuar.',409);
    }else{
      previewId=uid();
      await env.DB.prepare("INSERT INTO world_generation_previews(id,created_by,seed,config_json,module_seed_revisions_json,generation_hash,expires_at) VALUES(?,?,?,?,?,?,datetime('now','+30 minutes'))").bind(previewId,user.id,seed,JSON.stringify(config),JSON.stringify(revisions),generationHash).run();
    }
    return json({preview,preview_id:previewId,expires_in_seconds:1800,module_seed_revisions:revisions});
  }
  const worldPreviewDeleteMatch=path.match(/^\/api\/world\/generator\/preview\/([^/]+)$/);
  if(worldPreviewDeleteMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const previewId=decodeURIComponent(worldPreviewDeleteMatch[1]);
    const result=await env.DB.prepare("UPDATE world_generation_previews SET status='discarded',updated_at=datetime('now') WHERE id=? AND created_by=? AND status='pending'").bind(previewId,user.id).run();
    if(!(result.meta?.changes>0))return fail('Prévia não encontrada ou já finalizada.',404);
    return json({ok:true});
  }
  if(path==='/api/world/generator'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{};
    if(!d.precomputedGeneration)return fail('A geração planetária deve ser preparada no navegador antes do salvamento. Abra o gerador atualizado e tente novamente.',400);
    const previewId=safeText(d.preview_id,80);
    if(!previewId)return fail('Gere e aprove uma prévia antes de criar o mundo.',409);
    const pending=await env.DB.prepare("SELECT id,generation_hash,config_json,status,expires_at FROM world_generation_previews WHERE id=? AND created_by=? AND expires_at>datetime('now')").bind(previewId,user.id).first();
    if(!pending||pending.status!=='pending')return fail('A prévia expirou, foi descartada ou já foi utilizada. Gere uma nova prévia.',409);
    const submittedHash=await sha256(JSON.stringify(d.precomputedGeneration));
    if(submittedHash!==pending.generation_hash)return fail('Os dados preparados não correspondem à prévia aprovada. Gere a prévia novamente antes de salvar.',409);
    const generated=generateHylexWorld(d);
    const approvalConfig={name:safeText(d.name,100),seed:generated.seed,scale:generated.scale,geography:generated.geography,density:generated.density,biome_mix:generated.biomeMix,extent_value:d.extent_value??'',extent_unit:d.extent_unit||'',module_seed_revisions:worldNormalizeModuleSeedRevisions(d.module_seed_revisions)};
    const raceCatalogRows=await env.DB.prepare('SELECT race,name FROM race_subraces WHERE is_active=1 ORDER BY race,sort_order,name').all(),raceCatalog=raceCatalogRows.results||[];
    const approvalLorePreview=worldBuildGenerationLorePreview(generated,'preview:'+generated.seed,user.id,raceCatalog,approvalConfig.module_seed_revisions);
    approvalConfig.lore_hash=await sha256(stableAdminJson(worldGenerationLoreFingerprint(approvalLorePreview)));
    let storedConfig={};try{storedConfig=JSON.parse(pending.config_json||'{}');}catch{}
    if(stableAdminJson(approvalConfig)!==stableAdminJson(storedConfig))return fail('A geração de lore mudou depois da prévia (por exemplo, o catálogo de raças ou módulos). Gere uma nova prévia antes de aprovar.',409);
    const worldId=uid();
    const meta={generator:{version:12,coordinate_contract_version:generated.physical.coordinateContract,algorithm:'HYLEX-WORLD-ENGINE-12-MODULE-SEEDS',seed:generated.seed,module_seed_version:generated.moduleSeeds.version,module_seed_algorithm:generated.moduleSeeds.algorithm,module_seeds:generated.moduleSeeds.modules,scale:generated.scale,scale_label:generated.scaleLabel,extent:generated.extent,geography:generated.geography,density:generated.density,biome_mix:generated.biomeMix,biome_patches:generated.summary.biomePatches,biome_classes:generated.summary.biomeClasses,continent_count:generated.summary.continents,island_count:generated.summary.islands,plate_count:generated.summary.plates,grid:generated.summary.grid,hierarchy:{planet:'world_maps',continent:'world_maps',country:'world_map_regions',geographic_region:'region_data_json.geographic_hierarchy',local_area:'region_data_json.geographic_hierarchy',province:'future-political-layer',district:'future-political-layer',locality:'world_settlements',street:'procedural',building:'procedural'},geographic_scale:{model:'absolute-area-estimate-v1',planet_diameter_km:worldV8PlanetDiameterKm(generated.extent),regions:generated.summary.geographicRegions,local_areas:generated.summary.localAreas},generated_at:nowIso(),automatic:true},physical:generated.physical};
    const loreTotals={civilizations:0,culturalRegions:0,settlements:0,runeNetworks:0,runeNodes:0,entities:0,discoveries:0,populationGroups:0,specialRegions:0};
    const statements=[env.DB.prepare(`INSERT INTO world_maps(id,parent_id,name,level,style,description,image_url,region_data_json,created_by) VALUES(?,NULL,?,'world','vector',?,'',?,?)`)
      .bind(worldId,generated.name,`Mundo gerado automaticamente. Escala: ${generated.scaleLabel}. Distribuição: ${generated.geography}. Semente: ${generated.seed}.`,JSON.stringify(meta),user.id)];
    for(let i=0;i<generated.landmasses.length;i++){
      const land=generated.landmasses[i],continentId=uid();
      const landRegionId=uid();
      statements.push(env.DB.prepare(`INSERT INTO world_map_regions(id,map_id,name,polygon_json,color,notes) VALUES(?,?,?,?,?,?)`)
        .bind(landRegionId,worldId,land.name,JSON.stringify(land.polygon),land.color,`${land.type} gerada proceduralmente.`));
      for(const biome of (land.biomes||[]))statements.push(buildWorldBiomeInsert(env,uid(),worldId,landRegionId,biome,user.id));
      const childMeta={generator:{version:12,coordinate_contract_version:generated.physical.coordinateContract,spatial_id:land.spatial_id,algorithm:'HYLEX-WORLD-ENGINE-12-MODULE-SEEDS',seed:generated.seed,module_seed_version:generated.moduleSeeds.version,module_seed_algorithm:generated.moduleSeeds.algorithm,module_seeds:generated.moduleSeeds.modules,scale:generated.scale,extent:generated.extent,geography:generated.geography,density:generated.density,biome_mix:generated.biomeMix,kind:'continent',land_type:land.kind||'continent',parent_world_id:worldId,boundary:land.boundary,detail_seed:`${generated.seed}:${land.name}`,automatic:true},geographic_hierarchy:{version:1,model:'nested-independent-geographic-regions',territories:land.territories.map(t=>({id:t.id,spatial_id:t.spatial_id,name:t.name,polygon:t.polygon,regions:t.geographicRegions||[]}))},physical:{version:8,width:generated.physical.width,height:generated.physical.height,biomeRaster:generated.physical.biomeRaster,hydrologyRaster:generated.physical.hydrologyRaster,biomeStats:generated.physical.biomeStats}};
      statements.push(env.DB.prepare(`INSERT INTO world_maps(id,parent_id,name,level,style,description,image_url,region_data_json,created_by,sort_order) VALUES(?,? ,?,'continent','vector',?,'',?,?,?)`)
        .bind(continentId,worldId,land.name,`${land.type} pertencente a ${generated.name}. Divisões territoriais iniciais geradas automaticamente.`,JSON.stringify(childMeta),user.id,i));
      const landLoreContext={biomes:[...(land.biomes||[])],populations:[],culturalRegions:[],civilizations:[]};
      for(const territory of land.territories){
        const territoryId=uid();
        statements.push(env.DB.prepare(`INSERT INTO world_map_regions(id,map_id,name,polygon_json,color,notes) VALUES(?,?,?,?,?,?)`)
          .bind(territoryId,continentId,territory.name,JSON.stringify(territory.polygon),territory.color,'País / reino inicial, gerado proceduralmente. Subdivisões menores são refinadas por nível de zoom.'));
        let primaryBiomeId=null;
        for(const biome of (territory.biomes||[])){const biomeId=uid();if(biome.is_primary)primaryBiomeId=biomeId;statements.push(buildWorldBiomeInsert(env,biomeId,continentId,territoryId,biome,user.id));}
        const lore=worldGenerateTerritoryLoreWithRevisions(generated.seed,continentId,territoryId,{...territory,seed_scope:String(land.name)+':'+String(territory.name)},territory.biomes||[],user.id,raceCatalog,approvalConfig.module_seed_revisions);
        for(const collection of ['civilizations','settlements','networks','nodes','entities','discoveries'])for(const entry of (lore[collection]||[]))if(Object.prototype.hasOwnProperty.call(entry,'biome_id'))entry.biome_id=primaryBiomeId;
        loreTotals.civilizations+=lore.civilizations.length;loreTotals.settlements+=lore.settlements.length;loreTotals.runeNetworks+=lore.networks.length;loreTotals.runeNodes+=lore.nodes.length;loreTotals.entities+=lore.entities.length;loreTotals.discoveries+=lore.discoveries.length;loreTotals.populationGroups+=lore.populations.length;loreTotals.culturalRegions+=lore.culturalRegions.length;
        landLoreContext.biomes.push(...(territory.biomes||[]));landLoreContext.populations.push(...lore.populations);landLoreContext.culturalRegions.push(...lore.culturalRegions);landLoreContext.civilizations.push(...lore.civilizations);
        statements.push(...worldLoreInsertStatements(env,lore,user.id));
      }
      const crossBorderPopulations=worldGenerateCrossBorderPopulationsWithRevisions(generated.seed,continentId,land,user.id,raceCatalog,landLoreContext,approvalConfig.module_seed_revisions);
      loreTotals.populationGroups+=crossBorderPopulations.length;landLoreContext.populations.push(...crossBorderPopulations);
      statements.push(...worldLoreInsertStatements(env,{populations:crossBorderPopulations},user.id));
      const crossBorderCultures=worldGenerateCrossBorderCulturalRegionsWithRevisions(generated.seed,continentId,land,user.id,landLoreContext,approvalConfig.module_seed_revisions);
      loreTotals.culturalRegions+=crossBorderCultures.length;landLoreContext.culturalRegions.push(...crossBorderCultures);
      statements.push(...worldLoreInsertStatements(env,{culturalRegions:crossBorderCultures},user.id));
      const generatedSpecialRegions=worldGenerateSpecialRegionsWithRevisions(generated.seed,continentId,land,generated.biomeMix,user.id,landLoreContext,approvalConfig.module_seed_revisions);
      loreTotals.specialRegions+=generatedSpecialRegions.length;
      statements.push(...worldLoreInsertStatements(env,{specialRegions:generatedSpecialRegions},user.id));
    }
    for(let i=0;i<(generated.islands||[]).length;i++){
      const island=generated.islands[i];
      statements.push(env.DB.prepare(`INSERT INTO world_map_regions(id,map_id,name,polygon_json,color,notes) VALUES(?,?,?,?,?,?)`)
        .bind(uid(),worldId,island.name,JSON.stringify(island.polygon),island.color,`Ilha ou formação insular gerada proceduralmente; grupo ${i+1}.`));
      const islandSpecialRegions=worldGenerateSpecialRegionsWithRevisions(generated.seed,worldId,island,generated.biomeMix,user.id,{biomes:[],populations:[],culturalRegions:[]},approvalConfig.module_seed_revisions);
      loreTotals.specialRegions+=islandSpecialRegions.length;
      statements.push(...worldLoreInsertStatements(env,{specialRegions:islandSpecialRegions},user.id));
    }
    // Só reivindica a prévia depois que todo o plano de escrita foi montado em memória.
    // Duas aprovações concorrentes podem preparar o plano, mas apenas uma chega ao D1.
    const claim=await env.DB.prepare("UPDATE world_generation_previews SET status='processing',updated_at=datetime('now') WHERE id=? AND created_by=? AND status='pending' AND expires_at>datetime('now')").bind(previewId,user.id).run();
    if(!(claim.meta?.changes>0))return fail('Esta prévia acabou de ser utilizada ou expirou. Gere outra prévia.',409);
    try{
      // D1 batches are deliberately chunked so large/vast worlds do not exceed statement limits.
      for(let offset=0;offset<statements.length;offset+=80)await env.DB.batch(statements.slice(offset,offset+80));
      await audit(env,user,'world_map',worldId,'world_generated',{name:generated.name,seed:generated.seed,scale:generated.scale,geography:generated.geography,density:generated.density,landmasses:generated.summary.landmasses,territories:generated.summary.territories,geographicRegions:generated.summary.geographicRegions,localAreas:generated.summary.localAreas,generatorVersion:12,seedModel:'module-seeds-v1',populationModel:'race-population-distribution-v1',populationGroups:loreTotals.populationGroups,continents:generated.summary.continents,islands:generated.summary.islands,biomeMix:generated.biomeMix,biomes:generated.summary.biomes,biomePatches:generated.summary.biomePatches,biomeClasses:generated.summary.biomeClasses,plates:generated.summary.plates,grid:generated.summary.grid,riverSegments:generated.summary.riverSegments,proceduralLore:true,loreTotals});
      const approved=await env.DB.prepare("UPDATE world_generation_previews SET status='approved',approved_world_id=?,updated_at=datetime('now') WHERE id=? AND status='processing'").bind(worldId,previewId).run();
      if(!(approved.meta?.changes>0))throw new Error('A prévia perdeu o estado de processamento antes da confirmação.');
      return json({ok:true,id:worldId,name:generated.name,seed:generated.seed,summary:generated.summary,lore:loreTotals,loreGenerated:true},201);
    }catch(error){
      try{await env.DB.prepare('DELETE FROM world_maps WHERE id=?').bind(worldId).run();}catch{}
      try{await env.DB.prepare("UPDATE world_generation_previews SET status=CASE WHEN expires_at>datetime('now') THEN 'pending' ELSE 'expired' END,approved_world_id=NULL,updated_at=datetime('now') WHERE id=? AND status='processing'").bind(previewId).run();}catch{}
      throw error;
    }
  }

  if (path === '/api/world/maps' && method === 'GET') {
    const authError=requireRole(user); if(authError)return authError;
    const parentId=safeText(url.searchParams.get('parent_id'),80);
    const maps=await env.DB.prepare(`SELECT m.*,p.name AS parent_name FROM world_maps m LEFT JOIN world_maps p ON p.id=m.parent_id ${parentId?'WHERE m.parent_id=?':'WHERE m.parent_id IS NULL'} ORDER BY m.sort_order,m.name`).bind(...(parentId?[parentId]:[])).all();
    const selected=safeText(url.searchParams.get('id'),80);
    let selectedMap=null,regions=[],markers=[],biomes=[],civilizations=[],culturalRegions=[],specialRegions=[],populationRegions=[],settlements=[],runeNetworks=[],runeNodes=[],entities=[],discoveries=[],discoveryRecords=[],worldEconomy=[],worldResources=[],ecologyProfiles=[],ecologyHistory=[],worldEncounters=[],worldRewards=[],explorationAttempts=[],explorationProgress=[],resourceHarvests=[],rewardClaims=[],worldSimulationState=null,worldCivilizationStats=[],worldPoliticalRelations=[],worldWars=[],worldWarFronts=[],worldTerritoryControl=[],worldTerritoryHistory=[],worldWorldEvents=[],worldSimulationCycles=[],biomendJobs=[],biomendFindings=[];
    if(selected){
      selectedMap=await env.DB.prepare('SELECT * FROM world_maps WHERE id=?').bind(selected).first();
      if(selectedMap?.parent_id){const parent=await env.DB.prepare('SELECT region_data_json FROM world_maps WHERE id=?').bind(selectedMap.parent_id).first();if(parent?.region_data_json){try{const childMeta=JSON.parse(selectedMap.region_data_json||'{}'),parentMeta=JSON.parse(parent.region_data_json||'{}');if(!childMeta.physical&&parentMeta.physical){childMeta.physical=parentMeta.physical;selectedMap.region_data_json=JSON.stringify(childMeta);}}catch{}}}
      regions=await env.DB.prepare('SELECT * FROM world_map_regions WHERE map_id=? ORDER BY name').bind(selected).all();
      markers=await env.DB.prepare('SELECT * FROM world_map_markers WHERE map_id=? ORDER BY name').bind(selected).all();
      const [biomeRows,civRows,cultureRows,specialRows,populationRows,settlementRows,networkRows,nodeRows,entityRows,discoveryRows,economyRows,resourceRows,ecologyRows,encounterRows,rewardRows,ecologyHistoryRows]=await Promise.all([
        env.DB.prepare('SELECT * FROM world_map_biomes WHERE map_id=? ORDER BY region_id,is_primary DESC,name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_civilizations WHERE map_id=? ORDER BY name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_cultural_regions WHERE map_id=? ORDER BY name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_special_regions WHERE map_id=? ORDER BY name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_population_regions WHERE map_id=? ORDER BY region_id,share_percent DESC,race').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_settlements WHERE map_id=? ORDER BY name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_rune_networks WHERE map_id=? ORDER BY name').bind(selected).all(),
        env.DB.prepare('SELECT n.* FROM world_rune_nodes n JOIN world_rune_networks r ON r.id=n.network_id WHERE n.map_id=? ORDER BY r.name,n.name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_entities WHERE map_id=? ORDER BY threat_level DESC,name').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_discoveries WHERE map_id=? ORDER BY status,title').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_region_economy WHERE map_id=? ORDER BY region_id').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_resources WHERE map_id=? AND active=1 ORDER BY region_id,name').bind(selected).all(),
        env.DB.prepare('SELECT ep.*,e.name AS entity_name,e.species,e.entity_kind,e.visibility AS entity_visibility FROM world_ecology_profiles ep JOIN world_entities e ON e.id=ep.entity_id WHERE ep.map_id=? ORDER BY ep.population_estimate DESC').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_encounters WHERE map_id=? ORDER BY created_at DESC LIMIT 100').bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_rewards WHERE map_id=? AND active=1 ORDER BY name').bind(selected).all(),
        env.DB.prepare('SELECT h.*,e.name AS entity_name FROM world_ecology_history h JOIN world_entities e ON e.id=h.entity_id WHERE h.map_id=? ORDER BY h.created_at DESC LIMIT 100').bind(selected).all()
      ]);
      biomes=(biomeRows.results||[]).filter(b=>user.role==='master'||['public','hinted'].includes(b.visibility)).map(b=>user.role==='master'?b:(b.visibility==='hinted'?{id:b.id,map_id:b.map_id,region_id:b.region_id,name:'Sinais de ecossistema incomum',family:'unknown',subtype:'unidentified',ecology_scale:'unknown',visibility:'hinted',color:'#7b8791',polygon_json:'[]',player_description:b.discovery_hint||'Há algo incomum nesta área.',danger_level:b.danger_level,magic_intensity:null,fertility:null}:{id:b.id,map_id:b.map_id,region_id:b.region_id,name:b.name,family:b.family,subtype:b.subtype,climate:b.climate,climate_class:b.climate_class,mean_temperature:b.mean_temperature,annual_precipitation:b.annual_precipitation,moisture_index:b.moisture_index,altitude_index:b.altitude_index,slope_index:b.slope_index,seasonal_variability:b.seasonal_variability,transition_index:b.transition_index,ecology_scale:b.ecology_scale,vegetation_scale:b.vegetation_scale,fauna_scale:b.fauna_scale,magic_intensity:b.magic_intensity,danger_level:b.danger_level,fertility:b.fertility,visibility:b.visibility,color:b.color,polygon_json:b.polygon_json,traits_json:b.traits_json,flora_json:b.flora_json,fauna_json:b.fauna_json,resources_json:b.resources_json,player_description:b.player_description,master_notes:''}));
      if(user.role==='master'){
        civilizations=civRows.results||[];culturalRegions=cultureRows.results||[];specialRegions=specialRows.results||[];populationRegions=populationRows.results||[];settlements=settlementRows.results||[];runeNetworks=networkRows.results||[];runeNodes=nodeRows.results||[];entities=entityRows.results||[];discoveries=discoveryRows.results||[];
        worldEconomy=economyRows.results||[];worldResources=resourceRows.results||[];ecologyProfiles=ecologyRows.results||[];worldEncounters=encounterRows.results||[];worldRewards=rewardRows.results||[];ecologyHistory=ecologyHistoryRows.results||[];
        const discoveryIds=discoveries.map(d=>d.id);
        if(discoveryIds.length){const placeholders=discoveryIds.map(()=>'?').join(',');const records=await env.DB.prepare(`SELECT r.*,u.display_name AS recorder FROM world_discovery_records r LEFT JOIN users u ON u.id=r.recorded_by WHERE r.discovery_id IN (${placeholders}) ORDER BY r.created_at DESC`).bind(...discoveryIds).all();discoveryRecords=records.results||[];}
      } else {
        populationRegions=(populationRows.results||[]).filter(p=>['public','hinted'].includes(p.visibility)).map(p=>p.visibility==='hinted'?{id:p.id,map_id:p.map_id,region_id:p.region_id,race:'Povo não identificado',distribution_type:'unknown',population_estimate:null,share_percent:null,x:null,y:null,influence_radius:null,visibility:'hinted'}:{id:p.id,map_id:p.map_id,region_id:p.region_id,name:p.name,race:p.race,subrace:p.subrace,distribution_type:p.distribution_type,population_estimate:p.population_estimate,share_percent:p.share_percent,x:p.x,y:p.y,influence_radius:p.influence_radius,visibility:p.visibility,adaptation:p.adaptation,culture_note:p.culture_note});
        civilizations=(civRows.results||[]).filter(c=>['public','hinted'].includes(c.visibility)).map(c=>c.visibility==='hinted'?{id:c.id,map_id:c.map_id,region_id:c.region_id,name:'Comunidade não identificada',species:'Desconhecida',civilization_type:'unknown',population_estimate:null,disposition:'unknown',visibility:'hinted',player_description:c.player_description||'Há sinais de uma comunidade nesta região.'}:{id:c.id,map_id:c.map_id,region_id:c.region_id,name:c.player_name||c.name,species:c.species,civilization_type:c.civilization_type,population_estimate:c.population_estimate,government:c.government,disposition:c.disposition,visibility:c.visibility,player_description:c.player_description,master_notes:''});
        culturalRegions=(cultureRows.results||[]).filter(c=>['public','hinted'].includes(c.visibility)).map(c=>c.visibility==='hinted'?{id:c.id,map_id:c.map_id,name:'Tradições locais não identificadas',culture_name:'Cultura não identificada',language:'Desconhecido',religion:'Não identificada',polygon_json:'[]',visibility:'hinted',player_description:'Há sinais de uma identidade cultural própria nesta área.'}:{id:c.id,map_id:c.map_id,name:c.name,culture_name:c.culture_name,language:c.language,religion:c.religion,traditions_json:c.traditions_json,polygon_json:c.polygon_json,visibility:c.visibility,player_description:c.player_description});
        specialRegions=(specialRows.results||[]).filter(r=>['public','hinted'].includes(r.visibility)).map(r=>r.visibility==='hinted'?{id:r.id,map_id:r.map_id,name:'Fenômeno não identificado',special_type:'anomaly',effect_scope:r.effect_scope,intensity:null,danger_level:null,polygon_json:'[]',visibility:'hinted',player_description:r.player_description||'A área apresenta fenômenos incomuns.'}:{id:r.id,map_id:r.map_id,name:r.name,special_type:r.special_type,effect_scope:r.effect_scope,intensity:r.intensity,danger_level:r.danger_level,polygon_json:r.polygon_json,visibility:r.visibility,player_description:r.player_description});
        settlements=(settlementRows.results||[]).filter(s=>['public','hinted'].includes(s.visibility)).map(s=>s.visibility==='hinted'?{id:s.id,map_id:s.map_id,region_id:s.region_id,name:'Localidade não identificada',settlement_type:'hidden-site',surface_status:'unknown',x:null,y:null,population_estimate:null,visibility:'hinted',player_description:s.player_description||'Há sinais de ocupação nesta área.'}:{id:s.id,map_id:s.map_id,region_id:s.region_id,name:s.player_name||s.name,settlement_type:s.settlement_type,surface_status:s.surface_status,x:s.x,y:s.y,population_estimate:s.population_estimate,infrastructure:s.infrastructure,prosperity:s.prosperity,visibility:s.visibility,player_description:s.player_description});
        const allowedNetworks=(networkRows.results||[]).filter(n=>['public','hinted'].includes(n.visibility));const allowedNetworkIds=new Set(allowedNetworks.filter(n=>n.visibility==='public').map(n=>n.id));
        runeNetworks=allowedNetworks.map(n=>n.visibility==='hinted'?{id:n.id,map_id:n.map_id,name:'Inscrições incomuns',network_type:'unknown',visibility:'hinted',player_description:'Marcas incomuns aparecem em pontos separados da região.'}:{id:n.id,map_id:n.map_id,name:n.name,network_type:n.network_type,visibility:n.visibility,player_description:n.access_rule});
        runeNodes=(nodeRows.results||[]).filter(n=>allowedNetworkIds.has(n.network_id)).map(n=>({id:n.id,network_id:n.network_id,name:'Inscrição rúnica',x:n.x,y:n.y,status:'unknown',activation_hint:'As marcas parecem reagir a alguma condição específica.'}));
        entities=(entityRows.results||[]).filter(e=>['public','hinted'].includes(e.visibility)).map(worldPlayerEntityView);
        discoveries=(discoveryRows.results||[]).filter(d=>d.status==='discovered'||['public','hinted'].includes(d.visibility)).map(d=>d.status==='discovered'?{id:d.id,map_id:d.map_id,region_id:d.region_id,title:d.title,discovery_type:d.discovery_type,status:d.status,visibility:'public',x:d.x,y:d.y,observation_dc:null,investigation_dc:null,magic_dc:null,player_hint:d.player_hint,discovered_at:d.discovered_at}:{id:d.id,map_id:d.map_id,region_id:d.region_id,title:'Descoberta possível',discovery_type:'unknown',status:d.status,visibility:d.visibility,x:null,y:null,observation_dc:null,investigation_dc:null,magic_dc:null,player_hint:d.player_hint});
        worldEconomy=(economyRows.results||[]).map(e=>({id:e.id,map_id:e.map_id,region_id:e.region_id,prosperity_index:e.prosperity_index,food_security:e.food_security,resource_availability:e.resource_availability,infrastructure_index:e.infrastructure_index,trade_access:e.trade_access,crime_index:e.crime_index,stability_index:e.stability_index,population_pressure:e.population_pressure,price_modifier:e.price_modifier,public_summary:e.public_summary}));
        worldResources=(resourceRows.results||[]).filter(r=>['public','hinted'].includes(r.visibility)).map(worldPlayerResourceView);
        const visibleEntities=new Map(entities.map(e=>[e.id,e]));
        ecologyProfiles=(ecologyRows.results||[]).filter(ep=>visibleEntities.has(ep.entity_id)).map(ep=>worldPlayerEcologyProfileView(ep,visibleEntities.get(ep.entity_id)));
        worldEncounters=(encounterRows.results||[]).filter(e=>e.is_public&&['planned','active','resolved'].includes(e.status)).map(e=>({id:e.id,map_id:e.map_id,region_id:e.region_id,entity_id:e.entity_id,encounter_type:e.encounter_type,status:e.status,difficulty:e.difficulty,player_summary:e.player_summary,outcome:e.status==='resolved'?e.outcome:''}));
        worldRewards=(rewardRows.results||[]).filter(r=>['public','hinted'].includes(r.visibility)).map(worldPlayerRewardView);
      }
      const attemptQuery=user.role==='master'
        ? await env.DB.prepare('SELECT a.*,sc.name AS character_name FROM world_exploration_attempts a JOIN scene_characters sc ON sc.id=a.character_id WHERE a.map_id=? ORDER BY a.created_at DESC LIMIT 100').bind(selected).all()
        : await env.DB.prepare('SELECT a.*,sc.name AS character_name FROM world_exploration_attempts a JOIN scene_characters sc ON sc.id=a.character_id WHERE a.map_id=? AND a.user_id=? ORDER BY a.created_at DESC LIMIT 50').bind(selected,user.id).all();
      explorationAttempts=user.role==='master'?(attemptQuery.results||[]):(attemptQuery.results||[]).map(a=>({id:a.id,map_id:a.map_id,region_id:a.region_id,discovery_id:a.discovery_id,character_name:a.character_name,method:a.method,attribute_key:a.attribute_key,attribute_value:a.attribute_value,raw_roll:a.raw_roll,target_chance:a.target_chance,outcome:a.outcome,player_result:a.player_result,created_at:a.created_at}));
      const progressQuery=user.role==='master'
        ? await env.DB.prepare(`SELECT p.*,sc.name AS character_name,u.display_name AS player_name,d.title AS discovery_title,r.name AS region_name FROM world_exploration_progress p JOIN scene_characters sc ON sc.id=p.character_id JOIN users u ON u.id=p.user_id JOIN world_discoveries d ON d.id=p.discovery_id LEFT JOIN world_map_regions r ON r.id=p.region_id WHERE p.map_id=? ORDER BY p.last_attempt_at DESC LIMIT 200`).bind(selected).all()
        : await env.DB.prepare(`SELECT p.*,sc.name AS character_name,d.title AS discovery_title,r.name AS region_name FROM world_exploration_progress p JOIN scene_characters sc ON sc.id=p.character_id JOIN world_discoveries d ON d.id=p.discovery_id LEFT JOIN world_map_regions r ON r.id=p.region_id WHERE p.map_id=? AND p.user_id=? AND (d.visibility IN ('public','hinted') OR d.status='discovered') ORDER BY p.last_attempt_at DESC LIMIT 100`).bind(selected,user.id).all();
      explorationProgress=(progressQuery.results||[]).map(p=>user.role==='master'?p:({...p,discovery_title:p.status==='discovered'?p.discovery_title:'Descoberta possível',player_name:undefined}));
      const [harvestQuery,claimQuery]=await Promise.all([
        user.role==='master'
          ? env.DB.prepare(`SELECT h.*,r.name AS resource_name,sc.name AS character_name,u.display_name AS player_name FROM world_resource_harvests h JOIN world_resources r ON r.id=h.resource_id JOIN scene_characters sc ON sc.id=h.character_id JOIN users u ON u.id=h.user_id WHERE h.map_id=? ORDER BY h.created_at DESC LIMIT 100`).bind(selected).all()
          : env.DB.prepare(`SELECT h.*,r.name AS resource_name,sc.name AS character_name FROM world_resource_harvests h JOIN world_resources r ON r.id=h.resource_id JOIN scene_characters sc ON sc.id=h.character_id WHERE h.map_id=? AND h.user_id=? ORDER BY h.created_at DESC LIMIT 50`).bind(selected,user.id).all(),
        user.role==='master'
          ? env.DB.prepare(`SELECT c.*,r.name AS reward_name,sc.name AS character_name,u.display_name AS player_name FROM world_reward_claims c JOIN world_rewards r ON r.id=c.reward_id JOIN scene_characters sc ON sc.id=c.character_id JOIN users u ON u.id=c.user_id JOIN world_maps m ON m.id=r.map_id WHERE m.id=? ORDER BY c.created_at DESC LIMIT 100`).bind(selected).all()
          : env.DB.prepare(`SELECT c.*,r.name AS reward_name,sc.name AS character_name FROM world_reward_claims c JOIN world_rewards r ON r.id=c.reward_id JOIN scene_characters sc ON sc.id=c.character_id WHERE r.map_id=? AND c.user_id=? ORDER BY c.created_at DESC LIMIT 50`).bind(selected,user.id).all()
      ]);
      resourceHarvests=harvestQuery.results||[];rewardClaims=claimQuery.results||[];
      const [simStateRow,civStatsRows,relationRows,warRows,frontRows,controlRows,territoryHistoryRows,eventRows,cycleRows]=await Promise.all([
        env.DB.prepare('SELECT * FROM world_simulation_state WHERE map_id=?').bind(selected).first(),
        env.DB.prepare(`SELECT s.*,c.name AS civilization_name,c.species,c.population_estimate AS base_population FROM world_civilization_stats s JOIN world_civilizations c ON c.id=s.civilization_id WHERE c.map_id=? ORDER BY c.name`).bind(selected).all(),
        env.DB.prepare(`SELECT r.*,a.name AS civilization_a_name,b.name AS civilization_b_name FROM world_political_relations r JOIN world_civilizations a ON a.id=r.civilization_a_id JOIN world_civilizations b ON b.id=r.civilization_b_id WHERE r.map_id=? ORDER BY r.tension DESC`).bind(selected).all(),
        env.DB.prepare(`SELECT w.*,CASE WHEN w.visibility='public' AND a.visibility='public' THEN COALESCE(NULLIF(a.player_name,''),a.name) ELSE 'Facção não identificada' END AS aggressor_name,CASE WHEN w.visibility='public' AND b.visibility='public' THEN COALESCE(NULLIF(b.player_name,''),b.name) ELSE 'Facção não identificada' END AS defender_name FROM world_wars w LEFT JOIN world_civilizations a ON a.id=w.aggressor_civilization_id LEFT JOIN world_civilizations b ON b.id=w.defender_civilization_id WHERE w.map_id=? ORDER BY w.created_at DESC`).bind(selected).all(),
        env.DB.prepare(`SELECT f.*,r.name AS region_name,w.name AS war_name,w.status AS war_status,w.visibility AS war_visibility FROM world_war_fronts f JOIN world_map_regions r ON r.id=f.region_id JOIN world_wars w ON w.id=f.war_id WHERE f.map_id=? ORDER BY f.created_at DESC`).bind(selected).all(),
        env.DB.prepare(`SELECT t.*,r.name AS region_name,CASE WHEN c.visibility='public' THEN COALESCE(NULLIF(c.player_name,''),c.name) ELSE 'Controlador não identificado' END AS controller_name FROM world_territory_control t JOIN world_map_regions r ON r.id=t.region_id LEFT JOIN world_civilizations c ON c.id=t.controller_civilization_id WHERE t.map_id=? ORDER BY r.name`).bind(selected).all(),
        env.DB.prepare(`SELECT h.*,r.name AS region_name,p.name AS previous_controller_name,n.name AS new_controller_name FROM world_territory_history h JOIN world_map_regions r ON r.id=h.region_id LEFT JOIN world_civilizations p ON p.id=h.previous_controller_id LEFT JOIN world_civilizations n ON n.id=h.new_controller_id WHERE h.map_id=? ORDER BY h.created_at DESC LIMIT 100`).bind(selected).all(),
        env.DB.prepare(`SELECT e.*,r.name AS region_name FROM world_world_events e LEFT JOIN world_map_regions r ON r.id=e.region_id WHERE e.map_id=? ORDER BY e.created_at DESC LIMIT 100`).bind(selected).all(),
        env.DB.prepare('SELECT * FROM world_simulation_cycles WHERE map_id=? ORDER BY cycle_number DESC LIMIT 30').bind(selected).all()
      ]);
      worldSimulationState=simStateRow||{map_id:selected,world_day:1,current_cycle:0,mode:'paused',days_per_tick:1,interval_minutes:60};
      if(user.role==='master'){
        worldCivilizationStats=civStatsRows.results||[];worldPoliticalRelations=relationRows.results||[];worldWars=warRows.results||[];worldWarFronts=frontRows.results||[];worldTerritoryControl=controlRows.results||[];worldTerritoryHistory=territoryHistoryRows.results||[];worldWorldEvents=eventRows.results||[];worldSimulationCycles=cycleRows.results||[];
      }else{
        worldWars=(warRows.results||[]).filter(w=>['public','hinted'].includes(w.visibility)&&w.status!=='ended').map(w=>w.visibility==='hinted'?({id:w.id,map_id:w.map_id,name:'Movimentação política desconhecida',status:w.status,started_world_day:w.started_world_day,escalation_level:null,visibility:'hinted',aggressor_name:'Facção não identificada',defender_name:'Facção não identificada',public_summary:'Há sinais de um conflito entre forças ainda não identificadas.'}):({id:w.id,map_id:w.map_id,name:w.name,status:w.status,started_world_day:w.started_world_day,escalation_level:w.escalation_level,visibility:w.visibility,aggressor_name:w.aggressor_name,defender_name:w.defender_name,public_summary:w.public_summary}));
        const publicWarIds=new Set(worldWars.filter(w=>w.visibility==='public').map(w=>w.id));
        worldWarFronts=(frontRows.results||[]).filter(f=>publicWarIds.has(f.war_id)&&f.is_public&&f.status!=='withdrawn').map(f=>({id:f.id,war_id:f.war_id,map_id:f.map_id,region_id:f.region_id,region_name:f.region_name,war_name:f.war_name,war_status:f.war_status,name:f.name,status:f.status,control_side:f.control_side,frontline_score:f.frontline_score,intensity:f.intensity,danger_level:f.danger_level,x:f.x,y:f.y,is_public:1,public_summary:f.public_summary}));
        worldTerritoryControl=(controlRows.results||[]).filter(t=>t.visibility==='public').map(t=>({id:t.id,map_id:t.map_id,region_id:t.region_id,region_name:t.region_name,controller_name:t.controller_name,control_status:t.control_status,visibility:t.visibility,changed_world_day:t.changed_world_day}));
        worldWorldEvents=(eventRows.results||[]).filter(e=>['public','hinted'].includes(e.visibility)).map(e=>({id:e.id,map_id:e.map_id,war_id:e.war_id,front_id:e.front_id,region_id:e.visibility==='hinted'?null:e.region_id,region_name:e.visibility==='hinted'?'Região não identificada':e.region_name,event_type:e.visibility==='hinted'?'world_hint':e.event_type,world_day:e.world_day,visibility:e.visibility,public_summary:e.visibility==='hinted'?'Há movimentações incomuns neste mundo.':e.public_summary,created_at:e.created_at}));
        worldCivilizationStats=[];worldPoliticalRelations=[];worldTerritoryHistory=[];worldSimulationCycles=[];
      }
    }
    if(selected&&user.role==='master'){biomendJobs=(await env.DB.prepare('SELECT * FROM world_biomend_jobs WHERE map_id=? ORDER BY created_at DESC LIMIT 5').bind(selected).all()).results||[];if(biomendJobs.length)biomendFindings=(await env.DB.prepare("SELECT * FROM world_biomend_findings WHERE job_id=? ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'stressed' THEN 1 WHEN 'watch' THEN 2 ELSE 3 END,health_score ASC LIMIT 60").bind(biomendJobs[0].id).all()).results||[];}
    const responseMaps=user.role==='master'?(maps.results||[]):(maps.results||[]).map(worldPlayerMapView);const responseRegions=user.role==='master'?(regions.results||[]):(regions.results||[]).map(worldPlayerMapRegionView);return json({maps:responseMaps,selectedMap:user.role==='master'?selectedMap:(selectedMap?worldPlayerMapView(selectedMap):null),regions:responseRegions,markers:user.role==='master'?(markers.results||[]):(markers.results||[]).map(worldPlayerMapMarkerView),biomes,civilizations,culturalRegions,specialRegions,populationRegions,settlements,runeNetworks,runeNodes,entities,discoveries,discoveryRecords,worldEconomy,worldResources,ecologyProfiles,ecologyHistory,worldEncounters,worldRewards,explorationAttempts,explorationProgress,resourceHarvests,rewardClaims,worldSimulationState,worldCivilizationStats,worldPoliticalRelations,worldWars,worldWarFronts,worldTerritoryControl,worldTerritoryHistory,worldWorldEvents,worldSimulationCycles,biomendJobs,biomendFindings});
  }
  if (path === '/api/world/maps' && method === 'POST') {
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{};const name=safeText(d.name,100);const level=['world','continent','kingdom','region','city','district','establishment'].includes(d.level)?d.level:'world';
    const parentId=safeText(d.parent_id,80)||null;const style=d.style==='vector'?'vector':'illustrated';const imageUrl=safeImageUrl(d.image_url||'');
    if(!name)return fail('Informe o nome do mapa.');if(!parentId&&level!=='world')return fail('O primeiro nível do atlas deve ser um mapa do mundo.');
    if(parentId){const parent=await env.DB.prepare('SELECT id,level FROM world_maps WHERE id=?').bind(parentId).first();if(!parent)return fail('Mapa superior não encontrado.',404);const lockError=await adminEditLockError(env,user,'world_map',parentId);if(lockError)return lockError;const order=['world','continent','kingdom','region','city','district','establishment'];if(order.indexOf(level)!==order.indexOf(parent.level)+1)return fail('O nível do submapa deve ser exatamente o próximo nível hierárquico do mapa superior.');}
    let regionData={};
    if(level==='continent'&&d.polygon_text){const raw=String(d.polygon_text).trim().split(/\s+/).filter(Boolean),boundary=[];if(raw.length<3||raw.length>200)return fail('O contorno do continente precisa ter entre 3 e 200 vértices.');for(const pair of raw){const parts=pair.split(',');if(parts.length!==2)return fail('Cada vértice do continente deve usar o formato x,y.');const x=Number(parts[0]),y=Number(parts[1]);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return fail('As coordenadas do continente devem estar entre 0 e 1.');boundary.push({x,y});}if(!worldPolygonIsSimple(boundary))return fail('O contorno do continente precisa ser um polígono simples, sem cruzamentos ou vértices repetidos.');regionData={generator:{kind:'continent',boundary,manual_geometry:true}};}
    if(level==='continent'&&Array.isArray(regionData.generator?.boundary)){
      const siblings=(await env.DB.prepare("SELECT id,name,region_data_json FROM world_maps WHERE parent_id=? AND level='continent'").bind(parentId).all()).results||[];
      for(const sibling of siblings){let siblingBoundary=[];try{siblingBoundary=JSON.parse(sibling.region_data_json||'{}').generator?.boundary||[]}catch{}if(siblingBoundary.length>=3&&worldPolygonInteriorsOverlap(regionData.generator.boundary,siblingBoundary))return fail('O contorno deste continente se sobrepõe ao continente “'+safeText(sibling.name,100)+'”.',409);}
    }
    const id=uid();await env.DB.prepare('INSERT INTO world_maps(id,parent_id,name,level,style,description,image_url,region_data_json,created_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,parentId,name,level,style,safeText(d.description,3000),imageUrl,JSON.stringify(regionData),user.id).run();
    await audit(env,user,'world_map',id,'world_map_created',{name,level,style,hasBoundary:Array.isArray(regionData.generator?.boundary)});return json({ok:true,id},201);
  }
  const worldMapUpdateMatch=path.match(/^\/api\/world\/maps\/([^/]+)$/);
  if(worldMapUpdateMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(worldMapUpdateMatch[1]),lockError=await adminEditLockError(env,user,'world_map',id);if(lockError)return lockError;
    const d=await bodyJson(request)||{},existing=await env.DB.prepare('SELECT id,parent_id,name,description,style,image_url,level,region_data_json FROM world_maps WHERE id=?').bind(id).first();
    if(!existing)return fail('Mapa não encontrado.',404);
    const name=safeText(d.name,100);if(!name)return fail('Informe o nome do mapa.');
    const before={name:existing.name,description:existing.description,style:existing.style,image_url:existing.image_url,region_data_json:existing.region_data_json};
    let regionData=(()=>{try{return JSON.parse(existing.region_data_json||'{}')}catch{return {}}})();
    if(Object.prototype.hasOwnProperty.call(d,'polygon_text')){if(existing.level!=='continent')return fail('Somente o contorno de um continente pode ser editado neste formulário.');const raw=String(d.polygon_text||'').trim().split(/\s+/).filter(Boolean),boundary=[];if(raw.length<3||raw.length>200)return fail('O contorno do continente precisa ter entre 3 e 200 vértices.');for(const pair of raw){const parts=pair.split(',');if(parts.length!==2)return fail('Cada vértice deve usar o formato x,y.');const x=Number(parts[0]),y=Number(parts[1]);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return fail('As coordenadas devem estar entre 0 e 1.');boundary.push({x,y});}if(!worldPolygonIsSimple(boundary))return fail('O contorno do continente precisa ser um polígono simples, sem cruzamentos ou vértices repetidos.');
      if(existing.parent_id){const siblings=(await env.DB.prepare("SELECT id,name,region_data_json FROM world_maps WHERE parent_id=? AND level='continent' AND id<>?").bind(existing.parent_id,id).all()).results||[];for(const sibling of siblings){let siblingBoundary=[];try{siblingBoundary=JSON.parse(sibling.region_data_json||'{}').generator?.boundary||[]}catch{}if(siblingBoundary.length>=3&&worldPolygonInteriorsOverlap(boundary,siblingBoundary))return fail('O novo contorno se sobrepõe ao continente “'+safeText(sibling.name,100)+'”.',409);}}
      const territoryRows=(await env.DB.prepare('SELECT id,name,polygon_json FROM world_map_regions WHERE map_id=?').bind(id).all()).results||[];
      for(const territory of territoryRows){let territoryPolygon=[];try{territoryPolygon=JSON.parse(territory.polygon_json||'[]')}catch{}if(territoryPolygon.length>=3&&!worldPolygonContainedBy(territoryPolygon,boundary))return fail('O novo contorno deixaria o território “'+safeText(territory.name,100)+'” fora do continente. Ajuste os territórios antes de reduzir a fronteira.',409);}
      regionData={...regionData,generator:{...(regionData.generator||{}),kind:'continent',boundary,manual_geometry:true}};}
    const after={name,description:safeText(d.description,3000),style:d.style==='vector'?'vector':'illustrated',image_url:safeImageUrl(d.image_url||''),region_data_json:JSON.stringify(regionData)};
    const changeId=uid(),auditId=uid();
    await env.DB.batch([
      env.DB.prepare(`UPDATE world_maps SET name=?,description=?,style=?,image_url=?,region_data_json=?,updated_at=datetime('now') WHERE id=?`).bind(after.name,after.description,after.style,after.image_url,after.region_data_json,id),
      env.DB.prepare(`INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json) VALUES(?,?,'world_map',?,'world_map_updated',?)`).bind(auditId,user.id,id,JSON.stringify({before,after})),
      env.DB.prepare(`INSERT INTO hv_admin_change_sets(id,actor_user_id,target_type,target_id,action,before_json,after_json,reversible,status) VALUES(?,?,'world_map',?,'world_map_updated',?,?,1,'applied')`).bind(changeId,user.id,id,JSON.stringify(before),JSON.stringify(after))
    ]);
    return json({ok:true,changeSetId:changeId});
  }
  const worldMapMatch=path.match(/^\/api\/world\/maps\/([^/]+)$/);
  if(worldMapMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(worldMapMatch[1]);
    const rootMap=await env.DB.prepare('SELECT id,name FROM world_maps WHERE id=?').bind(id).first();
    if(!rootMap)return fail('Mapa não encontrado.',404);
    // A exclusão de um nó do atlas deve remover toda a sua ramificação.
    // UNION (e não UNION ALL) também protege a consulta contra ciclos acidentais.
    const treeSql=`WITH RECURSIVE descendants(id) AS (
      SELECT id FROM world_maps WHERE id=?
      UNION
      SELECT child.id FROM world_maps child JOIN descendants parent ON child.parent_id=parent.id
    )`;
    const treeResult=await env.DB.prepare(`${treeSql} SELECT m.id,m.name,m.parent_id FROM world_maps m JOIN descendants d ON d.id=m.id`).bind(id).all();
    const treeRows=treeResult.results||[];
    if(!treeRows.some(row=>row.id===id))return fail('Mapa não encontrado.',404);
    const locksResult=await env.DB.prepare(`${treeSql}
      SELECT l.target_id,u.display_name,m.name AS map_name
      FROM hv_admin_edit_locks l JOIN descendants d ON d.id=l.target_id
      LEFT JOIN users u ON u.id=l.holder_user_id
      LEFT JOIN world_maps m ON m.id=l.target_id
      WHERE l.target_type='world_map' AND l.expires_at>datetime('now') AND l.holder_user_id<>?`)
      .bind(id,user.id).all();
    const blockingLock=(locksResult.results||[])[0];
    if(blockingLock)return fail(`A exclusão foi bloqueada: “${blockingLock.map_name||'um mapa subordinado'}” está reservado para edição por ${blockingLock.display_name||'outro Mestre'}.`,423);
    const deletedMapNames=treeRows.map(row=>row.name).filter(Boolean);
    const details={deletedCount:treeRows.length,deletedMapIds:deletedMapIds.slice(0,100),deletedMapNames:deletedMapNames.slice(0,50),includesSubmaps:treeRows.length>1};
    const blockerGuard=`NOT EXISTS (
      SELECT 1 FROM hv_admin_edit_locks blocker
      WHERE blocker.target_type='world_map'
        AND blocker.target_id IN (SELECT id FROM descendants)
        AND blocker.expires_at>datetime('now')
        AND blocker.holder_user_id<>?
    )`;
    // A checagem também é repetida dentro do batch para fechar a janela de corrida
    // entre a consulta prévia e a transação de exclusão.
    const clearLocksStatement=env.DB.prepare(`${treeSql}
      DELETE FROM hv_admin_edit_locks
      WHERE target_type='world_map'
        AND target_id IN (SELECT id FROM descendants)
        AND ${blockerGuard}`).bind(id,user.id);
    const deleteStatement=env.DB.prepare(`${treeSql}
      DELETE FROM world_maps
      WHERE id IN (SELECT id FROM descendants)
        AND ${blockerGuard}`).bind(id,user.id);
    const auditStatement=env.DB.prepare(`INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json)
      SELECT ?,?,'world_map',?,'world_map_tree_deleted',?
      WHERE changes()>0`).bind(uid(),user.id,id,JSON.stringify(details));
    // D1 batch: limpa reservas, remove a árvore e grava a auditoria de forma atômica.
    const deletionResults=await env.DB.batch([clearLocksStatement,deleteStatement,auditStatement]);
    const deletedCount=Number(deletionResults?.[1]?.meta?.changes)||0;
    if(!deletedCount){
      const latestLock=await env.DB.prepare(`${treeSql}
        SELECT l.target_id,u.display_name,m.name AS map_name
        FROM hv_admin_edit_locks l JOIN descendants d ON d.id=l.target_id
        LEFT JOIN users u ON u.id=l.holder_user_id
        LEFT JOIN world_maps m ON m.id=l.target_id
        WHERE l.target_type='world_map' AND l.expires_at>datetime('now') AND l.holder_user_id<>?
        LIMIT 1`).bind(id,user.id).first();
      if(latestLock)return fail(`A exclusão foi bloqueada: “${latestLock.map_name||'um mapa subordinado'}” está reservado para edição por ${latestLock.display_name||'outro Mestre'}.`,423);
      return fail('A árvore do mapa mudou durante a exclusão. Atualize o atlas e tente novamente.',409);
    }
    return json({ok:true,deletedCount,deletedMaps:deletedMapNames.slice(0,50)});
  }
  if(path==='/api/world/regions'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),name=safeText(d.name,100);
    if(!mapId||!name)return fail('Selecione o mapa e informe o nome do território.');
    const mapRow=await env.DB.prepare('SELECT id,region_data_json FROM world_maps WHERE id=?').bind(mapId).first();
    if(!mapRow)return fail('Mapa não encontrado.',404);
    const createLockError=await adminEditLockError(env,user,'world_map',mapId);if(createLockError)return createLockError;
    let polygon=[];
    if(d.polygon_text){const raw=String(d.polygon_text).trim().split(/\s+/).filter(Boolean);if(raw.length<3||raw.length>200)return fail('O contorno precisa ter entre 3 e 200 vértices.');for(const pair of raw){const parts=pair.split(',');if(parts.length!==2)return fail('Cada vértice deve usar o formato x,y.');const x=Number(parts[0]),y=Number(parts[1]);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return fail('As coordenadas devem estar entre 0 e 1.');polygon.push({x,y});}if(!worldPolygonIsSimple(polygon))return fail('O território precisa ser um polígono simples, sem cruzamentos ou vértices repetidos.');}
    else if(Array.isArray(d.polygon)){polygon=d.polygon.slice(0,200).map(p=>({x:Number(p?.x),y:Number(p?.y)}));if(polygon.length<3||polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)||!worldPolygonIsSimple(polygon))return fail('A geometria enviada é inválida ou possui cruzamentos.');}
    if(!polygon.length){const shapeRng=worldSeedRandom(mapId+':'+name),meta=(()=>{try{return JSON.parse(mapRow.region_data_json||'{}')}catch{return {}}})();const boundary=meta.generator?.boundary;let cx=.18+shapeRng()*.64,cy=.18+shapeRng()*.64;if(Array.isArray(boundary)&&boundary.length>=3){let tries=0;while(!worldPointInPolygon({x:cx,y:cy},boundary)&&tries<500){cx=.08+shapeRng()*.84;cy=.08+shapeRng()*.84;tries++;}if(tries>=500)return fail('Não foi possível encontrar uma área válida dentro do continente para o território.');}let rx=.075+shapeRng()*.12,ry=.075+shapeRng()*.12;for(let attempt=0;attempt<12;attempt++){polygon=worldMakeLandmass(shapeRng,cx,cy,rx,ry,10,.18);if(!Array.isArray(boundary)||boundary.length<3||worldPolygonContainedBy(polygon,boundary))break;rx*=.72;ry*=.72;}if(Array.isArray(boundary)&&boundary.length>=3&&!worldPolygonContainedBy(polygon,boundary))return fail('Não foi possível gerar um território dentro do contorno do continente. Ajuste o contorno ou desenhe o território manualmente.');}
    if(!worldPolygonIsSimple(polygon))return fail('O território precisa ser um polígono simples, sem cruzamentos ou vértices repetidos.');const parentMeta=(()=>{try{return JSON.parse(mapRow.region_data_json||'{}')}catch{return {}}})();const parentBoundary=parentMeta.generator?.boundary;if(Array.isArray(parentBoundary)&&!worldPolygonContainedBy(polygon,parentBoundary))return fail('O território precisa permanecer dentro do contorno do continente.');
    const existingRegions=(await env.DB.prepare('SELECT id,name,polygon_json FROM world_map_regions WHERE map_id=?').bind(mapId).all()).results||[];
    let overlappingRegion=worldFindOverlappingTerritory(polygon,existingRegions);
    if(overlappingRegion&&!d.polygon_text&&!Array.isArray(d.polygon)){
      const placementRng=worldSeedRandom(mapId+':'+name+':placement:'+existingRegions.length);let placed=false;
      for(let attempt=0;attempt<96;attempt++){
        const radius=.12*Math.pow(.86,Math.floor(attempt/12)),cx=.04+placementRng()*.92,cy=.04+placementRng()*.92;
        if(Array.isArray(parentBoundary)&&parentBoundary.length>=3&&!worldPointInPolygon({x:cx,y:cy},parentBoundary))continue;
        const candidate=worldMakeLandmass(placementRng,cx,cy,radius,radius*(.72+placementRng()*.4),10,.18);
        if(!worldPolygonIsSimple(candidate))continue;
        if(Array.isArray(parentBoundary)&&parentBoundary.length>=3&&!worldPolygonContainedBy(candidate,parentBoundary))continue;
        if(worldFindOverlappingTerritory(candidate,existingRegions))continue;
        polygon=candidate;overlappingRegion=null;placed=true;break;
      }
      if(!placed)return fail('Não foi possível encontrar uma área livre para este território. Desenhe um contorno em uma região sem sobreposição.',409);
    }
    if(overlappingRegion)return fail('Este território se sobrepõe ou fica dentro de “'+safeText(overlappingRegion.name,100)+'”. Territórios do mesmo mapa podem compartilhar fronteiras, mas não ocupar a mesma área.',409);
    const id=uid();await env.DB.prepare('INSERT INTO world_map_regions(id,map_id,name,polygon_json,color,wealth,security,development,commerce,cost_of_living,crime,resources_text,government,currency,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,mapId,name,JSON.stringify(polygon),/^#[0-9a-f]{6}$/i.test(d.color||'')?d.color:'#6d3b68',clamp(asInt(d.wealth),0,100),clamp(asInt(d.security,50),0,100),clamp(asInt(d.development),0,100),clamp(asInt(d.commerce),0,100),clamp(asInt(d.cost_of_living),0,100),clamp(asInt(d.crime),0,100),safeText(d.resources_text,1000),safeText(d.government,150),safeText(d.currency,80),safeText(d.notes,2000)).run();
    await audit(env,user,'world_region',id,'world_region_created',{mapId,name,vertices:polygon.length});return json({ok:true,id},201);
  }
  const worldRegionUpdateMatch=path.match(/^\/api\/world\/regions\/([^/]+)$/);
  if(worldRegionUpdateMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldRegionUpdateMatch[1]),d=await bodyJson(request)||{},name=safeText(d.name,100);if(!name)return fail('Informe o nome do território.');
    const existing=await env.DB.prepare('SELECT id,map_id,name,polygon_json FROM world_map_regions WHERE id=?').bind(id).first();if(!existing)return fail('Território não encontrado.',404);
    const lockError=await adminEditLockError(env,user,'world_map',existing.map_id);if(lockError)return lockError;
    let polygon=null;if(Object.prototype.hasOwnProperty.call(d,'polygon_text')){const raw=String(d.polygon_text||'').trim().split(/\s+/).filter(Boolean);if(raw.length<3||raw.length>200)return fail('O contorno precisa ter entre 3 e 200 vértices.');polygon=[];for(const pair of raw){const parts=pair.split(',');if(parts.length!==2)return fail('Cada vértice deve usar o formato x,y.');const x=Number(parts[0]),y=Number(parts[1]);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return fail('As coordenadas devem estar entre 0 e 1.');polygon.push({x,y});}}
    if(polygon&&!worldPolygonIsSimple(polygon))return fail('O território precisa ser um polígono simples, sem cruzamentos ou vértices repetidos.');const parentMap=await env.DB.prepare('SELECT region_data_json FROM world_maps WHERE id=?').bind(existing.map_id).first();let parentBoundary=null;try{parentBoundary=JSON.parse(parentMap?.region_data_json||'{}').generator?.boundary||null}catch{}if(polygon&&Array.isArray(parentBoundary)&&!worldPolygonContainedBy(polygon,parentBoundary))return fail('O território precisa permanecer dentro do contorno do continente.');
    if(polygon){const otherRegions=(await env.DB.prepare('SELECT id,name,polygon_json FROM world_map_regions WHERE map_id=? AND id<>?').bind(existing.map_id,id).all()).results||[];const overlap=worldFindOverlappingTerritory(polygon,otherRegions);if(overlap)return fail('Este território se sobrepõe ou fica dentro de “'+safeText(overlap.name,100)+'”. Territórios do mesmo mapa podem compartilhar fronteiras, mas não ocupar a mesma área.',409);}
    const color=/^#[0-9a-f]{6}$/i.test(d.color||'')?d.color:'#6d3b68',geometry=polygon?JSON.stringify(polygon):existing.polygon_json;
    const update=await env.DB.prepare('UPDATE world_map_regions SET name=?,polygon_json=?,color=?,wealth=?,security=?,development=?,commerce=?,cost_of_living=?,crime=?,resources_text=?,government=?,currency=?,notes=? WHERE id=? AND map_id=?').bind(name,geometry,color,clamp(asInt(d.wealth),0,100),clamp(asInt(d.security,50),0,100),clamp(asInt(d.development),0,100),clamp(asInt(d.commerce),0,100),clamp(asInt(d.cost_of_living),0,100),clamp(asInt(d.crime),0,100),safeText(d.resources_text,1000),safeText(d.government,150),safeText(d.currency,80),safeText(d.notes,2000),id,existing.map_id).run();
    if(!(update.meta?.changes>0))return fail('O território mudou durante a edição. Atualize o mapa e tente novamente.',409);
    await audit(env,user,'world_region',id,'world_region_updated',{mapId:existing.map_id,before:{name:existing.name,polygon_json:existing.polygon_json},after:{name,polygon_json:geometry},vertices:polygon?.length||null});return json({ok:true,vertices:polygon?.length||null});
  }
  const worldRegionMatch=path.match(/^\/api\/world\/regions\/([^/]+)$/);
  if(worldRegionMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(worldRegionMatch[1]),existing=await env.DB.prepare('SELECT id,map_id,name FROM world_map_regions WHERE id=?').bind(id).first();
    if(!existing)return fail('Território não encontrado.',404);
    const lockError=await adminEditLockError(env,user,'world_map',existing.map_id);if(lockError)return lockError;
    const deleted=await env.DB.prepare('DELETE FROM world_map_regions WHERE id=? AND map_id=?').bind(id,existing.map_id).run();
    if(!(deleted.meta?.changes>0))return fail('O território mudou durante a exclusão. Atualize o mapa e tente novamente.',409);
    await audit(env,user,'world_region',id,'world_region_deleted',{mapId:existing.map_id,name:existing.name});
    return json({ok:true});
  }
  if(path==='/api/world/biomes/generate'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80);
    if(!mapId)return fail('Selecione o mapa para gerar os biomas.');
    const map=await env.DB.prepare('SELECT id,parent_id,name,level,region_data_json FROM world_maps WHERE id=?').bind(mapId).first();
    if(!map)return fail('Mapa não encontrado.',404);
    let meta={};try{meta=JSON.parse(map.region_data_json||'{}')||{};}catch{meta={};}
    const physical=await worldMapPhysicalForBiome(env,map);
    const seed=safeText(meta.generator?.seed,80)||`HYLEX-MAP-${mapId}`;
    const density=['compact','standard','vast'].includes(meta.generator?.density)?meta.generator.density:'standard';
    const mix=['natural','varied','fantastic'].includes(d.biome_mix)?d.biome_mix:(['natural','varied','fantastic'].includes(meta.generator?.biome_mix)?meta.generator.biome_mix:'varied');
    const regionRows=await env.DB.prepare('SELECT id,name,polygon_json FROM world_map_regions WHERE map_id=? ORDER BY name').bind(mapId).all();
    const existingRows=await env.DB.prepare('SELECT DISTINCT region_id FROM world_map_biomes WHERE map_id=?').bind(mapId).all();
    const existing=new Set((existingRows.results||[]).map(r=>r.region_id));
    const statements=[];let created=0,skipped=0;
    for(const region of (regionRows.results||[])){
      if(existing.has(region.id)){skipped++;continue;}
      let boundary=[];try{boundary=JSON.parse(region.polygon_json||'[]')}catch{}
      if(!Array.isArray(boundary)||boundary.length<3){skipped++;continue;}
      const patches=worldGenerateBiomePatches(seed,boundary,region.name,density,mix,map.level==='world'?'macro':'regional',physical);
      for(const biome of patches){statements.push(buildWorldBiomeInsert(env,uid(),mapId,region.id,biome,user.id));created++;}
    }
    for(let offset=0;offset<statements.length;offset+=80)await env.DB.batch(statements.slice(offset,offset+80));
    meta.biomes={version:1,seed,diversity:mix,last_generated_at:nowIso()};
    await env.DB.prepare("UPDATE world_maps SET region_data_json=?,updated_at=datetime('now') WHERE id=?").bind(JSON.stringify(meta),mapId).run();
    await audit(env,user,'world_map',mapId,'world_biomes_generated',{created,skipped,diversity:mix});
    return json({ok:true,created,skipped,biomes:created,diversity:mix});
  }
  if(path==='/api/world/biomes'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),preset=worldBiomePresetForInput(d.subtype);
    if(!mapId||!regionId)return fail('Selecione o mapa e o território do bioma.');
    const region=await env.DB.prepare('SELECT id,map_id,name,polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first();
    if(!region)return fail('O território selecionado não pertence a este mapa.',404);
    let boundary=[];try{boundary=JSON.parse(region.polygon_json||'[]')}catch{}
    if(!Array.isArray(boundary)||boundary.length<3)return fail('O território não possui uma geometria válida.');
    const map=await env.DB.prepare('SELECT id,parent_id,region_data_json FROM world_maps WHERE id=?').bind(mapId).first();const physical=await worldMapPhysicalForBiome(env,map);
    const id=uid(),rng=worldSeedRandom(`${id}:${regionId}:manual-biome`),xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    let center=null;for(let i=0;i<2500&&!center;i++){const p={x:minX+rng()*(maxX-minX),y:minY+rng()*(maxY-minY)};if(worldPointInPolygon(p,boundary))center=p;}
    if(!center)center={x:boundary.reduce((a,p)=>a+p.x,0)/boundary.length,y:boundary.reduce((a,p)=>a+p.y,0)/boundary.length};
    let polygon=worldMakeLandmass(rng,center.x,center.y,Math.max(.005,(maxX-minX)*(.2+rng()*.25)),Math.max(.005,(maxY-minY)*(.2+rng()*.25)),10,.22);
    polygon=worldClipConvex(polygon,boundary);if(polygon.length<3)polygon=boundary;
    const climate=worldClimateMetricsForPolygon(`${mapId}:${id}`,polygon,physical);
    const biome={...preset,...climate,name:safeText(d.name,120)||`${preset.label} de ${region.name}`,climate:climate.sample_count?`${climate.climate_class} · ${climate.climate_label}`:preset.climate,polygon,visibility:preset.visibility==='secret'?'secret':(['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:(preset.visibility||'public')),ecology_scale:['microscópica','minúscula','normal','grande','gigantesca','colossal','titânica','variável'].includes(d.ecology_scale)?d.ecology_scale:preset.ecologyScale,danger_level:clamp(asInt(d.danger_level,preset.dangerLevel),1,5),magic_intensity:clamp(asInt(d.magic_intensity,preset.magicIntensity),0,100),fertility:clamp(asInt(d.fertility,preset.fertility),0,100),player_description:safeText(d.player_description,1600)||preset.description,discovery_hint:preset.hint,master_notes:safeText(d.master_notes,3000)||preset.masterNotes,is_primary:0};
    await buildWorldBiomeInsert(env,id,mapId,regionId,biome,user.id).run();
    await audit(env,user,'world_biome',id,'world_biome_created',{mapId,regionId,subtype:biome.id,visibility:biome.visibility});
    return json({ok:true,id},201);
  }
  const worldBiomeMatch=path.match(/^\/api\/world\/biomes\/([^/]+)$/);
  if(worldBiomeMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldBiomeMatch[1]),d=await bodyJson(request)||{};
    const existing=await env.DB.prepare('SELECT * FROM world_map_biomes WHERE id=?').bind(id).first();if(!existing)return fail('Bioma não encontrado.',404);
    const preset=worldBiomePresetForInput(d.subtype||existing.subtype),name=safeText(d.name,120)||existing.name;
    const visibility=preset.visibility==='secret'?'secret':(['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:existing.visibility);
    const ecology=['microscópica','minúscula','normal','grande','gigantesca','colossal','titânica','variável'].includes(d.ecology_scale)?d.ecology_scale:existing.ecology_scale;
    await env.DB.prepare(`UPDATE world_map_biomes SET name=?,family=?,subtype=?,climate=?,ecology_scale=?,vegetation_scale=?,fauna_scale=?,magic_intensity=?,danger_level=?,fertility=?,visibility=?,color=?,traits_json=?,flora_json=?,fauna_json=?,resources_json=?,player_description=?,discovery_hint=?,master_notes=?,updated_at=datetime('now') WHERE id=?`)
      .bind(name,preset.family,preset.id,preset.climate,ecology,preset.vegetationScale,preset.faunaScale,clamp(asInt(d.magic_intensity,existing.magic_intensity),0,100),clamp(asInt(d.danger_level,existing.danger_level),1,5),clamp(asInt(d.fertility,existing.fertility),0,100),visibility,preset.color,JSON.stringify(preset.traits),JSON.stringify(preset.flora),JSON.stringify(preset.fauna),JSON.stringify(preset.resources),safeText(d.player_description,1600)||existing.player_description,preset.hint,safeText(d.master_notes,3000)||existing.master_notes,id).run();
    await audit(env,user,'world_biome',id,'world_biome_updated',{subtype:preset.id,visibility});return json({ok:true});
  }
  if(worldBiomeMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldBiomeMatch[1]);await env.DB.prepare('DELETE FROM world_map_biomes WHERE id=?').bind(id).run();await audit(env,user,'world_biome',id,'world_biome_deleted',{});return json({ok:true});
  }
  if(path==='/api/world/lore/generate'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80);if(!mapId)return fail('Selecione um mapa para gerar civilizações e descobertas.');
    const map=await env.DB.prepare('SELECT id,name,level,region_data_json FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    let meta={};try{meta=JSON.parse(map.region_data_json||'{}')||{};}catch{meta={};}
    const seed=safeText(meta.generator?.seed,80)||`HYLEX-LORE-${mapId}`;
    const [regionRows,existingRows]=await Promise.all([
      env.DB.prepare('SELECT id,name,polygon_json FROM world_map_regions WHERE map_id=? ORDER BY name').bind(mapId).all(),
      env.DB.prepare(`SELECT region_id FROM world_civilizations WHERE map_id=? UNION SELECT region_id FROM world_settlements WHERE map_id=? UNION SELECT region_id FROM world_rune_networks WHERE map_id=? UNION SELECT region_id FROM world_entities WHERE map_id=? UNION SELECT region_id FROM world_discoveries WHERE map_id=? UNION SELECT region_id FROM world_population_regions WHERE map_id=? UNION SELECT region_id FROM world_cultural_regions WHERE map_id=?`).bind(mapId,mapId,mapId,mapId,mapId,mapId,mapId).all()
    ]);
    const existing=new Set((existingRows.results||[]).map(r=>r.region_id).filter(Boolean));
    const raceCatalogRows=await env.DB.prepare('SELECT race,name FROM race_subraces WHERE is_active=1 ORDER BY race,sort_order,name').all();const raceCatalog=raceCatalogRows.results||[];
    const statements=[];let generated=0,skipped=0,summary={civilizations:0,culturalRegions:0,settlements:0,runeNetworks:0,runeNodes:0,entities:0,discoveries:0,populationGroups:0};
    for(const region of regionRows.results||[]){
      if(existing.has(region.id)){skipped++;continue;}
      let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}
      if(!Array.isArray(polygon)||polygon.length<3){skipped++;continue;}
      const biomeRows=await env.DB.prepare('SELECT * FROM world_map_biomes WHERE map_id=? AND region_id=? ORDER BY is_primary DESC,name').bind(mapId,region.id).all();
      const biomes=(biomeRows.results||[]).map(b=>({id:b.id,subtype:b.subtype,is_primary:b.is_primary,family:b.family,danger_level:b.danger_level,label:b.name,climate_class:b.climate_class,mean_temperature:b.mean_temperature,annual_precipitation:b.annual_precipitation,moisture_index:b.moisture_index,altitude_index:b.altitude_index,seasonal_variability:b.seasonal_variability,transition_index:b.transition_index}));
      const lore=worldGenerateTerritoryLoreWithRevisions(seed,mapId,region.id,{name:region.name,polygon,seed_scope:String(map.name)+':'+String(region.name)},biomes,user.id,raceCatalog,worldModuleSeedRevisionsFromManifest(meta.generator?.module_seeds));
      statements.push(...worldLoreInsertStatements(env,lore,user.id));generated++;
      for(const key of Object.keys(summary))summary[key]+=(lore[{civilizations:'civilizations',settlements:'settlements',runeNetworks:'networks',runeNodes:'nodes',entities:'entities',discoveries:'discoveries',populationGroups:'populations',culturalRegions:'culturalRegions'}[key]]||[]).length;
    }
    for(let offset=0;offset<statements.length;offset+=80)await env.DB.batch(statements.slice(offset,offset+80));
    await audit(env,user,'world_map',mapId,'world_lore_generated',{generated,skipped,seed,summary});
    return json({ok:true,generated,skipped,summary,seed});
  }

  if(path==='/api/world/populations'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),race=safeText(d.race,100);if(!mapId||!regionId||!race)return fail('Mapa, território e raça são obrigatórios.');
    if(!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território não pertence ao mapa selecionado.',404);
    const civilizationId=safeText(d.civilization_id,80)||null;if(civilizationId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civilizationId,mapId).first())return fail('Civilização não encontrada neste mapa.',404);
    const type=['indigenous','majority','minority','diaspora','nomadic','seasonal','isolated'].includes(d.distribution_type)?d.distribution_type:'minority',visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'public',id=uid();
    await env.DB.prepare(`INSERT INTO world_population_regions(id,map_id,region_id,civilization_id,name,race,subrace,distribution_type,population_estimate,share_percent,x,y,influence_radius,adaptation,culture_note,visibility,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,civilizationId,safeText(d.name,140)||`Presença de ${race} em ${regionId}`,race,safeText(d.subrace,100),type,clamp(asInt(d.population_estimate),0,2147483647),clamp(Number(d.share_percent)||0,0,100),clamp(Number.isFinite(Number(d.x))?Number(d.x):.5,0,1),clamp(Number.isFinite(Number(d.y))?Number(d.y):.5,0,1),clamp(Number.isFinite(Number(d.influence_radius))?Number(d.influence_radius):.08,0,1),safeText(d.adaptation,1000),safeText(d.culture_note,1200),visibility,user.id).run();
    await audit(env,user,'world_population_region',id,'world_population_region_created',{mapId,regionId,race,type});return json({ok:true,id},201);
  }
  const worldPopulationMatch=path.match(/^\/api\/world\/populations\/([^/]+)$/);
  if(worldPopulationMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldPopulationMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_population_regions WHERE id=?').bind(id).first();if(!old)return fail('Distribuição populacional não encontrada.',404);
    const type=['indigenous','majority','minority','diaspora','nomadic','seasonal','isolated'].includes(d.distribution_type)?d.distribution_type:old.distribution_type,visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:old.visibility;
    const civilizationId=d.civilization_id!==undefined?(safeText(d.civilization_id,80)||null):old.civilization_id;if(civilizationId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civilizationId,old.map_id).first())return fail('Civilização não encontrada neste mapa.',404);
    await env.DB.prepare(`UPDATE world_population_regions SET name=?,race=?,subrace=?,distribution_type=?,population_estimate=?,share_percent=?,x=?,y=?,influence_radius=?,adaptation=?,culture_note=?,visibility=?,civilization_id=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.name,140)||old.name,safeText(d.race,100)||old.race,safeText(d.subrace,100),type,clamp(asInt(d.population_estimate,old.population_estimate),0,2147483647),clamp(Number(d.share_percent??old.share_percent)||0,0,100),clamp(Number(d.x??old.x),0,1),clamp(Number(d.y??old.y),0,1),clamp(Number(d.influence_radius??old.influence_radius),0,1),safeText(d.adaptation,1000),safeText(d.culture_note,1200),visibility,civilizationId,id).run();
    await audit(env,user,'world_population_region',id,'world_population_region_updated',{race:d.race||old.race,visibility});return json({ok:true});
  }
  if(worldPopulationMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldPopulationMatch[1]);await env.DB.prepare('DELETE FROM world_population_regions WHERE id=?').bind(id).run();await audit(env,user,'world_population_region',id,'world_population_region_deleted',{});return json({ok:true});}

  if(path==='/api/world/cultural-regions'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),name=safeText(d.name,140);if(!mapId||!name)return fail('Mapa e nome da área cultural são obrigatórios.');
    const map=await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    const civilizationId=safeText(d.civilization_id,80)||null;if(civilizationId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civilizationId,mapId).first())return fail('Civilização não encontrada neste mapa.',404);const regionId=safeText(d.region_id,80)||null;if(regionId&&!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território de referência não pertence a este mapa.',404);
    let polygon=[];try{polygon=Array.isArray(d.polygon)?d.polygon.slice(0,120).map(p=>({x:clamp(Number(p.x)||0,0,1),y:clamp(Number(p.y)||0,0,1)})):JSON.parse(d.polygon_json||'[]');}catch{}if(!Array.isArray(polygon)||polygon.length<3||polygon.length>120)return fail('A área cultural precisa de um polígono válido com 3 a 120 pontos.');
    const visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'public',id=uid();await env.DB.prepare(`INSERT INTO world_cultural_regions(id,map_id,region_id,civilization_id,name,culture_name,language,religion,traditions_json,cultural_scope,polygon_json,visibility,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,civilizationId,name,safeText(d.culture_name,140),safeText(d.language,120),safeText(d.religion,160),JSON.stringify(worldLoreJson(d.traditions_json,[])),['local','regional','transregional','diaspora'].includes(d.cultural_scope)?d.cultural_scope:'regional',JSON.stringify(polygon),visibility,safeText(d.player_description,1200),safeText(d.master_notes,3000),user.id).run();await audit(env,user,'world_cultural_region',id,'world_cultural_region_created',{mapId,name,visibility});return json({ok:true,id},201);
  }
  const worldCultureMatch=path.match(/^\/api\/world\/cultural-regions\/([^/]+)$/);
  if(worldCultureMatch&&method==='PATCH'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldCultureMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_cultural_regions WHERE id=?').bind(id).first();if(!old)return fail('Área cultural não encontrada.',404);let polygon=old.polygon_json;try{if(Array.isArray(d.polygon)&&d.polygon.length>=3)polygon=JSON.stringify(d.polygon.slice(0,120).map(p=>({x:clamp(Number(p.x)||0,0,1),y:clamp(Number(p.y)||0,0,1)})));}catch{}const visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:old.visibility;await env.DB.prepare(`UPDATE world_cultural_regions SET name=?,culture_name=?,language=?,religion=?,traditions_json=?,cultural_scope=?,polygon_json=?,visibility=?,player_description=?,master_notes=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.name,140)||old.name,safeText(d.culture_name,140),safeText(d.language,120),safeText(d.religion,160),JSON.stringify(worldLoreJson(d.traditions_json,worldLoreJson(old.traditions_json,[]))),['local','regional','transregional','diaspora'].includes(d.cultural_scope)?d.cultural_scope:old.cultural_scope,polygon,visibility,safeText(d.player_description,1200),safeText(d.master_notes,3000),id).run();await audit(env,user,'world_cultural_region',id,'world_cultural_region_updated',{visibility});return json({ok:true});}
  if(worldCultureMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldCultureMatch[1]);await env.DB.prepare('DELETE FROM world_cultural_regions WHERE id=?').bind(id).run();await audit(env,user,'world_cultural_region',id,'world_cultural_region_deleted',{});return json({ok:true});}

  if(path==='/api/world/special-regions'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),name=safeText(d.name,140);if(!mapId||!name)return fail('Mapa e nome da região especial são obrigatórios.');
    if(!await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(mapId).first())return fail('Mapa não encontrado.',404);
    const regionId=safeText(d.region_id,80)||null;if(regionId&&!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território não pertence ao mapa selecionado.',404);
    let polygon=[];try{polygon=Array.isArray(d.polygon)?d.polygon.slice(0,120).map(p=>({x:clamp(Number(p.x)||0,0,1),y:clamp(Number(p.y)||0,0,1)})):JSON.parse(d.polygon_json||'[]');}catch{}if(!Array.isArray(polygon)||polygon.length<3||polygon.length>120)return fail('A região especial precisa de um polígono válido com 3 a 120 pontos.');
    const types=['anomaly','cursed','divine','demonic','spatial_distortion','dimensional_overlap','forbidden','temporal','sacred','corrupted','physical_law','other'],scopes=['local','regional','continental','global'],visibility=['public','hinted','hidden','secret'],id=uid();
    await env.DB.prepare(`INSERT INTO world_special_regions(id,map_id,region_id,name,special_type,effect_scope,intensity,danger_level,polygon_json,rules_json,effects_json,entry_conditions,visibility,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,name,types.includes(d.special_type)?d.special_type:'anomaly',scopes.includes(d.effect_scope)?d.effect_scope:'regional',clamp(asInt(d.intensity,50),0,100),clamp(asInt(d.danger_level,1),0,10),JSON.stringify(polygon),JSON.stringify(worldLoreJson(d.rules_json,{})),JSON.stringify(worldLoreJson(d.effects_json,{})),safeText(d.entry_conditions,1200),visibility.includes(d.visibility)?d.visibility:'public',safeText(d.player_description,1200),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_special_region',id,'world_special_region_created',{mapId,name,type:d.special_type||'anomaly'});return json({ok:true,id},201);
  }
  const worldSpecialMatch=path.match(/^\/api\/world\/special-regions\/([^/]+)$/);
  if(worldSpecialMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldSpecialMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_special_regions WHERE id=?').bind(id).first();if(!old)return fail('Região especial não encontrada.',404);
    let polygon=old.polygon_json;try{const raw=Array.isArray(d.polygon)?d.polygon:typeof d.polygon_json==='string'?JSON.parse(d.polygon_json):null;if(Array.isArray(raw)&&raw.length>=3&&raw.length<=120)polygon=JSON.stringify(raw.slice(0,120).map(p=>({x:clamp(Number(p.x)||0,0,1),y:clamp(Number(p.y)||0,0,1)})));}catch{}
    const types=['anomaly','cursed','divine','demonic','spatial_distortion','dimensional_overlap','forbidden','temporal','sacred','corrupted','physical_law','other'],scopes=['local','regional','continental','global'],visibility=['public','hinted','hidden','secret'];
    await env.DB.prepare(`UPDATE world_special_regions SET name=?,special_type=?,effect_scope=?,intensity=?,danger_level=?,polygon_json=?,rules_json=?,effects_json=?,entry_conditions=?,visibility=?,player_description=?,master_notes=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.name,140)||old.name,types.includes(d.special_type)?d.special_type:old.special_type,scopes.includes(d.effect_scope)?d.effect_scope:old.effect_scope,clamp(asInt(d.intensity,old.intensity),0,100),clamp(asInt(d.danger_level,old.danger_level),0,10),polygon,JSON.stringify(worldLoreJson(d.rules_json,worldLoreJson(old.rules_json,{}))),JSON.stringify(worldLoreJson(d.effects_json,worldLoreJson(old.effects_json,{}))),safeText(d.entry_conditions,1200),visibility.includes(d.visibility)?d.visibility:old.visibility,safeText(d.player_description,1200),safeText(d.master_notes,3000),id).run();
    await audit(env,user,'world_special_region',id,'world_special_region_updated',{visibility:d.visibility||old.visibility});return json({ok:true});
  }
  if(worldSpecialMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldSpecialMatch[1]);await env.DB.prepare('DELETE FROM world_special_regions WHERE id=?').bind(id).run();await audit(env,user,'world_special_region',id,'world_special_region_deleted',{});return json({ok:true});}

  if(path==='/api/world/civilizations'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),name=safeText(d.name,140);if(!mapId||!regionId||!name)return fail('Mapa, território e nome da civilização são obrigatórios.');
    const region=await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first();if(!region)return fail('Território não pertence ao mapa selecionado.',404);
    const id=uid(),visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'public';
    const type=['surface','underground','nomadic','hidden','isolated','submerged','aerial'].includes(d.civilization_type)?d.civilization_type:'surface';
    const disposition=['friendly','neutral','hostile','wary','unknown'].includes(d.disposition)?d.disposition:'neutral';
    await env.DB.prepare(`INSERT INTO world_civilizations(id,map_id,region_id,name,species,civilization_type,population_estimate,government,social_structure,culture,disposition,technology_level,visibility,player_name,player_description,reveal_conditions_json,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id,mapId,regionId,name,safeText(d.species,100),type,clamp(asInt(d.population_estimate),0,2147483647),safeText(d.government,120),safeText(d.social_structure,300),safeText(d.culture,1200),disposition,safeText(d.technology_level,80)||'variável',visibility,safeText(d.player_name,140),safeText(d.player_description,1200),JSON.stringify(worldLoreJson(d.reveal_conditions_json,{})),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_civilization',id,'world_civilization_created',{mapId,regionId,name,visibility});return json({ok:true,id},201);
  }
  const worldCivilizationMatch=path.match(/^\/api\/world\/civilizations\/([^/]+)$/);
  if(worldCivilizationMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldCivilizationMatch[1]),d=await bodyJson(request)||{};
    const old=await env.DB.prepare('SELECT * FROM world_civilizations WHERE id=?').bind(id).first();if(!old)return fail('Civilização não encontrada.',404);
    const type=['surface','underground','nomadic','hidden','isolated','submerged','aerial'].includes(d.civilization_type)?d.civilization_type:old.civilization_type,visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:old.visibility,disposition=['friendly','neutral','hostile','wary','unknown'].includes(d.disposition)?d.disposition:old.disposition;
    await env.DB.prepare(`UPDATE world_civilizations SET name=?,species=?,civilization_type=?,population_estimate=?,government=?,social_structure=?,culture=?,disposition=?,technology_level=?,visibility=?,player_name=?,player_description=?,reveal_conditions_json=?,master_notes=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.name,140)||old.name,safeText(d.species,100)||old.species,type,clamp(asInt(d.population_estimate,old.population_estimate),0,2147483647),safeText(d.government,120),safeText(d.social_structure,300),safeText(d.culture,1200),disposition,safeText(d.technology_level,80)||old.technology_level,visibility,safeText(d.player_name,140),safeText(d.player_description,1200),JSON.stringify(worldLoreJson(d.reveal_conditions_json,worldLoreJson(old.reveal_conditions_json,{}))),safeText(d.master_notes,3000),id).run();
    await audit(env,user,'world_civilization',id,'world_civilization_updated',{visibility});return json({ok:true});
  }
  if(worldCivilizationMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldCivilizationMatch[1]);await env.DB.prepare('DELETE FROM world_civilizations WHERE id=?').bind(id).run();await audit(env,user,'world_civilization',id,'world_civilization_deleted',{});return json({ok:true});}

  if(path==='/api/world/settlements'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),name=safeText(d.name,140);if(!mapId||!regionId||!name)return fail('Mapa, território e nome do assentamento são obrigatórios.');
    const region=await env.DB.prepare('SELECT polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first();if(!region)return fail('Território não pertence ao mapa selecionado.',404);
    const civilizationId=safeText(d.civilization_id,80)||null;if(civilizationId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civilizationId,mapId).first())return fail('Civilização não encontrada neste mapa.',404)
    let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}if(!Array.isArray(polygon)||polygon.length<3)return fail('O território não possui uma geometria válida.');const hasX=d.x!==undefined&&d.x!==null&&String(d.x).trim()!=='',hasY=d.y!==undefined&&d.y!==null&&String(d.y).trim()!=='';if(hasX!==hasY)return fail('Informe as coordenadas X e Y juntas.');const rng=worldSeedRandom(`${mapId}:${regionId}:${name}:settlement`),pos=worldRandomPointInPolygon(rng,polygon);const x=hasX?Number(d.x):pos.x,y=hasY?Number(d.y):pos.y;if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return fail('As coordenadas precisam estar entre 0 e 1.');if(!worldPointInPolygon({x,y},polygon))return fail('A posição do assentamento precisa ficar dentro do território selecionado.');const id=uid();
    const types=['metropolis','city','town','village','outpost','ruins','underground-city','camp','sanctuary','hidden-site'];
    const states=['inhabited','abandoned','ruins','hidden','underground','nomadic','sealed'],concealments=['none','disguised','underground','magical','illusory','remote','sealed'];
    await env.DB.prepare(`INSERT INTO world_settlements(id,map_id,region_id,civilization_id,name,settlement_type,surface_status,concealment,x,y,population_estimate,infrastructure,prosperity,visibility,player_name,player_description,access_conditions,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,civilizationId,name,types.includes(d.settlement_type)?d.settlement_type:'village',states.includes(d.surface_status)?d.surface_status:'inhabited',concealments.includes(d.concealment)?d.concealment:'none',x,y,clamp(asInt(d.population_estimate),0,2147483647),clamp(asInt(d.infrastructure),0,100),clamp(asInt(d.prosperity),0,100),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'public',safeText(d.player_name,140),safeText(d.player_description,1200),safeText(d.access_conditions,1000),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_settlement',id,'world_settlement_created',{mapId,regionId,name});return json({ok:true,id,x,y},201);
  }
  const worldSettlementMatch=path.match(/^\/api\/world\/settlements\/([^/]+)$/);
  if(worldSettlementMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldSettlementMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_settlements WHERE id=?').bind(id).first();if(!old)return fail('Assentamento não encontrado.',404);
    const allowed=(v,list,fallback)=>list.includes(v)?v:fallback;
    const regionId=Object.prototype.hasOwnProperty.call(d,'region_id')?safeText(d.region_id,80):old.region_id;const region=await env.DB.prepare('SELECT polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,old.map_id).first();if(!region)return fail('Território não pertence ao mapa do assentamento.',404);
    let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}if(!Array.isArray(polygon)||polygon.length<3)return fail('O território não possui uma geometria válida.');
    const hasX=d.x!==undefined&&d.x!==null&&String(d.x).trim()!=='',hasY=d.y!==undefined&&d.y!==null&&String(d.y).trim()!=='';if(hasX!==hasY)return fail('Informe as coordenadas X e Y juntas.');
    const x=hasX?Number(d.x):Number(old.x),y=hasY?Number(d.y):Number(old.y);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return fail('As coordenadas precisam estar entre 0 e 1.');if(!worldPointInPolygon({x,y},polygon))return fail('A posição do assentamento precisa ficar dentro do território selecionado.');
    const civilizationId=Object.prototype.hasOwnProperty.call(d,'civilization_id')?safeText(d.civilization_id,80)||null:old.civilization_id;if(civilizationId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civilizationId,old.map_id).first())return fail('Civilização não encontrada neste mapa.',404);
    await env.DB.prepare(`UPDATE world_settlements SET region_id=?,civilization_id=?,name=?,settlement_type=?,surface_status=?,concealment=?,x=?,y=?,population_estimate=?,infrastructure=?,prosperity=?,visibility=?,player_name=?,player_description=?,access_conditions=?,master_notes=?,updated_at=datetime('now') WHERE id=?`).bind(regionId,civilizationId,safeText(d.name,140)||old.name,allowed(d.settlement_type,['metropolis','city','town','village','outpost','ruins','underground-city','camp','sanctuary','hidden-site'],old.settlement_type),allowed(d.surface_status,['inhabited','abandoned','ruins','hidden','underground','nomadic','sealed'],old.surface_status),allowed(d.concealment,['none','disguised','underground','magical','illusory','remote','sealed'],old.concealment),x,y,clamp(asInt(d.population_estimate,old.population_estimate),0,2147483647),clamp(asInt(d.infrastructure,old.infrastructure),0,100),clamp(asInt(d.prosperity,old.prosperity),0,100),allowed(d.visibility,['public','hinted','hidden','secret'],old.visibility),safeText(d.player_name,140),safeText(d.player_description,1200),safeText(d.access_conditions,1000),safeText(d.master_notes,3000),id).run();
    await audit(env,user,'world_settlement',id,'world_settlement_updated',{before:{region_id:old.region_id,x:old.x,y:old.y},after:{region_id:regionId,x,y,visibility:d.visibility||old.visibility}});return json({ok:true,x,y,region_id:regionId});
  }
  if(worldSettlementMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldSettlementMatch[1]);await env.DB.prepare('DELETE FROM world_settlements WHERE id=?').bind(id).run();await audit(env,user,'world_settlement',id,'world_settlement_deleted',{});return json({ok:true});}

  if(path==='/api/world/rune-networks'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),name=safeText(d.name,140);if(!mapId||!regionId||!name)return fail('Mapa, território e nome da rede são obrigatórios.');
    const region=await env.DB.prepare('SELECT polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first();if(!region)return fail('Território não pertence ao mapa selecionado.',404);const civId=safeText(d.civilization_id,80)||null;
    if(civId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civId,mapId).first())return fail('Civilização não encontrada.',404);
    let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}const id=uid(),pairKey=`pair-${uid().slice(0,8)}`,rng=worldSeedRandom(`${id}:runes`),a=worldRandomPointInPolygon(rng,polygon),b=worldRandomPointInPolygon(rng,polygon);
    await env.DB.prepare(`INSERT INTO world_rune_networks(id,map_id,region_id,civilization_id,name,network_type,activation_requirement,access_rule,visibility,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,civId,name,['teleportation','communication','warding','transport','unknown'].includes(d.network_type)?d.network_type:'teleportation',safeText(d.activation_requirement,1000),safeText(d.access_rule,1000),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'secret',safeText(d.master_notes,3000),user.id).run();
    const nodes=[{id:uid(),name:safeText(d.origin_name,120)||'Runa de origem',p:a},{id:uid(),name:safeText(d.destination_name,120)||'Runa de destino',p:b}];
    await env.DB.batch(nodes.map(n=>env.DB.prepare(`INSERT INTO world_rune_nodes(id,network_id,map_id,name,pair_key,x,y,status,activation_hint,master_notes) VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(n.id,id,mapId,n.name,pairKey,n.p.x,n.p.y,'active',safeText(d.activation_requirement,1000),safeText(d.master_notes,3000))));
    await audit(env,user,'world_rune_network',id,'world_rune_network_created',{mapId,regionId,name,nodes:2});return json({ok:true,id,nodes:nodes.length},201);
  }
  const worldRuneNetworkMatch=path.match(/^\/api\/world\/rune-networks\/([^/]+)$/);
  if(worldRuneNetworkMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldRuneNetworkMatch[1]);await env.DB.prepare('DELETE FROM world_rune_networks WHERE id=?').bind(id).run();await audit(env,user,'world_rune_network',id,'world_rune_network_deleted',{});return json({ok:true});}

  if(path==='/api/world/entities'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),name=safeText(d.name,140);if(!mapId||!regionId||!name)return fail('Mapa, território e nome da criatura são obrigatórios.');
    const region=await env.DB.prepare('SELECT polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first();if(!region)return fail('Território não pertence ao mapa selecionado.',404);let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}const pos=worldRandomPointInPolygon(worldSeedRandom(`${name}:${mapId}:entity`),polygon),id=uid();
    const jsonField=v=>JSON.stringify(worldLoreJson(v,{}));
    await env.DB.prepare(`INSERT INTO world_entities(id,map_id,region_id,name,species,entity_kind,classification,threat_level,x,y,temperament,personality_json,behavior_json,lifecycle_json,cycle_state,next_cycle_at,egg_available_at,reward_json,visibility,player_name,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,name,safeText(d.species,100),['creature','boss','guardian','phenomenon'].includes(d.entity_kind)?d.entity_kind:'creature',safeText(d.classification,100),clamp(asInt(d.threat_level,1),1,10),pos.x,pos.y,safeText(d.temperament,120),jsonField(d.personality_json),jsonField(d.behavior_json),jsonField(d.lifecycle_json),safeText(d.cycle_state,60)||'stable',safeText(d.next_cycle_at,50)||null,safeText(d.egg_available_at,50)||null,jsonField(d.reward_json),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'hinted',safeText(d.player_name,140),safeText(d.player_description,1200),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_entity',id,'world_entity_created',{mapId,regionId,name,kind:d.entity_kind});return json({ok:true,id},201);
  }
  const worldEntityMatch=path.match(/^\/api\/world\/entities\/([^/]+)$/);
  if(worldEntityMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldEntityMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_entities WHERE id=?').bind(id).first();if(!old)return fail('Entidade não encontrada.',404);const jsonField=(v,oldValue)=>JSON.stringify(worldLoreJson(v,worldLoreJson(oldValue,{})));
    await env.DB.prepare(`UPDATE world_entities SET name=?,species=?,entity_kind=?,classification=?,threat_level=?,temperament=?,personality_json=?,behavior_json=?,lifecycle_json=?,cycle_state=?,next_cycle_at=?,egg_available_at=?,reward_json=?,visibility=?,player_name=?,player_description=?,master_notes=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.name,140)||old.name,safeText(d.species,100)||old.species,['creature','boss','guardian','phenomenon'].includes(d.entity_kind)?d.entity_kind:old.entity_kind,safeText(d.classification,100)||old.classification,clamp(asInt(d.threat_level,old.threat_level),1,10),safeText(d.temperament,120)||old.temperament,jsonField(d.personality_json,old.personality_json),jsonField(d.behavior_json,old.behavior_json),jsonField(d.lifecycle_json,old.lifecycle_json),safeText(d.cycle_state,60)||old.cycle_state,safeText(d.next_cycle_at,50)||old.next_cycle_at,safeText(d.egg_available_at,50)||old.egg_available_at,jsonField(d.reward_json,old.reward_json),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:old.visibility,safeText(d.player_name,140),safeText(d.player_description,1200),safeText(d.master_notes,3000),id).run();
    await audit(env,user,'world_entity',id,'world_entity_updated',{visibility:d.visibility||old.visibility});return json({ok:true});
  }
  if(worldEntityMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldEntityMatch[1]);await env.DB.prepare('DELETE FROM world_entities WHERE id=?').bind(id).run();await audit(env,user,'world_entity',id,'world_entity_deleted',{});return json({ok:true});}
  const worldEntityCycleMatch=path.match(/^\/api\/world\/entities\/([^/]+)\/advance-cycle$/);
  if(worldEntityCycleMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(worldEntityCycleMatch[1]);
    const entity=await env.DB.prepare('SELECT * FROM world_entities WHERE id=?').bind(id).first();
    if(!entity)return fail('Entidade não encontrada.',404);
    const lifecycle=worldLoreJson(entity.lifecycle_json,{}),phases=Array.isArray(lifecycle.phases)?lifecycle.phases:[];
    if(!phases.length)return fail('Esta entidade ainda não possui etapas de ciclo configuradas.');
    const found=phases.findIndex(p=>p.id===entity.cycle_state);
    const currentIndex=found>=0?found:clamp(asInt(lifecycle.phase_index,0),0,phases.length-1),nextIndex=(currentIndex+1)%phases.length,next=phases[nextIndex]||{};
    const nextState=safeText(next.id,60)||'stable',now=new Date().toISOString(),nextAt=worldLoreDateAfter(clamp(asInt(next.duration_days,1),0,3650));
    let eggAt=entity.egg_available_at||null;
    if(nextState==='egg-laid'||nextState==='protecting-egg')eggAt=now;
    if(nextState==='incubation-complete'||nextState==='away-from-nest')eggAt=null;
    const updatedLifecycle={...lifecycle,phase:nextState,phase_index:nextIndex,last_advanced_at:now,last_phase_label:safeText(next.label,100)||nextState};
    await env.DB.prepare(`UPDATE world_entities SET cycle_state=?,lifecycle_json=?,next_cycle_at=?,egg_available_at=?,updated_at=datetime('now') WHERE id=?`).bind(nextState,JSON.stringify(updatedLifecycle),nextAt,eggAt,id).run();
    await audit(env,user,'world_entity',id,'world_entity_cycle_advanced',{from:entity.cycle_state,to:nextState,phaseIndex:nextIndex,eggAvailable:Boolean(eggAt)});
    return json({ok:true,id,cycle_state:nextState,next_cycle_at:nextAt,egg_available_at:eggAt,egg_available:['egg-laid','protecting-egg'].includes(nextState),lifecycle:updatedLifecycle});
  }

  if(path==='/api/world/discoveries'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),title=safeText(d.title,180);if(!mapId||!regionId||!title)return fail('Mapa, território e título da descoberta são obrigatórios.');
    const region=await env.DB.prepare('SELECT polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first();if(!region)return fail('Território não pertence ao mapa selecionado.',404);let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}const pos=worldRandomPointInPolygon(worldSeedRandom(`${title}:${mapId}:discovery`),polygon),id=uid();
    const jsonField=v=>JSON.stringify(worldLoreJson(v,{}));
    await env.DB.prepare(`INSERT INTO world_discoveries(id,map_id,region_id,title,discovery_type,status,visibility,x,y,observation_dc,investigation_dc,magic_dc,conditions_json,reward_json,reveals_json,player_hint,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,title,safeText(d.discovery_type,80)||'secret-place',['undiscovered','discovered','sealed','expired'].includes(d.status)?d.status:'undiscovered',['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'hidden',pos.x,pos.y,clamp(asInt(d.observation_dc,10),0,100),clamp(asInt(d.investigation_dc,10),0,100),clamp(asInt(d.magic_dc),0,100),jsonField(d.conditions_json),jsonField(d.reward_json),jsonField(d.reveals_json),safeText(d.player_hint,1000),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_discovery',id,'world_discovery_created',{mapId,regionId,title});return json({ok:true,id},201);
  }
  const worldDiscoveryMatch=path.match(/^\/api\/world\/discoveries\/([^/]+)(?:\/(record))?$/);
  if(worldDiscoveryMatch&&method==='POST'&&worldDiscoveryMatch[2]==='record'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldDiscoveryMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_discoveries WHERE id=?').bind(id).first();if(!old)return fail('Descoberta não encontrada.',404);
    const outcome=['success','partial','failed','master-granted'].includes(d.outcome)?d.outcome:'success';
    const recordId=uid();await env.DB.batch([env.DB.prepare(`INSERT INTO world_discovery_records(id,discovery_id,recorded_by,character_name,method,outcome,notes) VALUES(?,?,?,?,?,?,?)`).bind(recordId,id,user.id,safeText(d.character_name,140),safeText(d.method,120),outcome,safeText(d.notes,1200)),env.DB.prepare(`UPDATE world_discoveries SET status=?,discovered_at=CASE WHEN ? IN ('success','master-granted') THEN datetime('now') ELSE discovered_at END,updated_at=datetime('now') WHERE id=?`).bind(['success','master-granted'].includes(outcome)?'discovered':old.status,outcome,id)]);
    if(['success','master-granted'].includes(outcome)){
      const reveals=worldLoreJson(old.reveals_json,{});
      for(const ref of (reveals.civilization_ids||[]))await env.DB.prepare("UPDATE world_civilizations SET visibility='public',updated_at=datetime('now') WHERE id=?").bind(ref).run();
      for(const ref of (reveals.settlement_ids||[]))await env.DB.prepare("UPDATE world_settlements SET visibility='public',updated_at=datetime('now') WHERE id=?").bind(ref).run();
      for(const ref of (reveals.network_ids||[]))await env.DB.prepare("UPDATE world_rune_networks SET visibility='public' WHERE id=?").bind(ref).run();
      for(const ref of (reveals.entity_ids||[]))await env.DB.prepare("UPDATE world_entities SET visibility='public',updated_at=datetime('now') WHERE id=?").bind(ref).run();
    }
    await audit(env,user,'world_discovery',id,'world_discovery_recorded',{characterName:safeText(d.character_name,140),outcome:d.outcome||'success',recordId});return json({ok:true,id:recordId});
  }
  if(worldDiscoveryMatch&&method==='PATCH'&&!worldDiscoveryMatch[2]){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldDiscoveryMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_discoveries WHERE id=?').bind(id).first();if(!old)return fail('Descoberta não encontrada.',404);const j=(v,oldV)=>JSON.stringify(worldLoreJson(v,worldLoreJson(oldV,{})));
    await env.DB.prepare(`UPDATE world_discoveries SET title=?,discovery_type=?,status=?,visibility=?,observation_dc=?,investigation_dc=?,magic_dc=?,conditions_json=?,reward_json=?,reveals_json=?,player_hint=?,master_notes=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.title,180)||old.title,safeText(d.discovery_type,80)||old.discovery_type,['undiscovered','discovered','sealed','expired'].includes(d.status)?d.status:old.status,['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:old.visibility,clamp(asInt(d.observation_dc,old.observation_dc),0,100),clamp(asInt(d.investigation_dc,old.investigation_dc),0,100),clamp(asInt(d.magic_dc,old.magic_dc),0,100),j(d.conditions_json,old.conditions_json),j(d.reward_json,old.reward_json),j(d.reveals_json,old.reveals_json),safeText(d.player_hint,1000),safeText(d.master_notes,3000),id).run();
    await audit(env,user,'world_discovery',id,'world_discovery_updated',{status:d.status||old.status,visibility:d.visibility||old.visibility});return json({ok:true});
  }
  if(worldDiscoveryMatch&&method==='DELETE'&&!worldDiscoveryMatch[2]){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldDiscoveryMatch[1]);await env.DB.prepare('DELETE FROM world_discoveries WHERE id=?').bind(id).run();await audit(env,user,'world_discovery',id,'world_discovery_deleted',{});return json({ok:true});}

  // PARTE 4 — ECONOMIA REGIONAL, RECURSOS, ECOLOGIA, ENCONTROS E EXPLORAÇÃO.
  if(path==='/api/world/economy/generate'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80);if(!mapId)return fail('Selecione um mapa.');
    const map=await env.DB.prepare('SELECT id,name,region_data_json FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    const regions=await env.DB.prepare('SELECT * FROM world_map_regions WHERE map_id=? ORDER BY name').bind(mapId).all();
    let createdResources=0,createdEconomies=0;
    for(const region of regions.results||[]){
      const biomeRows=await env.DB.prepare('SELECT * FROM world_map_biomes WHERE map_id=? AND region_id=? ORDER BY is_primary DESC').bind(mapId,region.id).all();
      const biomes=biomeRows.results||[],fertility=biomes.length?Math.round(biomes.reduce((n,b)=>n+Number(b.fertility||50),0)/biomes.length):50;
      const wealth=clamp(asInt(region.wealth,50),0,100),development=clamp(asInt(region.development,50),0,100),commerce=clamp(asInt(region.commerce,30),0,100),crime=clamp(asInt(region.crime,10),0,100),security=clamp(asInt(region.security,50),0,100);
      const foodSecurity=clamp(Math.round(fertility*.55+(wealth*.2)+(100-crime)*.25),0,100),stability=clamp(Math.round(security*.65+(100-crime)*.35),0,100);
      const ecoId=uid();
      const ecoInsert=await env.DB.prepare(`INSERT OR IGNORE INTO world_region_economy(id,map_id,region_id,prosperity_index,food_security,resource_availability,infrastructure_index,trade_access,crime_index,stability_index,population_pressure,price_modifier,public_summary,master_notes,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(ecoId,mapId,region.id,wealth,foodSecurity,50,development,commerce,crime,stability,clamp(100-wealth+Math.floor(Math.max(0,100-development)/2),0,100),100,'Economia regional em acompanhamento.','Indicadores iniciais derivados dos dados territoriais e dos biomas.',user.id).run();
      if(Number(ecoInsert.meta?.changes||0)>0)createdEconomies++;
      const resourceNames=[];
      for(const biome of biomes){let list=[];try{list=JSON.parse(biome.resources_json||'[]');}catch{}for(const name of list)if(typeof name==='string'&&name.trim())resourceNames.push({name:name.trim(),biome});}
      for(const name of String(region.resources_text||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean))resourceNames.push({name,biome:null});
      const unique=new Map();for(const item of resourceNames){const key=worldResourceKey(item.name);if(!unique.has(key))unique.set(key,item);}
      for(const [key,item] of unique){
        const biome=item.biome,rng=worldSeedRandom(`${mapId}:${region.id}:${key}:resource`),category=worldResourceCategory(item.name),abundance=clamp(Math.round((biome?.fertility??fertility)*.45+25+rng()*30),5,100),maxStock=Math.floor(250+rng()*1750),stock=Math.floor(maxStock*abundance/100);
        const regen=category==='food'||category==='herb'||category==='wood'?Math.floor(1+rng()*5):category==='water'?Math.floor(2+rng()*8):category==='mineral'?Math.floor(rng()*2):0;
        const value=category==='food'?1+Math.floor(rng()*4):category==='herb'?3+Math.floor(rng()*8):category==='wood'?2+Math.floor(rng()*5):category==='mineral'?6+Math.floor(rng()*20):category==='crystal'||category==='arcane'?15+Math.floor(rng()*50):2+Math.floor(rng()*8);
        const visibility=biome?.visibility&&['hidden','secret','hinted'].includes(biome.visibility)?biome.visibility:'public';
        const inserted=await env.DB.prepare(`INSERT OR IGNORE INTO world_resources(id,map_id,region_id,biome_id,resource_key,name,category,abundance,stock,max_stock,regeneration_per_day,extraction_difficulty,unit_value,visibility,public_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(uid(),mapId,region.id,biome?.id||null,key,item.name,category,abundance,stock,maxStock,regen,clamp(15+Math.floor((100-abundance)*.45),5,90),value,visibility,`Recurso regional: ${item.name}.`,biome?`Origem ecológica: ${biome.name}. Estoque inicial determinístico pela semente do mundo.`:'Recurso territorial cadastrado a partir das anotações da região.',user.id).run();
        if(Number(inserted.meta?.changes||0)>0)createdResources++;
      }
      const stockStats=await env.DB.prepare('SELECT COALESCE(SUM(stock),0) AS stock,COALESCE(SUM(max_stock),0) AS max_stock,COUNT(*) AS total FROM world_resources WHERE region_id=? AND active=1').bind(region.id).first();
      const availability=Number(stockStats?.max_stock||0)>0?clamp(Math.round(Number(stockStats.stock||0)/Number(stockStats.max_stock)*100),0,100):fertility;
      const priceModifier=clamp(Math.round(175-availability*.75+(100-commerce)*.2+crime*.12),50,300);
      await env.DB.prepare(`UPDATE world_region_economy SET resource_availability=?,price_modifier=?,updated_by=?,updated_at=datetime('now') WHERE map_id=? AND region_id=?`).bind(availability,priceModifier,user.id,mapId,region.id).run();
    }
    await audit(env,user,'world_map',mapId,'world_economy_generated',{createdEconomies,createdResources,regions:(regions.results||[]).length});
    return json({ok:true,regions:(regions.results||[]).length,createdEconomies,createdResources});
  }

  if(path==='/api/world/economy/advance-cycle'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),days=clamp(asInt(d.days,1),1,365);if(!mapId)return fail('Selecione um mapa.');
    const map=await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    await env.DB.prepare(`UPDATE world_resources SET stock=MIN(max_stock,stock+(regeneration_per_day*?)),updated_at=datetime('now') WHERE map_id=? AND active=1`).bind(days,mapId).run();
    const regions=await env.DB.prepare('SELECT id FROM world_map_regions WHERE map_id=?').bind(mapId).all();
    for(const region of regions.results||[]){
      const stats=await env.DB.prepare('SELECT COALESCE(SUM(stock),0) AS stock,COALESCE(SUM(max_stock),0) AS cap FROM world_resources WHERE region_id=? AND active=1').bind(region.id).first();
      const availability=Number(stats?.cap||0)>0?clamp(Math.round(Number(stats.stock||0)/Number(stats.cap)*100),0,100):50;
      const price=clamp(Math.round(175-availability*.75),50,300);
      await env.DB.prepare(`UPDATE world_region_economy SET resource_availability=?,price_modifier=?,last_simulated_at=datetime('now'),updated_by=?,updated_at=datetime('now') WHERE map_id=? AND region_id=?`).bind(availability,price,user.id,mapId,region.id).run();
    }
    await audit(env,user,'world_map',mapId,'world_economy_cycle_advanced',{days,regions:(regions.results||[]).length});
    return json({ok:true,days,regions:(regions.results||[]).length});
  }


  if(path==='/api/world/biomend/start'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80);if(!mapId)return fail('Selecione um mapa para iniciar o BioMend.');
    const map=await env.DB.prepare('SELECT id,parent_id,region_data_json FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    const active=await env.DB.prepare("SELECT id,status,total,processed FROM world_biomend_jobs WHERE map_id=? AND status IN ('queued','processing') ORDER BY created_at DESC LIMIT 1").bind(mapId).first();
    if(active)return json({ok:true,job:active,reused:true});
    const count=await env.DB.prepare('SELECT COUNT(*) AS total FROM world_map_biomes WHERE map_id=?').bind(mapId).first();
    const total=Math.max(0,Number(count?.total||0)),id=uid(),initialStatus=total?'queued':'completed';
    const inserted=await env.DB.prepare("INSERT OR IGNORE INTO world_biomend_jobs(id,map_id,created_by,status,total,processed,summary_json,completed_at) VALUES(?,?,?,?,?,0,'{}',CASE WHEN ?='completed' THEN datetime('now') ELSE NULL END)").bind(id,mapId,user.id,initialStatus,total,initialStatus).run();
    if(!(inserted.meta?.changes>0)){
      const concurrent=await env.DB.prepare("SELECT id,map_id,status,total,processed FROM world_biomend_jobs WHERE map_id=? AND status IN ('queued','processing') ORDER BY created_at DESC LIMIT 1").bind(mapId).first();
      if(concurrent)return json({ok:true,job:concurrent,reused:true});
      return fail('Não foi possível iniciar o diagnóstico BioMend. Tente novamente.',409);
    }
    await audit(env,user,'world_map',mapId,'world_biomend_started',{jobId:id,total,status:initialStatus});
    return json({ok:true,job:{id,map_id:mapId,status:initialStatus,total,processed:0},reused:false},201);
  }
  const worldBioMendStepMatch=path.match(/^\/api\/world\/biomend\/([^/]+)\/step$/);
  if(worldBioMendStepMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const jobId=decodeURIComponent(worldBioMendStepMatch[1]),job=await env.DB.prepare('SELECT * FROM world_biomend_jobs WHERE id=?').bind(jobId).first();
    if(!job)return fail('Processamento BioMend não encontrado.',404);
    if(job.status==='completed')return json({ok:true,completed:true,job});
    if(!['queued','processing'].includes(job.status))return fail('Este processamento não pode ser retomado.',409);
    const map=await env.DB.prepare('SELECT id,parent_id,region_data_json FROM world_maps WHERE id=?').bind(job.map_id).first();if(!map)return fail('Mapa não encontrado.',404);
    const physical=await worldMapPhysicalForBiome(env,map),cursor=String(job.cursor_id||'');
    const biomeRows=await env.DB.prepare("SELECT b.*,COALESCE(NULLIF(b.polygon_json,'[]'),r.polygon_json,'[]') AS effective_polygon_json FROM world_map_biomes b LEFT JOIN world_map_regions r ON r.id=b.region_id WHERE b.map_id=? AND b.id>? ORDER BY b.id LIMIT 12").bind(job.map_id,cursor).all();
    const rows=biomeRows.results||[];
    if(!rows.length){
      await env.DB.prepare("UPDATE world_biomend_jobs SET status='completed',completed_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND cursor_id=? AND status IN ('queued','processing')").bind(jobId,cursor).run();
      const latest=await env.DB.prepare('SELECT * FROM world_biomend_jobs WHERE id=?').bind(jobId).first();return json({ok:true,completed:true,job:latest});
    }
    const [ecologyRows,resourceRows,economyRows]=await Promise.all([
      env.DB.prepare("SELECT biome_id,region_id,COUNT(*) AS species_count,SUM(population_estimate) AS population_total,SUM(CASE WHEN activity_state='declining' THEN 1 ELSE 0 END) AS declining_count FROM world_ecology_profiles WHERE map_id=? GROUP BY biome_id,region_id").bind(job.map_id).all(),
      env.DB.prepare("SELECT region_id,COALESCE(SUM(stock),0) AS stock,COALESCE(SUM(max_stock),0) AS cap FROM world_resources WHERE map_id=? AND active=1 AND category IN ('food','herb','water') GROUP BY region_id").bind(job.map_id).all(),
      env.DB.prepare("SELECT region_id,resource_availability,food_security FROM world_region_economy WHERE map_id=?").bind(job.map_id).all()
    ]);
    const ecologyByBiome=new Map((ecologyRows.results||[]).map(x=>[String(x.biome_id||'')+':'+String(x.region_id||''),x]));
    const resourcesByRegion=new Map((resourceRows.results||[]).map(x=>[x.region_id,x]));
    const economyByRegion=new Map((economyRows.results||[]).map(x=>[x.region_id,x]));
    let summary={stable:0,watch:0,stressed:0,critical:0};try{summary={...summary,...JSON.parse(job.summary_json||'{}')};}catch{}
    const statements=[];
    for(const biome of rows){
      let polygon=[];try{polygon=JSON.parse(biome.effective_polygon_json||'[]');}catch{}
      const climate=worldClimateMetricsForPolygon(job.map_id+':'+biome.id,polygon,physical);
      const climateClass=climate.sample_count?climate.climate_class:(biome.climate_class||'unknown');
      const climateFit=worldBioMendClimateFit(biome.subtype,biome.family,climateClass);
      const ecology=ecologyByBiome.get(String(biome.id)+':'+String(biome.region_id||''))||{species_count:0,declining_count:0};
      const resource=resourcesByRegion.get(biome.region_id),economy=economyByRegion.get(biome.region_id);
      const resourceScore=Number(resource?.cap||0)>0?clamp(Math.round(Number(resource.stock||0)/Number(resource.cap)*100),0,100):clamp(asInt(economy?.resource_availability,55),0,100);
      const speciesCount=Number(ecology.species_count||0),decliningCount=Number(ecology.declining_count||0);
      const biodiversity=clamp(35+speciesCount*12,0,100),declinePenalty=Math.min(25,decliningCount*10);
      const fertility=clamp(asInt(biome.fertility,50),0,100),danger=clamp(asInt(biome.danger_level,1),1,5);
      const health=worldBioMendHabitatScore({fertility,climateFit,resourceScore,biodiversity,danger,declinePenalty});
      const severity=worldBioMendSeverity(health);
      const recommendations=[];
      if(climateFit<60)recommendations.push('Revisar a compatibilidade climática e preservar micro-habitats adequados ao bioma.');
      if(fertility<45)recommendations.push('Recuperar fertilidade e cobertura vegetal com espécies nativas deste ambiente.');
      if(resourceScore<35)recommendations.push('Proteger fontes de água e limitar temporariamente a extração de recursos essenciais.');
      if(biodiversity<50)recommendations.push('Restabelecer corredores ecológicos e habitats para espécies nativas.');
      if(decliningCount>0)recommendations.push('Revisar pressões locais e dependências de habitat das populações em declínio.');
      if(Number(climate.transition_index||0)>50)recommendations.push('Preservar o mosaico ambiental e evitar intervenções uniformes nas zonas de transição.');
      if(!recommendations.length)recommendations.push('Manter o monitoramento e preservar as condições ecológicas atuais.');
      const proposedFertility=health<55?Math.min(100,fertility+(health<35?12:6)):fertility;
      const findingId=uid();
      statements.push(env.DB.prepare("INSERT OR IGNORE INTO world_biomend_findings(id,job_id,map_id,biome_id,region_id,biome_name,climate_class,health_score,climate_fit,resource_score,biodiversity_score,severity,recommendations_json,proposed_fertility) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(findingId,jobId,job.map_id,biome.id,biome.region_id,biome.name,climateClass,health,climateFit,resourceScore,biodiversity,severity,JSON.stringify(recommendations),proposedFertility));
      summary[severity]=(summary[severity]||0)+1;
    }
    await env.DB.batch(statements);
    const nextCursor=rows[rows.length-1].id,processed=Math.min(Number(job.total||0),Number(job.processed||0)+rows.length),completed=processed>=Number(job.total||0);
    const update=await env.DB.prepare("UPDATE world_biomend_jobs SET cursor_id=?,processed=?,findings_count=findings_count+?,summary_json=?,status=?,completed_at=CASE WHEN ?=1 THEN datetime('now') ELSE completed_at END,updated_at=datetime('now') WHERE id=? AND cursor_id=? AND status IN ('queued','processing')").bind(nextCursor,processed,rows.length,JSON.stringify(summary),completed?'completed':'processing',completed?1:0,jobId,cursor).run();
    if(!(update.meta?.changes>0)){const latest=await env.DB.prepare('SELECT * FROM world_biomend_jobs WHERE id=?').bind(jobId).first();return json({ok:true,concurrent:true,completed:latest?.status==='completed',job:latest});}
    if(completed)await audit(env,user,'world_map',job.map_id,'world_biomend_completed',{jobId,processed,summary});
    const latest=await env.DB.prepare('SELECT * FROM world_biomend_jobs WHERE id=?').bind(jobId).first();
    return json({ok:true,completed,processed,total:job.total,job:latest,summary});
  }
  const worldBioMendFindingMatch=path.match(/^\/api\/world\/biomend\/findings\/([^/]+)\/(apply|dismiss)$/);
  if(worldBioMendFindingMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const findingId=decodeURIComponent(worldBioMendFindingMatch[1]),action=worldBioMendFindingMatch[2];
    const finding=await env.DB.prepare("SELECT f.*,b.fertility,b.master_notes FROM world_biomend_findings f JOIN world_map_biomes b ON b.id=f.biome_id WHERE f.id=?").bind(findingId).first();
    if(!finding)return fail('Recomendação BioMend não encontrada.',404);
    if(finding.status!=='pending')return fail('Esta recomendação já foi processada.',409);
    if(action==='dismiss'){
      const result=await env.DB.prepare("UPDATE world_biomend_findings SET status='dismissed',updated_at=datetime('now') WHERE id=? AND status='pending'").bind(findingId).run();
      if(!(result.meta?.changes>0))return fail('A recomendação foi alterada por outra operação.',409);
      await audit(env,user,'world_biomend_finding',findingId,'world_biomend_dismissed',{biomeId:finding.biome_id});return json({ok:true,status:'dismissed'});
    }
    const fertility=Math.max(clamp(asInt(finding.fertility,50),0,100),clamp(asInt(finding.proposed_fertility,50),0,100));
    const note=safeText(finding.master_notes||'',2400)+'\n[BioMend] Recuperação aprovada pelo Mestre em '+nowIso()+'. Fertilidade ajustada de '+finding.fertility+' para '+fertility+'.';
    const results=await env.DB.batch([
      env.DB.prepare("UPDATE world_map_biomes SET fertility=?,master_notes=?,updated_at=datetime('now') WHERE id=? AND EXISTS(SELECT 1 FROM world_biomend_findings WHERE id=? AND status='pending')").bind(fertility,note,finding.biome_id,findingId),
      env.DB.prepare("UPDATE world_biomend_findings SET status='applied',applied_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND status='pending'").bind(findingId)
    ]);
    if(!(results?.[0]?.meta?.changes>0))return fail('A recomendação foi aplicada ou alterada em outra operação.',409);
    await audit(env,user,'world_biomend_finding',findingId,'world_biomend_applied',{biomeId:finding.biome_id,fertilityBefore:finding.fertility,fertilityAfter:fertility});
    return json({ok:true,status:'applied',fertility});
  }

  if(path==='/api/world/ecology/generate'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80);if(!mapId)return fail('Selecione um mapa.');
    const map=await env.DB.prepare('SELECT id,name FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    const [biomeRows,entityRows]=await Promise.all([
      env.DB.prepare('SELECT * FROM world_map_biomes WHERE map_id=? ORDER BY region_id,name').bind(mapId).all(),
      env.DB.prepare('SELECT * FROM world_entities WHERE map_id=? ORDER BY name').bind(mapId).all()
    ]);
    let createdEntities=0,createdProfiles=0;const known=new Set((entityRows.results||[]).map(e=>`${e.region_id}:${String(e.species||e.name).toLowerCase()}`));
    const entityProfile=async(entity,biome)=>{
      const existing=await env.DB.prepare('SELECT id FROM world_ecology_profiles WHERE entity_id=?').bind(entity.id).first();if(existing)return false;
      const behavior=worldLoreJson(entity.behavior_json,{}),danger=clamp(asInt(entity.threat_level,1),1,10),kind=String(behavior.behavior||behavior.style||'').toLowerCase();
      const mode=/passiv|amig|symbi/.test(kind)?'passive':/migrat/.test(kind)?'migratory':/agress|predad|hostil/.test(kind)?'aggressive':danger>=7?'territorial':'defensive';
      const profileId=uid();
      await env.DB.prepare(`INSERT INTO world_ecology_profiles(id,map_id,region_id,biome_id,entity_id,population_estimate,behavior,activity_state,diet,habitat_dependency,territory_radius,tameness,reproduction_rate,danger_modifier,population_trend,seasonality_json,behavior_json,public_summary,master_notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(profileId,mapId,entity.region_id,entity.biome_id||biome?.id||null,entity.id,Math.max(1,Math.floor(12+(100-danger*8))),mode,'active','variada',biome?.name||'Habitat regional',clamp(danger*8,0,100),mode==='passive'?45:5,mode==='migratory'?35:12,clamp(danger-5,-5,5),'stable','{}',JSON.stringify(behavior),entity.player_description||'Espécie integrada ao ecossistema regional.',entity.master_notes||'Perfil ecológico criado automaticamente; ajuste conforme a campanha.').run();
      createdProfiles++;return true;
    };
    for(const biome of biomeRows.results||[]){
      let fauna=[];try{fauna=JSON.parse(biome.fauna_json||'[]');}catch{}if(!Array.isArray(fauna))fauna=[];
      let polygon=[];try{polygon=JSON.parse(biome.polygon_json||'[]');}catch{}
      const rng=worldSeedRandom(`${mapId}:${biome.id}:fauna`);
      for(const speciesRaw of fauna.slice(0,4)){
        const species=safeText(speciesRaw,100);if(!species)continue;const key=`${biome.region_id}:${species.toLowerCase()}`;if(known.has(key))continue;known.add(key);
        const id=uid(),point=Array.isArray(polygon)&&polygon.length>=3?worldRandomPointInPolygon(rng,polygon):{x:.5,y:.5};
        const danger=clamp(asInt(biome.danger_level,2)+(rng()<.2?2:0),1,10),aggressive=/predador|hostil|agress|caçador/i.test(species)||danger>=7,visibility=['hidden','secret'].includes(biome.visibility)?biome.visibility:biome.visibility==='hinted'?'hinted':'public';
        const playerName=visibility==='hinted'?'Presença da fauna local':species;
        const description=visibility==='hinted'?'Há sinais de uma criatura adaptada a este ambiente.':`Espécie que habita ${biome.name}.`;
        await env.DB.prepare(`INSERT INTO world_entities(id,map_id,region_id,biome_id,name,species,entity_kind,classification,threat_level,x,y,temperament,personality_json,behavior_json,lifecycle_json,cycle_state,reward_json,visibility,player_name,player_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(id,mapId,biome.region_id,biome.id,`${species} de ${safeText(biome.name,80)}`,species,'creature',danger>=8?'Rara':'Fauna regional',danger,point.x,point.y,aggressive?'territorial':'variável',JSON.stringify({temperament:aggressive?'territorial':'adaptável',intelligence:'instintiva',sociality:'variável'}),JSON.stringify({behavior:aggressive?'aggressive':'territorial',diet:'conforme bioma',territorial:true}),JSON.stringify({phases:[]}), 'stable','{}',visibility,playerName,description,`Fauna procedural gerada a partir do bioma ${biome.name}.`,user.id).run();
        const entity=await env.DB.prepare('SELECT * FROM world_entities WHERE id=?').bind(id).first();await entityProfile(entity,biome);createdEntities++;
      }
    }
    for(const entity of entityRows.results||[])await entityProfile(entity,null);
    await audit(env,user,'world_map',mapId,'world_ecology_generated',{createdEntities,createdProfiles});
    return json({ok:true,createdEntities,createdProfiles});
  }


  if(path==='/api/world/ecology/advance-cycle'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),days=clamp(asInt(d.days,1),1,365);
    if(!mapId)return fail('Selecione um mapa.');
    const map=await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(mapId).first();if(!map)return fail('Mapa não encontrado.',404);
    const profiles=await env.DB.prepare('SELECT ep.*,b.fertility,b.magic_intensity,b.danger_level,b.subtype AS biome_subtype,b.family AS biome_family,b.climate_class,b.seasonal_variability,b.moisture_index,e.name AS entity_name FROM world_ecology_profiles ep JOIN world_entities e ON e.id=ep.entity_id LEFT JOIN world_map_biomes b ON b.id=ep.biome_id WHERE ep.map_id=? ORDER BY ep.id').bind(mapId).all();
    const [resourceRows,economyRows]=await Promise.all([
      env.DB.prepare("SELECT region_id,COALESCE(SUM(stock),0) AS stock,COALESCE(SUM(max_stock),0) AS cap FROM world_resources WHERE map_id=? AND active=1 AND category IN ('food','herb','water') GROUP BY region_id").bind(mapId).all(),
      env.DB.prepare('SELECT region_id,food_security,resource_availability FROM world_region_economy WHERE map_id=?').bind(mapId).all()
    ]);
    const resourcesByRegion=new Map((resourceRows.results||[]).map(x=>[x.region_id,x]));
    const economyByRegion=new Map((economyRows.results||[]).map(x=>[x.region_id,x]));
    let increased=0,decreased=0,extinct=0,unchanged=0;
    const statements=[];
    for(const profile of profiles.results||[]){
      const economy=economyByRegion.get(profile.region_id),resources=resourcesByRegion.get(profile.region_id);
      const food=Number(economy?.food_security??50),stockCap=Number(resources?.cap||0),foodStock=Number(resources?.stock||0),foodSupply=stockCap>0?clamp(Math.round(foodStock/stockCap*100),0,100):clamp(asInt(economy?.resource_availability,food),0,100);
      const fertility=clamp(asInt(profile.fertility,50),0,100),danger=clamp(asInt(profile.danger_level,1),1,5),magic=clamp(asInt(profile.magic_intensity,0),0,100);
      const climateFit=worldBioMendClimateFit(profile.biome_subtype,profile.biome_family,profile.climate_class);
      const moisture=clamp(asInt(profile.moisture_index,55),0,100),seasonality=clamp(asInt(profile.seasonal_variability,35),0,100);
      const habitatScore=clamp(Math.round(fertility*.32+food*.20+foodSupply*.15+climateFit*.18+moisture*.08+magic*.07-danger*2),0,100);
      const before=Math.max(0,Number(profile.population_estimate||0)),rate=clamp(Number(profile.reproduction_rate||0),0,100)/10000;
      const environmentalFactor=clamp((habitatScore-22)/45,-1,1.6);
      const stressLoss=habitatScore<28?before*((28-habitatScore)/10000)*days:0;
      const behavior=String(profile.behavior||'').toLowerCase(),seasonalAdaptation=behavior==='migratory'?.25:behavior==='passive'?.65:1;
      const seasonalStress=Math.max(0,seasonality-60)*.04*seasonalAdaptation;
      const climateMultiplier=clamp(climateFit/75,.55,1.25);
      const rawDelta=before*rate*environmentalFactor*days*climateMultiplier-stressLoss-before*(seasonalStress/10000)*days;
      let after=clamp(Math.round(before+rawDelta),0,2147483647);
      if(before>0&&after===before&&habitatScore<18)after=Math.max(0,before-1);
      const delta=after-before,trend=delta>0?'growing':delta<0?'declining':'stable';
      let activity=profile.activity_state;
      if(after===0){activity='extinct';extinct++;}
      else if((habitatScore<20||climateFit<28)&&delta<0)activity='declining';
      else if(activity==='declining'&&habitatScore>=45&&climateFit>=50)activity='active';
      if(delta>0)increased++;else if(delta<0)decreased++;else unchanged++;
      const note=climateFit<40?'Estresse climático: o bioma apresenta baixa compatibilidade entre clima, habitat e espécie.':seasonalStress>.5?'Pressão sazonal elevada; espécies migratórias recebem maior tolerância.':habitatScore<25?'Estresse ambiental: baixa fertilidade, alimento ou condições do habitat.':habitatScore>72?'Condições favoráveis de habitat e disponibilidade de recursos.':'Condições ambientais relativamente estáveis.';
      statements.push(env.DB.prepare("UPDATE world_ecology_profiles SET population_estimate=?,population_trend=?,activity_state=?,last_simulated_at=datetime('now'),updated_at=datetime('now') WHERE id=?").bind(after,trend,activity,profile.id));
      statements.push(env.DB.prepare('INSERT INTO world_ecology_history(id,map_id,profile_id,entity_id,days_advanced,population_before,population_after,population_delta,habitat_score,trend_before,trend_after,simulation_note,advanced_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(uid(),mapId,profile.id,profile.entity_id,days,before,after,delta,habitatScore,profile.population_trend||'stable',trend,note,user.id));
    }
    for(let offset=0;offset<statements.length;offset+=80)await env.DB.batch(statements.slice(offset,offset+80));
    await audit(env,user,'world_map',mapId,'world_ecology_cycle_advanced',{days,profiles:(profiles.results||[]).length,increased,decreased,extinct,climateIntegrated:true});
    return json({ok:true,days,profiles:(profiles.results||[]).length,increased,decreased,unchanged,extinct,climateIntegrated:true});
  }

  // Política, guerras, pontos de conflito e simulação temporal do Hylex World.
  if(path==='/api/world/political-relations'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),aId=safeText(d.civilization_a_id,80),bId=safeText(d.civilization_b_id,80);
    if(!mapId||!aId||!bId||aId===bId)return fail('Selecione duas civilizações diferentes.');
    const [a,b]=await Promise.all([
      env.DB.prepare('SELECT id,name,map_id FROM world_civilizations WHERE id=? AND map_id=?').bind(aId,mapId).first(),
      env.DB.prepare('SELECT id,name,map_id FROM world_civilizations WHERE id=? AND map_id=?').bind(bId,mapId).first()
    ]);
    if(!a||!b)return fail('As duas civilizações precisam pertencer ao mapa selecionado.',404);
    const relationType=['alliance','trade','neutral','rivalry','hostile','vassal','war'].includes(d.relation_type)?d.relation_type:'neutral';
    const tension=clamp(asInt(d.tension,25),0,100),id=uid(),pair=[aId,bId].sort();
    await env.DB.prepare(`INSERT INTO world_political_relations(id,map_id,civilization_a_id,civilization_b_id,relation_type,tension,treaty_name,public_summary,master_notes,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(map_id,civilization_a_id,civilization_b_id) DO UPDATE SET relation_type=excluded.relation_type,tension=excluded.tension,treaty_name=excluded.treaty_name,public_summary=excluded.public_summary,master_notes=excluded.master_notes,updated_by=excluded.updated_by,updated_at=datetime('now')`)
      .bind(id,mapId,pair[0],pair[1],relationType,tension,safeText(d.treaty_name,120),safeText(d.public_summary,1000),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_political_relation',id,'world_political_relation_saved',{mapId,civilizationA:a.name,civilizationB:b.name,relationType,tension});
    return json({ok:true,id,relation_type:relationType,tension},201);
  }
  const worldRelationMatch=path.match(/^\/api\/world\/political-relations\/([^/]+)$/);
  if(worldRelationMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldRelationMatch[1]);
    const row=await env.DB.prepare('SELECT id,map_id FROM world_political_relations WHERE id=?').bind(id).first();if(!row)return fail('Relação política não encontrada.',404);
    await env.DB.prepare('DELETE FROM world_political_relations WHERE id=?').bind(id).run();await audit(env,user,'world_political_relation',id,'world_political_relation_removed',{mapId:row.map_id});return json({ok:true});
  }

  if(path==='/api/world/wars'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),name=safeText(d.name,140),attackerId=safeText(d.aggressor_civilization_id,80),defenderId=safeText(d.defender_civilization_id,80);
    if(!mapId||!name||!attackerId||!defenderId||attackerId===defenderId)return fail('Informe a guerra e selecione dois participantes diferentes.');
    const [attacker,defender,map,state]=await Promise.all([
      env.DB.prepare('SELECT * FROM world_civilizations WHERE id=? AND map_id=?').bind(attackerId,mapId).first(),
      env.DB.prepare('SELECT * FROM world_civilizations WHERE id=? AND map_id=?').bind(defenderId,mapId).first(),
      env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(mapId).first(),
      env.DB.prepare('SELECT world_day FROM world_simulation_state WHERE map_id=?').bind(mapId).first()
    ]);
    if(!map)return fail('Mapa não encontrado.',404);if(!attacker||!defender)return fail('As duas civilizações precisam pertencer ao mapa selecionado.',404);
    const alreadyAtWar=await env.DB.prepare(`SELECT id,name FROM world_wars WHERE map_id=? AND status='active' AND ((aggressor_civilization_id=? AND defender_civilization_id=?) OR (aggressor_civilization_id=? AND defender_civilization_id=?)) LIMIT 1`).bind(mapId,attackerId,defenderId,defenderId,attackerId).first();
    if(alreadyAtWar)return fail(`Já existe uma guerra ativa entre estas civilizações: ${alreadyAtWar.name}. Adicione novas frentes à guerra existente.`,409);
    await env.DB.prepare(`INSERT OR IGNORE INTO world_simulation_state(map_id) VALUES(?)`).bind(mapId).run();
    const seedA=worldSimulationStatDefaults(attacker),seedD=worldSimulationStatDefaults(defender);
    const statements=[
      env.DB.prepare(`INSERT OR IGNORE INTO world_civilization_stats(id,civilization_id,population,military_power,treasury,morale,supplies,stability) VALUES(?,?,?,?,?,?,?,?)`).bind(uid(),attackerId,seedA.population,Math.max(0,asInt(d.aggressor_military_power,seedA.military_power)),seedA.treasury,clamp(asInt(d.aggressor_morale,seedA.morale),0,100),clamp(asInt(d.aggressor_supplies,seedA.supplies),0,100),seedA.stability),
      env.DB.prepare(`INSERT OR IGNORE INTO world_civilization_stats(id,civilization_id,population,military_power,treasury,morale,supplies,stability) VALUES(?,?,?,?,?,?,?,?)`).bind(uid(),defenderId,seedD.population,Math.max(0,asInt(d.defender_military_power,seedD.military_power)),seedD.treasury,clamp(asInt(d.defender_morale,seedD.morale),0,100),clamp(asInt(d.defender_supplies,seedD.supplies),0,100),seedD.stability)
    ];
    // Se a ficha militar já existia, somente os valores expressamente enviados pelo Mestre são alterados.
    if(d.aggressor_military_power!==undefined||d.aggressor_morale!==undefined||d.aggressor_supplies!==undefined)statements.push(env.DB.prepare(`UPDATE world_civilization_stats SET military_power=COALESCE(?,military_power),morale=COALESCE(?,morale),supplies=COALESCE(?,supplies),updated_by=?,updated_at=datetime('now') WHERE civilization_id=?`).bind(d.aggressor_military_power===undefined?null:clamp(asInt(d.aggressor_military_power),0,2147483647),d.aggressor_morale===undefined?null:clamp(asInt(d.aggressor_morale),0,100),d.aggressor_supplies===undefined?null:clamp(asInt(d.aggressor_supplies),0,100),user.id,attackerId));
    if(d.defender_military_power!==undefined||d.defender_morale!==undefined||d.defender_supplies!==undefined)statements.push(env.DB.prepare(`UPDATE world_civilization_stats SET military_power=COALESCE(?,military_power),morale=COALESCE(?,morale),supplies=COALESCE(?,supplies),updated_by=?,updated_at=datetime('now') WHERE civilization_id=?`).bind(d.defender_military_power===undefined?null:clamp(asInt(d.defender_military_power),0,2147483647),d.defender_morale===undefined?null:clamp(asInt(d.defender_morale),0,100),d.defender_supplies===undefined?null:clamp(asInt(d.defender_supplies),0,100),user.id,defenderId));
    const id=uid(),worldDay=Number(state?.world_day||1);
    statements.push(env.DB.prepare(`INSERT INTO world_wars(id,map_id,name,cause,aggressor_civilization_id,defender_civilization_id,status,started_world_day,escalation_level,visibility,public_summary,master_notes,created_by) VALUES(?,?,?,?,?,?,'active',?,?,?,?,?,?)`)
      .bind(id,mapId,name,safeText(d.cause,2000),attackerId,defenderId,worldDay,clamp(asInt(d.escalation_level,40),0,100),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'public',safeText(d.public_summary,1200),safeText(d.master_notes,3000),user.id));
    const pair=[attackerId,defenderId].sort();
    statements.push(env.DB.prepare(`INSERT INTO world_political_relations(id,map_id,civilization_a_id,civilization_b_id,relation_type,tension,public_summary,master_notes,updated_by) VALUES(?,?,?,?,'war',100,?,?,?) ON CONFLICT(map_id,civilization_a_id,civilization_b_id) DO UPDATE SET relation_type='war',tension=100,public_summary=excluded.public_summary,master_notes=excluded.master_notes,updated_by=excluded.updated_by,updated_at=datetime('now')`)
      .bind(uid(),mapId,pair[0],pair[1],`Em guerra: ${name}.`,safeText(d.master_notes,3000),user.id));
    statements.push(env.DB.prepare(`INSERT INTO world_world_events(id,map_id,war_id,event_type,world_day,visibility,public_summary,master_notes,created_by) VALUES(?,?,?,'war_declared',?,?,?,?,?)`)
      .bind(uid(),mapId,id,worldDay,['public','hinted'].includes(d.visibility)?d.visibility:'hidden',(['public'].includes(d.visibility)?(safeText(d.public_summary,1200)||`Uma guerra foi declarada entre ${attacker.name} e ${defender.name}.`):'Há sinais de conflito entre forças não identificadas.'),safeText(d.master_notes,3000),user.id));
    await env.DB.batch(statements);await audit(env,user,'world_war',id,'world_war_created',{mapId,name,aggressor:attacker.name,defender:defender.name});return json({ok:true,id,started_world_day:worldDay},201);
  }

  const worldWarStatusMatch=path.match(/^\/api\/world\/wars\/([^/]+)\/status$/);
  if(worldWarStatusMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldWarStatusMatch[1]),d=await bodyJson(request)||{};
    const status=['active','ceasefire','ended'].includes(d.status)?d.status:'';if(!status)return fail('Estado da guerra inválido.');
    const war=await env.DB.prepare('SELECT * FROM world_wars WHERE id=?').bind(id).first();if(!war)return fail('Guerra não encontrada.',404);
    const currentDay=await env.DB.prepare('SELECT world_day FROM world_simulation_state WHERE map_id=?').bind(war.map_id).first(),day=Number(currentDay?.world_day||1);
    const pair=[war.aggressor_civilization_id,war.defender_civilization_id];
    const statements=[
      env.DB.prepare(`UPDATE world_wars SET status=?,ended_world_day=?,updated_at=datetime('now') WHERE id=?`).bind(status,status==='active'?null:day,id),
      env.DB.prepare(`INSERT INTO world_world_events(id,map_id,war_id,event_type,world_day,visibility,public_summary,master_notes,created_by) VALUES(?,?,?,'war_status_changed',?,?,?,?,?)`).bind(uid(),war.map_id,id,day,war.visibility==='public'?'public':war.visibility==='hinted'?'hinted':'hidden',war.visibility==='public'?(status==='ended'?`A guerra ${war.name} foi encerrada.`:status==='ceasefire'?`A guerra ${war.name} entrou em cessar-fogo.`:`A guerra ${war.name} voltou a ficar ativa.`):'Há uma mudança na situação de um conflito.',safeText(d.master_notes,3000),user.id),
      env.DB.prepare(`UPDATE world_political_relations SET relation_type=?,tension=?,updated_by=?,updated_at=datetime('now') WHERE map_id=? AND ((civilization_a_id=? AND civilization_b_id=?) OR (civilization_a_id=? AND civilization_b_id=?))`).bind(status==='active'?'war':status==='ceasefire'?'rivalry':'hostile',status==='active'?100:status==='ceasefire'?65:45,user.id,war.map_id,pair[0],pair[1],pair[1],pair[0])
    ];
    if(status==='ended')statements.push(env.DB.prepare(`UPDATE world_war_fronts SET status='withdrawn',updated_at=datetime('now') WHERE war_id=? AND status IN ('active','attacker_advance','defender_advance')`).bind(id));
    await env.DB.batch(statements);
    await audit(env,user,'world_war',id,'world_war_status_changed',{status});return json({ok:true,status,open_fronts_archived:status==='ended'});
  }

  const worldWarFrontCreateMatch=path.match(/^\/api\/world\/wars\/([^/]+)\/fronts$/);
  if(worldWarFrontCreateMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const warId=decodeURIComponent(worldWarFrontCreateMatch[1]),d=await bodyJson(request)||{},war=await env.DB.prepare('SELECT * FROM world_wars WHERE id=?').bind(warId).first();
    if(!war)return fail('Guerra não encontrada.',404);if(war.status!=='active')return fail('Só é possível adicionar pontos a uma guerra ativa.',409);
    const regionId=safeText(d.region_id,80),name=safeText(d.name,140);if(!regionId||!name)return fail('Informe o território e o nome do ponto de conflito.');
    const region=await env.DB.prepare('SELECT polygon_json FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,war.map_id).first();if(!region)return fail('Território não pertence ao mapa da guerra.',404);
    let polygon=[];try{polygon=JSON.parse(region.polygon_json||'[]');}catch{}const rng=worldSeedRandom(`${war.id}:${regionId}:${name}:front`),point=worldRandomPointInPolygon(rng,polygon),id=uid();
    await env.DB.prepare(`INSERT INTO world_war_fronts(id,war_id,map_id,region_id,name,status,control_side,frontline_score,intensity,danger_level,x,y,is_public,public_summary,master_notes,created_by) VALUES(?,?,?,? ,?,'active',?,?,?,?,?,?,?,?,?,?)`)
      .bind(id,war.id,war.map_id,regionId,name,d.control_side==='attacker'?'attacker':d.control_side==='neutral'?'neutral':'defender',clamp(asInt(d.frontline_score,0),-100,100),clamp(asInt(d.intensity,3),1,5),clamp(asInt(d.danger_level,3),1,5),point.x,point.y,d.is_public===false?0:1,safeText(d.public_summary,1000),safeText(d.master_notes,3000),user.id).run();
    const sim=await env.DB.prepare('SELECT world_day FROM world_simulation_state WHERE map_id=?').bind(war.map_id).first();
    await env.DB.prepare(`INSERT INTO world_world_events(id,map_id,war_id,front_id,region_id,event_type,world_day,visibility,public_summary,master_notes,created_by) VALUES(?,?,?, ?,?,'front_opened',?,?,?,?,?)`)
      .bind(uid(),war.map_id,war.id,id,regionId,Number(sim?.world_day||1),d.is_public!==false&&war.visibility==='public'?'public':'hidden',d.is_public!==false&&war.visibility==='public'?(safeText(d.public_summary,1000)||`Um novo ponto de conflito foi registrado em ${name}.`):'Há movimentação em uma região de conflito.',safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_war_front',id,'world_war_front_created',{warId,regionId,name});return json({ok:true,id,x:point.x,y:point.y},201);
  }

  const worldFrontResolveMatch=path.match(/^\/api\/world\/war-fronts\/([^/]+)\/resolve$/);
  if(worldFrontResolveMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldFrontResolveMatch[1]),d=await bodyJson(request)||{},front=await env.DB.prepare(`SELECT f.*,w.aggressor_civilization_id,w.defender_civilization_id,w.name AS war_name,w.visibility AS war_visibility FROM world_war_fronts f JOIN world_wars w ON w.id=f.war_id WHERE f.id=?`).bind(id).first();
    if(!front)return fail('Ponto de conflito não encontrado.',404);if(['resolved','withdrawn'].includes(front.status))return fail('Este ponto de conflito já foi encerrado.',409);
    const outcome=['attacker_won','defender_won','withdrawn'].includes(d.outcome)?d.outcome:'';if(!outcome)return fail('Selecione o resultado do ponto de conflito.');
    const day=Number((await env.DB.prepare('SELECT world_day FROM world_simulation_state WHERE map_id=?').bind(front.map_id).first())?.world_day||1);
    const controller=outcome==='attacker_won'?front.aggressor_civilization_id:outcome==='defender_won'?front.defender_civilization_id:null;
    const old=await env.DB.prepare('SELECT controller_civilization_id FROM world_territory_control WHERE map_id=? AND region_id=?').bind(front.map_id,front.region_id).first();
    const newStatus=outcome==='withdrawn'?'withdrawn':'resolved',controlSide=outcome==='attacker_won'?'attacker':outcome==='defender_won'?'defender':'neutral';
    const statements=[env.DB.prepare(`UPDATE world_war_fronts SET status=?,control_side=?,frontline_score=?,updated_at=datetime('now') WHERE id=?`).bind(newStatus,controlSide,outcome==='attacker_won'?100:outcome==='defender_won'?-100:front.frontline_score,id)];
    if(controller){
      statements.push(env.DB.prepare(`INSERT INTO world_territory_control(id,map_id,region_id,controller_civilization_id,control_status,visibility,changed_world_day,notes,updated_by) VALUES(?,?,?,?,'occupied',?,?,?,?) ON CONFLICT(map_id,region_id) DO UPDATE SET controller_civilization_id=excluded.controller_civilization_id,control_status='occupied',visibility=excluded.visibility,changed_world_day=excluded.changed_world_day,notes=excluded.notes,updated_by=excluded.updated_by,updated_at=datetime('now')`).bind(uid(),front.map_id,front.region_id,controller,front.is_public&&front.war_visibility==='public'?'public':'hidden',day,`Conquista manual registrada na frente ${front.name}.`,user.id));
      statements.push(env.DB.prepare(`INSERT INTO world_territory_history(id,map_id,region_id,previous_controller_id,new_controller_id,control_status,reason,world_day,changed_by) VALUES(?,?,?,?,?,'occupied',?,?,?)`).bind(uid(),front.map_id,front.region_id,old?.controller_civilization_id||null,controller,`Conquista registrada pelo Mestre na frente ${front.name}.`,day,user.id));
    }
    const publicSummary=outcome==='withdrawn'?`O ponto de conflito ${front.name} foi removido.`:`O controle territorial de ${front.name} foi alterado após o confronto.`;
    statements.push(env.DB.prepare(`INSERT INTO world_world_events(id,map_id,war_id,front_id,region_id,event_type,world_day,visibility,public_summary,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(uid(),front.map_id,front.war_id,id,front.region_id,outcome==='withdrawn'?'front_withdrawn':'territory_captured',day,front.is_public&&front.war_visibility==='public'?'public':'hidden',publicSummary,safeText(d.master_notes,3000),user.id));
    await env.DB.batch(statements);
    if(outcome==='withdrawn'){
      const regionalFronts=await env.DB.prepare(`SELECT COUNT(*) AS n FROM world_war_fronts WHERE map_id=? AND region_id=? AND status IN ('active','attacker_advance','defender_advance')`).bind(front.map_id,front.region_id).first();
      if(Number(regionalFronts?.n||0)===0)await env.DB.batch([
        env.DB.prepare(`UPDATE world_map_regions SET security=MIN(100,security+8),crime=MAX(0,crime-5) WHERE map_id=? AND id=?`).bind(front.map_id,front.region_id),
        env.DB.prepare(`UPDATE world_region_economy SET stability_index=MIN(100,stability_index+5),crime_index=MAX(0,crime_index-5),prosperity_index=MIN(100,prosperity_index+2),updated_at=datetime('now') WHERE map_id=? AND region_id=?`).bind(front.map_id,front.region_id)
      ]);
    }
    const remaining=await env.DB.prepare(`SELECT COUNT(*) AS n FROM world_war_fronts WHERE war_id=? AND status IN ('active','attacker_advance','defender_advance')`).bind(front.war_id).first();
    if(Number(remaining?.n||0)===0){await env.DB.batch([env.DB.prepare(`UPDATE world_wars SET status='ceasefire',ended_world_day=?,updated_at=datetime('now') WHERE id=? AND status='active'`).bind(day,front.war_id),env.DB.prepare(`UPDATE world_political_relations SET relation_type='rivalry',tension=MAX(tension,65),updated_at=datetime('now') WHERE map_id=? AND ((civilization_a_id=? AND civilization_b_id=?) OR (civilization_a_id=? AND civilization_b_id=?))`).bind(front.map_id,front.aggressor_civilization_id,front.defender_civilization_id,front.defender_civilization_id,front.aggressor_civilization_id)]);}
    await audit(env,user,'world_war_front',id,'world_war_front_resolved',{outcome,controller});return json({ok:true,id,outcome,territory_control_changed:Boolean(controller)});
  }
  const worldFrontDeleteMatch=path.match(/^\/api\/world\/war-fronts\/([^/]+)$/);
  if(worldFrontDeleteMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldFrontDeleteMatch[1]);
    const front=await env.DB.prepare('SELECT id,status FROM world_war_fronts WHERE id=?').bind(id).first();if(!front)return fail('Ponto de conflito não encontrado.',404);
    if(['resolved','withdrawn'].includes(front.status))return fail('Este ponto de conflito já está encerrado.',409);
    // Remoção administrativa encerra o ponto e preserva o registro/evento histórico.
    const row=await env.DB.prepare(`SELECT f.*,w.visibility AS war_visibility FROM world_war_fronts f JOIN world_wars w ON w.id=f.war_id WHERE f.id=?`).bind(id).first();
    const day=Number((await env.DB.prepare('SELECT world_day FROM world_simulation_state WHERE map_id=?').bind(row.map_id).first())?.world_day||1);
    await env.DB.batch([
      env.DB.prepare(`UPDATE world_war_fronts SET status='withdrawn',updated_at=datetime('now') WHERE id=?`).bind(id),
      env.DB.prepare(`INSERT INTO world_world_events(id,map_id,war_id,front_id,region_id,event_type,world_day,visibility,public_summary,master_notes,created_by) VALUES(?,?,?, ?,?,'front_withdrawn',?,?,?,?,?)`).bind(uid(),row.map_id,row.war_id,id,row.region_id,day,row.is_public&&row.war_visibility==='public'?'public':'hidden',`O ponto de conflito ${row.name} foi removido.`, 'Remoção administrativa pelo Mestre.',user.id)
    ]);
    const regionalFronts=await env.DB.prepare(`SELECT COUNT(*) AS n FROM world_war_fronts WHERE map_id=? AND region_id=? AND status IN ('active','attacker_advance','defender_advance')`).bind(row.map_id,row.region_id).first();
    if(Number(regionalFronts?.n||0)===0)await env.DB.batch([
      env.DB.prepare(`UPDATE world_map_regions SET security=MIN(100,security+8),crime=MAX(0,crime-5) WHERE map_id=? AND id=?`).bind(row.map_id,row.region_id),
      env.DB.prepare(`UPDATE world_region_economy SET stability_index=MIN(100,stability_index+5),crime_index=MAX(0,crime_index-5),prosperity_index=MIN(100,prosperity_index+2),updated_at=datetime('now') WHERE map_id=? AND region_id=?`).bind(row.map_id,row.region_id)
    ]);
    const remaining=await env.DB.prepare(`SELECT COUNT(*) AS n FROM world_war_fronts WHERE war_id=? AND status IN ('active','attacker_advance','defender_advance')`).bind(row.war_id).first();
    if(Number(remaining?.n||0)===0){const war=await env.DB.prepare('SELECT aggressor_civilization_id,defender_civilization_id FROM world_wars WHERE id=?').bind(row.war_id).first();await env.DB.batch([env.DB.prepare(`UPDATE world_wars SET status='ceasefire',ended_world_day=?,updated_at=datetime('now') WHERE id=? AND status='active'`).bind(day,row.war_id),env.DB.prepare(`UPDATE world_political_relations SET relation_type='rivalry',tension=MAX(tension,65),updated_at=datetime('now') WHERE map_id=? AND ((civilization_a_id=? AND civilization_b_id=?) OR (civilization_a_id=? AND civilization_b_id=?))`).bind(row.map_id,war.aggressor_civilization_id,war.defender_civilization_id,war.defender_civilization_id,war.aggressor_civilization_id)]);}
    await audit(env,user,'world_war_front',id,'world_war_front_removed',{warId:row.war_id});return json({ok:true,archived:true,war_ceasefire:Number(remaining?.n||0)===0});
  }

  if(path==='/api/world/territory-control'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),civilizationId=safeText(d.controller_civilization_id,80)||null;
    if(!mapId||!regionId)return fail('Mapa e território são obrigatórios.');
    if(!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território não pertence ao mapa selecionado.',404);
    if(civilizationId&&!await env.DB.prepare('SELECT id FROM world_civilizations WHERE id=? AND map_id=?').bind(civilizationId,mapId).first())return fail('A civilização controladora precisa pertencer ao mesmo mapa.',404);
    const status=['controlled','occupied','disputed','uncontrolled'].includes(d.control_status)?d.control_status:'controlled',sim=await env.DB.prepare('SELECT world_day FROM world_simulation_state WHERE map_id=?').bind(mapId).first(),day=Number(sim?.world_day||1),previous=await env.DB.prepare('SELECT controller_civilization_id FROM world_territory_control WHERE map_id=? AND region_id=?').bind(mapId,regionId).first();
    const id=uid();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO world_territory_control(id,map_id,region_id,controller_civilization_id,control_status,visibility,changed_world_day,notes,updated_by) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(map_id,region_id) DO UPDATE SET controller_civilization_id=excluded.controller_civilization_id,control_status=excluded.control_status,visibility=excluded.visibility,changed_world_day=excluded.changed_world_day,notes=excluded.notes,updated_by=excluded.updated_by,updated_at=datetime('now')`).bind(id,mapId,regionId,civilizationId,status,['public','hidden','secret'].includes(d.visibility)?d.visibility:'public',day,safeText(d.notes,2000),user.id),
      env.DB.prepare(`INSERT INTO world_territory_history(id,map_id,region_id,previous_controller_id,new_controller_id,control_status,reason,world_day,changed_by) VALUES(?,?,?,?,?,?,?,?,?)`).bind(uid(),mapId,regionId,previous?.controller_civilization_id||null,civilizationId,status,safeText(d.notes,1000)||'Controle territorial atualizado pelo Mestre.',day,user.id)
    ]);
    await audit(env,user,'world_territory_control',id,'world_territory_control_updated',{mapId,regionId,civilizationId,status});return json({ok:true,id,world_day:day});
  }

  const worldCivStatsMatch=path.match(/^\/api\/world\/civilization-stats\/([^/]+)$/);
  if(worldCivStatsMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const civilizationId=decodeURIComponent(worldCivStatsMatch[1]),d=await bodyJson(request)||{},civ=await env.DB.prepare('SELECT * FROM world_civilizations WHERE id=?').bind(civilizationId).first();if(!civ)return fail('Civilização não encontrada.',404);
    const defaults=worldSimulationStatDefaults(civ),values={population:clamp(asInt(d.population,defaults.population),0,2147483647),military_power:clamp(asInt(d.military_power,defaults.military_power),0,2147483647),treasury:clamp(asInt(d.treasury,defaults.treasury),0,2147483647),morale:clamp(asInt(d.morale,55),0,100),supplies:clamp(asInt(d.supplies,60),0,100),stability:clamp(asInt(d.stability,55),0,100)};
    await env.DB.prepare(`INSERT INTO world_civilization_stats(id,civilization_id,population,military_power,treasury,morale,supplies,stability,updated_by) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(civilization_id) DO UPDATE SET population=excluded.population,military_power=excluded.military_power,treasury=excluded.treasury,morale=excluded.morale,supplies=excluded.supplies,stability=excluded.stability,updated_by=excluded.updated_by,updated_at=datetime('now')`).bind(uid(),civilizationId,values.population,values.military_power,values.treasury,values.morale,values.supplies,values.stability,user.id).run();
    await audit(env,user,'world_civilization',civilizationId,'world_civilization_stats_updated',values);return json({ok:true,stats:values});
  }

  if(path==='/api/world/simulation/settings'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),mode=['paused','manual','automatic'].includes(d.mode)?d.mode:'paused';
    if(!mapId||!await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(mapId).first())return fail('Mapa não encontrado.',404);
    const days=clamp(asInt(d.days_per_tick,1),1,365),interval=[15,30,60,120,360,720,1440,10080].includes(asInt(d.interval_minutes,60))?asInt(d.interval_minutes,60):60;
    const next=mode==='automatic'?new Date(Date.now()+interval*60000).toISOString():null;
    await env.DB.prepare(`INSERT INTO world_simulation_state(map_id,world_day,current_cycle,mode,days_per_tick,interval_minutes,next_tick_at,updated_by) VALUES(?,1,0,?,?,?,?,?) ON CONFLICT(map_id) DO UPDATE SET mode=excluded.mode,days_per_tick=excluded.days_per_tick,interval_minutes=excluded.interval_minutes,next_tick_at=excluded.next_tick_at,updated_by=excluded.updated_by,updated_at=datetime('now')`).bind(mapId,mode,days,interval,next,user.id).run();
    await audit(env,user,'world_simulation',mapId,'world_simulation_settings_updated',{mode,daysPerTick:days,intervalMinutes:interval});return json({ok:true,mode,days_per_tick:days,interval_minutes:interval,next_tick_at:next});
  }
  if(path==='/api/world/simulation/advance'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),days=clamp(asInt(d.days,1),1,365);if(!mapId)return fail('Selecione um mapa.');
    const result=await worldAdvanceSimulationCycle(env,mapId,days,user.id,'manual',new Date());if(!result.ok)return fail(result.message,result.status||400);
    await audit(env,user,'world_simulation',mapId,'world_simulation_cycle_advanced',{days,cycle:result.cycle_number,dayEnd:result.day_end,summary:result.summary});return json(result);
  }

  if(path==='/api/world/resources'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),name=safeText(d.name,120);if(!mapId||!regionId||!name)return fail('Mapa, território e recurso são obrigatórios.');
    if(!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território não pertence ao mapa selecionado.',404);
    const category=['food','herb','mineral','wood','crystal','arcane','water','creature','material','misc'].includes(d.category)?d.category:worldResourceCategory(name),maxStock=clamp(asInt(d.max_stock,100),0,2147483647),stock=clamp(asInt(d.stock,maxStock),0,maxStock),visibility=['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'public',id=uid();
    await env.DB.prepare(`INSERT INTO world_resources(id,map_id,region_id,resource_key,name,category,abundance,stock,max_stock,regeneration_per_day,extraction_difficulty,unit_value,visibility,public_description,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,worldResourceKey(name),name,category,clamp(asInt(d.abundance,50),0,100),stock,maxStock,clamp(asInt(d.regeneration_per_day,0),0,100000),clamp(asInt(d.extraction_difficulty,20),0,100),clamp(asInt(d.unit_value,1),0,2147483647),visibility,safeText(d.public_description,1000),safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_resource',id,'world_resource_created',{mapId,regionId,name,category});return json({ok:true,id},201);
  }
  const worldResourceMatch=path.match(/^\/api\/world\/resources\/([^/]+)$/);
  if(worldResourceMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldResourceMatch[1]),d=await bodyJson(request)||{},old=await env.DB.prepare('SELECT * FROM world_resources WHERE id=?').bind(id).first();if(!old)return fail('Recurso não encontrado.',404);
    const maxStock=clamp(asInt(d.max_stock,old.max_stock),0,2147483647),stock=clamp(asInt(d.stock,old.stock),0,maxStock);
    await env.DB.prepare(`UPDATE world_resources SET name=?,category=?,abundance=?,stock=?,max_stock=?,regeneration_per_day=?,extraction_difficulty=?,unit_value=?,visibility=?,public_description=?,master_notes=?,active=?,updated_at=datetime('now') WHERE id=?`).bind(safeText(d.name,120)||old.name,['food','herb','mineral','wood','crystal','arcane','water','creature','material','misc'].includes(d.category)?d.category:old.category,(d.abundance===undefined?old.abundance:clamp(asInt(d.abundance,old.abundance),0,100)),stock,maxStock,clamp(asInt(d.regeneration_per_day,old.regeneration_per_day),0,100000),clamp(asInt(d.extraction_difficulty,old.extraction_difficulty),0,100),clamp(asInt(d.unit_value,old.unit_value),0,2147483647),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:old.visibility,d.public_description===undefined?old.public_description:safeText(d.public_description,1000),d.master_notes===undefined?old.master_notes:safeText(d.master_notes,3000),d.active===false?0:old.active,id).run();
    await audit(env,user,'world_resource',id,'world_resource_updated',{});return json({ok:true});
  }
  if(worldResourceMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldResourceMatch[1]);await env.DB.prepare(`UPDATE world_resources SET active=0,updated_at=datetime('now') WHERE id=?`).bind(id).run();await audit(env,user,'world_resource',id,'world_resource_archived',{});return json({ok:true,archived:true});
  }
  const worldResourceHarvestMatch=path.match(/^\/api\/world\/resources\/([^/]+)\/harvest$/);
  if(worldResourceHarvestMatch&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const id=decodeURIComponent(worldResourceHarvestMatch[1]),d=await bodyJson(request)||{},characterId=safeText(d.character_id,80),rawRoll=asInt(d.raw_roll,0),requested=clamp(asInt(d.quantity,1),1,20);
    if(rawRoll<1||rawRoll>100)return fail('Informe o resultado de d100 entre 1 e 100.');
    const [resource,character]=await Promise.all([
      env.DB.prepare('SELECT * FROM world_resources WHERE id=? AND active=1').bind(id).first(),
      env.DB.prepare(`SELECT sc.id,sc.user_id,sc.name,sa.strength,sa.perception,sa.intelligence,sa.vigor FROM scene_characters sc LEFT JOIN scene_attributes sa ON sa.character_id=sc.id WHERE sc.id=?`).bind(characterId).first()
    ]);
    if(!resource)return fail('Recurso não encontrado ou indisponível.',404);if(!character)return fail('Personagem não encontrado.',404);if(user.role!=='master'&&character.user_id!==user.id)return fail('Você só pode coletar recursos com seu próprio personagem.',403);if(user.role!=='master'&&!['public','hinted'].includes(resource.visibility))return fail('Este recurso ainda não está disponível para exploração.',404);if(resource.stock<=0)return fail('O estoque deste recurso está esgotado.');
    const attributeKey=['mineral','wood','crystal','material'].includes(resource.category)?'strength':['arcane'].includes(resource.category)?'intelligence':'perception',attributeValue=Number(character[attributeKey]??10),chance=worldCheckChance(attributeValue,resource.extraction_difficulty),success=rawRoll>=(101-chance);
    const quantity=success?Math.min(resource.stock,requested,clamp(1+Math.floor(attributeValue/30),1,10)):0;
    const harvestId=uid(),outcome=success?'success':'failed';
    if(quantity>0){
      const itemDescription=resource.public_description||'Recurso coletado no Hylex World.';
      const batchResults=await env.DB.batch([
        env.DB.prepare("UPDATE world_resources SET stock=stock-?,updated_at=datetime('now') WHERE id=? AND stock>=?").bind(quantity,id,quantity),
        env.DB.prepare(`INSERT INTO world_resource_harvests(id,resource_id,map_id,region_id,user_id,character_id,method,attribute_key,attribute_value,raw_roll,success_chance,quantity,outcome) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,'success' WHERE changes()=1`).bind(harvestId,id,resource.map_id,resource.region_id,user.id,character.id,safeText(d.method,100)||'coleta',attributeKey,attributeValue,rawRoll,chance,quantity),
        env.DB.prepare(`INSERT OR IGNORE INTO scene_items(id,name,category,description,stackable) SELECT ?,?,'Recurso',?,1 WHERE EXISTS(SELECT 1 FROM world_resource_harvests WHERE id=?)`).bind(uid(),resource.name,itemDescription,harvestId),
        env.DB.prepare(`INSERT INTO scene_inventory(id,character_id,item_id,item_name,category,quantity,description) SELECT ?,?,id,?,'Recurso',?,? FROM scene_items WHERE name=? AND EXISTS(SELECT 1 FROM world_resource_harvests WHERE id=?) ON CONFLICT(character_id,item_name) DO UPDATE SET quantity=scene_inventory.quantity+excluded.quantity,updated_at=datetime('now')`).bind(uid(),character.id,resource.name,quantity,itemDescription,resource.name,harvestId)
      ]);
      if(Number(batchResults?.[0]?.meta?.changes||0)!==1)return fail('O estoque mudou durante a coleta. Atualize o mapa e tente novamente.',409);
    }else{
      await env.DB.prepare(`INSERT INTO world_resource_harvests(id,resource_id,map_id,region_id,user_id,character_id,method,attribute_key,attribute_value,raw_roll,success_chance,quantity,outcome) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(harvestId,id,resource.map_id,resource.region_id,user.id,character.id,safeText(d.method,100)||'coleta',attributeKey,attributeValue,rawRoll,chance,0,'failed').run();
    }
    const stocks=await env.DB.prepare('SELECT COALESCE(SUM(stock),0) AS stock,COALESCE(SUM(max_stock),0) AS cap FROM world_resources WHERE region_id=? AND active=1').bind(resource.region_id).first();const availability=Number(stocks?.cap||0)>0?clamp(Math.round(Number(stocks.stock||0)/Number(stocks.cap)*100),0,100):0;
    await env.DB.prepare('UPDATE world_region_economy SET resource_availability=?,updated_at=datetime(\'now\') WHERE region_id=?').bind(availability,resource.region_id).run();
    await audit(env,user,'world_resource',id,'world_resource_harvested',{characterId:character.id,rawRoll,chance,quantity,outcome});
    return json({ok:true,outcome,raw_roll:rawRoll,success_chance:chance,quantity,item_name:quantity?resource.name:'',remaining_stock:Math.max(0,Number(resource.stock)-quantity),message:success?`${character.name} coletou ${quantity} × ${resource.name}.`:`A tentativa de coleta não teve sucesso.`});
  }

  if(path==='/api/world/rewards'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),name=safeText(d.name,140),entityId=safeText(d.entity_id,80)||null,discoveryId=safeText(d.discovery_id,80)||null,regionId=safeText(d.region_id,80)||null;
    if(!mapId||!name||(!entityId&&!discoveryId&&!regionId))return fail('Mapa, nome e vínculo da recompensa são obrigatórios.');
    if(entityId&&!await env.DB.prepare('SELECT id FROM world_entities WHERE id=? AND map_id=?').bind(entityId,mapId).first())return fail('Entidade não encontrada neste mapa.',404);
    if(discoveryId&&!await env.DB.prepare('SELECT id FROM world_discoveries WHERE id=? AND map_id=?').bind(discoveryId,mapId).first())return fail('Descoberta não encontrada neste mapa.',404);
    if(regionId&&!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território não encontrado neste mapa.',404);
    const id=uid(),type=['item','currency','resource','unlock','custom'].includes(d.reward_type)?d.reward_type:'item';
    await env.DB.prepare(`INSERT INTO world_rewards(id,map_id,region_id,entity_id,discovery_id,name,reward_type,item_name,quantity,currency_amount,description,conditions_json,visibility,repeatable,active,master_notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,regionId,entityId,discoveryId,name,type,safeText(d.item_name,140),clamp(asInt(d.quantity,1),0,1000000),clamp(asInt(d.currency_amount,0),0,2147483647),safeText(d.description,1000),JSON.stringify(worldLoreJson(d.conditions_json,{})),['public','hinted','hidden','secret'].includes(d.visibility)?d.visibility:'hinted',d.repeatable===true?1:0,d.active===false?0:1,safeText(d.master_notes,3000),user.id).run();
    await audit(env,user,'world_reward',id,'world_reward_created',{mapId,entityId,discoveryId,type});return json({ok:true,id},201);
  }
  const worldRewardMatch=path.match(/^\/api\/world\/rewards\/([^/]+)$/);
  if(worldRewardMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldRewardMatch[1]);await env.DB.prepare(`UPDATE world_rewards SET active=0,updated_at=datetime('now') WHERE id=?`).bind(id).run();await audit(env,user,'world_reward',id,'world_reward_archived',{});return json({ok:true,archived:true});
  }

  if(path==='/api/world/encounters'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{},mapId=safeText(d.map_id,80),regionId=safeText(d.region_id,80),entityId=safeText(d.entity_id,80)||null;if(!mapId||!regionId)return fail('Mapa e território são obrigatórios.');
    if(!await env.DB.prepare('SELECT id FROM world_map_regions WHERE id=? AND map_id=?').bind(regionId,mapId).first())return fail('Território não encontrado neste mapa.',404);
    if(entityId&&!await env.DB.prepare('SELECT id FROM world_entities WHERE id=? AND map_id=? AND region_id=?').bind(entityId,mapId,regionId).first())return fail('Entidade não pertence a este território.',404);
    const id=uid(),type=['creature','boss','social','environmental','discovery'].includes(d.encounter_type)?d.encounter_type:'creature',characterId=safeText(d.character_id,80)||null;
    if(characterId&&!await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first())return fail('Personagem não encontrado.',404);
    await env.DB.prepare(`INSERT INTO world_encounters(id,map_id,region_id,entity_id,character_id,initiated_by,encounter_type,status,difficulty,is_public,player_summary,master_notes) VALUES(?,?,?,?,?,?,?,'planned',?,?,?,?)`)
      .bind(id,mapId,regionId,entityId,characterId,user.id,type,clamp(asInt(d.difficulty,1),1,10),d.is_public===true?1:0,safeText(d.player_summary,1000),safeText(d.master_notes,3000)).run();
    await audit(env,user,'world_encounter',id,'world_encounter_created',{mapId,regionId,entityId,type});return json({ok:true,id},201);
  }
  const worldEncounterResolveMatch=path.match(/^\/api\/world\/encounters\/([^/]+)\/resolve$/);
  if(worldEncounterResolveMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldEncounterResolveMatch[1]),d=await bodyJson(request)||{},encounter=await env.DB.prepare('SELECT * FROM world_encounters WHERE id=?').bind(id).first();if(!encounter)return fail('Encontro não encontrado.',404);if(encounter.status==='resolved')return fail('Este encontro já foi encerrado.',409);
    const outcome=['victory','retreat','negotiated','failed'].includes(d.outcome)?d.outcome:'failed',characterId=safeText(d.character_id,80)||encounter.character_id||null;
    let character=null;if(characterId){character=await env.DB.prepare('SELECT sc.id,sc.name,sc.user_id FROM scene_characters sc WHERE sc.id=?').bind(characterId).first();if(!character)return fail('Personagem não encontrado.',404);}
    let rewardResult=null;const rewardId=safeText(d.reward_id,80);
    if(outcome==='victory'&&rewardId){const reward=await env.DB.prepare('SELECT * FROM world_rewards WHERE id=? AND map_id=? AND active=1 AND (entity_id=? OR region_id=?)').bind(rewardId,encounter.map_id,encounter.entity_id||'',encounter.region_id).first();if(!reward)return fail('Recompensa não está vinculada a este encontro ou território.',404);if(!character)return fail('Selecione um personagem para receber a recompensa.');rewardResult=await worldDeliverReward(env,reward,character,character.user_id,{encounterId:id});}
    await env.DB.prepare(`UPDATE world_encounters SET character_id=?,status='resolved',outcome=?,master_notes=CASE WHEN ?<>'' THEN ? ELSE master_notes END,resolved_at=datetime('now'),updated_at=datetime('now') WHERE id=?`).bind(characterId,outcome,safeText(d.master_notes,3000),safeText(d.master_notes,3000),id).run();
    await audit(env,user,'world_encounter',id,'world_encounter_resolved',{outcome,characterId,rewardId,rewardStatus:rewardResult?.status||''});return json({ok:true,id,outcome,reward:rewardResult});
  }

  if(path==='/api/world/exploration/attempt'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{},discoveryId=safeText(d.discovery_id,80),characterId=safeText(d.character_id,80),methodKey=['observation','investigation','arcana','survival'].includes(d.method)?d.method:'observation',rawRoll=asInt(d.raw_roll,0);
    if(rawRoll<1||rawRoll>100)return fail('Informe o resultado de d100 entre 1 e 100.');
    const [discovery,character]=await Promise.all([
      env.DB.prepare('SELECT * FROM world_discoveries WHERE id=?').bind(discoveryId).first(),
      env.DB.prepare(`SELECT sc.id,sc.name,sc.user_id,sa.perception,sa.intelligence,sa.vigor FROM scene_characters sc LEFT JOIN scene_attributes sa ON sa.character_id=sc.id WHERE sc.id=?`).bind(characterId).first()
    ]);
    if(!discovery)return fail('Pista não encontrada.',404);if(!character)return fail('Personagem não encontrado.',404);
    if(user.role!=='master'&&character.user_id!==user.id)return fail('Você só pode explorar com seu próprio personagem.',403);
    if(user.role!=='master'&&!['public','hinted'].includes(discovery.visibility))return fail('Esta descoberta ainda não está disponível para seu personagem.',404);
    if(discovery.status==='discovered')return fail('Esta descoberta já foi registrada como descoberta.',409);
    const attributeKey=methodKey==='observation'?'perception':methodKey==='survival'?'vigor':'intelligence',attributeValue=Number(character[attributeKey]??10),dc=methodKey==='observation'||methodKey==='survival'?Number(discovery.observation_dc||10):methodKey==='arcana'?Number(discovery.magic_dc||discovery.investigation_dc||10):Number(discovery.investigation_dc||10),chance=worldCheckChance(attributeValue,dc),successThreshold=101-chance,partialThreshold=Math.max(1,successThreshold-10),outcome=rawRoll>=successThreshold?'success':rawRoll>=partialThreshold?'partial':'failed';
    const attemptId=uid(),characterName=character.name;
    await env.DB.prepare(`INSERT INTO world_exploration_attempts(id,map_id,region_id,discovery_id,user_id,character_id,method,attribute_key,attribute_value,raw_roll,target_chance,outcome,player_result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(attemptId,discovery.map_id,discovery.region_id,discovery.id,user.id,character.id,methodKey,attributeKey,attributeValue,rawRoll,chance,outcome,outcome==='success'?'A descoberta foi identificada.':outcome==='partial'?'Você encontrou sinais, mas ainda não compreendeu completamente.':'A tentativa não revelou a descoberta.').run();
    await env.DB.prepare(`INSERT INTO world_exploration_progress(id,map_id,region_id,discovery_id,user_id,character_id,status,attempts_count,successes_count,partials_count,failures_count,last_method,last_attribute_key,last_attribute_value,last_raw_roll,last_target_chance,last_outcome,discovered_at)
      VALUES(?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,CASE WHEN ?='success' THEN datetime('now') ELSE NULL END)
      ON CONFLICT(discovery_id,character_id) DO UPDATE SET
        status=CASE WHEN excluded.status='discovered' THEN 'discovered' ELSE world_exploration_progress.status END,
        attempts_count=world_exploration_progress.attempts_count+1,
        successes_count=world_exploration_progress.successes_count+excluded.successes_count,
        partials_count=world_exploration_progress.partials_count+excluded.partials_count,
        failures_count=world_exploration_progress.failures_count+excluded.failures_count,
        last_method=excluded.last_method,last_attribute_key=excluded.last_attribute_key,last_attribute_value=excluded.last_attribute_value,
        last_raw_roll=excluded.last_raw_roll,last_target_chance=excluded.last_target_chance,last_outcome=excluded.last_outcome,
        discovered_at=COALESCE(world_exploration_progress.discovered_at,excluded.discovered_at),last_attempt_at=datetime('now'),updated_at=datetime('now')`)
      .bind(uid(),discovery.map_id,discovery.region_id,discovery.id,character.user_id,character.id,outcome==='success'?'discovered':'attempted',outcome==='success'?1:0,outcome==='partial'?1:0,outcome==='failed'?1:0,methodKey,attributeKey,attributeValue,rawRoll,chance,outcome,outcome).run();
    await env.DB.prepare(`INSERT INTO world_discovery_records(id,discovery_id,recorded_by,character_name,method,outcome,notes) VALUES(?,?,?,?,?,?,?)`).bind(uid(),discovery.id,user.id,characterName,methodKey,outcome,safeText(d.notes,1000)).run();
    const rewards=[];
    if(outcome==='success'){
      await env.DB.prepare("UPDATE world_discoveries SET status='discovered',discovered_at=datetime('now'),updated_at=datetime('now') WHERE id=?").bind(discovery.id).run();
      const reveals=worldLoreJson(discovery.reveals_json,{});
      for(const ref of (reveals.civilization_ids||[]))await env.DB.prepare("UPDATE world_civilizations SET visibility='public',updated_at=datetime('now') WHERE id=?").bind(ref).run();
      for(const ref of (reveals.settlement_ids||[]))await env.DB.prepare("UPDATE world_settlements SET visibility='public',updated_at=datetime('now') WHERE id=?").bind(ref).run();
      for(const ref of (reveals.network_ids||[]))await env.DB.prepare("UPDATE world_rune_networks SET visibility='public' WHERE id=?").bind(ref).run();
      for(const ref of (reveals.entity_ids||[]))await env.DB.prepare("UPDATE world_entities SET visibility='public',updated_at=datetime('now') WHERE id=?").bind(ref).run();
      const rewardRows=await env.DB.prepare('SELECT * FROM world_rewards WHERE discovery_id=? AND active=1').bind(discovery.id).all();
      for(const reward of rewardRows.results||[])rewards.push(await worldDeliverReward(env,reward,character,character.user_id,{discoveryId:discovery.id}));
    }
    await audit(env,user,'world_discovery',discovery.id,'world_exploration_attempted',{characterId,method:methodKey,rawRoll,targetChance:chance,outcome,attemptId});
    return json({ok:true,attempt_id:attemptId,method:methodKey,attribute_value:attributeValue,raw_roll:rawRoll,target_chance:chance,outcome,discovery_name:outcome==='success'?discovery.title:'',message:outcome==='success'?`Descoberta realizada: ${discovery.title}.`:outcome==='partial'?'Você percebeu algo incomum, mas precisa investigar melhor.':'A tentativa não revelou o segredo.',rewards});
  }

  const worldMarkerMatch=path.match(/^\/api\/world\/markers\/([^/]+)$/);if(worldMarkerMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;await env.DB.prepare('DELETE FROM world_map_markers WHERE id=?').bind(decodeURIComponent(worldMarkerMatch[1])).run();return json({ok:true});}
  if(path==='/api/world/markers'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const mapId=safeText(d.map_id,80),name=safeText(d.name,100);if(!mapId||!name)return fail('Selecione o mapa e informe o ponto.');const id=uid();
    await env.DB.prepare('INSERT INTO world_map_markers(id,map_id,name,category,x,y,description) VALUES(?,?,?,?,?,?,?)').bind(id,mapId,name,safeText(d.category,40)||'poi',clamp(Number(d.x)||0.5,0,1),clamp(Number(d.y)||0.5,0,1),safeText(d.description,1500)).run();return json({ok:true,id},201);
  }

  // PARTE 6 — Mestres compartilhados, reservas de edição e reversão segura.
  if(path==='/api/admin/platform-admins'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const [admins,candidates]=await Promise.all([
      env.DB.prepare(`SELECT pa.id,pa.user_id,pa.access_level,pa.status,pa.created_at,pa.updated_at,pa.granted_by,
        u.username,u.display_name,u.status AS account_status,g.display_name AS granted_by_name
        FROM hv_platform_admins pa JOIN users u ON u.id=pa.user_id LEFT JOIN users g ON g.id=pa.granted_by
        ORDER BY CASE pa.access_level WHEN 'owner' THEN 0 ELSE 1 END,pa.created_at`).all(),
      env.DB.prepare(`SELECT u.id,u.username,u.display_name FROM users u LEFT JOIN hv_platform_admins pa ON pa.user_id=u.id
        WHERE u.status='active' AND pa.user_id IS NULL ORDER BY u.display_name LIMIT 100`).all()
    ]);
    return json({admins:admins.results||[],candidates:candidates.results||[],activeCount:(admins.results||[]).filter(a=>a.status==='active').length,maxActive:3,isOwner:Boolean(user.is_platform_owner)});
  }
  if(path==='/api/admin/platform-admins'&&method==='POST'){
    const authError=requirePlatformOwner(user);if(authError)return authError;
    const d=await bodyJson(request)||{},targetId=safeText(d.user_id,80);
    if(!targetId)return fail('Selecione uma conta para adicionar como Mestre.');
    const target=await env.DB.prepare("SELECT id,status FROM users WHERE id=? AND status='active'").bind(targetId).first();
    if(!target)return fail('A conta selecionada não existe ou está suspensa.',404);
    const lockError=await adminEditLockError(env,user,'user',targetId);if(lockError)return lockError;
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM hv_platform_admins WHERE status='active'").first();
    if(Number(count?.n||0)>=3)return fail('O limite de três Mestres ativos já foi atingido.',409);
    try{
      const id=uid();
      await env.DB.prepare(`INSERT INTO hv_platform_admins(id,user_id,access_level,status,granted_by) VALUES(?,?,'master','active',?)`).bind(id,targetId,user.id).run();
      await audit(env,user,'platform_admin',id,'platform_master_added',{userId:targetId});
      return json({ok:true,id});
    }catch(error){return fail(String(error?.message||'Não foi possível adicionar o Mestre.').includes('Limite')?'O limite de três Mestres ativos foi atingido.':'Esta conta já possui acesso de Mestre ou não pode ser adicionada.',409);}
  }
  const platformAdminMatch=path.match(/^\/api\/admin\/platform-admins\/([^/]+)$/);
  if(platformAdminMatch&&method==='DELETE'){
    const authError=requirePlatformOwner(user);if(authError)return authError;
    const id=decodeURIComponent(platformAdminMatch[1]);
    const target=await env.DB.prepare('SELECT pa.*,u.display_name FROM hv_platform_admins pa JOIN users u ON u.id=pa.user_id WHERE pa.id=?').bind(id).first();
    if(!target)return fail('Acesso de Mestre não encontrado.',404);
    const lockError=await adminEditLockError(env,user,'user',target.user_id);if(lockError)return lockError;
    if(target.access_level==='owner')return fail('O responsável principal não pode ser removido.',403);
    await env.DB.prepare('DELETE FROM hv_platform_admins WHERE id=? AND access_level=\'master\'').bind(id).run();
    await audit(env,user,'platform_admin',id,'platform_master_removed',{userId:target.user_id,displayName:target.display_name});
    return json({ok:true});
  }
  if(platformAdminMatch&&method==='PATCH'){
    const authError=requirePlatformOwner(user);if(authError)return authError;
    const id=decodeURIComponent(platformAdminMatch[1]),d=await bodyJson(request)||{},status=d.status==='suspended'?'suspended':'active';
    const target=await env.DB.prepare('SELECT * FROM hv_platform_admins WHERE id=?').bind(id).first();
    if(!target)return fail('Acesso de Mestre não encontrado.',404);
    const lockError=await adminEditLockError(env,user,'user',target.user_id);if(lockError)return lockError;
    if(target.access_level==='owner'&&status!=='active')return fail('O responsável principal não pode ser suspenso.',403);
    try{await env.DB.prepare("UPDATE hv_platform_admins SET status=?,updated_at=datetime('now') WHERE id=? AND access_level='master'").bind(status,id).run();}
    catch{return fail('Não é possível ativar: o limite de três Mestres ativos foi atingido.',409);}
    await audit(env,user,'platform_admin',id,'platform_master_status_changed',{userId:target.user_id,before:target.status,after:status});
    return json({ok:true});
  }

  if(path==='/api/admin/edit-locks'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    await env.DB.prepare("DELETE FROM hv_admin_edit_locks WHERE expires_at<=datetime('now')").run();
    const rows=await env.DB.prepare(`SELECT l.id,l.target_type,l.target_id,l.holder_user_id,l.expires_at,l.created_at,l.updated_at,
      u.display_name AS holder_name,u.username AS holder_username
      FROM hv_admin_edit_locks l JOIN users u ON u.id=l.holder_user_id WHERE l.expires_at>datetime('now')
      ORDER BY l.target_type,l.target_id`).all();
    return json({locks:rows.results||[]});
  }
  if(path==='/api/admin/edit-locks'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{},targetType=['role','world_map','user'].includes(d.target_type)?d.target_type:'',targetId=safeText(d.target_id,120);
    if(!targetType||!targetId)return fail('Tipo e identificador do registro são obrigatórios.');
    const exists=targetType==='role'?await env.DB.prepare('SELECT id FROM hv_roles WHERE id=?').bind(targetId).first():targetType==='world_map'?await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(targetId).first():await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(targetId).first();
    if(!exists)return fail('O registro selecionado não existe.',404);
    await env.DB.prepare("DELETE FROM hv_admin_edit_locks WHERE expires_at<=datetime('now')").run();
    const id=uid(),token=uid();
    await env.DB.prepare(`INSERT INTO hv_admin_edit_locks(id,target_type,target_id,holder_user_id,lock_token,expires_at)
      VALUES(?,?,?,?,?,datetime('now','+12 minutes'))
      ON CONFLICT(target_type,target_id) DO UPDATE SET
        id=CASE WHEN hv_admin_edit_locks.holder_user_id=excluded.holder_user_id THEN hv_admin_edit_locks.id ELSE excluded.id END,
        holder_user_id=excluded.holder_user_id,lock_token=excluded.lock_token,
        expires_at=excluded.expires_at,updated_at=datetime('now')
      WHERE hv_admin_edit_locks.expires_at<=datetime('now') OR hv_admin_edit_locks.holder_user_id=excluded.holder_user_id`)
      .bind(id,targetType,targetId,user.id,token).run();
    const lock=await env.DB.prepare(`SELECT l.id,l.target_type,l.target_id,l.holder_user_id,l.expires_at,l.created_at,l.updated_at,u.display_name AS holder_name
      FROM hv_admin_edit_locks l JOIN users u ON u.id=l.holder_user_id WHERE l.target_type=? AND l.target_id=?`).bind(targetType,targetId).first();
    if(!lock||lock.holder_user_id!==user.id)return fail(`Registro reservado por ${lock?.holder_name||'outro Mestre'}.`,423);
    await audit(env,user,'admin_lock',id,'admin_edit_lock_acquired',{targetType,targetId,expiresAt:lock.expires_at});
    return json({ok:true,lock});
  }
  const adminLockMatch=path.match(/^\/api\/admin\/edit-locks\/([^/]+)$/);
  if(adminLockMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(adminLockMatch[1]);
    const existing=await env.DB.prepare('SELECT * FROM hv_admin_edit_locks WHERE id=?').bind(id).first();
    if(!existing)return json({ok:true,released:false});
    if(existing.holder_user_id!==user.id&&!user.is_platform_owner)return fail('Somente quem reservou ou o responsável principal pode liberar esta edição.',403);
    await env.DB.prepare('DELETE FROM hv_admin_edit_locks WHERE id=?').bind(id).run();
    await audit(env,user,'admin_lock',id,'admin_edit_lock_released',{targetType:existing.target_type,targetId:existing.target_id});
    return json({ok:true,released:true});
  }

  if(path==='/api/admin/change-sets'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const rows=await env.DB.prepare(`SELECT c.*,u.display_name AS actor,r.display_name AS reverted_by_name
      FROM hv_admin_change_sets c LEFT JOIN users u ON u.id=c.actor_user_id LEFT JOIN users r ON r.id=c.reverted_by
      ORDER BY c.created_at DESC LIMIT 100`).all();
    return json({changes:rows.results||[]});
  }
  const revertChangeMatch=path.match(/^\/api\/admin\/change-sets\/([^/]+)\/revert$/);
  if(revertChangeMatch&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(revertChangeMatch[1]);
    const change=await env.DB.prepare("SELECT * FROM hv_admin_change_sets WHERE id=? AND status='applied' AND reversible=1").bind(id).first();
    if(!change)return fail('Esta alteração não existe, já foi revertida ou não permite reversão automática.',409);
    const lockError=await adminEditLockError(env,user,change.target_type,change.target_id);if(lockError)return lockError;
    const ownedLockError=await adminEditLockOwnedError(env,user,change.target_type,change.target_id);if(ownedLockError)return ownedLockError;
    let before,after;try{before=JSON.parse(change.before_json);after=JSON.parse(change.after_json);}catch{return fail('Snapshots de reversão inválidos.',409);}
    const statements=[];
    if(change.action==='world_map_updated'&&change.target_type==='world_map'){
      const current=await env.DB.prepare('SELECT name,description,style,image_url,region_data_json FROM world_maps WHERE id=?').bind(change.target_id).first();
      const fields=['name','description','style','image_url','region_data_json'];
      const currentSnapshot=Object.fromEntries(fields.map(k=>[k,current?.[k]]));
      if(!current||stableAdminJson(currentSnapshot)!==stableAdminJson(after)){
        await env.DB.prepare("UPDATE hv_admin_change_sets SET status='conflict' WHERE id=? AND status='applied'").bind(id).run();
        await audit(env,user,'admin_change_set',id,'admin_change_revert_conflict',{targetType:change.target_type,targetId:change.target_id});
        return fail('Os metadados do mapa mudaram depois desta edição. A reversão foi bloqueada para preservar alterações mais recentes.',409);
      }
      statements.push(env.DB.prepare(`UPDATE world_maps SET name=?,description=?,style=?,image_url=?,region_data_json=?,updated_at=datetime('now') WHERE id=?`)
        .bind(before.name,before.description,before.style,before.image_url,before.region_data_json,change.target_id));
    } else if(change.action==='role_updated'&&change.target_type==='role'){
      const current=await env.DB.prepare('SELECT * FROM hv_roles WHERE id=?').bind(change.target_id).first();
      const fields=['name','description','category','mode_scope','organization_key','hierarchy_order','display_section','is_functional','daily_salary','stack_salary','active'];
      const currentSnapshot=Object.fromEntries(fields.map(k=>[k,current?.[k]]));
      if(!current||stableAdminJson(currentSnapshot)!==stableAdminJson(after)){await env.DB.prepare("UPDATE hv_admin_change_sets SET status='conflict' WHERE id=? AND status='applied'").bind(id).run();await audit(env,user,'admin_change_set',id,'admin_change_revert_conflict',{targetType:change.target_type,targetId:change.target_id});return fail('O cargo mudou depois desta alteração. A reversão foi bloqueada para não sobrescrever trabalho mais recente.',409);}
      statements.push(env.DB.prepare(`UPDATE hv_roles SET name=?,description=?,category=?,mode_scope=?,organization_key=?,hierarchy_order=?,display_section=?,is_functional=?,daily_salary=?,stack_salary=?,active=?,updated_at=datetime('now') WHERE id=?`)
        .bind(before.name,before.description,before.category,before.mode_scope,before.organization_key,before.hierarchy_order,before.display_section,before.is_functional,before.daily_salary,before.stack_salary,before.active,change.target_id));
    } else if(change.action==='role_permissions_updated'&&change.target_type==='role'){
      const currentRows=await env.DB.prepare('SELECT module,action,mode_scope FROM hv_role_permissions WHERE role_id=? ORDER BY module,action,mode_scope').bind(change.target_id).all();
      const normalized=(currentRows.results||[]).map(x=>({module:x.module,action:x.action,mode_scope:x.mode_scope}));
      const sortedAfter=sortAdminPermissions(after||[]);
      if(stableAdminJson(normalized)!==stableAdminJson(sortedAfter)){await env.DB.prepare("UPDATE hv_admin_change_sets SET status='conflict' WHERE id=? AND status='applied'").bind(id).run();await audit(env,user,'admin_change_set',id,'admin_change_revert_conflict',{targetType:change.target_type,targetId:change.target_id});return fail('As permissões mudaram depois desta alteração. A reversão foi bloqueada para preservar a edição mais recente.',409);}
      statements.push(env.DB.prepare('DELETE FROM hv_role_permissions WHERE role_id=?').bind(change.target_id));
      for(const p of before||[])statements.push(env.DB.prepare('INSERT INTO hv_role_permissions(id,role_id,module,action,mode_scope) VALUES(?,?,?,?,?)').bind(uid(),change.target_id,p.module,p.action,p.mode_scope));
    } else return fail('Este tipo de alteração ainda não possui reversão automática segura.',409);
    statements.push(env.DB.prepare("UPDATE hv_admin_change_sets SET status='reverted',reverted_by=?,reverted_at=datetime('now') WHERE id=? AND status='applied'").bind(user.id,id));
    statements.push(env.DB.prepare(`INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json) VALUES(?,?,?,?,?,?)`)
      .bind(uid(),user.id,change.target_type,change.target_id,'admin_change_reverted',JSON.stringify({changeSetId:id,originalAction:change.action})));
    await env.DB.batch(statements);
    const check=await env.DB.prepare('SELECT status FROM hv_admin_change_sets WHERE id=?').bind(id).first();
    if(check?.status!=='reverted')return fail('A reversão não foi confirmada pelo banco.',409);
    return json({ok:true,reverted:id});
  }

  // CARGOS — cadastro central e vínculos pertencentes à conta do usuário.
  if(path==='/api/my-roles'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;
    const mode=url.searchParams.get('mode')==='scene'?'scene':'card';
    return json({roles:await getAccountRoles(env,user.id,mode)});
  }
  if(path==='/api/admin/roles'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const [roles,assignments,players,permissions]=await Promise.all([
      env.DB.prepare('SELECT * FROM hv_roles ORDER BY category,hierarchy_order,name').all(),
      env.DB.prepare(`SELECT ur.*,u.display_name,u.username,r.name AS role_name,r.category,r.mode_scope AS role_mode_scope
        FROM hv_user_roles ur JOIN users u ON u.id=ur.user_id JOIN hv_roles r ON r.id=ur.role_id
        ORDER BY r.hierarchy_order,u.display_name`).all(),
      env.DB.prepare("SELECT id,username,display_name FROM users WHERE status='active' ORDER BY display_name").all(),
      env.DB.prepare('SELECT * FROM hv_role_permissions ORDER BY module,action').all()
    ]);
    return json({roles:roles.results||[],assignments:assignments.results||[],players:players.results||[],permissions:permissions.results||[]});
  }
  if(path==='/api/admin/roles'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const id=safeText(d.id,80)||uid(),name=safeText(d.name,80),category=['administrative','hierarchical','functional'].includes(d.category)?d.category:'functional';
    const existingRole=await env.DB.prepare('SELECT id FROM hv_roles WHERE id=?').bind(id).first();
    if(existingRole){const lockError=await adminEditLockError(env,user,'role',id);if(lockError)return lockError;}
    const modeScope=['scene','card','both'].includes(d.mode_scope)?d.mode_scope:'both';
    if(!name)return fail('Informe o nome do cargo.');
    if(category==='administrative')return fail('Cargos administrativos da plataforma não podem ser criados aqui. O Mestre é definido pela conta.');
    const duplicateName=await env.DB.prepare('SELECT id FROM hv_roles WHERE name=? COLLATE NOCASE AND id<>? LIMIT 1').bind(name,id).first();if(duplicateName)return fail('Já existe um cargo com esse nome. Edite ou reutilize o cargo existente.');
    await env.DB.prepare(`INSERT INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional,daily_salary,stack_salary,active)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,category=excluded.category,mode_scope=excluded.mode_scope,organization_key=excluded.organization_key,hierarchy_order=excluded.hierarchy_order,display_section=excluded.display_section,is_functional=excluded.is_functional,daily_salary=excluded.daily_salary,stack_salary=excluded.stack_salary,active=1,updated_at=datetime('now')`)
      .bind(id,name,safeText(d.description,1000),category,modeScope,safeText(d.organization_key,80)||'shared',clamp(asInt(d.hierarchy_order,999),0,9999),safeText(d.display_section,80)||'Membros',category==='functional'?1:0,category==='hierarchical'?clamp(asInt(d.daily_salary),0,2147483647):0,category==='hierarchical'&&d.stack_salary?1:0).run();
    await audit(env,user,'role',id,'role_saved',{name,category,modeScope});return json({ok:true,id});
  }
  const roleHistoryMatch=path.match(/^\/api\/admin\/roles\/([^/]+)\/history$/);
  if(roleHistoryMatch&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(roleHistoryMatch[1]);
    const rows=await env.DB.prepare(`SELECT a.id,a.target_type,a.target_id,a.action,a.details_json,a.created_at,u.display_name AS actor
      FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id
      WHERE (a.target_type='role' AND a.target_id=?) OR (a.target_type='user_role' AND json_extract(a.details_json,'$.roleId')=?)
      ORDER BY a.created_at DESC LIMIT 100`).bind(id,id).all();return json({history:rows.results||[]});
  }
  const roleEditMatch=path.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if(roleEditMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(roleEditMatch[1]),d=await bodyJson(request)||{};
    const lockError=await adminEditLockError(env,user,'role',id);if(lockError)return lockError;
    const old=await env.DB.prepare('SELECT * FROM hv_roles WHERE id=?').bind(id).first();if(!old)return fail('Cargo não encontrado.',404);
    const name=safeText(d.name,80)||old.name,category=['hierarchical','functional'].includes(d.category)?d.category:old.category;
    const modeScope=['scene','card','both'].includes(d.mode_scope)?d.mode_scope:old.mode_scope;
    const duplicate=await env.DB.prepare('SELECT id FROM hv_roles WHERE name=? COLLATE NOCASE AND id<>?').bind(name,id).first();if(duplicate)return fail('Já existe outro cargo com esse nome.');
    const values={
      name,description:safeText(d.description,1000),category,mode_scope:modeScope,
      organization_key:safeText(d.organization_key,80)||'shared',
      hierarchy_order:clamp(asInt(d.hierarchy_order,old.hierarchy_order),0,9999),
      display_section:safeText(d.display_section,80)||'Membros',is_functional:category==='functional'?1:0,
      daily_salary:category==='hierarchical'?clamp(asInt(d.daily_salary),0,2147483647):0,
      stack_salary:category==='hierarchical'&&d.stack_salary?1:0,active:d.active===false?0:1
    };
    const fields=['name','description','category','mode_scope','organization_key','hierarchy_order','display_section','is_functional','daily_salary','stack_salary','active'];
    const beforeSnapshot=Object.fromEntries(fields.map(k=>[k,old[k]])),afterSnapshot=Object.fromEntries(fields.map(k=>[k,values[k]]));
    const changeId=uid(),auditId=uid();
    // Cargo, auditoria e snapshot são confirmados numa única transação D1.
    await env.DB.batch([
      env.DB.prepare(`UPDATE hv_roles SET name=?,description=?,category=?,mode_scope=?,organization_key=?,hierarchy_order=?,display_section=?,is_functional=?,daily_salary=?,stack_salary=?,active=?,updated_at=datetime('now') WHERE id=?`)
        .bind(values.name,values.description,values.category,values.mode_scope,values.organization_key,values.hierarchy_order,values.display_section,values.is_functional,values.daily_salary,values.stack_salary,values.active,id),
      env.DB.prepare(`INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json) VALUES(?,?,'role',?,'role_updated',?)`)
        .bind(auditId,user.id,id,JSON.stringify({before:beforeSnapshot,after:afterSnapshot})),
      env.DB.prepare(`INSERT INTO hv_admin_change_sets(id,actor_user_id,target_type,target_id,action,before_json,after_json,reversible,status) VALUES(?,?,'role',?,'role_updated',?,?,1,'applied')`)
        .bind(changeId,user.id,id,JSON.stringify(beforeSnapshot),JSON.stringify(afterSnapshot))
    ]);
    return json({ok:true,changeSetId:changeId});
  }

  const rolePermissionMatch=path.match(/^\/api\/admin\/roles\/([^/]+)\/permissions$/);
  if(rolePermissionMatch&&method==='PUT'){
    const authError=requireRole(user,'master');if(authError)return authError;const roleId=decodeURIComponent(rolePermissionMatch[1]),d=await bodyJson(request)||{};
    const lockError=await adminEditLockError(env,user,'role',roleId);if(lockError)return lockError;
    const role=await env.DB.prepare('SELECT id FROM hv_roles WHERE id=?').bind(roleId).first();if(!role)return fail('Cargo não encontrado.',404);
    const permissions=Array.isArray(d.permissions)?d.permissions:[];
    const beforeRows=await env.DB.prepare('SELECT module,action,mode_scope FROM hv_role_permissions WHERE role_id=? ORDER BY module,action,mode_scope').bind(roleId).all();
    const beforePermissions=(beforeRows.results||[]).map(p=>({module:p.module,action:p.action,mode_scope:p.mode_scope}));
    const permissionMap=new Map();
    for(const item of permissions){const module=safeText(item.module,60),action=safeText(item.action,60),scope=['scene','card','both'].includes(item.mode_scope)?item.mode_scope:'both';if(module&&action)permissionMap.set(`${module}\u0000${action}\u0000${scope}`,{module,action,mode_scope:scope});}
    const normalizedPermissions=sortAdminPermissions([...permissionMap.values()]);
    const changeId=uid(),auditId=uid();
    const statements=[env.DB.prepare('DELETE FROM hv_role_permissions WHERE role_id=?').bind(roleId)];
    for(const item of normalizedPermissions)statements.push(env.DB.prepare('INSERT INTO hv_role_permissions(id,role_id,module,action,mode_scope) VALUES(?,?,?,?,?)').bind(uid(),roleId,item.module,item.action,item.mode_scope));
    statements.push(env.DB.prepare(`INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json) VALUES(?,?,'role',?,'role_permissions_updated',?)`).bind(auditId,user.id,roleId,JSON.stringify({count:normalizedPermissions.length})));
    statements.push(env.DB.prepare(`INSERT INTO hv_admin_change_sets(id,actor_user_id,target_type,target_id,action,before_json,after_json,reversible,status) VALUES(?,?,'role',?,'role_permissions_updated',?,?,1,'applied')`).bind(changeId,user.id,roleId,JSON.stringify(beforePermissions),JSON.stringify(normalizedPermissions)));
    await env.DB.batch(statements);return json({ok:true,changeSetId:changeId});
  }
  const roleDeleteMatch=path.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if(roleDeleteMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(roleDeleteMatch[1]);
    const lockError=await adminEditLockError(env,user,'role',id);if(lockError)return lockError;
    const row=await env.DB.prepare('SELECT id,name FROM hv_roles WHERE id=?').bind(id).first();if(!row)return fail('Cargo não encontrado.',404);
    const assigned=await env.DB.prepare('SELECT COUNT(*) AS n FROM hv_user_roles WHERE role_id=?').bind(id).first();if(Number(assigned?.n||0)>0)return fail('Esse cargo ainda está vinculado a contas. Remova os vínculos antes de excluir.',409);
    await env.DB.prepare('DELETE FROM hv_roles WHERE id=?').bind(id).run();await audit(env,user,'role',id,'role_deleted',{name:row.name});return json({ok:true});
  }
  if(path==='/api/admin/role-assignments'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),roleId=safeText(d.role_id,80);
    const mode=['scene','card','shared'].includes(d.mode)?d.mode:'shared',org=safeText(d.organization_key,80)||'shared';
    const [target,role]=await Promise.all([env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(userId).first(),env.DB.prepare('SELECT * FROM hv_roles WHERE id=? AND active=1').bind(roleId).first()]);
    if(!target||!role)return fail('Conta ou cargo não encontrado.',404);
    const userLockError=await adminEditLockError(env,user,'user',userId);if(userLockError)return userLockError;
    const roleLockError=await adminEditLockError(env,user,'role',roleId);if(roleLockError)return roleLockError;
    if(role.mode_scope!=='both'&&(mode==='shared'||role.mode_scope!==mode))return fail('Esse cargo não está disponível nessa modalidade.');
    const id=uid();await env.DB.prepare('INSERT OR IGNORE INTO hv_user_roles(id,user_id,role_id,mode,organization_key,granted_by) VALUES(?,?,?,?,?,?)').bind(id,userId,roleId,mode,org,user.id).run();
    // Mantém a tabela antiga apenas como compatibilidade durante a transição; ela não é a fonte de permissões nem de remuneração.
    if(role.daily_salary>0&&role.mode_scope!=='scene')await env.DB.prepare('INSERT OR IGNORE INTO harex_user_pay_roles(id,user_id,role_id,granted_by) VALUES(?,?,?,?)').bind(id,userId,roleId,user.id).run();
    await audit(env,user,'user_role',id,'role_assigned',{userId,roleId,mode,organization:org});return json({ok:true});
  }
  const accountRoleDelete=path.match(/^\/api\/admin\/role-assignments\/([^/]+)$/);
  if(accountRoleDelete&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(accountRoleDelete[1]);
    const row=await env.DB.prepare('SELECT user_id,role_id FROM hv_user_roles WHERE id=?').bind(id).first();if(!row)return fail('Vínculo não encontrado.',404);
    const userLockError=await adminEditLockError(env,user,'user',row.user_id);if(userLockError)return userLockError;
    const roleLockError=await adminEditLockError(env,user,'role',row.role_id);if(roleLockError)return roleLockError;
    await env.DB.batch([env.DB.prepare('DELETE FROM hv_user_roles WHERE id=?').bind(id),env.DB.prepare('DELETE FROM harex_user_pay_roles WHERE user_id=? AND role_id=?').bind(row.user_id,row.role_id)]);
    await audit(env,user,'user_role',id,'role_unassigned',{userId:row.user_id,roleId:row.role_id});return json({ok:true});
  }

  // HAREX BANK — daily Card payroll, immutable closing list and personal statements.
  if(path==='/api/harex/payroll'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const roles=await env.DB.prepare("SELECT id,name,display_section AS section_name,hierarchy_order,daily_salary,stack_salary,active FROM hv_roles WHERE active=1 AND category='hierarchical' AND mode_scope IN ('card','both') ORDER BY hierarchy_order,name").all();
    const assignments=await env.DB.prepare(`SELECT ur.id,ur.user_id,ur.role_id,u.display_name,u.username,r.name AS role_name,r.display_section AS section_name,r.daily_salary,r.stack_salary,r.hierarchy_order
      FROM hv_user_roles ur JOIN users u ON u.id=ur.user_id JOIN hv_roles r ON r.id=ur.role_id
      WHERE ur.mode IN ('card','shared') AND r.category='hierarchical' AND r.mode_scope IN ('card','both') ORDER BY r.hierarchy_order,u.display_name`).all();
    const players=await env.DB.prepare("SELECT id,username,display_name FROM users WHERE status='active' ORDER BY display_name").all();
    const closing=await env.DB.prepare("SELECT * FROM harex_bank_closings WHERE mode='card' ORDER BY closed_at DESC LIMIT 1").first();
    return json({roles:roles.results||[],assignments:assignments.results||[],players:players.results||[],closing:closing||null});
  }
  if(path==='/api/harex/payroll/roles'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const requestedId=safeText(d.id,80)||uid(),name=safeText(d.name,80),section=safeText(d.section_name,80)||'Membros';
    if(!name)return fail('Informe o nome do cargo.');
    const existingRole=await env.DB.prepare('SELECT id,category FROM hv_roles WHERE id=? OR name=? COLLATE NOCASE ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END LIMIT 1').bind(requestedId,name,requestedId).first();
    if(existingRole?.category==='functional')return fail('Cargos funcionais não devem ser cadastrados pela folha salarial. Use Cargos e permissões.');
    if(existingRole){const lockError=await adminEditLockError(env,user,'role',existingRole.id);if(lockError)return lockError;}
    const id=existingRole?.id||requestedId;
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional,daily_salary,stack_salary,active) VALUES(?,?,'Cargo remunerado do HAREX BANK.','hierarchical','card','card',?,?,0,?,?,1)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name,hierarchy_order=excluded.hierarchy_order,display_section=excluded.display_section,daily_salary=excluded.daily_salary,stack_salary=excluded.stack_salary,active=1,updated_at=datetime('now')`)
        .bind(id,name,clamp(asInt(d.hierarchy_order,999),0,9999),section,clamp(asInt(d.daily_salary),0,2147483647),d.stack_salary?1:0),
      env.DB.prepare(`INSERT INTO harex_pay_roles(id,name,section_name,hierarchy_order,daily_salary,stack_salary,active) VALUES(?,?,?,?,?,?,1)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name,section_name=excluded.section_name,hierarchy_order=excluded.hierarchy_order,daily_salary=excluded.daily_salary,stack_salary=excluded.stack_salary,active=1,updated_at=datetime('now')`)
        .bind(id,name,section,clamp(asInt(d.hierarchy_order,999),0,9999),clamp(asInt(d.daily_salary),0,2147483647),d.stack_salary?1:0)
    ]);
    await audit(env,user,'harex_pay_role',id,'pay_role_saved',{name,section,dailySalary:asInt(d.daily_salary)});return json({ok:true,id});
  }
  if(path==='/api/harex/payroll/assignments'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),roleId=safeText(d.role_id,80);
    const [target,role]=await Promise.all([env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(userId).first(),env.DB.prepare('SELECT * FROM hv_roles WHERE id=? AND active=1').bind(roleId).first()]);
    if(!target||!role)return fail('Conta ou cargo não encontrado.',404);
    const userLockError=await adminEditLockError(env,user,'user',userId);if(userLockError)return userLockError;
    const roleLockError=await adminEditLockError(env,user,'role',roleId);if(roleLockError)return roleLockError;
    if(role.category!=='hierarchical')return fail('A folha salarial aceita somente cargos hierárquicos. Atribua cargos funcionais em Cargos e permissões.');if(!['card','both'].includes(role.mode_scope))return fail('Esse cargo não pode ser vinculado ao HAREX BANK Card.',400);
    const id=uid();await env.DB.prepare("INSERT OR IGNORE INTO hv_user_roles(id,user_id,role_id,mode,organization_key,granted_by) VALUES(?,?,?,'card','card',?)").bind(id,userId,roleId,user.id).run();
    await env.DB.prepare('INSERT OR IGNORE INTO harex_user_pay_roles(id,user_id,role_id,granted_by) VALUES(?,?,?,?)').bind(id,userId,roleId,user.id).run();return json({ok:true});
  }
  const payRoleDelete=path.match(/^\/api\/harex\/payroll\/assignments\/([^/]+)$/);
  if(payRoleDelete&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(payRoleDelete[1]);const row=await env.DB.prepare('SELECT user_id,role_id FROM hv_user_roles WHERE id=?').bind(id).first();if(row){const userLockError=await adminEditLockError(env,user,'user',row.user_id);if(userLockError)return userLockError;const roleLockError=await adminEditLockError(env,user,'role',row.role_id);if(roleLockError)return roleLockError;await env.DB.batch([env.DB.prepare('DELETE FROM hv_user_roles WHERE id=?').bind(id),env.DB.prepare('DELETE FROM harex_user_pay_roles WHERE user_id=? AND role_id=?').bind(row.user_id,row.role_id)]);}else await env.DB.prepare('DELETE FROM harex_user_pay_roles WHERE id=?').bind(id).run();return json({ok:true});
  }
  if(path==='/api/harex/whatsapp-list'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const closing=await env.DB.prepare("SELECT * FROM harex_bank_closings WHERE mode='card' ORDER BY closed_at DESC LIMIT 1").first();
    if(!closing)return json({closing:null,rows:[]});
    const rows=await env.DB.prepare('SELECT * FROM harex_bank_closing_rows WHERE closing_id=? ORDER BY hierarchy_order,display_name').bind(closing.id).all();
    return json({closing,rows:rows.results||[]});
  }
  if(path==='/api/harex/statement'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;const mode=url.searchParams.get('mode')==='scene'?'scene':'card';
    const targetId=user.role==='master'&&url.searchParams.get('user_id')?safeText(url.searchParams.get('user_id'),80):user.id;
    if(targetId!==user.id&&user.role!=='master')return fail('Sem permissão.',403);
    const period=['daily','weekly','monthly'].includes(url.searchParams.get('period'))?url.searchParams.get('period'):'daily';
    const now=new Date();let start,end;
    if(period==='daily'){
      const local=new Date(now.getTime()-3*3600000);const before20=local.getUTCHours()<20;
      start=saoPauloBoundaryUtc(before20?-1:0,20,now);end=saoPauloBoundaryUtc(before20?0:1,20,now);
    }else{end=now;start=new Date(now.getTime()-(period==='weekly'?7:30)*86400000);}
    const from=sqlUtc(start),to=sqlUtc(end);
    const target=await env.DB.prepare('SELECT id,username,display_name FROM users WHERE id=?').bind(targetId).first();if(!target)return fail('Jogador não encontrado.',404);
    const walletTable=mode==='scene'?'scene_wallets':'card_wallets';
    const wallet=await env.DB.prepare(`SELECT balance,updated_at FROM ${walletTable} WHERE user_id=?`).bind(targetId).first();
    const tx=await env.DB.prepare(`SELECT * FROM (
      SELECT wt.delta,wt.balance_after,wt.reason,wt.created_at,actor.display_name AS created_by_name,'wallet' AS source
      FROM wallet_transactions wt LEFT JOIN users actor ON actor.id=wt.created_by WHERE wt.user_id=? AND wt.mode=?
      UNION ALL
      SELECT hl.amount AS delta,hl.balance_after,hl.description AS reason,hl.created_at,actor.display_name AS created_by_name,'credit' AS source
      FROM harex_ledger hl LEFT JOIN users actor ON actor.id=hl.created_by WHERE hl.user_id=? AND hl.mode=?
    ) ORDER BY created_at DESC LIMIT 2000`).bind(targetId,mode,targetId,mode).all();
    const all=tx.results||[];const transactions=all.filter(t=>t.created_at>=from&&t.created_at<to);
    const prior=all.find(t=>t.created_at<from);const sumAfter=all.filter(t=>t.created_at>=from).reduce((n,t)=>n+Number(t.delta||0),0);
    const currentBalance=Number(wallet?.balance||0);const openingBalance=prior?Number(prior.balance_after):currentBalance-sumAfter;
    const closingBalance=openingBalance+transactions.reduce((n,t)=>n+Number(t.delta||0),0);
    const latest=await env.DB.prepare('SELECT closed_at FROM harex_bank_closings WHERE mode=? ORDER BY closed_at DESC LIMIT 1').bind(mode).first();
    return json({mode,period,from,to,user:target,balance:currentBalance,openingBalance,closingBalance,transactions,lastBankUpdate:latest?.closed_at||wallet?.updated_at||null});
  }

  // HAREX BANK — independent Cena/Card accounts and Master-controlled credit policy.
  if(path==='/api/harex'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;const mode=url.searchParams.get('mode')==='card'?'card':'scene';const admin=user.role==='master';const requestedTarget=safeText(url.searchParams.get('user_id'),80);const targetId=admin&&requestedTarget?requestedTarget:user.id;if(targetId!==user.id&&!admin)return fail('Sem permissão.',403);
    const banks=await env.DB.prepare(`SELECT b.*,m.joined_at,CASE WHEN m.user_id IS NULL THEN 0 ELSE 1 END AS selected FROM harex_banks b LEFT JOIN harex_bank_memberships m ON m.bank_id=b.id AND m.user_id=? AND m.mode=? WHERE b.active=1 ORDER BY b.region,b.name`).bind(targetId,mode).all();
    const criteria=await env.DB.prepare('SELECT * FROM harex_credit_criteria ORDER BY name').all();
    const profile=await env.DB.prepare('SELECT * FROM harex_credit_profiles WHERE user_id=? AND mode=?').bind(targetId,mode).first();
    const factors=await env.DB.prepare('SELECT f.*,c.name AS criterion_name,c.description AS criterion_description FROM harex_credit_factors f JOIN harex_credit_criteria c ON c.id=f.criterion_id WHERE f.user_id=? AND f.mode=? ORDER BY c.name').bind(targetId,mode).all();
    const loans=await env.DB.prepare('SELECT l.*,b.name AS bank_name FROM harex_loans l JOIN harex_banks b ON b.id=l.bank_id WHERE l.user_id=? AND l.mode=? ORDER BY l.created_at DESC').bind(targetId,mode).all();const schedules=await env.DB.prepare('SELECT i.* FROM harex_loan_installments i JOIN harex_loans l ON l.id=i.loan_id WHERE l.user_id=? AND l.mode=? ORDER BY i.loan_id,i.installment_number').bind(targetId,mode).all();const ledger=await env.DB.prepare('SELECT * FROM harex_ledger WHERE user_id=? AND mode=? ORDER BY created_at DESC LIMIT 100').bind(targetId,mode).all();const loanRows=(loans.results||[]).map(l=>({...l,schedule:(schedules.results||[]).filter(i=>i.loan_id===l.id)}));
    const walletTable=mode==='scene'?'scene_wallets':'card_wallets';const wallet=await env.DB.prepare(`SELECT balance FROM ${walletTable} WHERE user_id=?`).bind(targetId).first();const debtRow=await env.DB.prepare(`SELECT COALESCE(SUM(outstanding),0) AS debt FROM harex_loans WHERE user_id=? AND mode=? AND status IN ('active','defaulted')`).bind(targetId,mode).first();const netWealth=Math.max(0,Number(wallet?.balance||0)-Number(debtRow?.debt||0));const wealthPoints=Math.floor(netWealth/100000);const wealthWeight=Number((criteria.results||[]).find(c=>c.id==='wealth')?.weight||1);const score=(factors.results||[]).filter(x=>x.criterion_id!=='wealth').reduce((n,x)=>n+Number(x.points||0)*Number((criteria.results||[]).find(c=>c.id===x.criterion_id)?.weight||1),0)+wealthPoints*wealthWeight+Number(profile?.manual_adjustment||0);const visibleFactors=[...(factors.results||[]).filter(x=>x.criterion_id!=='wealth'),{criterion_id:'wealth',criterion_name:'Patrimônio líquido',points:wealthPoints,reason:`${Number(wallet?.balance||0)} CR em saldo − ${Number(debtRow?.debt||0)} CR em dívidas = ${netWealth} CR; 100.000 CR por ponto.`}];
    let allPlayers=[];if(admin){const r=await env.DB.prepare('SELECT id,username,display_name FROM users WHERE status=\'active\' ORDER BY display_name').all();allPlayers=r.results||[];}
    return json({mode,targetId,banks:banks.results||[],criteria:criteria.results||[],profile:profile||{},factors:visibleFactors,loans:loanRows,ledger:ledger.results||[],score,balance:Number(wallet?.balance||0),debt:Number(debtRow?.debt||0),wealthPoints,players:allPlayers,admin});
  }
  if(path==='/api/harex/banks'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const name=safeText(d.name,100),region=safeText(d.region,120);if(!name||!region)return fail('Informe nome e região do banco.');const id=uid();
    await env.DB.prepare('INSERT INTO harex_banks(id,name,region,description,annual_interest,monthly_fee,service_fee,reputation,created_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,name,region,safeText(d.description,1500),clamp(Number(d.annual_interest)||0,0,500),clamp(asInt(d.monthly_fee),0,100000000),clamp(asInt(d.service_fee),0,100000000),clamp(asInt(d.reputation,50),0,100),user.id).run();await audit(env,user,'harex_bank',id,'harex_bank_created',{name,region});return json({ok:true,id},201);
  }
  const harexBankMatch=path.match(/^\/api\/harex\/banks\/([^/]+)$/);if(harexBankMatch&&method==='PATCH'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(harexBankMatch[1]);const d=await bodyJson(request)||{};const name=safeText(d.name,100),region=safeText(d.region,120);if(!name||!region)return fail('Informe nome e região.');await env.DB.prepare('UPDATE harex_banks SET name=?,region=?,description=?,annual_interest=?,monthly_fee=?,service_fee=?,reputation=?,active=? WHERE id=?').bind(name,region,safeText(d.description,1500),clamp(Number(d.annual_interest)||0,0,500),clamp(asInt(d.monthly_fee),0,100000000),clamp(asInt(d.service_fee),0,100000000),clamp(asInt(d.reputation,50),0,100),d.active===false?0:1,id).run();await audit(env,user,'harex_bank',id,'harex_bank_updated',{name,region});return json({ok:true});}
  if(path==='/api/harex/membership'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{};const mode=d.mode==='card'?'card':'scene',bankId=safeText(d.bank_id,80);if(!await env.DB.prepare('SELECT id FROM harex_banks WHERE id=? AND active=1').bind(bankId).first())return fail('Banco indisponível.',404);
    await env.DB.prepare('INSERT INTO harex_bank_memberships(user_id,mode,bank_id) VALUES(?,?,?) ON CONFLICT(user_id,mode) DO UPDATE SET bank_id=excluded.bank_id,joined_at=datetime(\'now\')').bind(user.id,mode,bankId).run();return json({ok:true});
  }
  if(path==='/api/harex/criteria'&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const id=safeText(d.id,80),name=safeText(d.name,100);if(!id||!name)return fail('Critério inválido.');await env.DB.prepare('UPDATE harex_credit_criteria SET name=?,description=?,weight=?,enabled=? WHERE id=?').bind(name,safeText(d.description,500),clamp(asInt(d.weight,1),-1000,1000),d.enabled===false?0:1,id).run();return json({ok:true});
  }
  if(path==='/api/harex/factors'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),mode=d.mode==='card'?'card':'scene',criterionId=safeText(d.criterion_id,80);if(!await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first()||!await env.DB.prepare('SELECT id FROM harex_credit_criteria WHERE id=?').bind(criterionId).first())return fail('Jogador ou critério não encontrado.',404);const id=uid();
    await env.DB.prepare(`INSERT INTO harex_credit_factors(id,user_id,mode,criterion_id,points,reason) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,mode,criterion_id) DO UPDATE SET points=excluded.points,reason=excluded.reason,updated_at=datetime('now')`).bind(id,userId,mode,criterionId,clamp(asInt(d.points),-100000,100000),safeText(d.reason,500)).run();await audit(env,user,'harex_credit',userId,'credit_factor_adjusted',{mode,criterionId,points:asInt(d.points),reason:safeText(d.reason,500)});return json({ok:true});
  }
  if(path==='/api/harex/approval'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),mode=d.mode==='card'?'card':'scene';const manualLimit=d.manual_limit===''||d.manual_limit==null?null:clamp(asInt(d.manual_limit),0,2147483647);await env.DB.prepare(`INSERT INTO harex_credit_profiles(user_id,mode,manual_adjustment,manual_limit,approved) VALUES(?,?,?,?,?) ON CONFLICT(user_id,mode) DO UPDATE SET manual_adjustment=excluded.manual_adjustment,manual_limit=excluded.manual_limit,approved=excluded.approved,updated_at=datetime('now')`).bind(userId,mode,clamp(asInt(d.manual_adjustment),-100000,100000),manualLimit,d.approved?1:0).run();await audit(env,user,'harex_credit',userId,'credit_profile_updated',{mode,manualAdjustment:asInt(d.manual_adjustment),manualLimit,approved:!!d.approved});return json({ok:true});
  }
  if(path==='/api/harex/loans'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{};const mode=d.mode==='card'?'card':'scene',bankId=safeText(d.bank_id,80),principal=clamp(asInt(d.principal),1,2147483647),installments=clamp(asInt(d.installments,1),1,120);const profile=await env.DB.prepare('SELECT * FROM harex_credit_profiles WHERE user_id=? AND mode=?').bind(user.id,mode).first();const factors=await env.DB.prepare('SELECT COALESCE(SUM(points),0) AS points FROM harex_credit_factors WHERE user_id=? AND mode=?').bind(user.id,mode).first();const factorRows=await env.DB.prepare("SELECT f.points,c.weight FROM harex_credit_factors f JOIN harex_credit_criteria c ON c.id=f.criterion_id WHERE f.user_id=? AND f.mode=? AND f.criterion_id<>'wealth'").bind(user.id,mode).all();await getOrCreateWallets(env,user.id);const walletTable=mode==='scene'?'scene_wallets':'card_wallets';const walletRow=await env.DB.prepare(`SELECT balance FROM ${walletTable} WHERE user_id=?`).bind(user.id).first();const debtRow=await env.DB.prepare(`SELECT COALESCE(SUM(outstanding),0) AS debt FROM harex_loans WHERE user_id=? AND mode=? AND status IN ('active','defaulted')`).bind(user.id,mode).first();const wealthPoints=Math.floor(Math.max(0,Number(walletRow?.balance||0)-Number(debtRow?.debt||0))/100000);const wealthWeight=Number((await env.DB.prepare('SELECT weight FROM harex_credit_criteria WHERE id=\'wealth\'').first())?.weight||1);const score=(factorRows.results||[]).reduce((n,x)=>n+Number(x.points||0)*Number(x.weight||1),0)+wealthPoints*wealthWeight+Number(profile?.manual_adjustment||0);const bank=await env.DB.prepare('SELECT * FROM harex_banks WHERE id=? AND active=1').bind(bankId).first();if(!bank)return fail('Banco indisponível.',404);const membership=await env.DB.prepare('SELECT bank_id FROM harex_bank_memberships WHERE user_id=? AND mode=? AND bank_id=?').bind(user.id,mode,bankId).first();if(!membership)return fail('Escolha primeiro este banco como sua instituição nesta modalidade.',409);const max=profile?.manual_limit==null?Math.max(0,score*100000):Number(profile.manual_limit);if(!profile?.approved||principal>max)return fail('Crédito não aprovado pelo Mestre ou valor acima do limite disponível.',403);
    const loanId=uid();const total=Math.ceil(principal*(1+Number(bank.annual_interest||0)/100*installments/12));const installmentAmount=Math.floor(total/installments);const schedule=[];let allocated=0;for(let i=1;i<=installments;i++){const amount=i===installments?total-allocated:installmentAmount;allocated+=amount;const due=new Date(Date.now()+i*30*86400000).toISOString().slice(0,10);schedule.push(env.DB.prepare('INSERT INTO harex_loan_installments(id,loan_id,installment_number,due_date,amount) VALUES(?,?,?,?,?)').bind(uid(),loanId,i,due,amount));}
    const loanStatements=[env.DB.prepare(`INSERT INTO harex_loans(id,user_id,mode,bank_id,principal,outstanding,annual_interest,installments,installment_amount,status,due_date) VALUES(?,?,?,?,?,?,?,?,?,'active',date('now','+30 days'))`).bind(loanId,user.id,mode,bankId,principal,total,bank.annual_interest,installments,installmentAmount),env.DB.prepare(`UPDATE ${walletTable} SET balance=balance+?,updated_at=datetime('now') WHERE user_id=?`).bind(principal,user.id),env.DB.prepare('INSERT INTO harex_ledger(id,user_id,mode,loan_id,entry_type,amount,balance_after,description,created_by) SELECT ?,?,?,?,\'loan_disbursement\',?,balance,?,? FROM '+walletTable+' WHERE user_id=?').bind(uid(),user.id,mode,loanId,principal,`Empréstimo ${bank.name}`,user.id,user.id),...schedule];await env.DB.batch(loanStatements);
    await audit(env,user,'harex_loan',loanId,'loan_created',{principal,mode,bankId,installments,total});return json({ok:true,id:loanId,total,installment_amount:installmentAmount},201);
  }
  const loanPayMatch=path.match(/^\/api\/harex\/loans\/([^/]+)\/payment$/);
  if(loanPayMatch&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const loanId=decodeURIComponent(loanPayMatch[1]);const loan=await env.DB.prepare('SELECT * FROM harex_loans WHERE id=? AND user_id=? AND status=\'active\'').bind(loanId,user.id).first();if(!loan)return fail('Empréstimo ativo não encontrado.',404);const nextInstallment=await env.DB.prepare('SELECT * FROM harex_loan_installments WHERE loan_id=? AND status=\'pending\' ORDER BY installment_number LIMIT 1').bind(loanId).first();const payment=Math.min(loan.outstanding,Number(nextInstallment?.amount||loan.installment_amount));const table=loan.mode==='scene'?'scene_wallets':'card_wallets';const wallet=await env.DB.prepare(`SELECT balance FROM ${table} WHERE user_id=?`).bind(user.id).first();if(Number(wallet?.balance||0)<payment)return fail('Saldo insuficiente para o pagamento.',409);const remaining=loan.outstanding-payment;await env.DB.batch([env.DB.prepare(`UPDATE ${table} SET balance=balance-?,updated_at=datetime('now') WHERE user_id=? AND balance>=?`).bind(payment,user.id,payment),env.DB.prepare('UPDATE harex_loans SET outstanding=?,status=?,updated_at=datetime(\'now\') WHERE id=?').bind(remaining,remaining===0?'paid':'active',loanId),...(nextInstallment?[env.DB.prepare('UPDATE harex_loan_installments SET paid_amount=?,status=\'paid\',paid_at=datetime(\'now\') WHERE id=?').bind(payment,nextInstallment.id)]:[]),env.DB.prepare('INSERT INTO harex_ledger(id,user_id,mode,loan_id,entry_type,amount,balance_after,description,created_by) SELECT ?,?,?,?,?,?,balance,?,? FROM '+table+' WHERE user_id=?').bind(uid(),user.id,loan.mode,loanId,'loan_payment',-payment,'Pagamento de empréstimo',user.id,user.id)]);await audit(env,user,'harex_loan',loanId,'loan_payment',{payment,remaining});return json({ok:true,remaining});
  }

  if (path === '/api/wallets' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    await getOrCreateWallets(env, user.id);
    const scene = await env.DB.prepare('SELECT balance FROM scene_wallets WHERE user_id=?').bind(user.id).first();
    const card = await env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(user.id).first();
    const transactions = await env.DB.prepare('SELECT wt.mode,wt.delta,wt.balance_after,wt.reason,wt.created_at,actor.display_name AS created_by_name FROM wallet_transactions wt LEFT JOIN users actor ON actor.id=wt.created_by WHERE wt.user_id=? ORDER BY wt.created_at DESC LIMIT 20').bind(user.id).all();
    return json({ scene: scene?.balance || 0, card: card?.balance || 0, transactions: transactions.results || [] });
  }
  if (path === '/api/admin/wallets' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const mode = url.searchParams.get('mode') === 'scene' ? 'scene' : 'card';
    const table = mode === 'scene' ? 'scene_wallets' : 'card_wallets';
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,COALESCE(w.balance,0) AS balance
      FROM users u LEFT JOIN ${table} w ON w.user_id=u.id ORDER BY CASE WHEN u.role='master' THEN 0 ELSE 1 END,u.display_name`).all();
    return json({ mode, wallets: rows.results || [] });
  }

  if (path === '/api/admin/wallet-transactions' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const mode = url.searchParams.get('mode') === 'scene' ? 'scene' : url.searchParams.get('mode') === 'card' ? 'card' : '';
    const userId = safeText(url.searchParams.get('user_id'), 80);
    const limit = clamp(asInt(url.searchParams.get('limit'), 100), 1, 250);
    if (!mode || !userId) return fail('Informe modalidade e jogador para consultar o extrato.');
    const target = await env.DB.prepare('SELECT id,username,display_name FROM users WHERE id=?').bind(userId).first();
    if (!target) return fail('Jogador não encontrado.', 404);
    const rows = await env.DB.prepare(`SELECT wt.mode,wt.delta,wt.balance_after,wt.reason,wt.created_at,actor.display_name AS created_by_name FROM wallet_transactions wt LEFT JOIN users actor ON actor.id=wt.created_by WHERE wt.user_id=? AND wt.mode=? ORDER BY wt.created_at DESC LIMIT ?`).bind(userId, mode, limit).all();
    return json({ mode, user: target, transactions: rows.results || [] });
  }

  if (path === '/api/admin/wallet-transactions' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const userId = safeText(data?.user_id, 80);
    const mode = data?.mode === 'scene' ? 'scene' : data?.mode === 'card' ? 'card' : '';
    const delta = asInt(data?.delta, 0);
    const reason = safeText(data?.reason, 300);
    if (!userId || !mode || delta === 0 || !reason) return fail('Informe jogador, modalidade, valor diferente de zero e motivo.');
    const target = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();
    if (!target) return fail('Jogador não encontrado.', 404);
    await getOrCreateWallets(env, userId);
    const table = mode === 'scene' ? 'scene_wallets' : 'card_wallets';
    const update = await env.DB.prepare(`UPDATE ${table} SET balance=balance+?,updated_at=datetime('now') WHERE user_id=? AND balance+?>=0`)
      .bind(delta, userId, delta).run();
    if (!update.meta?.changes) return fail('Saldo insuficiente ou carteira não encontrada.', 409);
    const wallet = await env.DB.prepare(`SELECT balance FROM ${table} WHERE user_id=?`).bind(userId).first();
    await env.DB.prepare(`INSERT INTO wallet_transactions (id,user_id,mode,delta,balance_after,reason,created_by) VALUES (?,?,?,?,?,?,?)`)
      .bind(uid(), userId, mode, delta, wallet.balance, reason, user.id).run();
    await audit(env, user, 'wallet', userId, 'wallet_transaction', { mode, delta, balance_after: wallet.balance, reason });
    return json({ ok: true, balance: wallet.balance });
  }

  const itemVisibilityMatch=path.match(/^\/api\/scene-inventory\/([^/]+)\/visibility$/);
  if(itemVisibilityMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const itemId=decodeURIComponent(itemVisibilityMatch[1]);
    const row=await env.DB.prepare('SELECT i.id,sc.user_id,i.item_name FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id WHERE i.id=?').bind(itemId).first();
    if(!row)return fail('Item não encontrado.',404);
    if(user.role!=='master'&&row.user_id!==user.id)return fail('Sem permissão.',403);
    const data=await bodyJson(request)||{};const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE scene_inventory SET is_public=? WHERE id=?').bind(isPublic,itemId).run();
    await audit(env,user,'inventory_item',itemId,'inventory_visibility_changed',{isPublic:!!isPublic,itemName:row.item_name});
    return json({ok:true,is_public:!!isPublic});
  }
  const abilityVisibilityMatch=path.match(/^\/api\/scene-abilities\/([^/]+)\/visibility$/);
  if(abilityVisibilityMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const abilityId=decodeURIComponent(abilityVisibilityMatch[1]);
    const row=await env.DB.prepare('SELECT a.id,a.name,sc.user_id FROM scene_character_abilities a JOIN scene_characters sc ON sc.id=a.character_id WHERE a.id=?').bind(abilityId).first();
    if(!row)return fail('Habilidade não encontrada.',404);
    if(user.role!=='master'&&row.user_id!==user.id)return fail('Sem permissão.',403);
    const data=await bodyJson(request)||{};const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE scene_character_abilities SET is_public=? WHERE id=?').bind(isPublic,abilityId).run();
    await audit(env,user,'scene_ability',abilityId,'ability_visibility_changed',{isPublic:!!isPublic,name:row.name});
    return json({ok:true,is_public:!!isPublic});
  }
  const petVisibilityMatch=path.match(/^\/api\/scene-pets\/([^/]+)\/visibility$/);
  if(petVisibilityMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const petId=decodeURIComponent(petVisibilityMatch[1]);const data=await bodyJson(request)||{};const characterId=safeText(data.character_id,80);
    const row=await env.DB.prepare('SELECT cp.pet_id,cp.character_id,sc.user_id,p.name FROM character_pets cp JOIN scene_characters sc ON sc.id=cp.character_id JOIN pets p ON p.id=cp.pet_id WHERE cp.pet_id=? AND cp.character_id=?').bind(petId,characterId).first();
    if(!row)return fail('Vínculo do pet não encontrado.',404);
    if(user.role!=='master'&&row.user_id!==user.id)return fail('Sem permissão.',403);
    const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE character_pets SET is_public=? WHERE pet_id=? AND character_id=?').bind(isPublic,petId,characterId).run();
    await audit(env,user,'pet',petId,'pet_visibility_changed',{characterId,isPublic:!!isPublic,name:row.name});
    return json({ok:true,is_public:!!isPublic});
  }

  if (path === '/api/inventory' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const characterId = safeText(url.searchParams.get('character_id'),80);
    let rows;
    if (user.role === 'master') {
      rows = characterId
        ? await env.DB.prepare(`SELECT i.*,sc.name AS character_name,u.display_name AS player_name,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id JOIN users u ON u.id=sc.user_id LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name`).bind(characterId).all()
        : await env.DB.prepare(`SELECT i.*,sc.name AS character_name,u.display_name AS player_name,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id JOIN users u ON u.id=sc.user_id LEFT JOIN scene_items si ON si.id=i.item_id ORDER BY sc.name,i.item_name`).all();
    } else {
      rows = await env.DB.prepare(`SELECT i.*,sc.name AS character_name,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id LEFT JOIN scene_items si ON si.id=i.item_id WHERE sc.user_id=? AND (?='' OR sc.id=?) ORDER BY i.item_name`).bind(user.id,characterId,characterId).all();
    }
    return json({ items: rows.results || [] });
  }
  if (path === '/api/admin/inventory' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const itemName = safeText(data?.item_name, 100);
    const quantity = asInt(data?.quantity, 0);
    if (!characterId || !itemName || quantity < 1) return fail('Personagem, item e quantidade positiva são obrigatórios.');
    const character = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!character) return fail('Personagem não encontrado.', 404);
    const itemId=uid();
    const category=safeText(data.category,60)||'Recurso';
    const description=safeText(data.description,1500);
    const imageUrl=safeImageUrl(data.image_url);
    const rarity=safeText(data.rarity,40);
    const effects=safeText(data.effects_text,1500);
    const restrictions=safeText(data.restrictions_text,1500);
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO scene_items (id,name,category,description,stackable,image_url,rarity,effects_text,restrictions_text) VALUES (?,?,?,?,1,?,?,?,?)
        ON CONFLICT(name) DO UPDATE SET category=excluded.category,description=excluded.description,image_url=CASE WHEN excluded.image_url<>'' THEN excluded.image_url ELSE scene_items.image_url END,rarity=excluded.rarity,effects_text=excluded.effects_text,restrictions_text=excluded.restrictions_text`)
        .bind(itemId,itemName,category,description,imageUrl,rarity,effects,restrictions),
      env.DB.prepare(`INSERT INTO scene_inventory (id,character_id,item_id,item_name,category,quantity,description) VALUES (?,?,(SELECT id FROM scene_items WHERE name=?),?,?,?,?)
        ON CONFLICT(character_id,item_name) DO UPDATE SET item_id=(SELECT id FROM scene_items WHERE name=excluded.item_name),quantity=scene_inventory.quantity+excluded.quantity,category=excluded.category,description=excluded.description,updated_at=datetime('now')`)
        .bind(uid(),characterId,itemName,itemName,category,quantity,description)
    ]);
    await audit(env, user, 'inventory_item', `${characterId}:${itemName}`, 'item_granted', { characterId, itemName, quantity, rarity });
    return json({ ok: true, item_name:itemName }, 201);
  }

  const inventoryDeleteMatch = path.match(/^\/api\/admin\/inventory\/([^/]+)$/);
  if (inventoryDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = decodeURIComponent(inventoryDeleteMatch[1]);
    const item = await env.DB.prepare('SELECT id,character_id,item_name,quantity FROM scene_inventory WHERE id=?').bind(id).first();
    if (!item) return fail('Item não encontrado no inventário.', 404);
    await env.DB.prepare('DELETE FROM scene_inventory WHERE id=?').bind(id).run();
    await audit(env, user, 'inventory_item', id, 'inventory_item_removed', { characterId:item.character_id, itemName:item.item_name, quantity:item.quantity });
    return json({ ok:true });
  }
  const inventoryVisibilityMatch = path.match(/^\/api\/scene-inventory\/([^/]+)\/visibility$/);
  if (inventoryVisibilityMatch && method === 'PATCH') {
    const authError=requireRole(user); if(authError) return authError;
    const id=decodeURIComponent(inventoryVisibilityMatch[1]); const data=await bodyJson(request)||{};
    const item=await env.DB.prepare(`SELECT i.id,i.character_id,sc.user_id,i.item_name FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id WHERE i.id=?`).bind(id).first();
    if(!item) return fail('Item não encontrado.',404);
    if(user.role!=='master' && item.user_id!==user.id) return fail('Sem permissão para alterar este item.',403);
    const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE scene_inventory SET is_public=? WHERE id=?').bind(isPublic,id).run();
    await audit(env,user,'inventory_item',id,'inventory_item_visibility_changed',{isPublic:!!isPublic,itemName:item.item_name});
    return json({ok:true,is_public:!!isPublic});
  }

  if (path === '/api/scenes' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT s.*,u.display_name AS creator,
      (SELECT COUNT(*) FROM scene_participants sp WHERE sp.scene_id=s.id) AS participants
      FROM scenes s LEFT JOIN users u ON u.id=s.created_by ORDER BY s.created_at DESC LIMIT 100`).all();
    return json({ scenes: rows.results || [] });
  }
  if (path === '/api/scenes' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const title = safeText(data?.title, 120);
    if (!title) return fail('Informe o título da cena.');
    const id = uid();
    await env.DB.prepare('INSERT INTO scenes (id,title,location,description,created_by) VALUES (?,?,?,?,?)')
      .bind(id, title, safeText(data.location, 120), safeText(data.description, 5000), user.id).run();
    const participants = Array.isArray(data.character_ids) ? [...new Set(data.character_ids.map(x => safeText(x, 80)).filter(Boolean))] : [];
    if (participants.length) await env.DB.batch(participants.map(cid => env.DB.prepare('INSERT OR IGNORE INTO scene_participants (scene_id,character_id) VALUES (?,?)').bind(id, cid)));
    await audit(env, user, 'scene', id, 'scene_created', { title, participants: participants.length });
    return json({ ok: true, id }, 201);
  }
  if (path.startsWith('/api/scenes/') && path.endsWith('/rounds') && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const sceneId = path.split('/')[3];
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const action = safeText(data?.action, 3000);
    const raw = asInt(data?.raw_roll, 0); const modifier = asInt(data?.modifier, 0);
    if (!characterId || !action || raw < 1 || raw > 100) return fail('Informe personagem, ação e rolagem entre 1 e 100.');
    const scene = await env.DB.prepare('SELECT id FROM scenes WHERE id=?').bind(sceneId).first();
    const character = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!scene || !character) return fail('Cena ou personagem não encontrado.', 404);
    const final = raw + modifier;
    const outcome = final <= 5 ? 'Falha crítica' : final <= 35 ? 'Falha' : final <= 60 ? 'Sucesso com custo' : final <= 95 ? 'Sucesso' : 'Sucesso crítico';
    const id = uid();
    await env.DB.prepare(`INSERT INTO scene_rounds (id,scene_id,character_id,action_text,raw_roll,modifier,final_roll,outcome,narration,updates_json,submitted_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(id, sceneId, characterId, action, raw, modifier, final, outcome,
        safeText(data.narration, 5000), JSON.stringify(data.updates || {}), user.id).run();
    await audit(env, user, 'scene_round', id, 'round_recorded', { sceneId, characterId, raw, modifier, final, outcome });
    return json({ ok: true, id, final_roll: final, outcome, confirmed: false }, 201);
  }
  if (path.startsWith('/api/admin/rounds/') && path.endsWith('/confirm') && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const roundId = path.split('/')[4];
    const data = await bodyJson(request);
    const round = await env.DB.prepare('SELECT * FROM scene_rounds WHERE id=?').bind(roundId).first();
    if (!round) return fail('Rodada não encontrada.', 404);
    if (round.confirmed) return fail('Esta rodada já foi confirmada.', 409);
    const updates = data?.updates && typeof data.updates === 'object' ? data.updates : {};
    const fields = ['hp','hp_max','strength','physical_resistance','vigor','intelligence','perception'];
    const bars = ['hunger','thirst','sleep'];
    const sets = []; const vals = [];
    for (const f of fields) if (updates[f] !== undefined) { const n = asInt(updates[f], -1); if (n < 0 || (f === 'vigor' && n > 100)) return fail(`Valor inválido: ${f}`); sets.push(`${f}=?`); vals.push(n); }
    const bsets = []; const bvals = [];
    for (const f of bars) if (updates[f] !== undefined) { const n = asInt(updates[f], -1); if (n < 0 || n > 100) return fail(`Valor inválido: ${f}`); bsets.push(`${f}=?`); bvals.push(n); }
    const statements = [];
    if (sets.length) statements.push(env.DB.prepare(`UPDATE scene_attributes SET ${sets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...vals, round.character_id));
    if (bsets.length) statements.push(env.DB.prepare(`UPDATE survival_bars SET ${bsets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...bvals, round.character_id));
    statements.push(env.DB.prepare(`UPDATE scene_rounds SET confirmed=1,narration=?,updates_json=? WHERE id=?`)
      .bind(safeText(data.narration ?? round.narration, 5000), JSON.stringify(updates), roundId));
    await env.DB.batch(statements);
    await audit(env, user, 'scene_round', roundId, 'round_confirmed', { updates });
    return json({ ok: true });
  }

  if (path === '/api/card-profile' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    await getOrCreateWallets(env,user.id);
    const [active,balance,totals,history,owned] = await Promise.all([
      env.DB.prepare(`SELECT a.card_id,a.updated_at,c.name,c.franchise,c.image_url,o.id AS ownership_id,o.purchase_price,o.refunded_at,o.refund_amount
        FROM active_cards a JOIN card_catalog c ON c.id=a.card_id LEFT JOIN card_ownership o ON o.user_id=a.user_id AND o.card_id=a.card_id WHERE a.user_id=?`).bind(user.id).first(),
      env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(user.id).first(),
      env.DB.prepare('SELECT COUNT(*) AS owned_count,COALESCE(SUM(purchase_price),0) AS total_spent,COALESCE(SUM(refund_amount),0) AS total_refunded FROM card_ownership WHERE user_id=?').bind(user.id).first(),
      env.DB.prepare(`SELECT h.*,a.name AS from_name,b.name AS to_name FROM card_switch_history h LEFT JOIN card_catalog a ON a.id=h.from_card_id LEFT JOIN card_catalog b ON b.id=h.to_card_id WHERE h.user_id=? ORDER BY h.created_at DESC LIMIT 20`).bind(user.id).all(),
      env.DB.prepare(`SELECT o.id AS ownership_id,o.purchase_price,o.acquired_at,o.refund_amount,o.refunded_at,c.id AS card_id,c.name,c.franchise,c.image_url,c.rarity,CASE WHEN a.card_id IS NULL THEN 0 ELSE 1 END AS active FROM card_ownership o JOIN card_catalog c ON c.id=o.card_id LEFT JOIN active_cards a ON a.user_id=o.user_id AND a.card_id=o.card_id WHERE o.user_id=? ORDER BY active DESC,o.acquired_at DESC`).bind(user.id).all()
    ]);
    const nextFree = active ? addDaysIso(active.updated_at,30) : null;
    const totalSpent = Number(totals?.total_spent||0);
    const totalRefunded = Number(totals?.total_refunded||0);
    return json({active:active||null,balance:Number(balance?.balance||0),ownedCount:Number(totals?.owned_count||0),totalSpent,totalRefunded,netSpent:Math.max(0,totalSpent-totalRefunded),lastSwitchAt:active?.updated_at||null,nextFreeSwitchAt:nextFree,ownedCards:owned.results||[],history:history.results||[]});
  }

  if (path === '/api/race-subraces' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare('SELECT id,race,name,description,image_url,sort_order FROM race_subraces WHERE is_active=1 ORDER BY race,sort_order,name').all();
    return json({subraces:rows.results||[]});
  }
  if (path === '/api/admin/race-subraces' && method === 'POST') {
    const authError = requireRole(user,'master'); if (authError) return authError;
    const data = await bodyJson(request)||{}; const race=safeText(data.race,50); const name=safeText(data.name,100);
    if (!race || !name) return fail('Raça e sub-raça são obrigatórias.');
    const id=uid();
    await env.DB.prepare(`INSERT INTO race_subraces (id,race,name,description,image_url,sort_order,is_active) VALUES (?,?,?,?,?,?,1)
      ON CONFLICT(race,name) DO UPDATE SET description=excluded.description,image_url=excluded.image_url,sort_order=excluded.sort_order,is_active=1,updated_at=datetime('now')`)
      .bind(id,race,name,safeText(data.description,1500),safeImageUrl(data.image_url),asInt(data.sort_order,0)).run();
    await audit(env,user,'race_subrace',`${race}:${name}`,'race_subrace_saved',{race,name});
    return json({ok:true});
  }

  // Remuneração por tarefa: configurada pelo Mestre e paga somente na conclusão validada.
  if(path==='/api/admin/task-rewards'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const rows=await env.DB.prepare('SELECT * FROM hv_task_rewards ORDER BY mode,task_key').all();return json({rewards:rows.results||[]});
  }
  if(path==='/api/admin/task-rewards'&&method==='PUT'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const key=safeText(d.task_key,80),amount=clamp(asInt(d.amount),0,2147483647);if(!key)return fail('Tarefa inválida.');
    const row=await env.DB.prepare('SELECT task_key FROM hv_task_rewards WHERE task_key=?').bind(key).first();if(!row)return fail('Tarefa não encontrada.',404);
    await env.DB.prepare("UPDATE hv_task_rewards SET amount=?,active=?,updated_by=?,updated_at=datetime('now') WHERE task_key=?").bind(amount,d.active===false?0:1,user.id,key).run();
    await audit(env,user,'task_reward',key,'task_reward_updated',{amount,active:d.active!==false});return json({ok:true});
  }

  // Fichas produzidas pelo Ficheiro no Modo Cena: banco próprio, sem misturar fichas Card.
  if(path==='/api/scene-skill-sheet-characters'&&method==='GET'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const rows=await env.DB.prepare(`SELECT sc.id,sc.name,sc.user_id,u.display_name AS player_name FROM scene_characters sc JOIN users u ON u.id=sc.user_id WHERE sc.state<>'archived' ORDER BY sc.name`).all();return json({characters:rows.results||[]});
  }
  if(path==='/api/scene-skill-sheets'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;
    const q=safeText(url.searchParams.get('q'),100),canManage=await hasPermission(env,user,'scene_sheets','manage','scene');const rows=await env.DB.prepare(`SELECT s.*,GROUP_CONCAT(c.name,' · ') AS character_names
      FROM scene_skill_sheets s LEFT JOIN scene_skill_sheet_characters sc ON sc.sheet_id=s.id LEFT JOIN scene_characters c ON c.id=sc.character_id
      WHERE (?=1 OR s.is_published=1) AND (?='' OR s.name LIKE '%'||?||'%' OR c.name LIKE '%'||?||'%') GROUP BY s.id ORDER BY s.name`).bind(canManage?1:0,q,q,q).all();
    return json({sheets:rows.results||[],canManage});
  }
  if(path==='/api/admin/scene-skill-sheets'&&method==='POST'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const d=await bodyJson(request)||{},name=safeText(d.name,120);if(!name)return fail('Informe o nome da ficha.');
    let attributes=Array.isArray(d.attributes)?d.attributes:[],observations=Array.isArray(d.observations)?d.observations:[],tags=Array.isArray(d.tags)?d.tags:[],characterIds=Array.isArray(d.character_ids)?d.character_ids:[];
    attributes=attributes.slice(0,1000).map(a=>({attribute:safeText(a.attribute,20).toUpperCase(),value:safeText(a.value,120),condition:safeText(a.condition,300),cost:safeText(a.cost,300)})).filter(a=>['ATK','DEF','HP','VG','EN'].includes(a.attribute)&&a.value);
    observations=observations.slice(0,1000).map(x=>safeText(x,1000)).filter(Boolean);tags=tags.slice(0,50).map(x=>safeText(x,40)).filter(Boolean);
    const id=uid(),price=clamp(asInt(d.price),0,2147483647),image=safeImageUrl(d.image_url);
    const snap={name,rank:safeText(d.rank,40),description:safeText(d.description,5000),attributes,observations,tags,price,image_url:image,character_ids:characterIds};
    await env.DB.prepare(`INSERT INTO scene_skill_sheets(id,name,rank,description,attributes_json,observations_json,tags_json,price,image_url,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(id,snap.name,snap.rank,snap.description,JSON.stringify(attributes),JSON.stringify(observations),JSON.stringify(tags),price,image,user.id,user.id).run();
    for(const characterId of characterIds){const exists=await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(safeText(characterId,80)).first();if(exists)await env.DB.prepare('INSERT OR IGNORE INTO scene_skill_sheet_characters(sheet_id,character_id) VALUES(?,?)').bind(id,characterId).run();}
    await env.DB.prepare('INSERT INTO scene_skill_sheet_history(id,sheet_id,actor_user_id,action,snapshot_json) VALUES(?,?,?,?,?)').bind(uid(),id,user.id,'created',JSON.stringify(snap)).run();
    const reward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='ficheiro_scene_sheet'").first();
    if(d.is_published!==false&&reward?.active&&Number(reward.amount)>0){await getOrCreateWallets(env,user.id);const key=`task:ficheiro-scene:${id}`;await env.DB.batch([
      env.DB.prepare('UPDATE scene_wallets SET balance=balance+?,updated_at=datetime(\'now\') WHERE user_id=?').bind(Number(reward.amount),user.id),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'scene',?,balance,'Produção de ficha de Cena',?,? FROM scene_wallets WHERE user_id=?`).bind(uid(),user.id,Number(reward.amount),user.id,key,user.id)
    ]);}
    await audit(env,user,'scene_skill_sheet',id,'scene_skill_sheet_created',{name});return json({ok:true,id},201);
  }
  const sceneSheetMatch=path.match(/^\/api\/admin\/scene-skill-sheets\/([^/]+)$/);
  if(sceneSheetMatch&&method==='PATCH'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const id=decodeURIComponent(sceneSheetMatch[1]),old=await env.DB.prepare('SELECT * FROM scene_skill_sheets WHERE id=?').bind(id).first();if(!old)return fail('Ficha não encontrada.',404);
    const d=await bodyJson(request)||{},name=safeText(d.name,120);if(!name)return fail('Informe o nome da ficha.');
    const attrs=(Array.isArray(d.attributes)?d.attributes:JSON.parse(old.attributes_json||'[]')).slice(0,1000).map(a=>({attribute:safeText(a.attribute,20).toUpperCase(),value:safeText(a.value,120),condition:safeText(a.condition,300),cost:safeText(a.cost,300)})).filter(a=>['ATK','DEF','HP','VG','EN'].includes(a.attribute)&&a.value),obs=(Array.isArray(d.observations)?d.observations:JSON.parse(old.observations_json||'[]')).slice(0,1000).map(x=>safeText(x,1000)).filter(Boolean),tags=(Array.isArray(d.tags)?d.tags:JSON.parse(old.tags_json||'[]')).slice(0,50).map(x=>safeText(x,40)).filter(Boolean);
    const ids=Array.isArray(d.character_ids)?d.character_ids:[];const price=clamp(asInt(d.price,old.price),0,2147483647),image=d.image_url!==undefined?safeImageUrl(d.image_url):old.image_url;
    const snap={name,rank:safeText(d.rank,40),description:safeText(d.description,5000),attributes:attrs,observations:obs,tags,price,image_url:image,character_ids:ids};
    await env.DB.prepare(`UPDATE scene_skill_sheets SET name=?,rank=?,description=?,attributes_json=?,observations_json=?,tags_json=?,price=?,image_url=?,is_published=?,updated_by=?,updated_at=datetime('now') WHERE id=?`).bind(name,snap.rank,snap.description,JSON.stringify(attrs),JSON.stringify(obs),JSON.stringify(tags),price,image,d.is_published===false?0:1,user.id,id).run();
    if(Array.isArray(d.character_ids)){await env.DB.prepare('DELETE FROM scene_skill_sheet_characters WHERE sheet_id=?').bind(id).run();for(const cid of ids){const c=await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(safeText(cid,80)).first();if(c)await env.DB.prepare('INSERT OR IGNORE INTO scene_skill_sheet_characters(sheet_id,character_id) VALUES(?,?)').bind(id,cid).run();}}
    await env.DB.prepare('INSERT INTO scene_skill_sheet_history(id,sheet_id,actor_user_id,action,snapshot_json) VALUES(?,?,?,?,?)').bind(uid(),id,user.id,'updated',JSON.stringify(snap)).run();
    if(Number(old.is_published||0)===0&&d.is_published!==false){const reward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='ficheiro_scene_sheet'").first();if(reward?.active&&Number(reward.amount)>0){await getOrCreateWallets(env,user.id);const rewardKey=`task:ficheiro-scene:${id}`;await env.DB.batch([
      env.DB.prepare("UPDATE scene_wallets SET balance=balance+?,updated_at=datetime('now') WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM wallet_transactions WHERE source_key=?)").bind(Number(reward.amount),user.id,rewardKey),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'scene',?,balance,'Publicação de ficha de Cena pelo Ficheiro',?,? FROM scene_wallets WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM wallet_transactions WHERE source_key=?)`).bind(uid(),user.id,Number(reward.amount),user.id,rewardKey,user.id,rewardKey)
    ]);}}
    await audit(env,user,'scene_skill_sheet',id,'scene_skill_sheet_updated',{name});return json({ok:true});
  }
  if(sceneSheetMatch&&method==='DELETE'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const id=decodeURIComponent(sceneSheetMatch[1]);const old=await env.DB.prepare('SELECT * FROM scene_skill_sheets WHERE id=?').bind(id).first();if(!old)return fail('Ficha não encontrada.',404);
    await env.DB.prepare('UPDATE scene_skill_sheets SET is_published=0,updated_by=?,updated_at=datetime(\'now\') WHERE id=?').bind(user.id,id).run();await env.DB.prepare('INSERT INTO scene_skill_sheet_history(id,sheet_id,actor_user_id,action,snapshot_json) VALUES(?,?,?,?,?)').bind(uid(),id,user.id,'unpublished',JSON.stringify(old)).run();await audit(env,user,'scene_skill_sheet',id,'scene_skill_sheet_unpublished',{name:old.name});return json({ok:true});
  }
  if(path.startsWith('/api/admin/scene-skill-sheets/')&&path.endsWith('/history')&&method==='GET'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária.',403);const id=path.split('/')[4];const rows=await env.DB.prepare(`SELECT h.*,u.display_name AS actor FROM scene_skill_sheet_history h LEFT JOIN users u ON u.id=h.actor_user_id WHERE h.sheet_id=? ORDER BY h.created_at DESC`).bind(id).all();return json({history:rows.results||[]});
  }

  // Pedidos de ficha Card (máximo de três por dia por conta) e fluxo de acesso do Ficheiro.
  if(path==='/api/card-workbench'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;
    const [mine,orders,sheets,pendingRequests,pendingAccess,pendingOrders,rewards]=await Promise.all([
      env.DB.prepare(`SELECT r.*,s.name AS sheet_name,(SELECT status FROM card_skill_sheet_access_requests ar WHERE ar.request_id=r.id AND ar.user_id=r.user_id ORDER BY ar.created_at DESC LIMIT 1) AS access_status FROM card_skill_sheet_requests r LEFT JOIN card_skill_sheets s ON s.id=r.skill_sheet_id WHERE r.user_id=? ORDER BY r.created_at DESC LIMIT 30`).bind(user.id).all(),
      env.DB.prepare(`SELECT o.*,s.name AS sheet_name,b.display_name AS buyer_name,g.display_name AS gedo_name FROM card_gedo_orders o JOIN card_skill_sheets s ON s.id=o.skill_sheet_id JOIN users b ON b.id=o.buyer_user_id LEFT JOIN users g ON g.id=o.gedo_user_id WHERE o.buyer_user_id=? OR o.gedo_user_id=? ORDER BY o.created_at DESC LIMIT 50`).bind(user.id,user.id).all(),
      env.DB.prepare(`SELECT s.id,s.name,s.category,s.description,s.effects_text,s.restrictions_text,s.price FROM card_skill_sheets s WHERE s.is_active=1 AND (?=1 OR EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=s.id AND a.user_id=? AND a.expires_at>datetime('now'))) ORDER BY s.category,s.name`).bind(await hasPermission(env,user,'card_ficheiro','manage','card')?1:0,user.id).all(),
      hasPermission(env,user,'card_ficheiro','manage','card')?env.DB.prepare(`SELECT r.*,u.display_name AS requester FROM card_skill_sheet_requests r JOIN users u ON u.id=r.user_id WHERE r.status='pending' ORDER BY r.created_at`).all():Promise.resolve({results:[]}),
      hasPermission(env,user,'card_ficheiro','manage','card')?env.DB.prepare(`SELECT a.*,r.character_name,r.skill_name,u.display_name AS requester,s.name AS sheet_name FROM card_skill_sheet_access_requests a JOIN card_skill_sheet_requests r ON r.id=a.request_id JOIN users u ON u.id=a.user_id JOIN card_skill_sheets s ON s.id=a.skill_sheet_id WHERE a.status='pending' ORDER BY a.created_at`).all():Promise.resolve({results:[]}),
      hasPermission(env,user,'gedo_orders','deliver','card')?env.DB.prepare(`SELECT o.*,s.name AS sheet_name,u.display_name AS buyer_name FROM card_gedo_orders o JOIN card_skill_sheets s ON s.id=o.skill_sheet_id JOIN users u ON u.id=o.buyer_user_id WHERE o.status='pending' OR (o.status='accepted' AND o.gedo_user_id=?) ORDER BY o.created_at`).bind(user.id).all():Promise.resolve({results:[]}),
      env.DB.prepare('SELECT task_key,amount,active FROM hv_task_rewards WHERE task_key IN (\'gedo_card_delivery\',\'ficheiro_card_sheet\')').all()
    ]);
    const access=await env.DB.prepare(`SELECT a.*,s.name AS sheet_name FROM card_skill_sheet_access a JOIN card_skill_sheets s ON s.id=a.skill_sheet_id WHERE a.user_id=? AND a.expires_at>datetime('now')`).bind(user.id).all();
    return json({requests:mine.results||[],orders:orders.results||[],sheets:sheets.results||[],pendingRequests:pendingRequests.results||[],pendingAccess:pendingAccess.results||[],pendingOrders:pendingOrders.results||[],access:access.results||[],canFicheiro:await hasPermission(env,user,'card_ficheiro','manage','card'),canGedo:await hasPermission(env,user,'gedo_orders','deliver','card'),rewards:rewards.results||[]});
  }
  if(path==='/api/card-skill-sheet-requests'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{},character=safeText(d.character_name,120),skill=safeText(d.skill_name,120),ref=safeHttpUrl(d.reference_url);if(!character||!skill||!ref)return fail('Informe personagem, ficha/habilidade e um link de referência HTTP(S).');
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM card_skill_sheet_requests WHERE user_id=? AND date(datetime(created_at,'-3 hours'))=date(datetime('now','-3 hours'))").bind(user.id).first();if(Number(count?.n||0)>=3)return fail('Limite diário atingido: até três pedidos de ficha por dia.');
    const id=uid();await env.DB.prepare('INSERT INTO card_skill_sheet_requests(id,user_id,character_name,skill_name,reference_url,notes) VALUES(?,?,?,?,?,?)').bind(id,user.id,character,skill,ref,safeText(d.notes,1000)).run();await audit(env,user,'card_skill_sheet_request',id,'card_sheet_requested',{character,skill});return json({ok:true,id},201);
  }
  const cardSheetRequestMatch=path.match(/^\/api\/admin\/card-skill-sheet-requests\/([^/]+)$/);
  if(cardSheetRequestMatch&&method==='PATCH'){
    if(!await hasPermission(env,user,'card_ficheiro','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const id=decodeURIComponent(cardSheetRequestMatch[1]),d=await bodyJson(request)||{},status=['ready','rejected'].includes(d.status)?d.status:'';if(!status)return fail('Estado inválido.');
    const requestRow=await env.DB.prepare('SELECT * FROM card_skill_sheet_requests WHERE id=?').bind(id).first();if(!requestRow)return fail('Pedido não encontrado.',404);if(requestRow.status!=='pending')return fail('Este pedido já foi processado.',409);
    const sheetId=safeText(d.skill_sheet_id,80);if(status==='ready'&&!sheetId)return fail('Vincule a ficha produzida antes de concluir o pedido.');if(sheetId&&!await env.DB.prepare('SELECT id FROM card_skill_sheets WHERE id=? AND is_active=1').bind(sheetId).first())return fail('Ficha não encontrada.');
    await env.DB.prepare(`UPDATE card_skill_sheet_requests SET status=?,skill_sheet_id=?,handled_by=?,handled_at=datetime('now') WHERE id=?`).bind(status,sheetId||null,user.id,id).run();await audit(env,user,'card_skill_sheet_request',id,'card_sheet_request_handled',{status,sheetId});return json({ok:true});
  }
  const accessRequestMatch=path.match(/^\/api\/card-skill-sheet-requests\/([^/]+)\/access$/);
  if(accessRequestMatch&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const id=decodeURIComponent(accessRequestMatch[1]);const r=await env.DB.prepare("SELECT id,user_id,skill_sheet_id,status FROM card_skill_sheet_requests WHERE id=? AND user_id=?").bind(id,user.id).first();if(!r||r.status!=='ready'||!r.skill_sheet_id)return fail('A ficha ainda não está pronta para solicitar acesso.');
    const [activeAccess,pendingAccess]=await Promise.all([env.DB.prepare("SELECT id FROM card_skill_sheet_access WHERE request_id=? AND user_id=? AND expires_at>datetime('now') LIMIT 1").bind(id,user.id).first(),env.DB.prepare("SELECT id FROM card_skill_sheet_access_requests WHERE request_id=? AND user_id=? AND status='pending' LIMIT 1").bind(id,user.id).first()]);
    if(activeAccess)return fail('Você já possui acesso válido a esta ficha.');if(pendingAccess)return fail('Já existe uma solicitação de acesso aguardando análise.');
    await env.DB.prepare("INSERT INTO card_skill_sheet_access_requests(id,request_id,user_id,skill_sheet_id) VALUES(?,?,?,?)").bind(uid(),id,user.id,r.skill_sheet_id).run();return json({ok:true});
  }
  const accessGrantMatch=path.match(/^\/api\/admin\/card-skill-sheet-access\/([^/]+)\/(grant|deny)$/);
  if(accessGrantMatch&&method==='POST'){
    if(!await hasPermission(env,user,'card_ficheiro','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const id=decodeURIComponent(accessGrantMatch[1]),action=accessGrantMatch[2],a=await env.DB.prepare('SELECT * FROM card_skill_sheet_access_requests WHERE id=?').bind(id).first();if(!a||a.status!=='pending')return fail('Solicitação não encontrada ou já processada.',404);
    if(action==='deny')await env.DB.prepare("UPDATE card_skill_sheet_access_requests SET status='denied',handled_by=? WHERE id=?").bind(user.id,id).run();
    else {const expiry=sqlUtc(saoPauloBoundaryUtc(1,0));await env.DB.batch([
      env.DB.prepare("UPDATE card_skill_sheet_access_requests SET status='granted',handled_by=? WHERE id=? AND status='pending'").bind(user.id,id),
      env.DB.prepare('INSERT OR IGNORE INTO card_skill_sheet_access(id,request_id,user_id,skill_sheet_id,granted_by,expires_at) VALUES(?,?,?,?,?,?)').bind(uid(),a.request_id,a.user_id,a.skill_sheet_id,user.id,expiry)
    ]);}
    await audit(env,user,'card_skill_sheet_access_request',id,action==='grant'?'card_sheet_access_granted':'card_sheet_access_denied',{userId:a.user_id,sheetId:a.skill_sheet_id});return json({ok:true});
  }
  if(path==='/api/card-gedo-orders'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{},requestId=safeText(d.request_id,80),sheetId=safeText(d.skill_sheet_id,80),character=safeText(d.character_name,120),name=safeText(d.custom_card_name,120);
    if(!requestId||!sheetId||!character)return fail('Informe pedido de origem, ficha e personagem.');
    const access=await env.DB.prepare(`SELECT 1 AS ok FROM card_skill_sheet_access a JOIN card_skill_sheet_requests r ON r.id=a.request_id WHERE a.request_id=? AND a.user_id=? AND a.skill_sheet_id=? AND a.expires_at>datetime('now') AND r.status='ready'`).bind(requestId,user.id,sheetId).first();if(!access)return fail('Você precisa de acesso temporário válido à ficha para solicitar o Card.',403);
    const sheet=await env.DB.prepare('SELECT id,name,price FROM card_skill_sheets WHERE id=? AND is_active=1').bind(sheetId).first();if(!sheet)return fail('Ficha não encontrada.');
    const existingOrder=await env.DB.prepare('SELECT id,status FROM card_gedo_orders WHERE request_id=?').bind(requestId).first();if(existingOrder)return fail('Este pedido de ficha já foi enviado ao Gedo.',409);
    const price=clamp(asInt(sheet.price),0,2147483647),reward=0;const id=uid();await env.DB.prepare('INSERT INTO card_gedo_orders(id,buyer_user_id,skill_sheet_id,request_id,character_name,custom_card_name,price,gedo_reward) VALUES(?,?,?,?,?,?,?,?)').bind(id,user.id,sheetId,requestId,character,name||sheet.name,price,reward).run();await audit(env,user,'gedo_order',id,'gedo_order_created',{sheetId,price});return json({ok:true,id},201);
  }
  const gedoAcceptMatch=path.match(/^\/api\/admin\/card-gedo-orders\/([^/]+)\/accept$/);
  if(gedoAcceptMatch&&method==='POST'){
    if(!await hasPermission(env,user,'gedo_orders','deliver','card'))return fail('Permissão necessária: Gedo ou Mestre.',403);const id=decodeURIComponent(gedoAcceptMatch[1]);const reward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='gedo_card_delivery'").first();
    const result=await env.DB.prepare("UPDATE card_gedo_orders SET status='accepted',gedo_user_id=?,gedo_reward=? ,accepted_at=datetime('now') WHERE id=? AND status='pending'").bind(user.id,reward?.active?Number(reward.amount||0):0,id).run();if(!result.meta?.changes)return fail('Pedido indisponível ou já assumido por outro Gedo.',409);await audit(env,user,'gedo_order',id,'gedo_order_accepted',{reward:Number(reward?.amount||0)});return json({ok:true});
  }
  const gedoDeliverMatch=path.match(/^\/api\/admin\/card-gedo-orders\/([^/]+)\/deliver$/);
  if(gedoDeliverMatch&&method==='POST'){
    if(!await hasPermission(env,user,'gedo_orders','deliver','card'))return fail('Permissão necessária: Gedo ou Mestre.',403);const id=decodeURIComponent(gedoDeliverMatch[1]),d=await bodyJson(request)||{};
    const order=await env.DB.prepare("SELECT * FROM card_gedo_orders WHERE id=? AND status='accepted' AND gedo_user_id=?").bind(id,user.id).first();if(!order)return fail('Pedido não está atribuído a você ou já foi entregue.',409);if(order.buyer_user_id===user.id)return fail('O Gedo não pode entregar um pedido para a própria conta.');
    await getOrCreateWallets(env,order.buyer_user_id);await getOrCreateWallets(env,user.id);
    const cardId=uid(),ownershipId=uid(),price=Number(order.price||0),reward=Number(order.gedo_reward||0),cardName=safeText(d.card_name,120)||order.custom_card_name||'Card';
    const sheet=await env.DB.prepare('SELECT name,category,description,effects_text,restrictions_text FROM card_skill_sheets WHERE id=?').bind(order.skill_sheet_id).first();if(!sheet)return fail('Ficha vinculada não encontrada.');
    const ficha=JSON.stringify({skill_sheet_id:order.skill_sheet_id,skill_name:sheet.name,category:sheet.category,description:sheet.description,effects:sheet.effects_text,restrictions:sheet.restrictions_text});
    try{
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO card_catalog(id,name,franchise,description,image_url,ficha,rarity,available)
          SELECT ?,?,?,?, ?,?,'Comum',0 WHERE EXISTS(SELECT 1 FROM card_gedo_orders o JOIN card_wallets w ON w.user_id=o.buyer_user_id
            WHERE o.id=? AND o.status='accepted' AND o.gedo_user_id=? AND w.balance>=?)`).bind(cardId,cardName,'Hylex Verse',`Card produzido por ${user.display_name}.`,safeImageUrl(d.image_url),ficha,id,user.id,price),
        env.DB.prepare("UPDATE card_gedo_orders SET status='delivered',card_id=?,delivered_at=datetime('now') WHERE id=? AND status='accepted' AND gedo_user_id=? AND EXISTS(SELECT 1 FROM card_catalog WHERE id=?)").bind(cardId,id,user.id,cardId),
        env.DB.prepare('INSERT OR IGNORE INTO card_catalog_skill_sheets(card_id,skill_sheet_id,sort_order) SELECT ?,?,0 WHERE EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(cardId,order.skill_sheet_id,id,cardId),
        env.DB.prepare('UPDATE card_wallets SET balance=balance-?,updated_at=datetime(\'now\') WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(price,order.buyer_user_id,id,cardId),
        env.DB.prepare('INSERT OR IGNORE INTO card_ownership(id,user_id,card_id,acquisition_note,purchase_price) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(ownershipId,order.buyer_user_id,cardId,`Entrega Gedo · ${id}`,price,id,cardId),
        env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'card',?,balance,'Compra de Card entregue pelo Gedo',?,? FROM card_wallets WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status='delivered' AND card_id=?)`).bind(uid(),order.buyer_user_id,-price,user.id,`gedo:buyer:${id}`,order.buyer_user_id,id,cardId),
        env.DB.prepare('UPDATE card_wallets SET balance=balance+?,updated_at=datetime(\'now\') WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(reward,user.id,id,cardId),
        env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'card',?,balance,'Pagamento por entrega de Card (Gedo)',?,? FROM card_wallets WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status='delivered' AND card_id=?)`).bind(uid(),user.id,reward,user.id,`gedo:reward:${id}`,user.id,id,cardId)
      ]);
      const done=await env.DB.prepare("SELECT status,card_id FROM card_gedo_orders WHERE id=?").bind(id).first();if(done?.status!=='delivered'||done.card_id!==cardId)return fail('Saldo insuficiente ou pedido já processado. Nenhuma cobrança foi realizada.',409);
    }catch(e){return fail('Não foi possível concluir a entrega: '+safeText(e.message,180),409);}
    await audit(env,user,'gedo_order',id,'gedo_order_delivered',{buyer:order.buyer_user_id,cardId,price,reward});return json({ok:true,card_id:cardId,price,reward});
  }

  if (path === '/api/card-skill-sheets' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const canManage=await hasPermission(env,user,'card_skills','manage','card');
    const rows = await env.DB.prepare(`SELECT s.id,s.name,s.category,s.description,s.effects_text,s.restrictions_text,s.price,s.created_at
      FROM card_skill_sheets s WHERE s.is_active=1 AND (?=1 OR EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=s.id AND a.user_id=? AND a.expires_at>datetime('now')))
      ORDER BY s.category,s.name`).bind(canManage?1:0,user.id).all();
    return json({ sheets: rows.results || [], canManage });
  }
  if (path === '/api/admin/card-skill-sheets' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data = await bodyJson(request) || {};
    const name = safeText(data.name, 120);
    if (!name) return fail('Informe o nome da ficha de habilidade.');
    const id = uid();
    await env.DB.prepare(`INSERT INTO card_skill_sheets (id,name,category,description,effects_text,restrictions_text,price,created_by)
      VALUES (?,?,?,?,?,?,?,?)`).bind(id,name,safeText(data.category,50)||'Habilidade',safeText(data.description,2000),safeText(data.effects_text,4000),safeText(data.restrictions_text,4000),clamp(asInt(data.price),0,2147483647),user.id).run();
    const sheetReward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='ficheiro_card_sheet'").first();
    if(sheetReward?.active&&Number(sheetReward.amount)>0){await getOrCreateWallets(env,user.id);const rewardKey=`task:ficheiro-card:${id}`;await env.DB.batch([
      env.DB.prepare("UPDATE card_wallets SET balance=balance+?,updated_at=datetime('now') WHERE user_id=?").bind(Number(sheetReward.amount),user.id),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'card',?,balance,'Produção de ficha Card pelo Ficheiro',?,? FROM card_wallets WHERE user_id=?`).bind(uid(),user.id,Number(sheetReward.amount),user.id,rewardKey,user.id)
    ]);}
    await audit(env,user,'card_skill_sheet',id,'card_skill_sheet_created',{name,category:safeText(data.category,50)||'Habilidade',price:clamp(asInt(data.price),0,2147483647)});
    return json({ok:true,id},201);
  }

  const cardSheetEditMatch=path.match(/^\/api\/admin\/card-skill-sheets\/([^/]+)$/);
  if(cardSheetEditMatch&&method==='PATCH'){
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);const id=decodeURIComponent(cardSheetEditMatch[1]),d=await bodyJson(request)||{},name=safeText(d.name,120);if(!name)return fail('Informe o nome da ficha.');
    const old=await env.DB.prepare('SELECT id FROM card_skill_sheets WHERE id=?').bind(id).first();if(!old)return fail('Ficha não encontrada.',404);
    await env.DB.prepare(`UPDATE card_skill_sheets SET name=?,category=?,description=?,effects_text=?,restrictions_text=?,price=?,is_active=?,updated_at=datetime('now') WHERE id=?`).bind(name,safeText(d.category,50)||'Habilidade',safeText(d.description,2000),safeText(d.effects_text,4000),safeText(d.restrictions_text,4000),clamp(asInt(d.price),0,2147483647),d.is_active===false?0:1,id).run();await audit(env,user,'card_skill_sheet',id,'card_skill_sheet_updated',{name});return json({ok:true});
  }
  if(cardSheetEditMatch&&method==='DELETE'){
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);const id=decodeURIComponent(cardSheetEditMatch[1]);await env.DB.prepare("UPDATE card_skill_sheets SET is_active=0,updated_at=datetime('now') WHERE id=?").bind(id).run();await audit(env,user,'card_skill_sheet',id,'card_skill_sheet_archived',{});return json({ok:true});
  }

  if (path === '/api/card-skill-trees' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const canManage=await hasPermission(env,user,'card_skills','manage','card');
    const [trees,nodes,edges] = await Promise.all([
      env.DB.prepare('SELECT id,name,description,direction,sort_order FROM card_skill_trees WHERE is_active=1 ORDER BY sort_order,name').all(),
      env.DB.prepare(`SELECT n.tree_id,n.skill_sheet_id,n.sort_order,n.position_x,n.position_y,s.name,s.category,s.description,s.effects_text,s.restrictions_text
        FROM card_skill_tree_nodes n JOIN card_skill_sheets s ON s.id=n.skill_sheet_id WHERE s.is_active=1 AND (?=1 OR EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=s.id AND a.user_id=? AND a.expires_at>datetime('now'))) ORDER BY n.tree_id,n.sort_order,s.name`).bind(canManage?1:0,user.id).all(),
      env.DB.prepare(`SELECT e.id,e.tree_id,e.parent_skill_id,e.child_skill_id FROM card_skill_tree_edges e
        WHERE ?=1 OR (EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=e.parent_skill_id AND a.user_id=? AND a.expires_at>datetime('now'))
        AND EXISTS(SELECT 1 FROM card_skill_sheet_access b WHERE b.skill_sheet_id=e.child_skill_id AND b.user_id=? AND b.expires_at>datetime('now'))) ORDER BY e.created_at,e.id`).bind(canManage?1:0,user.id,user.id).all()
    ]);
    return json({trees:trees.results||[],nodes:nodes.results||[],edges:edges.results||[],canManage});
  }
  if (path === '/api/admin/card-skill-trees' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data = await bodyJson(request)||{}; const name=safeText(data.name,100);
    const direction=['down','up','left','right'].includes(data.direction)?data.direction:'down';
    if(!name) return fail('Informe o nome da árvore.');
    const id=uid();
    await env.DB.prepare(`INSERT INTO card_skill_trees (id,name,description,direction,sort_order,created_by) VALUES (?,?,?,?,?,?)`)
      .bind(id,name,safeText(data.description,1000),direction,asInt(data.sort_order,0),user.id).run();
    await audit(env,user,'card_skill_tree',id,'card_skill_tree_created',{name,direction});
    return json({ok:true,id},201);
  }
  if (path.startsWith('/api/admin/card-skill-trees/') && method === 'PATCH') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const treeId=path.split('/').pop(); const data=await bodyJson(request)||{};
    const direction=['down','up','left','right'].includes(data.direction)?data.direction:'';
    if(!direction) return fail('Direção inválida.');
    const result=await env.DB.prepare("UPDATE card_skill_trees SET direction=?,updated_at=datetime('now') WHERE id=? AND is_active=1").bind(direction,treeId).run();
    if(!result.meta?.changes) return fail('Árvore não encontrada.',404);
    return json({ok:true});
  }
  if (path === '/api/admin/card-skill-tree-nodes' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data=await bodyJson(request)||{}; const treeId=safeText(data.tree_id,80); const skillId=safeText(data.skill_sheet_id,80);
    if(!treeId||!skillId) return fail('Selecione a árvore e a habilidade.');
    const [tree,skill]=await Promise.all([env.DB.prepare('SELECT id FROM card_skill_trees WHERE id=? AND is_active=1').bind(treeId).first(),env.DB.prepare('SELECT id FROM card_skill_sheets WHERE id=? AND is_active=1').bind(skillId).first()]);
    if(!tree||!skill) return fail('Árvore ou habilidade não encontrada.');
    await env.DB.prepare('INSERT OR IGNORE INTO card_skill_tree_nodes (tree_id,skill_sheet_id,sort_order) VALUES (?,?,?)').bind(treeId,skillId,asInt(data.sort_order,0)).run();
    return json({ok:true});
  }
  if (path === '/api/admin/card-skill-tree-edges' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data=await bodyJson(request)||{}; const treeId=safeText(data.tree_id,80); const parent=safeText(data.parent_skill_id,80); const child=safeText(data.child_skill_id,80);
    if(!treeId||!parent||!child||parent===child) return fail('Selecione duas habilidades diferentes.');
    const nodes=await env.DB.prepare('SELECT skill_sheet_id FROM card_skill_tree_nodes WHERE tree_id=? AND skill_sheet_id IN (?,?)').bind(treeId,parent,child).all();
    if((nodes.results||[]).length!==2) return fail('As duas habilidades precisam pertencer à mesma árvore.');
    const existing=await env.DB.prepare('SELECT parent_skill_id,child_skill_id FROM card_skill_tree_edges WHERE tree_id=?').bind(treeId).all();
    const graph=new Map(); for(const e of (existing.results||[])){const a=graph.get(e.parent_skill_id)||[];a.push(e.child_skill_id);graph.set(e.parent_skill_id,a);}
    const stack=[child],seen=new Set(); let cycle=false; while(stack.length){const current=stack.pop();if(current===parent){cycle=true;break;}if(seen.has(current))continue;seen.add(current);stack.push(...(graph.get(current)||[]));}
    if(cycle) return fail('Essa conexão criaria um ciclo na árvore.');
    const id=uid(); await env.DB.prepare('INSERT OR IGNORE INTO card_skill_tree_edges (id,tree_id,parent_skill_id,child_skill_id) VALUES (?,?,?,?)').bind(id,treeId,parent,child).run();
    await audit(env,user,'card_skill_tree_edge',id,'card_skill_tree_edge_created',{treeId,parent,child});
    return json({ok:true},201);
  }

  if (path === '/api/cards' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT c.*,o.custom_name,o.purchase_price,o.refunded_at,o.refund_amount,COALESCE(NULLIF(o.custom_name,''),c.name) AS display_name, CASE WHEN o.id IS NULL THEN 0 ELSE 1 END AS owned,
      CASE WHEN a.card_id IS NULL THEN 0 ELSE 1 END AS active
      FROM card_catalog c LEFT JOIN card_ownership o ON o.card_id=c.id AND o.user_id=?
      LEFT JOIN active_cards a ON a.card_id=c.id AND a.user_id=? WHERE c.available=1 OR o.id IS NOT NULL ORDER BY c.name`).bind(user.id, user.id).all();
    return json({ cards: rows.results || [] });
  }
  if (path.startsWith('/api/cards/') && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const cardId = path.split('/')[3];
    const card = await env.DB.prepare('SELECT * FROM card_catalog WHERE id=?').bind(cardId).first();
    if (!card) return fail('Card não encontrado.', 404);
    const [reqs, skillSheets] = await Promise.all([
      env.DB.prepare(`SELECT cr.*,rp.title AS rule_title FROM card_requirements cr LEFT JOIN rules_pages rp ON rp.id=cr.rule_page_id WHERE cr.card_id=? ORDER BY cr.sort_order,cr.title`).bind(cardId).all(),
      env.DB.prepare(`SELECT s.id,s.name,s.category,s.description,s.effects_text,s.restrictions_text,link.sort_order FROM card_catalog_skill_sheets link JOIN card_skill_sheets s ON s.id=link.skill_sheet_id WHERE link.card_id=? AND s.is_active=1 ORDER BY link.sort_order,s.name`).bind(cardId).all()
    ]);
    const ownership = await env.DB.prepare('SELECT id,acquired_at,acquisition_note,custom_name,purchase_price,refunded_at,refund_amount FROM card_ownership WHERE card_id=? AND user_id=?').bind(cardId, user.id).first();
    let custom = { attributes: [], abilities: [], items: [] };
    if (ownership) {
      const [attributes, abilities, items] = await Promise.all([
        env.DB.prepare('SELECT name,value FROM card_character_attributes WHERE ownership_id=? ORDER BY sort_order,name').bind(ownership.id).all(),
        env.DB.prepare('SELECT name,category,description FROM card_character_abilities WHERE ownership_id=? ORDER BY created_at DESC').bind(ownership.id).all(),
        env.DB.prepare('SELECT name,quantity,description FROM card_character_items WHERE ownership_id=? ORDER BY name').bind(ownership.id).all()
      ]);
      custom = { attributes:attributes.results || [], abilities:abilities.results || [], items:items.results || [] };
    }
    return json({ card, requirements: reqs.results || [], skillSheets: skillSheets.results || [], owned: !!ownership, ownership, custom });
  }
  if (path === '/api/admin/card-catalog' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const rows = await env.DB.prepare('SELECT id,name,franchise,rarity,available FROM card_catalog ORDER BY name').all();
    return json({ cards: rows.results || [] });
  }

  if (path === '/api/admin/cards' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const name = safeText(data?.name, 120);
    if (!name) return fail('Informe o nome do card.');
    const id = uid();
    const skillSheetIds = [...new Set((Array.isArray(data.skill_sheet_ids) ? data.skill_sheet_ids : []).map(value => safeText(value,80)).filter(Boolean))].slice(0,40);
    if (!skillSheetIds.length) return fail('Selecione ao menos uma ficha-base de habilidade para criar este Card.', 400);
    if (skillSheetIds.length) {
      const placeholders = skillSheetIds.map(() => '?').join(',');
      const validSheets = await env.DB.prepare(`SELECT id FROM card_skill_sheets WHERE is_active=1 AND id IN (${placeholders})`).bind(...skillSheetIds).all();
      if ((validSheets.results || []).length !== skillSheetIds.length) return fail('Uma ou mais fichas de habilidade selecionadas não existem ou estão indisponíveis.', 400);
    }
    const statements = [env.DB.prepare('INSERT INTO card_catalog (id,name,franchise,description,image_url,ficha,rarity) VALUES (?,?,?,?,?,?,?)')
      .bind(id, name, safeText(data.franchise, 100), safeText(data.description, 3000), safeImageUrl(data.image_url), safeText(data.ficha, 10000), safeText(data.rarity, 40))];
    skillSheetIds.forEach((sheetId,index)=>statements.push(env.DB.prepare('INSERT INTO card_catalog_skill_sheets (card_id,skill_sheet_id,sort_order) VALUES (?,?,?)').bind(id,sheetId,index)));
    if (Array.isArray(data.requirements) && data.requirements.length) {
      statements.push(...data.requirements.slice(0, 40).map((r, i) => env.DB.prepare(`INSERT INTO card_requirements (id,card_id,title,description,requirement_type,rule_page_id,external_url,sort_order)
        VALUES (?,?,?,?,?,?,?,?)`).bind(uid(), id, safeText(r.title, 120), safeText(r.description, 1000), safeText(r.requirement_type, 60), safeText(r.rule_page_id, 80) || null, safeHttpUrl(r.external_url), i)));
    }
    await env.DB.batch(statements);
    await audit(env, user, 'card', id, 'card_created', { name, skillSheetIds });
    return json({ ok: true, id }, 201);
  }
  if (path === '/api/admin/card-ownership' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const userId = safeText(data?.user_id, 80); const cardId = safeText(data?.card_id, 80);
    if (!userId || !cardId) return fail('Jogador e card são obrigatórios.');
    const owner = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();
    const card = await env.DB.prepare('SELECT id FROM card_catalog WHERE id=?').bind(cardId).first();
    if (!owner || !card) return fail('Jogador ou card não encontrado.', 404);
    const price=Math.max(0,asInt(data.purchase_price,0));
    await env.DB.prepare('INSERT OR IGNORE INTO card_ownership (id,user_id,card_id,acquisition_note,purchase_price) VALUES (?,?,?,?,?)')
      .bind(uid(),userId,cardId,safeText(data.note,300),price).run();
    await env.DB.prepare('UPDATE card_ownership SET acquisition_note=?,purchase_price=? WHERE user_id=? AND card_id=? AND refunded_at IS NULL').bind(safeText(data.note,300),price,userId,cardId).run();
    let switchResult=null;
    if(data.make_active===true) switchResult=await activateCardForUser(env,userId,cardId,user.id);
    await audit(env,user,'card_ownership',`${userId}:${cardId}`,'card_assigned',{userId,cardId,active:data.make_active===true,purchasePrice:price});
    return json({ok:true,switchResult});
  }

  const cardOwnershipUpdateMatch = path.match(/^\/api\/admin\/card-ownership\/([^/]+)$/);
  if (cardOwnershipUpdateMatch && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const ownershipId=decodeURIComponent(cardOwnershipUpdateMatch[1]);
    const data=await bodyJson(request)||{}; const customName=safeText(data.custom_name,120);
    const ownership=await env.DB.prepare('SELECT id,user_id,card_id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if(!ownership) return fail('Card não encontrado na coleção.',404);
    await env.DB.prepare('UPDATE card_ownership SET custom_name=? WHERE id=?').bind(customName,ownershipId).run();
    await audit(env,user,'card_ownership',ownershipId,'player_card_renamed',{userId:ownership.user_id,cardId:ownership.card_id,customName});
    return json({ok:true});
  }

  const cardOwnershipDeleteMatch = path.match(/^\/api\/admin\/card-ownership\/([^/]+)$/);
  if (cardOwnershipDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const ownershipId = decodeURIComponent(cardOwnershipDeleteMatch[1]);
    const ownership = await env.DB.prepare('SELECT id,user_id,card_id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if (!ownership) return fail('Card não encontrado na coleção deste jogador.', 404);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM active_cards WHERE user_id=? AND card_id=?').bind(ownership.user_id, ownership.card_id),
      env.DB.prepare('DELETE FROM card_ownership WHERE id=?').bind(ownershipId)
    ]);
    await audit(env, user, 'card_ownership', ownershipId, 'card_removed_from_player', { userId:ownership.user_id, cardId:ownership.card_id });
    return json({ ok:true });
  }

  if (path === '/api/admin/card-activate' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const userId = safeText(data.user_id,80); const cardId = safeText(data.card_id,80);
    const owned = await env.DB.prepare('SELECT id FROM card_ownership WHERE user_id=? AND card_id=?').bind(userId,cardId).first();
    if (!owned) return fail('Esse jogador não possui o card selecionado.',404);
    const switchResult=await activateCardForUser(env,userId,cardId,user.id);
    await audit(env,user,'active_card',userId,'admin_active_card_changed',{cardId,...switchResult});
    return json({ok:true,...switchResult});
  }

  if (path === '/api/admin/card-character/attributes' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const ownershipId = safeText(data.ownership_id,80); const name = safeText(data.name,100); const value = safeText(data.value,300);
    if (!ownershipId || !name || !value) return fail('Card, nome do atributo e valor são obrigatórios.');
    const ownership = await env.DB.prepare('SELECT id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if (!ownership) return fail('Propriedade do card não encontrada.',404);
    const id = uid();
    await env.DB.prepare(`INSERT INTO card_character_attributes (id,ownership_id,name,value) VALUES (?,?,?,?)
      ON CONFLICT(ownership_id,name) DO UPDATE SET value=excluded.value`).bind(id,ownershipId,name,value).run();
    await audit(env,user,'card_character_attribute',`${ownershipId}:${name}`,'card_attribute_saved',{name,value});
    return json({ok:true});
  }
  if (path === '/api/admin/card-character/attributes/adjust' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data=await bodyJson(request)||{}; const ownershipId=safeText(data.ownership_id,80); const name=safeText(data.name,100); const delta=Number(data.delta);
    if(!ownershipId||!name||!Number.isInteger(delta)||delta===0||Math.abs(delta)>1000000) return fail('Informe o atributo e uma variação inteira diferente de zero.');
    const current=await env.DB.prepare('SELECT id,value FROM card_character_attributes WHERE ownership_id=? AND name=?').bind(ownershipId,name).first();
    if(!current) return fail('Atributo não encontrado neste card.',404);
    if(!/^-?\d+$/.test(String(current.value))) return fail('Este atributo não possui valor numérico e não pode receber ajuste por pontos.');
    const next=String(Number(current.value)+delta);
    await env.DB.prepare('UPDATE card_character_attributes SET value=? WHERE id=?').bind(next,current.id).run();
    await audit(env,user,'card_character_attribute',current.id,'card_attribute_adjusted',{ownershipId,name,previous:current.value,next,delta});
    return json({ok:true,previous:current.value,value:next,delta});
  }

  const cardAttributeDeleteMatch = path.match(/^\/api\/admin\/card-character\/attributes\/([^/]+)$/);
  if (cardAttributeDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = decodeURIComponent(cardAttributeDeleteMatch[1]);
    const row = await env.DB.prepare('SELECT id,ownership_id,name FROM card_character_attributes WHERE id=?').bind(id).first();
    if (!row) return fail('Atributo de Card não encontrado.',404);
    await env.DB.prepare('DELETE FROM card_character_attributes WHERE id=?').bind(id).run();
    await audit(env,user,'card_character_attribute',id,'card_attribute_removed',{ownershipId:row.ownership_id,name:row.name});
    return json({ok:true});
  }

  if (path === '/api/admin/card-character/abilities' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const ownershipId = safeText(data.ownership_id,80); const name = safeText(data.name,120);
    if (!ownershipId || !name) return fail('Card e nome da habilidade são obrigatórios.');
    const ownership = await env.DB.prepare('SELECT id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if (!ownership) return fail('Propriedade do card não encontrada.',404);
    const id=uid();
    await env.DB.prepare('INSERT INTO card_character_abilities (id,ownership_id,name,category,description,created_by) VALUES (?,?,?,?,?,?)').bind(id,ownershipId,name,safeText(data.category,60)||'Habilidade',safeText(data.description,2000),user.id).run();
    await audit(env,user,'card_character_ability',id,'card_ability_added',{ownershipId,name});
    return json({ok:true,id},201);
  }
  const cardAbilityDeleteMatch = path.match(/^\/api\/admin\/card-character\/abilities\/([^/]+)$/);
  if (cardAbilityDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id=decodeURIComponent(cardAbilityDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,ownership_id,name FROM card_character_abilities WHERE id=?').bind(id).first();
    if(!row) return fail('Habilidade de Card não encontrada.',404);
    await env.DB.prepare('DELETE FROM card_character_abilities WHERE id=?').bind(id).run();
    await audit(env,user,'card_character_ability',id,'card_ability_removed',{ownershipId:row.ownership_id,name:row.name});
    return json({ok:true});
  }

  if (path === '/api/admin/card-character/items' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data=await bodyJson(request)||{}; const ownershipId=safeText(data.ownership_id,80); const name=safeText(data.name,120); const quantity=asInt(data.quantity,1);
    if(!ownershipId||!name||quantity<1||quantity>100000) return fail('Card, item e quantidade válida são obrigatórios.');
    const ownership=await env.DB.prepare('SELECT id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if(!ownership) return fail('Propriedade do card não encontrada.',404);
    const id=uid();
    await env.DB.prepare(`INSERT INTO card_character_items (id,ownership_id,name,quantity,description) VALUES (?,?,?,?,?)
      ON CONFLICT(ownership_id,name) DO UPDATE SET quantity=card_character_items.quantity+excluded.quantity,description=excluded.description,updated_at=datetime('now')`).bind(id,ownershipId,name,quantity,safeText(data.description,1000)).run();
    await audit(env,user,'card_character_item',`${ownershipId}:${name}`,'card_item_added',{ownershipId,name,quantity});
    return json({ok:true},201);
  }
  const cardItemDeleteMatch = path.match(/^\/api\/admin\/card-character\/items\/([^/]+)$/);
  if (cardItemDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id=decodeURIComponent(cardItemDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,ownership_id,name,quantity FROM card_character_items WHERE id=?').bind(id).first();
    if(!row) return fail('Item de Card não encontrado.',404);
    await env.DB.prepare('DELETE FROM card_character_items WHERE id=?').bind(id).run();
    await audit(env,user,'card_character_item',id,'card_item_removed',{ownershipId:row.ownership_id,name:row.name,quantity:row.quantity});
    return json({ok:true});
  }
  if (path === '/api/cards/activate' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request); const cardId = safeText(data?.card_id, 80);
    const owned = await env.DB.prepare('SELECT id FROM card_ownership WHERE user_id=? AND card_id=?').bind(user.id, cardId).first();
    if (!owned) return fail('Você não possui esse card.', 403);
    const switchResult=await activateCardForUser(env,user.id,cardId,user.id);
    await audit(env,user,'active_card',user.id,'active_card_changed',{cardId,...switchResult});
    return json({ok:true,...switchResult});
  }

  if (path === '/api/rules' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const canManage = await canManageRules(env,user);
    const [categories,rows] = await Promise.all([
      env.DB.prepare('SELECT * FROM rules_categories ORDER BY sort_order,name').all(),
      canManage
        ? env.DB.prepare(`SELECT rp.*,rc.name AS category_name FROM rules_pages rp LEFT JOIN rules_categories rc ON rc.id=rp.category_id ORDER BY COALESCE(rc.sort_order,999),rp.title`).all()
        : env.DB.prepare(`SELECT rp.id,rp.title,rp.category,rp.category_id,rp.content,rp.version,rp.updated_at,rp.is_published,rc.name AS category_name FROM rules_pages rp LEFT JOIN rules_categories rc ON rc.id=rp.category_id WHERE rp.is_published=1 ORDER BY COALESCE(rc.sort_order,999),rp.title`).all()
    ]);
    return json({ categories: categories.results || [], rules: rows.results || [], canManage });
  }
  if (path === '/api/admin/rules/categories' && method === 'POST') {
    if (!await canManageRules(env,user)) return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const d=await bodyJson(request)||{};const name=safeText(d.name,80);if(!name)return fail('Informe o nome da categoria.');
    const id=uid();try{await env.DB.prepare('INSERT INTO rules_categories(id,name,description,sort_order,created_by) VALUES(?,?,?,?,?)').bind(id,name,safeText(d.description,300),clamp(asInt(d.sort_order,0),0,9999),user.id).run();}
    catch(e){return fail('Já existe uma categoria com esse nome.');}
    await audit(env,user,'rules_category',id,'rules_category_created',{name});return json({ok:true,id},201);
  }
  const rulesCategoryMatch=path.match(/^\/api\/admin\/rules\/categories\/([^/]+)$/);
  if(rulesCategoryMatch&&method==='PATCH'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulesCategoryMatch[1]),d=await bodyJson(request)||{},name=safeText(d.name,80);if(!name)return fail('Informe o nome da categoria.');
    try{await env.DB.prepare("UPDATE rules_categories SET name=?,description=?,sort_order=?,updated_at=datetime('now') WHERE id=?").bind(name,safeText(d.description,300),clamp(asInt(d.sort_order,0),0,9999),id).run();}
    catch(e){return fail('Já existe uma categoria com esse nome.');}
    await env.DB.prepare('UPDATE rules_pages SET category=? WHERE category_id=?').bind(name,id).run();await audit(env,user,'rules_category',id,'rules_category_updated',{name});return json({ok:true});
  }
  if(rulesCategoryMatch&&method==='DELETE'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulesCategoryMatch[1]);const count=await env.DB.prepare('SELECT COUNT(*) AS n FROM rules_pages WHERE category_id=?').bind(id).first();if(Number(count?.n||0)>0)return fail('Mova ou exclua as explicações desta categoria antes de removê-la.');
    await env.DB.prepare('DELETE FROM rules_categories WHERE id=?').bind(id).run();await audit(env,user,'rules_category',id,'rules_category_deleted',{});return json({ok:true});
  }
  if (path === '/api/admin/rules' && method === 'POST') {
    if (!await canManageRules(env,user)) return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const data = await bodyJson(request); const title = safeText(data?.title, 150); const content = safeText(data?.content, 20000);
    if (!title || !content) return fail('Título e conteúdo são obrigatórios.');
    let categoryId=safeText(data.category_id,80);let category=await env.DB.prepare('SELECT id,name FROM rules_categories WHERE id=?').bind(categoryId).first();
    if(!category){const legacy=safeText(data.category,80)||'Geral';category=await env.DB.prepare('SELECT id,name FROM rules_categories WHERE name=? COLLATE NOCASE').bind(legacy).first();if(!category){const id=uid();await env.DB.prepare('INSERT INTO rules_categories(id,name,description,sort_order,created_by) VALUES(?,?,?,?,?)').bind(id,legacy,'',999,user.id).run();category={id,name:legacy};}}
    const id = uid();
    await env.DB.prepare('INSERT INTO rules_pages (id,title,category,category_id,content,version,is_published,created_by) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, title, category.name, category.id, content, safeText(data.version, 20) || '1.0', data.is_published === false ? 0 : 1, user.id).run();
    await audit(env, user, 'rule', id, 'rule_created', { title,category:category.name });
    return json({ ok: true, id }, 201);
  }
  const rulePageMatch=path.match(/^\/api\/admin\/rules\/([^/]+)$/);
  if(rulePageMatch&&method==='PATCH'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulePageMatch[1]),d=await bodyJson(request)||{},title=safeText(d.title,150),content=safeText(d.content,20000);if(!title||!content)return fail('Título e conteúdo são obrigatórios.');
    const category=await env.DB.prepare('SELECT id,name FROM rules_categories WHERE id=?').bind(safeText(d.category_id,80)).first();if(!category)return fail('Selecione uma categoria válida.');
    await env.DB.prepare("UPDATE rules_pages SET title=?,category=?,category_id=?,content=?,version=?,is_published=?,updated_at=datetime('now') WHERE id=?").bind(title,category.name,category.id,content,safeText(d.version,20)||'1.0',d.is_published===false?0:1,id).run();
    await audit(env,user,'rule',id,'rule_updated',{title,category:category.name});return json({ok:true});
  }
  if(rulePageMatch&&method==='DELETE'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulePageMatch[1]);await env.DB.prepare('DELETE FROM rules_pages WHERE id=?').bind(id).run();await audit(env,user,'rule',id,'rule_deleted',{});return json({ok:true});
  }

  if (path === '/api/teams' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;const mode=url.searchParams.get('mode')==='scene'?'scene':'card';
    const rows = await env.DB.prepare(`SELECT t.*,u.display_name AS leader,v.display_name AS vice_leader,
      (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id=t.id) AS member_count,
      (SELECT GROUP_CONCAT(um.display_name, ', ') FROM team_members tm2 JOIN users um ON um.id=tm2.user_id WHERE tm2.team_id=t.id) AS member_names,
      EXISTS(SELECT 1 FROM team_members tm WHERE tm.team_id=t.id AND tm.user_id=?) AS is_member,
      (t.leader_user_id=? OR t.vice_leader_user_id=?) AS is_lead,
      CASE WHEN ?='master' OR t.leader_user_id=? OR t.vice_leader_user_id=? OR EXISTS(
        SELECT 1 FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id JOIN hv_role_permissions p ON p.role_id=r.id
        WHERE ur.user_id=? AND r.active=1 AND p.module='teams' AND p.action='manage'
          AND (p.mode_scope='both' OR p.mode_scope=t.mode) AND (ur.mode='shared' OR ur.mode=t.mode)
          AND (r.mode_scope='both' OR r.mode_scope=t.mode) AND (ur.organization_key='shared' OR ur.organization_key=t.organization_key)
      ) THEN 1 ELSE 0 END AS can_manage
      FROM teams t LEFT JOIN users u ON u.id=t.leader_user_id LEFT JOIN users v ON v.id=t.vice_leader_user_id
      WHERE t.mode=? ORDER BY t.name`).bind(user.id,user.id,user.id,user.role,user.id,user.id,user.id,mode).all();
    const memberRows=await env.DB.prepare(`SELECT tm.team_id,tm.user_id,u.display_name,u.username FROM team_members tm JOIN users u ON u.id=tm.user_id JOIN teams t ON t.id=tm.team_id WHERE t.mode=? ORDER BY u.display_name`).bind(mode).all();
    const membersByTeam=new Map();for(const m of memberRows.results||[]){if(!membersByTeam.has(m.team_id))membersByTeam.set(m.team_id,[]);membersByTeam.get(m.team_id).push(m);}
    return json({ teams:(rows.results||[]).map(t=>({...t,members:membersByTeam.get(t.id)||[]})), mode, canManage: user.role==='master'||await hasPermission(env,user,'teams','manage',mode) });
  }
  if (path === '/api/admin/teams' && method === 'POST') {
    const d=await bodyJson(request)||{},mode=d.mode==='scene'?'scene':'card';const org=safeText(d.organization_key,80)||(mode==='scene'?'scene':'card');if(user.role!=='master'&&!await hasOrganizationPermission(env,user,'teams','manage',mode,org))return fail('Permissão necessária: Líder ou Vice-líder da organização selecionada.',403);
    const name=safeText(d.name,100);if(!name)return fail('Informe o nome do time.');const id=uid(),leader=safeText(d.leader_user_id,80)||user.id,vice=safeText(d.vice_leader_user_id,80)||null;
    await env.DB.prepare('INSERT INTO teams(id,name,description,leader_user_id,created_by,mode,organization_key,vice_leader_user_id) VALUES(?,?,?,?,?,?,?,?)').bind(id,name,safeText(d.description,1000),leader,user.id,mode,org,vice).run();
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,leader),...(vice?[env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,vice)]:[])]);
    await audit(env,user,'team',id,'team_created',{name,mode,leader,vice});return json({ok:true,id},201);
  }
  const teamEditMatch=path.match(/^\/api\/admin\/teams\/([^/]+)$/);
  if(teamEditMatch&&method==='PATCH'){
    const id=decodeURIComponent(teamEditMatch[1]),old=await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();if(!old)return fail('Time não encontrado.',404);
    if(user.role!=='master'&&user.id!==old.leader_user_id&&user.id!==old.vice_leader_user_id&&!await hasOrganizationPermission(env,user,'teams','manage',old.mode,old.organization_key))return fail('Permissão necessária: Líder ou Vice-líder desta organização.',403);
    const d=await bodyJson(request)||{},name=safeText(d.name,100)||old.name,leader=safeText(d.leader_user_id,80)||old.leader_user_id,vice=safeText(d.vice_leader_user_id,80)||null,newOrg=safeText(d.organization_key,80)||old.organization_key;
    if(user.role!=='master'&&newOrg!==old.organization_key&&!await hasOrganizationPermission(env,user,'teams','manage',old.mode,newOrg))return fail('Você não pode transferir a equipe para outra organização.',403);
    await env.DB.prepare('UPDATE teams SET name=?,description=?,leader_user_id=?,vice_leader_user_id=?,organization_key=? WHERE id=?').bind(name,safeText(d.description,1000),leader,vice,newOrg,id).run();
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,leader),...(vice?[env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,vice)]:[])]);await audit(env,user,'team',id,'team_updated',{before:old,after:{name,leader,vice}});return json({ok:true});
  }
  if(path.match(/^\/api\/admin\/teams\/[^/]+\/members$/)&&method==='POST'){
    const id=path.split('/')[4],team=await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();if(!team)return fail('Time não encontrado.',404);if(user.role!=='master'&&user.id!==team.leader_user_id&&user.id!==team.vice_leader_user_id&&!await hasOrganizationPermission(env,user,'teams','manage',team.mode,team.organization_key))return fail('Permissão necessária: Líder ou Vice-líder desta organização.',403);
    const d=await bodyJson(request)||{},member=safeText(d.user_id,80);if(!member)return fail('Selecione a conta.');await env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,member).run();await audit(env,user,'team',id,'team_member_added',{userId:member});return json({ok:true});
  }
  const teamMemberDelete=path.match(/^\/api\/admin\/teams\/([^/]+)\/members\/([^/]+)$/);
  if(teamMemberDelete&&method==='DELETE'){
    const id=decodeURIComponent(teamMemberDelete[1]),member=decodeURIComponent(teamMemberDelete[2]),team=await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();if(!team)return fail('Time não encontrado.',404);if(user.role!=='master'&&user.id!==team.leader_user_id&&user.id!==team.vice_leader_user_id&&!await hasOrganizationPermission(env,user,'teams','manage',team.mode,team.organization_key))return fail('Permissão necessária: Líder ou Vice-líder desta organização.',403);
    if(member===team.leader_user_id||member===team.vice_leader_user_id)return fail('Defina outra liderança antes de remover o líder ou vice-líder.');await env.DB.prepare('DELETE FROM team_members WHERE team_id=? AND user_id=?').bind(id,member).run();await audit(env,user,'team',id,'team_member_removed',{userId:member});return json({ok:true});
  }
  if (path.startsWith('/api/teams/') && path.endsWith('/join') && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;const teamId=path.split('/')[3],exists=await env.DB.prepare('SELECT id FROM teams WHERE id=?').bind(teamId).first();if(!exists)return fail('Time não encontrado.',404);await env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(teamId,user.id).run();await audit(env,user,'team',teamId,'member_joined',{userId:user.id});return json({ok:true});
  }

  if (path === '/api/events' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT e.*,t.name AS team_name,
      (SELECT COUNT(*) FROM event_participants ep WHERE ep.event_id=e.id) AS participant_count,
      EXISTS(SELECT 1 FROM event_participants ep WHERE ep.event_id=e.id AND ep.user_id=?) AS joined
      FROM events e LEFT JOIN teams t ON t.id=e.team_id ORDER BY e.starts_at`).bind(user.id).all();
    return json({ events: rows.results || [], canManage: await hasPermission(env,user,'events','manage','card') });
  }
  if (path === '/api/admin/events' && method === 'POST') {
    if(!await hasPermission(env,user,'events','manage','card'))return fail('Permissão necessária: Organizador de Eventos ou Mestre.',403);
    const data = await bodyJson(request); const title = safeText(data?.title, 150); const startsAt = safeText(data?.starts_at, 40);
    if (!title || !startsAt || Number.isNaN(Date.parse(startsAt))) return fail('Informe título e data válida para o evento.');
    const id = uid();
    await env.DB.prepare(`INSERT INTO events (id,title,description,starts_at,ends_at,location,requirements,team_id,created_by)
      VALUES (?,?,?,?,?,?,?,?,?)`).bind(id, title, safeText(data.description, 3000), startsAt, safeText(data.ends_at, 40) || null,
      safeText(data.location, 150), safeText(data.requirements, 1000), safeText(data.team_id, 80) || null, user.id).run();
    await audit(env, user, 'event', id, 'event_created', { title, startsAt });
    return json({ ok: true, id }, 201);
  }
  if (path.startsWith('/api/events/') && path.endsWith('/join') && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const eventId = path.split('/')[3];
    const exists = await env.DB.prepare("SELECT id FROM events WHERE id=? AND status IN ('scheduled','ongoing')").bind(eventId).first();
    if (!exists) return fail('Evento não disponível.', 404);
    await env.DB.prepare('INSERT OR IGNORE INTO event_participants (event_id,user_id) VALUES (?,?)').bind(eventId, user.id).run();
    await audit(env, user, 'event', eventId, 'player_joined', { userId: user.id });
    return json({ ok: true });
  }

  if (path === '/api/arena/seasons' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT s.id,s.week_start,s.week_end,s.created_at,
      (SELECT COUNT(*) FROM arena_entries e WHERE e.season_id=s.id) AS participants
      FROM arena_seasons s ORDER BY s.week_start DESC LIMIT 24`).all();
    return json({ seasons: rows.results || [] });
  }

  if (path === '/api/arena' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const season = await ensureArenaSeason(env);
    const rows = await env.DB.prepare(`SELECT ae.position,u.id,u.display_name,
      sc.name AS scene_name,COALESCE(NULLIF(co.custom_name,''),cc.name) AS card_name
      FROM arena_entries ae JOIN users u ON u.id=ae.user_id
      LEFT JOIN scene_characters sc ON sc.user_id=u.id
      LEFT JOIN active_cards ac ON ac.user_id=u.id LEFT JOIN card_catalog cc ON cc.id=ac.card_id
      LEFT JOIN card_ownership co ON co.user_id=u.id AND co.card_id=ac.card_id
      WHERE ae.season_id=? ORDER BY ae.position`).bind(season.id).all();
    const myEntry = (rows.results || []).find(x => x.id === user.id) || null;
    return json({ season, entries: rows.results || [], myEntry });
  }

  if (path === '/api/rounds' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT r.*,s.title AS scene_title,sc.name AS character_name,u.display_name AS player_name
        FROM scene_rounds r JOIN scenes s ON s.id=r.scene_id JOIN scene_characters sc ON sc.id=r.character_id
        JOIN users u ON u.id=sc.user_id ORDER BY r.created_at DESC LIMIT 100`).all()
      : await env.DB.prepare(`SELECT r.*,s.title AS scene_title,sc.name AS character_name
        FROM scene_rounds r JOIN scenes s ON s.id=r.scene_id JOIN scene_characters sc ON sc.id=r.character_id
        WHERE sc.user_id=? ORDER BY r.created_at DESC LIMIT 100`).bind(user.id).all();
    return json({ rounds: rows.results || [] });
  }

  if (path === '/api/engine/preview' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const character = await env.DB.prepare(`SELECT sc.id,sc.name,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,
      sb.hunger,sb.thirst,sb.sleep FROM scene_characters sc JOIN scene_attributes sa ON sa.character_id=sc.id
      JOIN survival_bars sb ON sb.character_id=sc.id WHERE sc.id=?`).bind(characterId).first();
    if (!character) return fail('Personagem não encontrado.', 404);
    const raw = asInt(data.raw_roll, 0);
    if (raw < 1 || raw > 100) return fail('A rolagem precisa estar entre 1 e 100.');
    const modifier = asInt(data.modifier, 0);
    const finalRoll = raw + modifier;
    const outcome = finalRoll <= 5 ? 'Falha crítica' : finalRoll <= 35 ? 'Falha' : finalRoll <= 60 ? 'Sucesso com custo' : finalRoll <= 95 ? 'Sucesso' : 'Sucesso crítico';
    const actionType = ['strong','common','dodge','none'].includes(data.action_type) ? data.action_type : 'none';
    const vigorCost = actionType === 'strong' ? 10 : actionType === 'common' ? 3 : actionType === 'dodge' ? 5 : 0;
    const vigorAfter = clamp(character.vigor - vigorCost, 0, 100);
    const vigorPenalty = Math.max(0, 50 - character.vigor);
    const hungerPenalty = Math.max(0, 50 - character.hunger);
    const thirstPenalty = Math.max(0, 50 - character.thirst);
    const sleepPenalty = Math.max(0, 50 - character.sleep);
    const imbalance = character.strength - character.physical_resistance;
    const hpCostPercent = actionType === 'strong' && imbalance > 3 ? imbalance - 3 : 0;
    const fractureChance = outcome === 'Falha' || outcome === 'Falha crítica' ? Math.min(50, Math.max(0, imbalance - 3) * 5) : 0;
    const severeInjury = imbalance >= 15 && outcome === 'Falha crítica';
    const resistanceReduction = Math.min(60, Math.max(0, character.physical_resistance * 2));
    const hours = Math.max(0, Math.min(48, Number(data.hours ?? 0.5)));
    if (!Number.isFinite(hours)) return fail('Duração inválida.');
    const vigorDecayReduction = Math.min(40, Math.max(0, character.vigor - 10) * 2);
    const heavyMultiplier = data.heavy_action === true ? 1.5 : 1;
    const survivalFactor = (1 - vigorDecayReduction / 100) * heavyMultiplier;
    const hungerLoss = 4 * hours * survivalFactor;
    const thirstLoss = 6 * hours * survivalFactor;
    const sleepLoss = 3 * hours;
    const nextHunger = Math.max(0, character.hunger - hungerLoss);
    const nextThirst = Math.max(0, character.thirst - thirstLoss);
    const nextSleep = Math.max(0, character.sleep - sleepLoss);
    return json({
      character: character.name,
      roll: { raw, modifier, final: finalRoll, outcome },
      attributes: { imbalance, vigorCost, vigorAfter, vigorPenalty, hungerPenalty, thirstPenalty, sleepPenalty,
        resistanceReductionPercent: resistanceReduction, hpCostPercent, fractureChancePercent: fractureChance, severeInjury,
        lowIntelligenceComplexAction: character.intelligence < 10 && data.complex_action === true,
        lowPerceptionAmbushRisk: character.perception < 10 && data.ambush === true,
        perceptionWithoutReaction: character.perception >= 10 && character.vigor < 5 },
      survival: { hours, heavyAction: data.heavy_action === true, vigorDecayReductionPercent: vigorDecayReduction,
        hungerBefore: character.hunger, hungerAfterPreview: Number(nextHunger.toFixed(2)),
        thirstBefore: character.thirst, thirstAfterPreview: Number(nextThirst.toFixed(2)),
        sleepBefore: character.sleep, sleepAfterPreview: Number(nextSleep.toFixed(2)),
        hungerHpDrainPerHourAfterZeroPercent: nextHunger === 0 ? 2 : 0,
        thirstHpDrainPerHourAfterZeroPercent: nextThirst === 0 ? 5 : 0,
        sleepCollapse: nextSleep === 0 },
      warning: 'Prévia matemática. Nenhuma ficha foi alterada. O Mestre decide custos, ferimentos, consequências narrativas e confirma os valores.'
    });
  }

  if (path === '/api/admin/secrets' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const characterId = safeText(url.searchParams.get('character_id'), 80);
    if (!characterId) return fail('Informe character_id.');
    const [unlocked, observations] = await Promise.all([
      env.DB.prepare('SELECT * FROM secret_attributes WHERE character_id=? ORDER BY attribute_key').bind(characterId).all(),
      env.DB.prepare('SELECT * FROM secret_observations WHERE character_id=? ORDER BY created_at DESC').bind(characterId).all()
    ]);
    return json({ attributes: unlocked.results || [], observations: observations.results || [] });
  }
  if (path === '/api/admin/secrets/observations' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const validKeys = ['vitalidade','resistencia_a_dor','ossos_reforcados','controle_de_si','instinto','precisao'];
    const characterId = safeText(data?.character_id, 80); const key = safeText(data?.attribute_key, 60);
    const observation = safeText(data?.observation, 2000);
    if (!validKeys.includes(key) || !characterId || !observation) return fail('Personagem, atributo secreto válido e observação são obrigatórios.');
    const exists = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!exists) return fail('Personagem não encontrado.', 404);
    const id = uid();
    await env.DB.prepare('INSERT INTO secret_observations (id,character_id,attribute_key,observation,scene_id,created_by) VALUES (?,?,?,?,?,?)')
      .bind(id, characterId, key, observation, safeText(data.scene_id, 80) || null, user.id).run();
    await audit(env, user, 'secret_observation', id, 'secret_pattern_observed', { characterId, key });
    return json({ ok: true, id }, 201);
  }
  if (path === '/api/admin/secrets/unlock' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const validKeys = ['vitalidade','resistencia_a_dor','ossos_reforcados','controle_de_si','instinto','precisao'];
    const characterId = safeText(data?.character_id, 80); const key = safeText(data?.attribute_key, 60);
    if (!validKeys.includes(key) || !characterId) return fail('Personagem e atributo secreto válido são obrigatórios.');
    await env.DB.prepare(`INSERT INTO secret_attributes (id,character_id,attribute_key,unlocked,unlocked_at,master_notes)
      VALUES (?,?,?,1,datetime('now'),?) ON CONFLICT(character_id,attribute_key) DO UPDATE SET unlocked=1,unlocked_at=datetime('now'),master_notes=excluded.master_notes`)
      .bind(uid(), characterId, key, safeText(data.notes, 2000)).run();
    await audit(env, user, 'secret_attribute', `${characterId}:${key}`, 'secret_attribute_unlocked', { characterId, key });
    return json({ ok: true });
  }

  if (path === '/api/recipes' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    let rows;
    if (user.role === 'master') {
      rows = await env.DB.prepare(`SELECT r.*,0 AS unlocked FROM recipes r ORDER BY r.name`).all();
    } else {
      rows = await env.DB.prepare(`SELECT r.*,1 AS unlocked FROM recipes r
        JOIN unlocked_recipes ur ON ur.recipe_id=r.id
        JOIN scene_characters sc ON sc.id=ur.character_id
        WHERE sc.user_id=? ORDER BY r.name`).bind(user.id).all();
    }
    const recipes = [];
    for (const recipe of rows.results || []) {
      const ingredients = await env.DB.prepare('SELECT item_name,quantity FROM recipe_ingredients WHERE recipe_id=? ORDER BY item_name').bind(recipe.id).all();
      recipes.push({ ...recipe, ingredients: ingredients.results || [] });
    }
    return json({ recipes });
  }
  if (path === '/api/admin/recipes' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const name = safeText(data?.name, 120);
    const resultName = safeText(data?.result_item_name, 120);
    const ingredients = Array.isArray(data?.ingredients) ? data.ingredients.slice(0, 30) : [];
    if (!name || !resultName || !ingredients.length) return fail('Nome, resultado e ao menos um ingrediente são obrigatórios.');
    const normalized = ingredients.map(x => ({ name: safeText(x.item_name, 120), quantity: asInt(x.quantity, 0) })).filter(x => x.name && x.quantity > 0);
    if (!normalized.length) return fail('Informe ingredientes com quantidades positivas.');
    const id = uid();
    const statements = [env.DB.prepare(`INSERT INTO recipes (id,name,description,tool_required,result_item_name,result_category,result_quantity,result_description,created_by)
      VALUES (?,?,?,?,?,?,?,?,?)`).bind(id, name, safeText(data.description, 2000), safeText(data.tool_required, 120), resultName,
      safeText(data.result_category, 60) || 'Item', Math.max(1, asInt(data.result_quantity, 1)), safeText(data.result_description, 1000), user.id),
      ...normalized.map(x => env.DB.prepare('INSERT INTO recipe_ingredients (recipe_id,item_name,quantity) VALUES (?,?,?)').bind(id, x.name, x.quantity))];
    try { await env.DB.batch(statements); } catch { return fail('Não foi possível cadastrar a receita. Verifique duplicidade ou ingredientes.', 409); }
    await audit(env, user, 'recipe', id, 'recipe_created', { name, ingredients: normalized });
    return json({ ok: true, id }, 201);
  }
  if (path === '/api/admin/recipes/unlock' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80); const recipeId = safeText(data?.recipe_id, 80);
    const char = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    const recipe = await env.DB.prepare('SELECT id FROM recipes WHERE id=?').bind(recipeId).first();
    if (!char || !recipe) return fail('Personagem ou receita não encontrados.', 404);
    await env.DB.prepare('INSERT OR IGNORE INTO unlocked_recipes (character_id,recipe_id,unlocked_by,note) VALUES (?,?,?,?)')
      .bind(characterId, recipeId, user.id, safeText(data.note, 500)).run();
    await audit(env, user, 'recipe_unlock', `${characterId}:${recipeId}`, 'recipe_unlocked', { characterId, recipeId });
    return json({ ok: true });
  }
  if (path === '/api/crafting' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request);
    const recipeId = safeText(data?.recipe_id, 80);
    const characterId = user.role === 'master' ? safeText(data?.character_id, 80) : safeText((await env.DB.prepare('SELECT id FROM scene_characters WHERE user_id=?').bind(user.id).first())?.id, 80);
    if (!characterId || !recipeId) return fail('Personagem e receita são obrigatórios.');
    const character = user.role === 'master'
      ? await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first()
      : await env.DB.prepare('SELECT id FROM scene_characters WHERE id=? AND user_id=?').bind(characterId, user.id).first();
    if (!character) return fail('Personagem não encontrado ou sem permissão.', 404);
    const recipe = await env.DB.prepare('SELECT * FROM recipes WHERE id=?').bind(recipeId).first();
    if (!recipe) return fail('Receita não encontrada.', 404);
    const unlocked = await env.DB.prepare('SELECT 1 AS ok FROM unlocked_recipes WHERE character_id=? AND recipe_id=?').bind(characterId, recipeId).first();
    if (!unlocked && user.role !== 'master') return fail('Esta receita ainda não foi desbloqueada para o personagem.', 403);
    const ingredients = await env.DB.prepare('SELECT item_name,quantity FROM recipe_ingredients WHERE recipe_id=?').bind(recipeId).all();
    for (const ingredient of (ingredients.results || [])) {
      const item = await env.DB.prepare('SELECT quantity FROM scene_inventory WHERE character_id=? AND item_name=?').bind(characterId, ingredient.item_name).first();
      if (!item || item.quantity < ingredient.quantity) return fail(`Recursos insuficientes: ${ingredient.item_name}.`, 409);
    }
    if (recipe.tool_required) {
      const tool = await env.DB.prepare('SELECT quantity FROM scene_inventory WHERE character_id=? AND item_name=?').bind(characterId, recipe.tool_required).first();
      if (!tool || tool.quantity < 1) return fail(`Ferramenta necessária não encontrada: ${recipe.tool_required}.`, 409);
    }
    const statements = (ingredients.results || []).map(ingredient => env.DB.prepare(
      'UPDATE scene_inventory SET quantity=quantity-?,updated_at=datetime(\'now\') WHERE character_id=? AND item_name=?'
    ).bind(ingredient.quantity, characterId, ingredient.item_name));
    statements.push(env.DB.prepare(`INSERT INTO scene_inventory (id,character_id,item_name,category,quantity,description)
      VALUES (?,?,?,?,?,?) ON CONFLICT(character_id,item_name) DO UPDATE SET quantity=scene_inventory.quantity+excluded.quantity,category=excluded.category,description=excluded.description,updated_at=datetime('now')`)
      .bind(uid(), characterId, recipe.result_item_name, recipe.result_category, recipe.result_quantity, recipe.result_description));
    const historyId = uid();
    statements.push(env.DB.prepare('INSERT INTO crafting_history (id,character_id,recipe_id,result_item_name,result_quantity,crafted_by) VALUES (?,?,?,?,?,?)')
      .bind(historyId, characterId, recipeId, recipe.result_item_name, recipe.result_quantity, user.id));
    try { await env.DB.batch(statements); } catch { return fail('Crafting interrompido: o inventário mudou ou algum ingrediente ficou insuficiente. Nenhum recurso foi consumido.', 409); }
    await audit(env, user, 'crafting', historyId, 'recipe_crafted', { characterId, recipeId, result: recipe.result_item_name, quantity: recipe.result_quantity });
    return json({ ok: true, result_item: recipe.result_item_name, quantity: recipe.result_quantity });
  }

  if (path === '/api/creatures' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare('SELECT * FROM creatures ORDER BY creature_type,name').all()
      : await env.DB.prepare("SELECT * FROM creatures WHERE status!='hidden' ORDER BY creature_type,name").all();
    return json({ creatures: rows.results || [] });
  }
  if (path === '/api/admin/creatures' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request); const name = safeText(data?.name, 120);
    if (!name) return fail('Informe o nome da criatura.');
    const type = data.creature_type === 'boss' ? 'boss' : 'monster';
    const status = ['hidden','discovered','defeated'].includes(data.status) ? data.status : 'discovered';
    const id = uid();
    await env.DB.prepare(`INSERT INTO creatures (id,name,creature_type,description,hp,stats_json,abilities_text,resistances_text,weaknesses_text,drops_text,status,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,name,type,safeText(data.description,3000),data.hp===undefined||data.hp===''?null:Math.max(0,asInt(data.hp,0)),
      JSON.stringify(data.stats||{}),safeText(data.abilities_text,3000),safeText(data.resistances_text,2000),safeText(data.weaknesses_text,2000),safeText(data.drops_text,3000),status,user.id).run();
    await audit(env, user, 'creature', id, 'creature_created', { name, type });
    return json({ ok: true, id }, 201);
  }
  if (path.startsWith('/api/admin/creatures/') && path.endsWith('/status') && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = path.split('/')[4]; const data = await bodyJson(request);
    if (!['hidden','discovered','defeated'].includes(data?.status)) return fail('Estado inválido.');
    const result = await env.DB.prepare('UPDATE creatures SET status=? WHERE id=?').bind(data.status,id).run();
    if (!result.meta?.changes) return fail('Criatura não encontrada.',404);
    await audit(env,user,'creature',id,'creature_status_changed',{status:data.status});
    return json({ok:true});
  }

  if (path === '/api/missions' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT m.*,EXISTS(SELECT 1 FROM mission_participants mp WHERE mp.mission_id=m.id AND mp.user_id=?) AS joined FROM missions m ORDER BY m.created_at DESC`).bind(user.id).all()
      : await env.DB.prepare(`SELECT m.*,EXISTS(SELECT 1 FROM mission_participants mp WHERE mp.mission_id=m.id AND mp.user_id=?) AS joined FROM missions m WHERE m.status!='hidden' ORDER BY m.created_at DESC`).bind(user.id).all();
    return json({ missions: rows.results || [] });
  }
  if (path === '/api/admin/missions' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request); const title = safeText(data?.title,150);
    if (!title) return fail('Informe o nome da missão.');
    const objectives = Array.isArray(data.objectives) ? data.objectives.slice(0,50).map(x=>safeText(x,300)).filter(Boolean) : [];
    const status = ['hidden','available','active'].includes(data.status) ? data.status : 'available';
    const id = uid();
    await env.DB.prepare(`INSERT INTO missions (id,title,description,mission_type,difficulty,objectives_json,requirements,rewards_text,status,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(id,title,safeText(data.description,5000),safeText(data.mission_type,60)||'secondary',safeText(data.difficulty,60),JSON.stringify(objectives),safeText(data.requirements,2000),safeText(data.rewards_text,2000),status,user.id).run();
    await audit(env,user,'mission',id,'mission_created',{title});
    return json({ok:true,id},201);
  }
  if (path.startsWith('/api/missions/') && path.endsWith('/join') && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const id=path.split('/')[3];
    const mission=await env.DB.prepare("SELECT id FROM missions WHERE id=? AND status IN ('available','active')").bind(id).first();
    if(!mission) return fail('Missão não disponível.',404);
    await env.DB.prepare('INSERT OR IGNORE INTO mission_participants (mission_id,user_id) VALUES (?,?)').bind(id,user.id).run();
    await audit(env,user,'mission',id,'mission_joined',{userId:user.id});
    return json({ok:true});
  }
  if (path.startsWith('/api/admin/missions/') && path.endsWith('/status') && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id=path.split('/')[4]; const data=await bodyJson(request);
    if(!['hidden','available','active','completed','failed','cancelled'].includes(data?.status)) return fail('Estado inválido.');
    const result=await env.DB.prepare("UPDATE missions SET status=?,updated_at=datetime('now') WHERE id=?").bind(data.status,id).run();
    if(!result.meta?.changes) return fail('Missão não encontrada.',404);
    await audit(env,user,'mission',id,'mission_status_changed',{status:data.status});
    return json({ok:true});
  }

  if (path === '/api/pets' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT p.*,cp.character_id,cp.is_public,sc.name AS character_name,u.display_name AS player_name,cp.relationship FROM pets p LEFT JOIN character_pets cp ON cp.pet_id=p.id LEFT JOIN scene_characters sc ON sc.id=cp.character_id LEFT JOIN users u ON u.id=sc.user_id ORDER BY p.name`).all()
      : await env.DB.prepare(`SELECT p.*,cp.character_id,cp.is_public,sc.name AS character_name,cp.relationship FROM pets p JOIN character_pets cp ON cp.pet_id=p.id JOIN scene_characters sc ON sc.id=cp.character_id WHERE sc.user_id=? ORDER BY p.name`).bind(user.id).all();
    const pets=[];
    for(const pet of (rows.results||[])){const abilities=await env.DB.prepare('SELECT id,name,category,description FROM pet_abilities WHERE pet_id=? ORDER BY created_at DESC').bind(pet.id).all();pets.push({...pet,abilities:abilities.results||[]});}
    return json({ pets });
  }
  if (path === '/api/admin/pets' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request); const name = safeText(data?.name,120); const characterId = safeText(data?.character_id,80);
    if(!name || !characterId) return fail('Nome do pet e personagem são obrigatórios.');
    const char=await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if(!char) return fail('Personagem não encontrado.',404);
    const id=uid();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO pets (id,name,species,description,capabilities_text,restrictions_text,image_url,created_by) VALUES (?,?,?,?,?,?,?,?)').bind(id,name,safeText(data.species,100),safeText(data.description,2000),safeText(data.capabilities_text,2000),safeText(data.restrictions_text,2000),safeImageUrl(data.image_url),user.id),
      env.DB.prepare('INSERT INTO character_pets (character_id,pet_id,relationship) VALUES (?,?,?)').bind(characterId,id,safeText(data.relationship,80)||'pet')
    ]);
    await audit(env,user,'pet',id,'pet_linked',{characterId,name});
    return json({ok:true,id},201);
  }

  if(path==='/api/admin/pet-abilities' && method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const data=await bodyJson(request)||{};const petId=safeText(data.pet_id,80);const name=safeText(data.name,120);
    if(!petId||!name)return fail('Pet e nome da habilidade são obrigatórios.');
    const pet=await env.DB.prepare('SELECT id,name FROM pets WHERE id=?').bind(petId).first();if(!pet)return fail('Pet não encontrado.',404);
    const id=uid();await env.DB.prepare('INSERT INTO pet_abilities (id,pet_id,name,category,description,created_by) VALUES (?,?,?,?,?,?)').bind(id,petId,name,safeText(data.category,60)||'Habilidade',safeText(data.description,2000),user.id).run();
    await audit(env,user,'pet_ability',id,'pet_ability_added',{petId,name});return json({ok:true,id},201);
  }
  const petAbilityDeleteMatch=path.match(/^\/api\/admin\/pet-abilities\/([^/]+)$/);
  if(petAbilityDeleteMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(petAbilityDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,pet_id,name FROM pet_abilities WHERE id=?').bind(id).first();if(!row)return fail('Habilidade do pet não encontrada.',404);
    await env.DB.prepare('DELETE FROM pet_abilities WHERE id=?').bind(id).run();await audit(env,user,'pet_ability',id,'pet_ability_removed',{petId:row.pet_id,name:row.name});return json({ok:true});
  }

  if (path === '/api/admin/audit' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT a.*,u.display_name AS actor FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 200`).all();
    return json({ logs: rows.results || [] });
  }

  return fail('Rota da API não encontrada.', 404);
}

export default {
  async scheduled(event, env, ctx) {
    const at = new Date(event.scheduledTime || Date.now());
    ctx.waitUntil((async()=>{
      // O fechamento diário do HAREX continua ocorrendo apenas no cron diário 23:00 UTC.
      // Os crons de 15 minutos usados pela simulação não repetem pagamentos/fechamentos.
      if(at.getUTCMinutes()===0 && at.getUTCHours()===23){
        const payroll = await processDailyCardPayroll(env, at);
        const closing = await createDailyCardClosing(env, at);
        console.log(JSON.stringify({component:'harex-daily-close',periodKey:payroll.periodKey,paidUsers:payroll.paidUsers,closingId:closing.closingId}));
      }
      try {
        const world = await processWorldAutomaticCycles(env,at);
        if(world.processed||world.skipped)console.log(JSON.stringify({component:'hylex-world-simulation',...world,at:at.toISOString()}));
      } catch(error) {
        console.error(JSON.stringify({component:'hylex-world-simulation',error:String(error?.message||error).slice(0,500)}));
      }
    })());
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        const response = await api(request, env);
        const headers = new Headers(response.headers);
        headers.set('x-content-type-options', 'nosniff');
        headers.set('referrer-policy', 'strict-origin-when-cross-origin');
        headers.set('x-frame-options', 'DENY');
        headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
        return new Response(response.body, { status: response.status, headers });
      }
      if (!env.ASSETS) return new Response('Frontend assets binding is missing.', { status: 500 });
      return env.ASSETS.fetch(request);
    } catch (error) {
      const diagnosticId=crypto.randomUUID();
      console.error(JSON.stringify({component:'hylex-api',diagnosticId,path:url.pathname,method:request.method,errorName:error?.name||'Error',errorMessage:String(error?.message||error).slice(0,500),stack:String(error?.stack||'').slice(0,1800)}));
      return json({error:'Erro interno. Consulte os logs do Worker.',diagnosticId},500);
    }
  }
};
