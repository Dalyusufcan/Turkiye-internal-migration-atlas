"use strict";

/* The atlas laboratory uses only its packaged TÜİK panel and source-derived models. */
function createLab({ $, all, provinces, years, lab, flows, fmt, signed, cityOptions, download }) {
  const byId = new Map(provinces.map(p => [p.id, p]));
  const indices = new Map(provinces.map((p, i) => [p.id, i]));
  const baselines = { full:[0,1,2,3,4], no2020:[0,1,3,4], recent:[3,4], last:[4] };
  const periods = { "2023":[5], "2024":[6], "2025":[7], "2024_2025":[6,7] };
  const baseLabels = { full:"2018–2022", no2020:"2020 hariç", recent:"2021–2022", last:"2022" };
  const metricLabels = {outRate:"Verilen göç",inRate:"Alınan göç",netRate:"Net göç"};
  const views = { sensitivity:"#labSensitivity", recovery:"#labRecovery", anomaly:"#labAnomaly", flows:"#labFlows" };
  let view = "sensitivity";
  const els = Object.fromEntries(["Metric","Baseline","Period","Sample","Weight","Confidence","City","Way"].map(k=>[k.toLowerCase(),$("#lab"+k)]));
  els.city.innerHTML = cityOptions(provinces);
  els.city.value = "44";
  const val = k => els[k].value;
  const mean = (p, is, metric=val("metric")) => d3.mean(is,i=>p.years[i][metric]);
  const group = p => p.affected ? "Deprem bölgesi" : "Diğer iller";
  const base = () => baselines[val("baseline")];
  const period = () => periods[val("period")];
  const model = (baseline=val("baseline"),sample=val("sample"),weight=val("weight")) =>
    lab.models[[val("metric"),baseline,val("period"),sample,weight].join("|")];
  const ci = m => m.intervals?.[val("confidence")] || null;
  const displayCI = m => ci(m) ? ci(m).map(n=>signed(n)).join(" / ") : "Betimsel · GA yok";
  const pName = () => byId.get(val("city")).name;
  const color = v=>v>=0?"var(--coral)":"var(--teal)";
  const periodLabel = () => val("period").replace("_","–");
  const kpi = (title,value,note) => '<div class="lab-kpi"><span>'+title+'</span><strong>'+value+'</strong><small>'+note+'</small></div>';
  const num = n => Number.isFinite(n) ? fmt(n,2) : "—";
  const sig = n => Number.isFinite(n) ? signed(n,2) : "—";
  const selectCity = id => { els.city.value=id; render(); };
  const selectView = key => { view=key; render(); };
  all("#labTabs button").forEach(b => b.addEventListener("click",()=>selectView(b.dataset.lab)));
  Object.values(els).forEach(e=>e.addEventListener("change",render));

  const csvCell = v => '"'+String(v??"").replaceAll('"','""')+'"';
  function csv(name,headers,rows){
    download([headers,...rows].map(r=>r.map(csvCell).join(";")).join("\r\n"),name+".csv");
  }
  function chart(id,series,baseline=null){
    const host=$(id), W=Math.max(285,Math.min(850,host.clientWidth||520)), H=260;
    const margin={l:52,r:14,t:16,b:34}, lo=d3.min(series.flatMap(s=>s.values)), hi=d3.max(series.flatMap(s=>s.values));
    const spread=Math.max(hi-lo,4), x=d3.scaleLinear([0,7],[margin.l,W-margin.r]),
      y=d3.scaleLinear([lo-spread*.12,hi+spread*.12],[H-margin.b,margin.t]).nice(5);
    const svg=d3.select(host).html("").append("svg").attr("class","lab-svg").attr("role","img")
      .attr("aria-label","2018–2025 yıllık göç hızı eğilimi, binde")
      .attr("viewBox",`0 0 ${W} ${H}`);
    svg.append("rect").attr("x",x(4.5)).attr("y",margin.t).attr("width",x(5.5)-x(4.5))
      .attr("height",H-margin.t-margin.b).attr("fill","#dc7c5540");
    for(const t of y.ticks(5)){
      svg.append("line").attr("class",t===0?"lab-zero":"lab-gridline").attr("x1",margin.l).attr("x2",W-margin.r).attr("y1",y(t)).attr("y2",y(t));
      svg.append("text").attr("x",margin.l-7).attr("y",y(t)+4).attr("text-anchor","end").text(fmt(t,Number.isInteger(t)?0:1));
    }
    const ticks=W<430?[0,2,4,5,7]:d3.range(8);
    ticks.forEach(i=>svg.append("text").attr("x",x(i)).attr("y",H-10).attr("text-anchor","middle").text(years[i]));
    const line=d3.line().x((_,i)=>x(i)).y(v=>y(v));
    for(const s of series){
      svg.append("path").attr("d",line(s.values)).attr("fill","none").attr("stroke",s.color)
        .attr("stroke-width",s.dash?1.5:2.7).attr("stroke-dasharray",s.dash?"5 5":null);
      if(!s.dash) svg.selectAll(null).data(s.values).enter().append("circle").attr("cx",(_,i)=>x(i))
        .attr("cy",v=>y(v)).attr("r",4).attr("fill",s.color).append("title")
        .text((v,i)=>s.name+" · "+years[i]+": "+num(v)+"‰");
    }
    svg.append("text").attr("x",margin.l).attr("y",11).text("‰");
    if(baseline!==null)svg.append("text").attr("x",W-margin.r-2).attr("y",Math.max(26,y(baseline)-8))
      .attr("text-anchor","end").text("Referans "+num(baseline)+"‰");
  }

  function sensitivityRows(){
    const definitions = [
      ["Seçili model",val("baseline"),val("sample"),val("weight")],
      ["2018–2022","full",val("sample"),val("weight")],
      ["2020 hariç","no2020",val("sample"),val("weight")],
      ["2021–2022","recent",val("sample"),val("weight")],
      ["2022","last",val("sample"),val("weight")],
      ["Hatay ve Malatya hariç",val("baseline"),"omit44_31",val("weight")],
      ["Karma bölgeler hariç",val("baseline"),"separate",val("weight")],
      ["Tüm iller, eşit ağırlık",val("baseline"),"all","equal"],
      ["Tüm iller, nüfus ağırlıklı",val("baseline"),"all","pop2022"]
    ];
    const seen=new Set();
    return definitions.filter(row=>{const key=row.slice(1).join("|");if(seen.has(key))return false;seen.add(key);return true;})
      .map(([label,b,s,w])=>({label,b,s,w,m:model(b,s,w)}));
  }
  function drawSensitivity(){
    const m=model(), interval=ci(m);
    $("#labKpis").innerHTML=kpi("Farkların farkı",sig(m.estimate)+" bp",m.affectedN+" il − "+m.otherN+" il")
      +kpi("Deprem bölgesi değişimi",sig(m.affectedChange)+" bp","Karşılaştırma: "+sig(m.otherChange)+" bp")
      +kpi(interval?"%"+val("confidence")+" güven aralığı":"Belirsizlik",interval?displayCI(m):"Betimsel",
        interval?m.clusters+" İBBS-2 bölgesi · t sd = "+num(m.df):"Sabit 2022 nüfusu · GA hesaplanmaz");
    const rows=sensitivityRows(), extrema=rows.flatMap(r=>[r.m.estimate,...(ci(r.m)||[]),0]);
    const domain=d3.extent(extrema), ext=Math.max((domain[1]-domain[0])*.07,1);
    const x=d3.scaleLinear([domain[0]-ext,domain[1]+ext],[6,194]);
    const f=rows.map((r,i)=>{
      const a=ci(r.m), y=14, mark=x(r.m.estimate);
      const svg='<svg viewBox="0 0 200 28" preserveAspectRatio="none" aria-label="'+r.label+' '+sig(r.m.estimate)+'">'+
        '<path d="M'+x(0)+' 0V28" stroke="var(--muted)" stroke-dasharray="3 3" opacity=".6"/>'+
        (a?'<path d="M'+x(a[0])+' '+y+'H'+x(a[1])+' M'+x(a[0])+' 9V19 M'+x(a[1])+' 9V19" stroke="var(--teal)" stroke-width="1.5" fill="none"/>':'')+
        '<circle cx="'+mark+'" cy="'+y+'" r="4" fill="'+(a?"var(--teal)":"var(--coral)")+'"/></svg>';
      return '<div class="lab-frow '+(!i?"current":"")+'"><span>'+r.label+'</span>'+svg+'<strong class="lab-fval">'+sig(r.m.estimate)+'</strong></div>';
    }).join("");
    const axis=d3.ticks(domain[0],domain[1],3).map(v=>'<text x="'+x(v)+'" y="21" text-anchor="middle" font-size="9">'+fmt(v,0)+'</text>').join("");
    $("#labForest").innerHTML=f+'<div class="lab-axis-row"><span></span><svg viewBox="0 0 200 28" preserveAspectRatio="none"><path d="M6 6H194" stroke="var(--line)"/>'+axis+'</svg><small>bp</small></div>';
    $("#labForestNote").textContent="Noktalar farkların farkı tahmini; çizgiler %"+val("confidence")+" CR2 güven aralığı. Nüfus ağırlıklı tahminlerde çizgi yoktur. Alternatifler keşifseldir.";
    chart("#labTrends",[{name:"Deprem bölgesi",color:"var(--coral)",values:m.annual.map(r=>r[0])},
      {name:"Karşılaştırma",color:"var(--teal)",values:m.annual.map(r=>r[1])}]);
    const first=m.annual[0][0]-m.annual[0][1],last=m.annual[4][0]-m.annual[4][1];
    $("#labTrendNote").textContent="2018 grup farkı "+sig(first)+" bp; 2022 grup farkı "+sig(last)+" bp. Ön eğilimler görsel olarak incelenebilir; paralel eğilim varsayımı kanıtlanmaz.";
    const [low,high]=m.omitRange;
    $("#labOmit").innerHTML='<div><span>En düşük</span><b>'+sig(low[1])+' bp</b><small>'+low[0]+' dışarıda</small></div><div><span>Seçili tahmin</span><b>'+sig(m.estimate)+' bp</b></div><div><span>En yüksek</span><b>'+sig(high[1])+' bp</b><small>'+high[0]+' dışarıda</small></div>';
  }

  function recoveryData(p){
    const b=mean(p,base()),delta=p.years.map(r=>r[val("metric")]-b);
    return {p,b,delta};
  }
  function drawRecovery(){
    const {p,b,delta}=recoveryData(byId.get(val("city")));
    const d2023=delta[5],d2025=delta[7];
    const reduced=Math.abs(d2023)-Math.abs(d2025);
    $("#recoveryKpis").innerHTML=kpi("2023 sapması",sig(d2023)+" bp",p.name+" · "+baseLabels[val("baseline")])
      +kpi("2025 sapması",sig(d2025)+" bp",Math.abs(d2025)<Math.abs(d2023)?"Referansa daha yakın":Math.abs(d2025)>Math.abs(d2023)?"Referanstan daha uzak":"Aynı mutlak uzaklık")
      +kpi("Mutlak sapmadaki azalma",sig(reduced)+" bp","|2023 farkı| − |2025 farkı|");
    $("#recoveryTitle").textContent=p.name+" · "+metricLabels[val("metric")]+" hızı";
    chart("#recoveryChart",[{name:p.name,color:"var(--teal)",values:p.years.map(r=>r[val("metric")])},
      {name:"Referans",color:"var(--coral)",dash:true,values:years.map(()=>b)}],b);
    const rows=provinces.filter(p=>p.affected).map(recoveryData).sort((a,b)=>Math.abs(b.delta[5])-Math.abs(a.delta[5]));
    $("#recoveryRows").innerHTML=rows.map(r=>'<tr><td><button data-lcity="'+r.p.id+'">'+r.p.name+'</button></td><td>'+num(r.b)+'</td>'+[5,6,7].map(i=>'<td>'+sig(r.delta[i])+'</td>').join("")+'</tr>').join("");
    all("#recoveryRows button").forEach(b=>b.onclick=()=>selectCity(b.dataset.lcity));
  }
  function anomalyData(){
    return provinces.map(p=>{
      const values=base().map(i=>p.years[i][val("metric")]),b=d3.mean(values),
        sd=d3.deviation(values),after=mean(p,period()),delta=after-b;
      return {p,b,sd,after,delta,z:Number.isFinite(sd)&&sd>1e-12?delta/sd:null};
    });
  }
  function drawAnomaly(){
    const rows=anomalyData(), rank=rows.filter(r=>r.z!==null).sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));
    const fill=d3.scaleLinear([-3,0,3],["#245f9a","#f8f6f0","#aa272f"]).clamp(true);
    d3.select("#anomalyMap").html("").selectAll("path").data(rows).join("path")
      .attr("d",r=>r.p.path).attr("fill",r=>r.z===null?"#acb3ba":fill(r.z))
      .attr("class",r=>r.p.id===val("city")?"selected":null).attr("tabindex",0).attr("role","button")
      .attr("aria-label",r=>r.p.name+" z: "+sig(r.z))
      .on("click",(_,r)=>selectCity(r.p.id)).on("keydown",(e,r)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectCity(r.p.id);}})
      .append("title").text(r=>r.p.name+" · z = "+sig(r.z));
    $("#anomalyRanks").innerHTML=rank.slice(0,10).map(r=>'<button class="lab-rank '+(r.p.id===val("city")?"active":"")+'" data-lcity="'+r.p.id+'"><span>'+r.p.name+'</span><b>'+sig(r.z)+'</b></button>').join("");
    all("#anomalyRanks button").forEach(b=>b.onclick=()=>selectCity(b.dataset.lcity));
    const r=rows.find(r=>r.p.id===val("city"));
    $("#anomalyRead").textContent=r.p.name+" · z = "+(r.z===null?"hesaplanamaz":sig(r.z))+" · "+sig(r.delta)+" bp";
    $("#anomalyDetail").innerHTML='<div class="lab-kpis">'+kpi("Referans ortalaması",num(r.b)+"‰",baseLabels[val("baseline")])
      +kpi("Örneklem standart sapması",num(r.sd)+"‰",base().length+" yıl")
      +kpi("Dönem hızı",num(r.after)+"‰",periodLabel()+" · fark "+sig(r.delta)+" bp")+'</div>';
  }
  function flowData(){
    const i=indices.get(val("city")), incoming=val("way")==="in", count=(k,j)=>incoming?flows[k][j][i]:flows[k][i][j];
    const raw=provinces.filter(p=>p.id!==val("city")).map(p=>{
      const j=indices.get(p.id);
      return {p,b:d3.sum(base(),k=>count(k,j)),a:d3.sum(period(),k=>count(k,j))};
    });
    const bt=d3.sum(raw,r=>r.b),at=d3.sum(raw,r=>r.a);
    const rows=raw.map(r=>({...r,bShare:bt?100*r.b/bt:0,aShare:at?100*r.a/at:0,bAvg:r.b/base().length,aAvg:r.a/period().length,
      diff:(at?100*r.a/at:0)-(bt?100*r.b/bt:0)})).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));
    return {rows,bt,at};
  }
  function drawFlows(){
    const {rows,bt,at}=flowData(),bAvg=bt/base().length,aAvg=at/period().length,
      max=d3.max(rows.slice(0,10).flatMap(r=>[r.bShare,r.aShare]))||1;
    $("#flowKpis").innerHTML=kpi("Referans göçü",fmt(bAvg,0)+" kişi/yıl",pName()+" · "+baseLabels[val("baseline")])
      +kpi("İncelenen dönem",fmt(aAvg,0)+" kişi/yıl",periodLabel()+" · "+(val("way")==="in"?"gelenler":"gidenler"))
      +kpi("En büyük pay değişimi",sig(rows[0].diff)+" %p",rows[0].p.name);
    $("#labFlowChart").innerHTML='<div class="lab-flow-legend"><span><b style="background:#8ba8bd"></b>Referans</span><span><b style="background:var(--teal)"></b>'+periodLabel()+'</span></div>'
      +rows.slice(0,10).map(r=>'<div class="lab-flow-item"><strong>'+r.p.name+'</strong><div class="lab-flowbars"><div title="'+num(r.bShare)+'%" style="width:'+100*r.bShare/max+'%"></div><div title="'+num(r.aShare)+'%" style="width:'+100*r.aShare/max+'%"></div></div><small>'+num(r.bShare)+'% → '+num(r.aShare)+'%<br><b>'+sig(r.diff)+' %p</b></small></div>').join("");
    $("#labFlowRows").innerHTML=rows.map(r=>'<tr><td>'+r.p.name+'</td><td>'+fmt(r.bAvg,1)+'</td><td>'+fmt(r.aAvg,1)+'</td><td>'+num(r.bShare)+'%</td><td>'+num(r.aShare)+'%</td><td>'+sig(r.diff)+'</td></tr>').join("");
  }
  function render(){
    if ($("#laboratuvar").hidden) return;
    const controls={sensitivity:["metric","baseline","period","sample","weight","confidence"],recovery:["metric","baseline","city"],anomaly:["metric","baseline","period","city"],flows:["baseline","period","city","way"]}[view];
    all("#labTabs button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.lab===view)));
    Object.entries(views).forEach(([k,s])=>$(s).hidden=k!==view);
    all("#labFilters label").forEach(l=>l.hidden=!controls.includes(l.dataset.control));
    els.confidence.disabled=val("weight")==="pop2022";
    if(view==="anomaly"&&val("baseline")==="last")els.baseline.value="full";
    els.baseline.querySelector('[value="last"]').disabled=view==="anomaly";
    ({sensitivity:drawSensitivity,recovery:drawRecovery,anomaly:drawAnomaly,flows:drawFlows})[view]();
  }
  $("#labDownload").onclick=()=>{
    if(view==="sensitivity"){
      csv("atlas-duyarlilik",["Gösterge","Dönem","Model","Referans","Örneklem","Ağırlık","n deprem","n karşılaştırma","Deprem değişimi (bp)","Karşılaştırma değişimi (bp)","Fark (bp)","GA düzeyi","GA alt","GA üst","İBBS-2 küme","CR2 sd","Dışlama min bölge","Min tahmin","Dışlama max bölge","Max tahmin"],sensitivityRows().map(r=>[val("metric"),periodLabel(),r.label,r.b,r.s,r.w,r.m.affectedN,r.m.otherN,r.m.affectedChange,r.m.otherChange,r.m.estimate,ci(r.m)?val("confidence"):"",...(ci(r.m)||["",""]),r.m.clusters,r.m.df,...r.m.omitRange.flat()]));
    }else if(view==="recovery"){
      csv("atlas-normallesme",["İl","Gösterge","Referans","Yıl","Hız","Referans ortalaması","Fark"],provinces.flatMap(p=>{const r=recoveryData(p);return years.map((y,i)=>[p.name,val("metric"),baseLabels[val("baseline")],y,p.years[i][val("metric")],r.b,r.delta[i]]);}));
    }else if(view==="anomaly"){
      csv("atlas-anomali",["İl","Gösterge","Referans","Dönem","Referans ortalaması","Standart sapma (örneklem)","Dönem hızı","Değişim (bp)","Z"],anomalyData().map(r=>[r.p.name,val("metric"),baseLabels[val("baseline")],periodLabel(),r.b,r.sd,r.after,r.delta,r.z]));
    }else{
      csv("atlas-akis-paylari",["Merkez il","Yön","Referans","Dönem","Karşı il","Referans toplam kişi","Dönem toplam kişi","Referans kişi/yıl","Dönem kişi/yıl","Referans payı (%)","Dönem payı (%)","Fark (%p)"],flowData().rows.map(r=>[pName(),val("way"),baseLabels[val("baseline")],periodLabel(),r.p.name,r.b,r.a,r.bAvg,r.aAvg,r.bShare,r.aShare,r.diff]));
    }
  };
  const resize=new ResizeObserver(()=>{if(!$("#laboratuvar").hidden&&(view==="sensitivity"||view==="recovery"))render();});
  resize.observe($("#laboratuvar"));
  return { render, selection(pick) { view = pick("sekme",view,Object.keys(views)); } };
}
