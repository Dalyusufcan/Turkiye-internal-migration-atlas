"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const raw=fs.readFileSync(process.argv[2]||path.join(__dirname,"../dist/index.html"),"utf8");
const data=JSON.parse(raw.split('id="payload">')[1].split("</script>")[0]);
const scripts=[...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const ctx={console};vm.createContext(ctx);vm.runInContext(scripts[0],ctx);
class Selection {
  constructor(items=[]){this.items=items}
  html(){return this} append(){return new Selection(this.items)} attr(){return this} style(){return this}
  selectAll(){return new Selection()} data(items){this.items=items;return this} join(){return this}
  text(){return this} on(){return this} classed(){return this}
  each(cb){this.items.forEach(d=>cb.call({querySelector:()=>({getTotalLength:()=>100,getPointAtLength:x=>({x,y:0})})},d));return this}
}
const d3={...ctx.d3,select:()=>new Selection(),selectAll:()=>new Selection()};
const nodes=new Map();
function element(k){
 if(!nodes.has(k))nodes.set(k,{value:"",dataset:{},innerHTML:"",textContent:"",clientWidth:900,hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v},classList:{toggle(){}}});
 return nodes.get(k);
}
const buttons=["both","in","out"].map(way=>({...element("way:"+way),dataset:{way}}));
const fmt=(n,d=0)=>Number(n).toLocaleString("tr-TR",{minimumFractionDigits:d,maximumFractionDigits:d});
let download;
const source=fs.readFileSync(path.join(__dirname,"../site/explore.js"),"utf8");
const create=vm.runInNewContext(source+"\ncreateExplore",{d3,innerWidth:1440,ResizeObserver:class{observe(){}},console});
const explorer=create({$:element,all:s=>s==="[data-way]"?buttons:[],
 ...data,findCity:id=>data.provinces.find(p=>p.id===id),fmt,signed:fmt,normalized:s=>s,icons:()=>"",
 cityOptions:()=>"",scales:{},legend:()=>"",title:{netRate:"Net",outRate:"Out",inRate:"In"},
 state:{},linePlot(){},download:(body,file)=>download={body,file}});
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
explorer.showRoutes("38");explorer.render("akis");assert.equal(list().length,6);
console.log("Dual/single flow ranking, direction, 80/160 CSV records and research link PASS (DOM stub)");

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
