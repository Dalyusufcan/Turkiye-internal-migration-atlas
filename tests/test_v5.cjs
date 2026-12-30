"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const raw=fs.readFileSync(process.argv[2]||path.join(__dirname,"../dist/index.html"),"utf8");
const data=JSON.parse(raw.split('id="payload">')[1].split("</script>")[0]);
const scripts=[...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const ctx={console};vm.createContext(ctx);vm.runInContext(scripts[0],ctx);
let drawnRoutes=[], routeClick=null, compareSeries=null, membership={}, fillById={}, motionPaths=[], motionRotate=[], arrowFills=[], animations=[];
function curveLength(d){
 if(!d)return 100;
 const [x,y,cx,cy,a,b]=d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
 let total=0,px=x,py=y;
 for(let j=1;j<=100;j++){
  const t=j/100,u=1-t,qx=u*u*x+2*u*t*cx+t*t*a,qy=u*u*y+2*u*t*cy+t*t*b;
  total+=Math.hypot(qx-px,qy-py);px=qx;py=qy;
 }
 return total;
}
class Selection {
  constructor(items=[],selector="",tag=""){this.items=items;this.selector=selector;this.tag=tag}
  html(){return this}
  append(tag){return new Selection(this.items,"",tag)}
  attr(key,value){
   if(key==="data-flow-membership"){membership=Object.fromEntries(this.items.map(p=>[p.id,value(p)]));}
   if(this.selector==="path"&&key==="fill"&&typeof value==="function"){fillById=Object.fromEntries(this.items.map(p=>[p.id,value(p)]));}
   if(this.tag==="animateMotion"){
    if(!this.animation){this.animation={};animations.push(this.animation)}
    this.animation[key]=value;
    if(key==="path")motionPaths.push(value);
   }
   if(this.tag==="animateMotion"&&key==="rotate")motionRotate.push(value);
   if(key==="fill"&&typeof value==="string"&&value.startsWith("var(--flow-chevron-"))arrowFills.push(value);
   return this
  }
  style(){return this}
  selectAll(selector){return new Selection([],selector)} data(items){this.items=items;if(this.selector==="g.route")drawnRoutes=items;return this} join(){return this}
  text(){return this} on(event,cb){if(this.selector==="g.route"&&event==="click")routeClick=cb;return this} classed(){return this}
  each(cb){this.items.forEach(d=>cb.call({querySelector:()=>({getTotalLength:()=>curveLength(d.d),getPointAtLength:x=>({x,y:0})})},d));return this}
}
const d3={...ctx.d3,select:()=>new Selection(),selectAll:()=>new Selection()};
const nodes=new Map();
function element(k){
 if(!nodes.has(k))nodes.set(k,{value:"",dataset:{},innerHTML:"",textContent:"",clientWidth:900,hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v},classList:{toggle(k,v){this[k]=v}}});
 return nodes.get(k);
}
const buttons=["both","in","out"].map(way=>({...element("way:"+way),dataset:{way}}));
const fmt=(n,d=0)=>Number(n).toLocaleString("tr-TR",{minimumFractionDigits:d,maximumFractionDigits:d});
let download;
const source=scripts.find(s=>s.includes("function createExplore"));
const create=vm.runInNewContext(source+"\ncreateExplore",{d3,innerWidth:1440,ResizeObserver:class{observe(){}},console});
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
motionPaths=[];motionRotate=[];arrowFills=[];animations=[];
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
function checkArrowTrains(){
 for(const r of drawnRoutes){
  const train=animations.filter(a=>a.path===r.d);
  const duration=parseFloat(train[0]?.dur);
  const length=curveLength(r.d);
  const expected=Math.max(2,Math.ceil(length/(r.ranked?58:110)));
  assert.equal(train.length,expected,"Every displayed curve gets a regularly spaced train");
  assert.ok(train.every(a=>a.rotate==="auto"&&a.repeatCount==="indefinite"&&a.calcMode==="paced"&&parseFloat(a.dur)===duration));
  for(let j=0;j<train.length;j++){
   assert.ok(Math.abs(parseFloat(train[j].begin)+duration*(j+.5)/train.length)<1e-9,"Equal phase spacing");
  }
 }
}
checkArrowTrains();
assert.ok(motionRotate.length>=6&&motionRotate.every(r=>r==="auto"));
assert.ok(arrowFills.includes("var(--flow-chevron-in)")&&arrowFills.includes("var(--flow-chevron-out)"));
assert.equal(element("#flowLegendBoth").hidden,false);
element("#flowMotion").checked=false;element("#flowMotion").onchange();
assert.equal(element("#flowMap").classList["paused-flow"],true);
element("#flowMotion").checked=true;element("#flowMotion").onchange();
assert.equal(element("#flowMap").classList["paused-flow"],false);
buttons.find(b=>b.dataset.way==="out").onclick();
assert.equal(element("#flowLegendBoth").hidden,true);
assert.equal(membership["34"],"out");
assert.ok(Object.values(membership).every(m=>m!=="both"&&m!=="in"));
// In dense mode every positive connection in both directions has multiple moving arrows.
buttons.find(b=>b.dataset.way==="both").onclick();
animations=[];motionPaths=[];motionRotate=[];
element("#flowAll").checked=true;element("#flowAll").onchange();
assert.equal(drawnRoutes.length,160);
assert.equal(membership["27"],"none","All-province view still highlights only ranked provinces");
checkArrowTrains();
assert.ok(animations.length>=320);
console.log("Flow province membership, direction arrows, even spacing on every ranked/all route, and motion toggle PASS (DOM stub)");

// Exercise the actual route function in isolation, with the existing map rendering stubbed.
const app=fs.readFileSync(path.join(__dirname,"../site/app.js"),"utf8");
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
 explorer:{stopRace(){},render(){}},research:{drawStory(){}},laboratory:{render(){}},renderAnalysis(){},stop(){},tip:{},expand(){},resizeMap(){},renderMap(){renders.push(rctx.state.metric)},renderTable(){},pgaRanking(){},pgaTable(){},window:{scrollTo(){}}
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
