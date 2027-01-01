"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const raw=fs.readFileSync(process.argv[2]||path.join(__dirname,"../dist/index.html"),"utf8");
const data=JSON.parse(raw.split('id="payload">')[1].split("</script>")[0]);
const scripts=[...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const ctx={console};vm.createContext(ctx);vm.runInContext(scripts[0],ctx);
let drawnRoutes=[], routeClick=null, compareSeries=null, membership={}, fillById={}, arrowFills=[], arrowNodes=[];
function referenceCurve(d){
 const [x,y,cx,cy,a,b]=d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
 const point=t=>({x:(1-t)**2*x+2*(1-t)*t*cx+t*t*a,y:(1-t)**2*y+2*(1-t)*t*cy+t*t*b});
 const tangent=t=>Math.atan2((1-t)*(cy-y)+t*(b-cy),(1-t)*(cx-x)+t*(a-cx))*180/Math.PI;
 const steps=1000,lengths=[0];
 let previous=point(0);
 for(let j=1;j<=steps;j++){
  const p=point(j/steps);
  lengths.push(lengths[j-1]+Math.hypot(p.x-previous.x,p.y-previous.y));previous=p;
 }
 return {length:lengths[steps],at(fraction){
  const dist=fraction*lengths[steps];
  const hi=lengths.findIndex(l=>l>=dist),lo=Math.max(0,hi-1);
  const t=(lo+(hi===lo?0:(dist-lengths[lo])/(lengths[hi]-lengths[lo])))/steps;
  return {...point(t),angle:tangent(t)};
 }};
}
class Selection {
  constructor(items=[],selector="",tag=""){this.items=items;this.selector=selector;this.tag=tag}
  html(){if(this.host===element("#flowMap")){arrowNodes=[];arrowFills=[]}return this}
  append(tag){return new Selection(this.items,"",tag)}
  attr(key,value){
   if(key==="data-flow-membership"){membership=Object.fromEntries(this.items.map(p=>[p.id,value(p)]));}
   if(this.selector==="path"&&key==="fill"&&typeof value==="function"){fillById=Object.fromEntries(this.items.map(p=>[p.id,value(p)]));}
   if(this.tag==="g"&&key==="class"&&value==="flow-motion"){
    this.dom={route:this.items[0].d,attrs:{},setAttribute(k,v){this.attrs[k]=v}};
    arrowNodes.push(this.dom);
   }
   if(key==="fill"&&typeof value==="string"&&value.startsWith("var(--flow-chevron-"))arrowFills.push(value);
   return this
  }
  node(){return this.dom}
  style(){return this}
  selectAll(selector){return new Selection([],selector)} data(items){this.items=items;if(this.selector==="g.route")drawnRoutes=items;return this} join(){return this}
  text(){return this} on(event,cb){if(this.selector==="g.route"&&event==="click")routeClick=cb;return this} classed(){return this}
  each(cb){this.items.forEach(d=>cb.call({route:d},d));return this}
}
const d3={...ctx.d3,select:host=>{const sel=new Selection(host?.route?[host.route]:[]);sel.host=host;return sel},selectAll:()=>new Selection()};
let frameId=0;
const frames=new Map(),events={};
const doc={hidden:false,addEventListener(name,fn){events[name]=fn}};
const media={matches:false,addEventListener(name,fn){events.reduced=fn}};
function runFrame(now){const queued=[...frames.values()];frames.clear();queued.forEach(fn=>fn(now))}

const nodes=new Map();
function element(k){
 if(!nodes.has(k))nodes.set(k,{value:"",dataset:{},innerHTML:"",textContent:"",clientWidth:900,hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v},classList:{toggle(k,v){this[k]=v}}});
 return nodes.get(k);
}
const buttons=["both","in","out"].map(way=>({...element("way:"+way),dataset:{way}}));
const fmt=(n,d=0)=>Number(n).toLocaleString("tr-TR",{minimumFractionDigits:d,maximumFractionDigits:d});
let download;
const source=scripts.find(s=>s.includes("function createExplore"));
const create=vm.runInNewContext(source+"\ncreateExplore",{d3,innerWidth:1440,ResizeObserver:class{observe(){}},console,document:doc,matchMedia:()=>media,requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},cancelAnimationFrame:id=>frames.delete(id)});
const explorer=create({$:element,all:s=>s==="[data-way]"?buttons:[],
 ...data,findCity:id=>data.provinces.find(p=>p.id===id),fmt,signed:fmt,normalized:s=>s,icons:()=>"",
 cityOptions:()=>"",scales:{},legend:()=>"",title:{netRate:"Net",outRate:"Out",inRate:"In"},
 state:{},linePlot(id,series){if(id==="#routeChart")compareSeries=series},download:(body,file)=>download={body,file}});
