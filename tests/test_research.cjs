"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const raw = fs.readFileSync(process.argv[2] || path.join(__dirname, "../dist/index.html"),"utf8");
const data = JSON.parse(raw.split('id="payload">')[1].split("</script>")[0]);
const scripts = [...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const source = scripts.find(s=>s.includes("function createResearch"));
const nodes = new Map();
function node(id){
  if(!nodes.has(id)) nodes.set(id,{id,innerHTML:"",textContent:"",dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},focus(){}});
  return nodes.get(id);
}
const selections={};
for(const [key,values] of Object.entries({"hazard-group":["fixed_020","top_third","top_quartile"],"hazard-period":["2023","2024_2025"],"hazard-pick":["fixed_020","top_third","top_quartile"],"ist-metric":["inRate","outRate","netRate"],"ist-period":["2023","2024_2025"]})){
  const prop=key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
  selections["[data-"+key+"]"] = values.map(v=>({...node(key+v),dataset:{[prop]:v}}));
}
class Selection{
 selectAll(){return this} data(){return this} join(){return this} attr(){return this} append(){return this} text(){return this}
}
const fmt=(n,d=0)=>Number(n).toLocaleString("tr-TR",{minimumFractionDigits:d,maximumFractionDigits:d});
const ctx={...data,$:node,all:k=>selections[k]||[],d3:{select:()=>new Selection()},fmt,signed:(n,d=2)=>(n>0?"+":"")+fmt(n,d),findCity:id=>data.provinces.find(p=>p.id===id),ResizeObserver:class{observe(){}},linePlot(){},showRoutes(){}};
vm.createContext(ctx);
const start=source.indexOf("  const locator ="), end=source.indexOf("  drawHazard();",start)+"  drawHazard();".length;
assert.ok(start>=0&&end>start);
vm.runInContext(source.slice(start,end),ctx);
assert.match(node("#hazardComparisons").innerHTML,/50 il/);
assert.match(node("#hazardComparisons").innerHTML,/31 il/);
assert.match(node("#hazardComparisons").innerHTML,/6,38/);
assert.match(node("#outsideComparison").innerHTML,/70 il · 42 yüksek \/ 28 diğer/);
assert.match(node("#outsideComparison").innerHTML,/1,54/);
assert.match(node("#hazardSensitivity").innerHTML,/27 \/ 54 il/);
assert.match(node("#hazardSensitivity").innerHTML,/21 \/ 60 il/);
selections["[data-hazard-group]"][1].onclick();
assert.match(node("#hazardComparisons").innerHTML,/27 il/);
assert.match(node("#hazardComparisons").innerHTML,/2,99/);
selections["[data-hazard-period]"][1].onclick();
assert.match(node("#hazardComparisons").innerHTML,/0,30/);
assert.match(node("#outsideCaption").textContent,/Üst üçte bir · 2024–2025/);
assert.ok(node("#outsideComparison").innerHTML.includes(fmt(data.hazard.outside.top_third.models["2024_2025_in"].estimate,2)));
selections["[data-hazard-pick]"][2].onclick();
assert.match(node("#hazardComparisons").innerHTML,/21 il/);
assert.match(node("#hazardComparisons").innerHTML,/1,41/);
console.log("PGA sensitivity group/period controls and all threshold outputs PASS (DOM stub)");
const istStart=source.indexOf("  const istCity="), istEnd=source.indexOf("  drawIstanbulFlows();\n  $(\"#leaderCity\")",istStart)+"  drawIstanbulFlows();".length;
assert.ok(istStart>=0&&istEnd>istStart);
let selectedCity, plotted;
ctx.showRoutes=id=>selectedCity=id;
ctx.linePlot=(container,series)=>plotted={container,series};
vm.runInContext(source.slice(istStart,istEnd),ctx);
assert.match(node("#istanbulPga").innerHTML,/0,243 g/);
assert.match(node("#istanbulPga").innerHTML,/38\. sıra/);
assert.match(node("#istanbulSummary").innerHTML,/581\.330/);
assert.match(node("#istanbulComparison").textContent,/8,86/);
assert.equal(plotted.series[0].values[5],data.provinces[33].years[5].outRate);
assert.match(node("#istanbulFlowGroups").innerHTML,/59,4%/);
assert.match(node("#istanbulFlowGroups").innerHTML,/Kocaeli/);
selections["[data-ist-metric]"][0].onclick();
assert.equal(plotted.series[0].values[5],data.provinces[33].years[5].inRate);
assert.match(node("#istanbulComparison").textContent,/0,74/);
selections["[data-ist-period]"][1].onclick();
assert.match(node("#istanbulFlowGroups").innerHTML,/63,1%/);
node("#istanbulRouteLink").onclick();
assert.equal(selectedCity,"34");
console.log("Istanbul case metric/period controls, routes, and chart series PASS (DOM stub)");
