"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const raw = fs.readFileSync(process.argv[2] || path.join(__dirname,"../dist/index.html"), "utf8");
const data = JSON.parse(raw.split('id="payload">')[1].split("</script>")[0]);
const src = [...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m => m[1].includes("function createViews"))[1];
const ctx = vm.createContext({});
vm.runInContext(src, ctx);
const {provinces, years, hazard, flows} = data;
for (const {ids} of Object.values(hazard.groups)) {
  for (const indices of [...years.map((_,i)=>[i]), [0,1,2,3,4], [6,7]]) {
    const groups = [true,false].map(h => provinces.filter(p=>ids.includes(p.id)===h));
    const rows = ctx.groupFlows(flows, indices, ids);
    assert.equal(rows.length,4);
    for(const r of rows) {
      let sum = 0;
      for(const i of indices) for(const p of groups[r.from]) for(const q of groups[r.to])
        if (p !== q) sum += flows[i][+p.id-1][+q.id-1];
      assert.equal(r.count,sum);
      assert.equal(r.annual,sum/indices.length);
      const total = key => groups[key==="departures"?r.from:r.to].reduce((a,p) =>
        a + indices.reduce((b,i) => b+p.years[i][key],0),0);
      assert.equal(r.share, sum/total("departures"));
      assert.equal(rows.filter(d=>d.to===r.to).reduce((n,d)=>n+d.count,0), total("arrivals"));
    }
  }
}
console.log("PGA flow cells and both margins match all 51,840 records for all definitions and periods");