explorer.render("akis");
function list(){return [...element("#flowList").innerHTML.matchAll(/data-to="(\d+)" data-dir="(in|out)"/g)].map(m=>[m[1],m[2]]);}
for(const [year,city] of [[5,"38"],[5,"31"],[0,"34"],[7,"06"],[3,"77"]]){
 element("#flowCity").value=city;element("#flowYear").value=year;element("#flowCity").onchange();
 const idx=+city-1;
 for(const mode of ["both","in","out"]){
  buttons.find(b=>b.dataset.way===mode).onclick();
  const dirs=mode==="both"?["in","out"]:[mode], n=mode==="both"?3:8;
  const expected=dirs.flatMap(dir=>data.provinces.filter(p=>p.id!==city).map(p=>({
   id:p.id,n:dir==="in"?data.flows[year][+p.id-1][idx]:data.flows[year][idx][+p.id-1]
  })).sort((a,b)=>b.n-a.n||a.id.localeCompare(b.id)).slice(0,n).map(p=>[p.id,dir]));
  assert.deepEqual(list(),expected);
  assert.deepEqual(Array.from(drawnRoutes,r=>[r.p.id,r.dir]),expected,"Map must draw exactly the ranked list");
  element("#saveRoutes").onclick();const rows=download.body.split("\r\n");
  assert.equal(rows.length,dirs.length*80+1);
  assert.equal(new Set(rows.slice(1)).size,dirs.length*80);
  for(const r of rows.slice(1)){
   const [y,a,b,count]=r.split(";"),from=data.provinces.find(p=>p.name===a),to=data.provinces.find(p=>p.name===b);
   assert.equal(+y,data.years[year]);
   assert.equal(+count,data.flows[year][+from.id-1][+to.id-1]);
  }
 }
}
// Regression: Mersin → Gaziantep was 7th in 2023 and 9th in 2022.
element("#flowCity").value="33";element("#flowYear").value="5";element("#flowCity").onchange();
buttons.find(b=>b.dataset.way==="out").onclick();
const gaziantep=drawnRoutes.find(r=>r.p.id==="27");
assert.equal(gaziantep.rank,7);
routeClick(null,gaziantep);
assert.match(element("#flowCaption").innerHTML,/Gaziantep/);
element("#flowYear").value="4";element("#flowYear").onchange();
assert.equal(drawnRoutes.length,8,"No ninth connection when the selected city falls out of the top eight");
assert.deepEqual(Array.from(drawnRoutes,r=>[r.p.id,r.dir]),list());
assert.equal(drawnRoutes.some(r=>r.p.id==="27"),false);
assert.equal(element("#otherCity").value,"34","Linked comparison switches to the current leading route");
assert.match(element("#flowCaption").innerHTML,/İstanbul/);
// A remaining ranked selection is preserved.
const adana=drawnRoutes.find(r=>r.p.id==="01");routeClick(null,adana);
element("#flowYear").value="5";element("#flowYear").onchange();
assert.equal(element("#otherCity").value,"01");
assert.match(element("#flowCaption").innerHTML,/Adana/);
// Deliberate selection in the independent lower chart never changes the ranked map.
element("#otherCity").value="27";element("#otherCity").onchange();
assert.match(compareSeries[0].name,/Gaziantep/);
element("#flowYear").value="4";element("#flowYear").onchange();
assert.equal(element("#otherCity").value,"27");
assert.match(compareSeries[0].name,/Gaziantep/);
assert.equal(drawnRoutes.length,8);
assert.equal(drawnRoutes.some(r=>r.p.id==="27"),false);
assert.match(element("#flowCaption").innerHTML,/Adana/);
// Dual direction can never exceed 3 + 3, even with a non-ranked manual comparison.
buttons.find(b=>b.dataset.way==="both").onclick();
element("#otherCity").value="27";element("#otherCity").onchange();
element("#flowYear").value="5";element("#flowYear").onchange();
assert.equal(drawnRoutes.length,6);
assert.deepEqual(Array.from(drawnRoutes,r=>[r.p.id,r.dir]),list());
assert.equal(element("#otherCity").value,"27");
console.log("Mersin/Gaziantep year-change regression and independent comparison PASS");
explorer.showRoutes("38");explorer.render("akis");assert.equal(list().length,6);
console.log("Dual/single flow ranking, direction, 80/160 CSV records and research link PASS (DOM stub)");

