if(typeof importScripts==='function')importScripts('/world-geography-contract.js');
const worldGeoContract=globalThis.HylexWorldGeo;
/* HYLEX WORLD ENGINE v8 — geração completa no navegador. O Worker e o servidor compartilham as mesmas funções; os testes verificam paridade. */
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const asInt=(value,fallback=0)=>Number.isFinite(Number(value))?Math.trunc(Number(value)):fallback;
const safeText=(value,max=5000)=>String(value??'').trim().slice(0,max);
const uid=()=>crypto.randomUUID();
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
function worldGenerateBiomePatches(seed,boundary,regionName,density='standard',mix='varied',level='regional') {
  const rng=worldSeedRandom(worldModuleSeed(seed,'biomes',`${regionName}:${level}:patches`));
  const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),centerY=(Math.min(...ys)+Math.max(...ys))/2;
  const requested=level==='macro'?1:(density==='compact'?2:density==='vast'?3+(rng()<.4?1:0):2+(rng()<.55?1:0));
  const cells=worldBiomeCells(rng,boundary,requested);
  return cells.map((polygon,index)=>{
    const center=polygon.reduce((a,p)=>a+p.y,0)/polygon.length;
    const preset=worldPickBiomePreset(rng,center,mix);
    const visibility=preset.visibility||'public';
    const suffix=regionName?` de ${regionName}`:'';
    return {name:`${preset.label}${suffix}`,family:preset.family,subtype:preset.id,climate:preset.climate,ecology_scale:preset.ecologyScale,vegetation_scale:preset.vegetationScale,fauna_scale:preset.faunaScale,magic_intensity:preset.magicIntensity,danger_level:preset.dangerLevel,fertility:preset.fertility,visibility,color:preset.color,polygon,traits:preset.traits,flora:preset.flora,fauna:preset.fauna,resources:preset.resources,player_description:preset.description,discovery_hint:preset.hint,master_notes:preset.masterNotes,is_primary:index===0?1:0};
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
  for(let i=0;i<N;i++)if(stream[i]){const ratio=flow[i]/Math.max(1,riverLimit),radius=ratio>=9?1:0,x=i%w,y=Math.floor(i/w);for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){if(dx*dx+dy*dy>radius*radius+.35)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;const j=ny*w+nx;if(mask[j])hydrologyRaster[j]=1;}}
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
  const physical={version:8,landMask:encode(rotateMask),hydrologyRaster:encode(rotateHydrology),oceanRegions:oceanGeometry.regions,oceanBorders:oceanGeometry.borders,coordinateContract:worldGeoContract.version,gridCellModel:'row-major-cell-centers',tectonicModel:'multi-craton-rifted-plates-v1',worldScale:scale,terrainModel:'heightfield-geomorphology-v2-continuous-coast',width:w,height:h,seam,seaLevel:clamp((sea+.48)/1.15,0,1),elevation:encode(rotateHeight),slope:encode(rotateSlope),landform:encode(rotateLandform),erosion:encode(rotateErosion),plateMap:encode(rotatePlate),plateBoundaries:encode(rotateBoundary),uplift:encode(rotateUplift),moisture:encode(rotateMoist),temperature:encode(rotateTemp),seasonalTemperature:encode(rotateSeasonalTemperature),precipitation:encode(rotateRain),seasonalAmplitude:encode(rotateSeasonalAmplitude),windClimate:encode(rotateWindClimate),oceanCurrentDirection:encode(rotateOceanCurrentDirection),oceanCurrentStrength:encode(rotateOceanCurrentStrength),climateModel:'planetary-climate-v2',climateParameters:{axialTiltDegrees:23.4,seasons:4,seasonOrder:['spring','summer','autumn','winter'],hemisphereSeasonOffset:'opposite',windModel:'three-cell-zonal-moisture-transport-v2',oceanCurrentModel:'wind-driven-coriolis-v1',temperatureModel:'latitude-altitude-ocean-seasonal-current-v2',precipitationModel:'moisture-orographic-rain-shadow-v2',resolution:'terrain-grid'},rivers,lakes,mountains,forests,stats:{plates:plateCount,continentalPlates:plates.filter(p=>p.continental).length,continentalNuclei:new Set(plates.filter(p=>p.continental).map(p=>p.continentGroup)).size,continents:continents.length,landCells:mask.reduce((n,v)=>n+v,0),oceanCells:N-mask.reduce((n,v)=>n+v,0),oceanCurrentCells:oceanCurrentStrength.reduce((n,v)=>n+(v>0?1:0),0),riverSegments:rivers.length,lakeCells:rotateHydrology.reduce((n,v)=>n+(v===2?1:0),0),riverCells:rotateHydrology.reduce((n,v)=>n+(v===1?1:0),0),oceanRegions:oceanGeometry.regions.length,oceanDivisions:oceanGeometry.borders.length,watershedCells:flow.reduce((n,v)=>n+(v>=riverLimit?1:0),0),terrainCells:N,landformClasses:6,erosionModel:'slope-flow-proxy'}};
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
function worldV8ClassifyBiome(temp,moist,rain,elev,slope,landform,season,climate,noise,tectonicBoundary=0,tectonicUplift=0){
  if(climate===0)return 0;
  if(landform===5&&elev>.84&&temp<.38)return 19;
  // Arcos vulcânicos são derivados de convergência tectônica real, não de ruído aleatório por pixel.
  if(tectonicBoundary>.14&&tectonicUplift>.065&&elev>.49&&landform>=1)return 20;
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
function worldV8SmoothBiomeRaster(source,climate,w,h){let current=source.slice();for(let pass=0;pass<2;pass++){const next=current.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!current[i]||!(climate[i]&7)||current[i]===20)continue;const counts=new Uint8Array(21);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=(y+dy)*w+x+dx,code=current[j];if(code>0&&(climate[j]&7))counts[code]++;}const own=current[i];let winner=own,best=counts[own];for(let code=1;code<21;code++)if(counts[code]>best){winner=code;best=counts[code];}if(counts[20]>=4&&own!==20&&counts[own]<=3)next[i]=20;else if(winner!==own&&counts[own]<=2&&best>=6)next[i]=winner;}current=next;}return current;}
function worldV8GenerateBiomeEngine(physical,seed){
  const w=physical.width,h=physical.height,N=w*h,decode=v=>{try{const bin=atob(v);return Uint8Array.from(bin,c=>c.charCodeAt(0));}catch{return new Uint8Array(N);}};
  const elevation=decode(physical.elevation),moisture=decode(physical.moisture),temperature=decode(physical.temperature),precipitation=decode(physical.precipitation),slope=decode(physical.slope),landform=decode(physical.landform),plateBoundaries=decode(physical.plateBoundaries),uplift=decode(physical.uplift),windClimate=decode(physical.windClimate),seasonal=decode(physical.seasonalAmplitude);
  const biome=new Uint8Array(N),counts=new Uint32Array(WORLD_BIOME_CLASSES.length),hash=worldV8HashText(worldModuleSeed(seed,'biomes','raster-v1'));
  for(let i=0;i<N;i++){
    const climate=windClimate[i]&7,noise=((Math.imul((i+1)^hash,1597334677)>>>0)%1000)/1000;
    const code=worldV8ClassifyBiome(temperature[i]/255,moisture[i]/255,precipitation[i]/255,elevation[i]/255,slope[i]/255,landform[i],seasonal[i]/255,climate,noise,plateBoundaries[i]/255,uplift[i]/255);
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
  const b64Fields=['elevation','plateMap','plateBoundaries','uplift','moisture','temperature','precipitation'];for(const field of ['landMask','slope','landform','erosion','windClimate','biomeRaster','hydrologyRaster'])if(prepared.physical[field]!==undefined)b64Fields.push(field);
  for(const field of b64Fields){const value=prepared.physical[field];if(typeof value!=='string'||value.length>Math.ceil(N*4/3)+8)throw new Error(`Campo geográfico inválido: ${field}.`);let bytes;try{bytes=atob(value);}catch{throw new Error(`Campo geográfico corrompido: ${field}.`);}if(bytes.length!==N)throw new Error(`Resolução inconsistente no campo geográfico: ${field}.`);}if(prepared.physical.seasonalAmplitude!==undefined){let bytes;try{bytes=atob(prepared.physical.seasonalAmplitude);}catch{throw new Error('Campo sazonal corrompido.');}if(bytes.length!==N)throw new Error('Resolução inconsistente na amplitude sazonal.');}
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
  const safePhysical={version:8,landMask:features.landMask||null,hydrologyRaster:features.hydrologyRaster||null,oceanRegions:Array.isArray(features.oceanRegions)?features.oceanRegions:[],oceanBorders:Array.isArray(features.oceanBorders)?features.oceanBorders:[],coordinateContract:features.coordinateContract,gridCellModel:features.gridCellModel,terrainModel:features.terrainModel||null,tectonicModel:features.tectonicModel||null,worldScale:features.worldScale||null,width:w,height:h,seam:clamp(asInt(features.seam),0,w-1),seaLevel:Number.isFinite(Number(features.seaLevel))?clamp(Number(features.seaLevel),0,1):undefined,elevation:features.elevation,slope:features.slope,landform:features.landform,erosion:features.erosion,plateMap:features.plateMap,plateBoundaries:features.plateBoundaries,uplift:features.uplift,moisture:features.moisture,temperature:features.temperature,precipitation:features.precipitation,seasonalAmplitude:features.seasonalAmplitude,
seasonalTemperature:features.seasonalTemperature,
windClimate:features.windClimate,
oceanCurrentDirection:features.oceanCurrentDirection,
oceanCurrentStrength:features.oceanCurrentStrength,biomeModel:features.biomeModel,biomeRaster:features.biomeRaster,biomePatches:Array.isArray(features.biomePatches)?features.biomePatches:[],biomeStats:features.biomeStats||null,climateModel:features.climateModel,climateParameters:features.climateParameters,rivers:features.rivers,lakes:features.lakes,mountains:features.mountains,forests:features.forests,stats:features.stats&&typeof features.stats==='object'?features.stats:{}};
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
  const expectedBase64Length=Math.ceil(N/3)*4;const rasterFields=['elevation','plateMap','plateBoundaries','uplift','moisture','temperature','precipitation'];for(const field of ['landMask','slope','landform','erosion','windClimate','biomeRaster'])if(prepared.physical[field]!==undefined)rasterFields.push(field);for(const field of rasterFields){const value=prepared.physical[field];if(typeof value!=='string'||value.length!==expectedBase64Length||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error(`Campo geográfico inválido ou com resolução incorreta: ${field}.`);}if(prepared.physical.seasonalAmplitude!==undefined){const value=prepared.physical.seasonalAmplitude;if(typeof value!=='string'||value.length!==expectedBase64Length||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error('Amplitude sazonal inválida ou com resolução incorreta.');}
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
      if(territory.anchorPoint&&!validPoint(territory.anchorPoint))throw new Error(`Ponto de assentamento inválido em ${territory.name}.`);
    }
  }
  for(const [index,island] of prepared.islands.entries()){if(!island||typeof island.name!=='string'||island.name.length>120)throw new Error(`Ilha inválida: ${index+1}.`);validatePolygon(island.polygon,`ilha ${index+1}`);}
  const p=prepared.physical;if(!Array.isArray(p.rivers)||p.rivers.length>100||!Array.isArray(p.lakes)||p.lakes.length>100||!Array.isArray(p.mountains)||p.mountains.length>1200||!Array.isArray(p.forests)||p.forests.length>2400)throw new Error('Quantidade de feições geográficas inválida.');
  for(const river of p.rivers)if(!river||!Array.isArray(river.points)||river.points.length<2||river.points.length>N||!river.points.every(validPoint))throw new Error('Rede fluvial inválida.');
  for(const group of [p.lakes,p.mountains,p.forests])for(const item of group)if(!validPoint(item))throw new Error('Ponto de feição geográfica inválido.');
  const scaleLabels={'small-planet':'Planeta Pequeno',planet:'Planeta','large-planet':'Planeta Grande','small-star':'Estrela Pequena',star:'Estrela','giant-star':'Estrela Gigante','solar-system':'Sistema Solar'};
  const extentValue=Number(input.extent_value),extentUnit=['km','million-km','au','light-year'].includes(input.extent_unit)?input.extent_unit:'km';
  const defaults={'small-planet':{value:6000,unit:'km'},planet:{value:12742,unit:'km'},'large-planet':{value:25000,unit:'km'},'small-star':{value:500000,unit:'km'},star:{value:1392700,unit:'km'},'giant-star':{value:100000000,unit:'km'},'solar-system':{value:50000,unit:'million-km'}};
  const extent={value:Number.isFinite(extentValue)&&extentValue>0?Math.min(extentValue,1e15):defaults[scale].value,unit:input.extent_unit?extentUnit:defaults[scale].unit};
  const landmasses=prepared.landmasses,islands=prepared.islands,biomes=landmasses.flatMap(l=>[...(l.biomes||[]),...(l.territories||[]).flatMap(t=>t.biomes||[])]);
  const summary={landmasses:landmasses.length,continents:landmasses.length,islands:islands.length,territories:landmasses.reduce((n,l)=>n+l.territories.length,0),biomes:biomes.length,specialBiomes:biomes.filter(b=>!['natural','extreme'].includes(b.family)).length,hiddenBiomes:biomes.filter(b=>['hidden','secret'].includes(b.visibility)).length,plates:clamp(asInt(p.stats?.plates),1,64),continentalPlates:clamp(asInt(p.stats?.continentalPlates),0,64),riverSegments:p.rivers.length,watershedCells:clamp(asInt(p.stats?.watershedCells),0,N),terrainModel:p.terrainModel||'legacy-heightfield',landformClasses:asInt(p.stats?.landformClasses),grid:`${w}×${h}`};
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
  const world=input.precomputedWorld?worldV8ValidatePreparedWorld(input.precomputedWorld,seed,density,geography):worldV8GeneratePhysical(seed,density,geography),physical=world.physical;physical.biomeMix=biomeMix;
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
function worldRandomPointInPolygon(rng,polygon){
  if(!Array.isArray(polygon)||polygon.length<3)return{x:0,y:0};
  const xs=polygon.map(point=>Number(point?.x)),ys=polygon.map(point=>Number(point?.y));
  if(xs.some(value=>!Number.isFinite(value))||ys.some(value=>!Number.isFinite(value)))return{x:polygon[0].x,y:polygon[0].y};
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  if(!(maxX>minX&&maxY>minY))return{x:polygon[0].x,y:polygon[0].y};
  for(let attempt=0;attempt<4096;attempt++){
    const point={x:minX+rng()*(maxX-minX),y:minY+rng()*(maxY-minY)};
    if(worldPointInPolygon(point,polygon))return point;
  }
  const centroid={x:polygon.reduce((sum,point)=>sum+point.x,0)/polygon.length,y:polygon.reduce((sum,point)=>sum+point.y,0)/polygon.length};
  if(worldPointInPolygon(centroid,polygon))return centroid;
  const first=polygon[0];
  for(let i=1;i<polygon.length;i++){
    const candidate={x:first.x+(polygon[i].x-first.x)*.5,y:first.y+(polygon[i].y-first.y)*.5};
    if(worldPointInPolygon(candidate,polygon))return candidate;
  }
  return{x:first.x,y:first.y};
}
function worldV8FindSettlementAnchor(polygon,physical,rootSeed='HYLEX-ANCHOR'){
  if(!polygon||polygon.length<3||!physical)return worldRandomPointInPolygon(worldSeedRandom(worldModuleSeed(rootSeed,'settlements','fallback')),polygon);
  const decode=v=>{try{const bin=atob(v);return Uint8Array.from(bin,c=>c.charCodeAt(0));}catch{return new Uint8Array(0);}},w=physical.width,h=physical.height,e=decode(physical.elevation),m=decode(physical.moisture),p=decode(physical.precipitation);const xs=polygon.map(v=>v.x),ys=polygon.map(v=>v.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),rng=worldSeedRandom(worldModuleSeed(rootSeed,'settlements',`${polygon.length}:${minX.toFixed(4)}:${minY.toFixed(4)}`));let best=null,bestScore=-Infinity;
  for(let k=0;k<260;k++){const point={x:minX+rng()*(maxX-minX),y:minY+rng()*(maxY-minY)};if(!worldPointInPolygon(point,polygon))continue;const ix=Math.max(0,Math.min(w-1,Math.floor(point.x*w))),iy=Math.max(0,Math.min(h-1,Math.floor(point.y*h))),i=iy*w+ix;if(i>=e.length)continue;const elevation=e[i]/255,moisture=m[i]/255,rain=p[i]/255;if(elevation<.12||elevation>.82)continue;const score=(1-Math.abs(elevation-.4))*.38+moisture*.34+rain*.26;if(score>bestScore){bestScore=score;best=point;}}
  return best||worldRandomPointInPolygon(worldSeedRandom(`anchor-fallback:${polygon.length}`),polygon);
}
self.onmessage = (event) => {
  const payload = { ...(event.data || {}) };
  WORLD_MODULE_SEED_REVISIONS=worldNormalizeModuleSeedRevisions(payload.module_seed_revisions);
  payload.seed = String(payload.seed || '').trim() || `HV-${crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase()}`;
  const density = ['compact','standard','vast'].includes(payload.density) ? payload.density : 'standard';
  const geography = ['islands','balanced','supercontinent','random'].includes(payload.geography) ? payload.geography : 'balanced';
  try {
    const raw = worldV8GeneratePhysical(payload.seed, density, geography, (stage, total, label, explicitPercent) => {
      const inner = Number(String(label||'').match(/·\s*(\d+)%/)?.[1] ?? 0) / 100;
      const percent = Number.isFinite(explicitPercent) ? explicitPercent : Math.min(94, Math.round((stage - 1 + inner) / total * 94));
      self.postMessage({ type:'progress', stage, total, percent, label:String(label || '') });
    }, payload.scale || 'planet');
    raw.seed = payload.seed; raw.geography = geography;
    self.postMessage({ type:'progress', stage:8, total:8, percent:94, label:'Montando países, biomas e assentamentos territoriais' });
    const generated = generateHylexWorld({ ...payload, precomputedWorld:raw });
    // Omitimos polígonos redundantes de biomas: a API os reanexa ao território-pai após validar.
    delete generated.physicalFeatures;
    for (const land of generated.landmasses || []) {
      for (const biome of land.biomes || []) delete biome.polygon;
      for (const territory of land.territories || []) for (const biome of territory.biomes || []) delete biome.polygon;
    }
    self.postMessage({ type:'progress', stage:8, total:8, percent:95, label:'Finalizando a preparação local dos dados' });
    self.postMessage({ type:'done', result:generated });
  } catch (error) { self.postMessage({ type:'error', error:String(error?.message || error || 'Falha na geração geográfica.') }); }
};
