"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const raw=fs.readFileSync(process.argv[2]||path.join(__dirname,"../dist/index.html"),"utf8");
const data=JSON.parse(raw.split('id="payload">')[1].split("</script>")[0]);
const scripts=[...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const ctx={console};vm.createContext(ctx);vm.runInContext(scripts[0],ctx);
class Selection{
  constructor(){this.items=[];} html(){return this} append(){return this} attr(){return this} selectAll(){return this}
  data(items){this.items=items;return this} join(){return this} enter(){return this} text(){return this} on(){return this}
}
const d3={...ctx.d3,select:()=>new Selection()};
const values={Metric:"outRate",Baseline:"full",Period:"2023",Sample:"all",Weight:"equal",Confidence:"95",City:"44",Way:"out"};
const nodes=new Map();
const element=(key)=>{if(nodes.has(key))return nodes.get(key);let e={value:values[key.replace("#lab","")]||"",dataset:{},hidden:false,disabled:false,innerHTML:"",textContent:"",clientWidth:560,events:{},setAttribute(){},addEventListener(k,cb){this.events[k]=cb},querySelector(){return {disabled:false}}};nodes.set(key,e);return e};
const buttons=["sensitivity","recovery","anomaly","flows"].map(k=>({...element("button"+k),dataset:{lab:k}}));
const labels=["metric","baseline","period","sample","weight","confidence","city","way"].map(k=>({...element("label"+k),dataset:{control:k}}));
let downloaded=null;
const create=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../site/lab.js"),"utf8")+"\ncreateLab",{d3,ResizeObserver:class{observe(){}},console});
const fmt=(n,d=0)=>Number(n).toLocaleString("tr-TR",{minimumFractionDigits:d,maximumFractionDigits:d});
const edits={ $:element, all:s=>s==="#labTabs button"?buttons:s==="#labFilters label"?labels:[],
  provinces:data.provinces,years:data.years,lab:data.lab,flows:data.flows,fmt,signed:(n,d=2)=>(n>0?"+":"")+fmt(n,d),
  cityOptions:()=>"",download:(body,file)=>{downloaded={body,file}}};
const lab=create(edits);
const change=(name,val)=>{const e=element("#lab"+name);e.value=val;e.events.change()};
const tab=i=>buttons[i].events.click();
lab.render();assert.match(element("#labKpis").innerHTML,/24,53/);
change("Confidence","99");assert.match(element("#labKpis").innerHTML,/%99/);
change("Weight","pop2022");assert.match(element("#labKpis").innerHTML,/Betimsel/);assert.equal(element("#labConfidence").disabled,true);
change("Weight","equal");change("Baseline","no2020");assert.doesNotMatch(element("#labKpis").innerHTML,/24,53/);
element("#labDownload").onclick();assert.equal(downloaded.file,"atlas-duyarlilik.csv");assert.ok(downloaded.body.split("\r\n").length>5);
tab(1);assert.equal((element("#recoveryRows").innerHTML.match(/<tr>/g)||[]).length,11);element("#labDownload").onclick();assert.equal(downloaded.body.split("\r\n").length,649);
tab(2);assert.equal((element("#anomalyRanks").innerHTML.match(/data-lcity=/g)||[]).length,10);element("#labDownload").onclick();assert.equal(downloaded.body.split("\r\n").length,82);
tab(3);assert.equal((element("#labFlowRows").innerHTML.match(/<tr>/g)||[]).length,80);element("#labDownload").onclick();assert.equal(downloaded.body.split("\r\n").length,81);
change("Way","in");assert.equal((element("#labFlowRows").innerHTML.match(/<tr>/g)||[]).length,80);
const csvrows=downloaded.body.split("\r\n").slice(1).map(x=>x.split(";").map(v=>v.slice(1,-1)));
for(const c of [9,10])assert.ok(Math.abs(csvrows.reduce((sum,r)=>sum+Number(r[c]),0)-100)<1e-9);
console.log("lab model-control interactions, 11 recovery rows / 81 anomaly records / 80 flow records and exports PASS (DOM stub, not visual browser)");