// Optional all-province view: exactly the positive directed records, but ranking stays concise.
function checkAllRoutes(city,year,mode){
 const dirs=mode==="both"?["in","out"]:[mode], n=mode==="both"?3:8;
 const expected=dirs.flatMap(dir=>data.provinces.filter(p=>p.id!==city).map(p=>({
  id:p.id,dir,n:dir==="in"?data.flows[year][+p.id-1][+city-1]:data.flows[year][+city-1][+p.id-1]
 })).filter(r=>r.n>0));
 assert.equal(drawnRoutes.length,expected.length);
 const key=r=>[r.id,r.dir,r.n].join(":");
 assert.deepEqual(Array.from(drawnRoutes,r=>key({id:r.p.id,dir:r.dir,n:r.n})).sort(),expected.map(key).sort());
 assert.equal(list().length,dirs.length*n);
 assert.equal(drawnRoutes.filter(r=>r.ranked).length,dirs.length*n);
 assert.match(element("#flowShare").textContent,new RegExp(expected.length+" yönlü"));
 assert.equal(element("#flowAll").checked,true);
}
for(const [city,year] of [["03",5],["33",4],["79",1],["79",3]]){
 element("#flowCity").value=city;element("#flowYear").value=year;element("#flowCity").onchange();
 element("#flowAll").checked=true;element("#flowAll").onchange();
 for(const mode of ["both","in","out"]){
  buttons.find(b=>b.dataset.way===mode).onclick();
  checkAllRoutes(city,year,mode);
  element("#saveRoutes").onclick();
  assert.equal(download.body.split("\r\n").length,(mode==="both"?160:80)+1,"Zero records remain in CSV");
 }
}
element("#flowCity").value="33";element("#flowYear").value="4";element("#flowCity").onchange();
buttons.find(b=>b.dataset.way==="out").onclick();
const nonRanked=drawnRoutes.find(r=>r.p.id==="27");
assert.equal(nonRanked.rank,9);assert.equal(nonRanked.ranked,false);
routeClick(null,nonRanked);
assert.match(element("#flowCaption").innerHTML,/Gaziantep/);
assert.equal(element("#otherCity").value,"27");
element("#flowAll").checked=false;element("#flowAll").onchange();
assert.equal(drawnRoutes.length,8);
assert.equal(drawnRoutes.some(r=>r.p.id==="27"),false);
assert.match(element("#flowCaption").innerHTML,/İstanbul/);
element("#flowAll").checked=true;element("#flowAll").onchange();
explorer.showRoutes("03");explorer.render("akis");
assert.equal(element("#flowAll").checked,false);
assert.equal(drawnRoutes.length,6);
console.log("Optional all-province mode, exact positive flows, zero-record CSV, ranked reset and research link PASS (DOM stub)");

// Visual membership derives only from the displayed ranked directions.
element("#flowMotion").checked=true;
element("#flowCity").value="03";element("#flowYear").value="5";
arrowFills=[];arrowNodes=[];
element("#flowCity").onchange();
assert.equal(drawnRoutes.length,6);
assert.equal(membership["03"],"center");
assert.equal(membership["34"],"both","Istanbul belongs to both Afyon rankings");
assert.equal(membership["35"],"both","Izmir belongs to both Afyon rankings");
assert.equal(membership["20"],"in","Denizli belongs to the inbound ranking only");
assert.equal(membership["06"],"out","Ankara belongs to the outbound ranking only");
assert.equal(membership["27"],"none","Unranked provinces are not colored");
assert.equal(fillById["34"],"url(#flow-both-province)");
assert.equal(fillById["20"],"var(--flow-province-in)");
assert.equal(fillById["06"],"var(--flow-province-out)");
function checkArrowTrains(large=false){
 for(const r of drawnRoutes){
  const train=arrowNodes.filter(a=>a.route===r.d);
  const reference=referenceCurve(r.d);
  const spacing=r.ranked?(large?80:58):(large?145:110);
  const expected=Math.max(2,Math.ceil(reference.length/spacing));
  assert.equal(train.length,expected,"Every displayed curve gets a regularly spaced train");
  for(let j=0;j<train.length;j++){
   const transform=train[j].attrs.transform;
   assert.match(transform,/^translate\(-?[\d.]+ -?[\d.]+\)rotate\(-?[\d.]+\)$/,"Arrows have a visible position before the first frame");
   const [x,y,angle]=transform.match(/-?[\d.]+/g).map(Number);
   const ref=reference.at((j+.5)/train.length);
   assert.ok(Math.hypot(x-ref.x,y-ref.y)<.1,"Arrow starts at intended arc-length position, not the SVG origin");
   assert.ok(Math.abs(((angle-ref.angle+540)%360)-180)<.15,"Arrow points toward the destination");
  }
 }
}
checkArrowTrains();
const prior=arrowNodes.map(n=>n.attrs.transform);
assert.equal(frames.size,1,"Only one frame loop for the entire map");
runFrame(1000);runFrame(1060);
assert.ok(arrowNodes.every((n,i)=>n.attrs.transform!==prior[i]),"Every arrow moves along its path");
// The actual displacement after 60 ms follows the new 27.5-unit/s paced speed.
for(const r of drawnRoutes){
 const train=arrowNodes.filter(a=>a.route===r.d), reference=referenceCurve(r.d);
 const phase=.06/Math.max(2.4,reference.length/27.5);
 for(let j=0;j<train.length;j++){
  const [x,y]=train[j].attrs.transform.match(/-?[\d.]+/g).map(Number);
  const ref=reference.at(((j+.5)/train.length+phase)%1);
  assert.ok(Math.hypot(x-ref.x,y-ref.y)<.1,"Motion runs at the slower 27.5-unit/s speed");
 }
}
assert.equal(frames.size,1);
assert.ok(arrowFills.includes("var(--flow-chevron-in)")&&arrowFills.includes("var(--flow-chevron-out)"));
assert.equal(element("#flowLegendBoth").hidden,false);
element("#flowMotion").checked=false;element("#flowMotion").onchange();
assert.equal(element("#flowMap").classList["paused-flow"],true);
assert.equal(frames.size,0,"Pausing cancels work, not the arrow glyphs");
const paused=arrowNodes.map(n=>n.attrs.transform);runFrame(1200);
assert.deepEqual(arrowNodes.map(n=>n.attrs.transform),paused);
element("#flowMotion").checked=true;element("#flowMotion").onchange();
assert.equal(element("#flowMap").classList["paused-flow"],false);
assert.equal(frames.size,1);
media.matches=true;events.reduced();assert.equal(frames.size,0);
assert.deepEqual(arrowNodes.map(n=>n.attrs.transform),paused,"Reduced motion preserves direction markers");
media.matches=false;events.reduced();assert.equal(frames.size,1);
doc.hidden=true;events.visibilitychange();assert.equal(frames.size,0);
doc.hidden=false;events.visibilitychange();assert.equal(frames.size,1);
buttons.find(b=>b.dataset.way==="out").onclick();
assert.equal(element("#flowLegendBoth").hidden,true);
assert.equal(membership["34"],"out");
assert.ok(Object.values(membership).every(m=>m!=="both"&&m!=="in"));
// In dense mode every positive connection in both directions has multiple moving arrows.
buttons.find(b=>b.dataset.way==="both").onclick();

element("#flowAll").checked=true;element("#flowAll").onchange();
assert.equal(drawnRoutes.length,160);
assert.equal(membership["27"],"none","All-province view still highlights only ranked provinces");
checkArrowTrains();
assert.ok(arrowNodes.length>=320);
runFrame(1300);const dense=arrowNodes.map(n=>n.attrs.transform);runFrame(1360);
assert.ok(arrowNodes.every((n,i)=>n.attrs.transform!==dense[i]),"Dense mode also animates each arrow");
// Reported Erzincan case and narrow viewport: arrows are on the curves immediately.
element("#flowAll").checked=false;element("#flowAll").onchange();
element("#flowCity").value="24";element("#flowCity").onchange();
assert.equal(drawnRoutes.length,6);checkArrowTrains();
element("#flowMap").clientWidth=380;
element("#flowYear").onchange();checkArrowTrains(true);
explorer.render("harita");
assert.equal(frames.size,0,"Leaving the flow view cancels the animation");
assert.doesNotMatch(raw,/\.flow-motion\s*\{[^}]*display\s*:\s*none/,"Direction arrows never disappear when animation is off");
console.log("Flow province membership, direction arrows, even spacing on every ranked/all route, and motion toggle PASS (DOM stub)");

// Exercise the actual route function in isolation, with the existing map rendering stubbed.
const app=fs.readFileSync(path.join(__dirname,"../site/app.js"),"utf8");
// One accessible switch toggles the theme and persists its selected state.
const themeSource=app.slice(app.indexOf("  function setTheme(theme) {"),app.indexOf("  const cityOptions"));
assert.match(raw,/<button[^>]+id="themePicker"[^>]+role="switch"[^>]+aria-label="Gece modu"[^>]+aria-checked="false"/);
assert.match(raw,/<svg class="theme-sun"[^>]*><use href="#sun"\/>/);
assert.match(raw,/<svg class="theme-moon"[^>]*><use href="#moon"\/>/);
assert.match(raw,/#themePicker\[aria-checked="true"\]::before\s*\{transform:translateX\(var\(--theme-thumb\)\)\}/);
assert.match(raw,/#themePicker::before\s*\{[^}]*border-radius:50%[^}]*transition:transform/);
for(const saved of [null,"light","dark"]){
 const themeSwitch={attrs:{},setAttribute(k,v){this.attrs[k]=v}};
 const root={dataset:{}},meta={content:""};let stored=saved;
 const themeCtx={document:{documentElement:root},localStorage:{getItem:k=>stored,setItem:(k,v)=>{stored=v}},$:id=>id==="#themePicker"?themeSwitch:meta};
 vm.runInNewContext(themeSource,themeCtx);
 const verify=mode=>{
  assert.equal(root.dataset.theme,mode);
  assert.equal(themeSwitch.attrs["aria-checked"],String(mode==="dark"));
  assert.equal(themeSwitch.title,mode==="dark"?"Gündüz moduna geç":"Gece moduna geç");
  assert.equal(meta.content,mode==="dark"?"#141b24":"#faf9f5");
 };
 const initial=saved==="dark"?"dark":"light",other=initial==="dark"?"light":"dark";
 verify(initial);
 themeSwitch.onclick();verify(other);assert.equal(stored,other);
 themeSwitch.onclick();verify(initial);assert.equal(stored,initial);
}
console.log("Single sliding day/night switch, checked state, saved theme and theme-color PASS (DOM stub)");

const routeSrc=app.slice(app.indexOf("  function route() {"),app.indexOf('  window.addEventListener("hashchange", route);'));
const keys=["harita","akis","karsilastir","matris","siralama","veri"];
const nav=[...keys,"pga","pga-siralama","pga-veri","arastirma","laboratuvar"].map(k=>({hash:"#"+k,setAttribute(){},removeAttribute(){},closest(){return false}}));
const sections=[...keys,"pga-siralama","pga-veri","arastirma","deprem","laboratuvar"].map(id=>({id,hidden:false}));
let renders=[];
const rctx={
 state:{page:"harita",city:{id:"34"},metric:"outRate",year:5}, migrationCity:{id:"34"},migrationMetric:"outRate",pgaCity:{id:"06"},pgaMode:false,pgaView:"mean",
 pgaPages:["pga","pga-siralama","pga-veri"],location:{hash:"#harita"},
 terrain:{clear(){rctx.state.grid=rctx.state.smooth=rctx.state.focus=false},change(mode){rctx.state.grid=mode==="grid";rctx.state.smooth=mode==="smooth"}},
 $:k=>({...element(k),classList:{contains:()=>false},scrollIntoView(){}}),
 all:k=>k==="#tabs a"?nav.slice(0,6):k==="main>section"?sections:k==="nav a"?nav:[],
 views:{render(){}},explorer:{stopRace(){},render(){}},research:{drawStory(){}},laboratory:{render(){}},renderAnalysis(){},stop(){},tip:{},expand(){},resizeMap(){},renderMap(){renders.push(rctx.state.metric)},renderTable(){},pgaRanking(){},pgaTable(){},window:{scrollTo(){}}
};
vm.createContext(rctx);vm.runInContext(routeSrc,rctx);
const go=hash=>{rctx.location.hash="#"+hash;rctx.route();};
go("pga");assert.equal(rctx.state.metric,"pga");assert.equal(rctx.state.city.id,"06");
rctx.state.city={id:"80"};rctx.state.grid=true;
go("pga-siralama");assert.equal(rctx.state.metric,"pga");assert.equal(rctx.state.city.id,"80");assert.equal(rctx.state.page,"pga-siralama");
go("pga-veri");assert.equal(rctx.state.metric,"pga");
go("pga");assert.equal(rctx.state.city.id,"80");assert.equal(rctx.state.grid,true);
go("harita");assert.equal(rctx.state.metric,"outRate");assert.equal(rctx.state.city.id,"34");
go("pga");assert.equal(rctx.state.metric,"pga");assert.equal(rctx.state.city.id,"80");
go("akis");assert.equal(rctx.state.metric,"outRate");
console.log("PGA section switching preserves city, PGA metric, map layer and migration state PASS (route stub)");

// PGA ranking is read down the first column, then down the second, on all screen sizes.
const rankSource=app.slice(app.indexOf("  function pgaRanking() {"),app.indexOf("  function pgaCsv("));
const rankCtx={
 provinces:data.provinces,$:element,all:()=>[],state:{city:{id:"34"}},fmt,scales:{pga:()=>"#abc"},
 rankRow:(p,v,max,color,label,i)=>`<button data-id="${p.id}" data-rank="${i+1}">${label}</button>`
};
vm.createContext(rankCtx);vm.runInContext(rankSource,rankCtx);
for(const order of ["desc","asc"]){
 element("#pgaOrder").value=order;rankCtx.pgaRanking();
 const cols=[...element("#pgaRankRows").innerHTML.matchAll(/<div class="pga-rank-column">(.*?)<\/div>/gs)].map(c=>[...c[1].matchAll(/data-id="(\d+)" data-rank="(\d+)"/g)].map(m=>[m[1],+m[2]]));
 assert.deepEqual(cols.map(c=>c.length),[41,40]);
 assert.deepEqual(cols.flat().map(c=>c[1]),Array.from({length:81},(_,i)=>i+1));
 assert.deepEqual(cols.flat().map(c=>c[0]),data.provinces.slice().sort((a,b)=>(order==="desc"?-1:1)*(a.pga-b.pga)).map(p=>p.id));
}
console.log("PGA ranking consecutive columns, 1–41 / 42–81, both sort orders PASS");

// Link state roundtrip must reject invalid ids, years, unknown columns and markup.
const fields = new Map();
function control(id, value, options = [], type = "select-one") {
 const node = {type, value, options: options.map(value=>({value}))};
 fields.set(id,node);
 return node;
}
const city = control("#flowCity","33",data.provinces.map(p=>p.id));
const fy = control("#flowYear","4");
control("#flowMotion","",[],"checkbox");
control("#flowAll","",[],"checkbox");
const linkContext = {
 URLSearchParams, ...data, $:k => fields.get(k), pgaPages:rctx.pgaPages, pgaView:"mean",
 state:{city:data.provinces[33],year:7,metric:"outRate",labels:true},
 findCity:id => data.provinces.find(p=>p.id===id), explorer:{selection(){}},
};
vm.createContext(linkContext);
vm.runInContext(app.slice(app.indexOf("  const fieldsByPage"),app.indexOf("  function sharedUrl")), linkContext);
const saved = linkContext.viewParams("akis");
assert.equal(saved.get("il"), "33");
assert.equal(saved.get("yil"), "2022");
fy.value = "7"; city.value = "06";
linkContext.viewParams("akis", saved);
assert.equal(+fy.value, 4);
assert.equal(city.value, "33");
linkContext.viewParams("harita", new URLSearchParams("il=06&yil=2018&olcut=inRate&etiket=0"));
linkContext.viewParams("harita", new URLSearchParams("il=00&yil=2037&olcut=__proto__&etiket=xyz"));
assert.equal(linkContext.state.year,0);
assert.equal(linkContext.state.city.id,"06");
assert.equal(linkContext.state.metric,"inRate");
assert.equal(linkContext.state.labels,false);
console.log("Permalink field roundtrip and option validation PASS");
