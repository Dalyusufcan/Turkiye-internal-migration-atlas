"use strict";
function createExplore({
  $,
  all,
  provinces,
  years,
  flows,
  findCity,
  fmt,
  signed,
  normalized,
  icons,
  cityOptions,
  scales,
  legend,
  title,
  state,
  linePlot,
  download,
}) {
  const rateOptions = ["netRate", "outRate", "inRate"]
    .map((k) => `<option value="${k}">${title[k]}</option>`)
    .join("");
  const yearOptions = years.map((y, i) => `<option value="${i}">${y}</option>`).join("");
  const cityList = cityOptions(provinces);
  const options = (id, html, val) => {
    const node = $(id);
    node.innerHTML = html;
    node.value = val;
    return node;
  };
  const city = options("#flowCity", cityList, "31"),
    fy = options("#flowYear", yearOptions, 5);
  const other = $("#otherCity");
  let way = "both", allConnections = false,
    routes = [], selectedId = null, selectedWay = "out", active = false, chartManual = false;
  const motionPreference = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  // One frame loop for the whole map. Positions are computed from the same
  // quadratic curves as the visible paths, not from an SVG animation clock.
  let arrowTracks = [], flowFrame = null, frameTime = null, motionTime = 0;
  function stopFlowMotion() {
    if (flowFrame !== null) cancelAnimationFrame(flowFrame);
    flowFrame = null;
    frameTime = null;
  }
  function motionEnabled() {
    return $("#flowMotion").checked && !motionPreference?.matches
      && $("#flowMap").clientWidth > 0 && !document.hidden;
  }
  function curvePoint(curve,t) {
    const [x,y,cx,cy,a,b]=curve, u=1-t;
    return {x:u*u*x+2*u*t*cx+t*t*a, y:u*u*y+2*u*t*cy+t*t*b};
  }
  function makeTrack(curve) {
    // A monotone arc-length lookup from a sampled quadratic avoids querying
    // SVG geometry or triggering layout on every animation frame.
    const steps=96, lengths=[0];
    let previous=curvePoint(curve,0);
    for(let k=1;k<=steps;k++){
      const point=curvePoint(curve,k/steps);
      lengths.push(lengths[k-1]+Math.hypot(point.x-previous.x,point.y-previous.y));
      previous=point;
    }
    return {curve,steps,lengths,length:lengths[steps],nodes:[]};
  }
  function placeArrows(track,elapsed) {
    const {curve,steps,lengths,length,nodes}=track;
    const [x,y,cx,cy,a,b]=curve;
    const phase=elapsed/Math.max(2.4,length/27.5);
    for(let j=0;j<nodes.length;j++){
      const distance=((phase+(j+.5)/nodes.length)%1)*length;
      let lo=0,hi=steps;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(lengths[mid]<=distance)lo=mid;else hi=mid;
      }
      const segment=lengths[hi]-lengths[lo];
      const t=(lo+(segment>0?(distance-lengths[lo])/segment:0))/steps;
      const point=curvePoint(curve,t), dx=(1-t)*(cx-x)+t*(a-cx), dy=(1-t)*(cy-y)+t*(b-cy);
      const angle=Math.atan2(dy,dx)*180/Math.PI;
      nodes[j].setAttribute("transform",`translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})rotate(${angle.toFixed(2)})`);
    }
  }
  function advanceFlowMotion(now) {
    flowFrame=null;
    if(!motionEnabled()){frameTime=null;return;}
    if(frameTime===null)frameTime=now;
    const delta=now-frameTime;
    // Dense view has many more SVG nodes; cap its updates around 30 fps.
    if(!allConnections||delta>=30){
      motionTime+=Math.min(delta,100)/1000;
      frameTime=now;
      arrowTracks.forEach(track=>placeArrows(track,motionTime));
    }
    flowFrame=requestAnimationFrame(advanceFlowMotion);
  }
  function syncFlowMotion() {
    const enabled=motionEnabled();
    $("#flowMap").classList.toggle("paused-flow",!enabled);
    if(!enabled)stopFlowMotion();
    else if(flowFrame===null&&arrowTracks.length)flowFrame=requestAnimationFrame(advanceFlowMotion);
  }
  const anchor = (p) => p.anchor || [p.x, p.y];
  const count = (i, a, b) => flows[i][Number(a.id) - 1][Number(b.id) - 1];
  function national(el) {
    return d3
      .select(el)
      .html("")
      .attr("viewBox", "40 120 1360 650")
      .attr("role", "group")
      .selectAll("path")
      .data(provinces)
      .join("path")
      .attr("class", "province")
      .attr("d", (p) => p.path)
      .attr("stroke", "var(--surface)")
      .attr("stroke-width", 1.9)
      .attr("stroke-linejoin", "round");
  }
  function drawRouteChart() {
    if (!$("#routeChart").clientWidth) return;
    const p = findCity(city.value),
      q = findCity(other.value);
    $("#routeTitle").textContent = "İki yönde yıllık göç (kişi)";
    const series = [
      [p, q],
      [q, p],
    ].map(([a, b], k) => ({
      name: a.name + " → " + b.name,
      color: k ? "var(--teal)" : "var(--coral)",
      values: years.map((_, i) => count(i, a, b)),
    }));
    $("#routeSeries").innerHTML = series
      .map((s, i) => `<span class="${i ? "incoming" : "outgoing"}">${s.name}</span>`)
      .join("");
    linePlot("#routeChart", series, false, +fy.value);
  }
  function highlightRoute(r, emphasize = true, syncChart = true) {
    if (!r) return;
    if (syncChart) { other.value = r.p.id; chartManual = false; }
    selectedId = r.p.id;
    selectedWay = r.dir;
    active = emphasize;
    const i = +fy.value;
    $("#flowCaption").innerHTML =
      `<strong>${r.from.name} → ${r.to.name}</strong><b>${fmt(r.n)} kişi</b><span>Ters yönde ${fmt(count(i, r.to, r.from))} kişi</span>`;
    all("#flowList button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.to === r.p.id && b.dataset.dir === r.dir));
    d3.selectAll("#flowMap .route")
      .classed("highlight", (d) => emphasize && d.p === r.p && d.dir === r.dir)
      .classed("muted", (d) => emphasize && d.p !== r.p);
    drawRouteChart();
  }
  function drawFlows(keep = false) {
    stopFlowMotion();
    arrowTracks=[];
    motionTime=0;
    const p = findCity(city.value), i = +fy.value, previousChart = other.value;
    const dirs = way === "both" ? ["in", "out"] : [way];
    if (!keep) { active = false; chartManual = false; }
    all("[data-way]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.way === way));
    const groups = dirs.map((dir) => {
      const ranked = provinces.filter((q) => q !== p).map((q) => {
        const [from, to] = dir === "out" ? [p, q] : [q, p];
        return {p:q, from, to, n:count(i, from, to), dir};
      }).sort((a,b) => b.n-a.n || a.p.id.localeCompare(b.p.id));
      const total = d3.sum(ranked, (r) => r.n);
      ranked.forEach((r,j) => {
        r.rank = j+1;
        r.share = total ? r.n/total : 0;
        // Within-direction share, normalized to the leading connection.
        const ratio = ranked[0].n ? r.n/ranked[0].n : 0;
        r.paint = d3.interpolateRgb(dir === "out" ? "#e8a084" : "#81b9d4",
          dir === "out" ? "#bc401c" : "#145b92")(Math.sqrt(ratio));
      });
      return {dir, ranked, total, best:ranked.slice(0, way === "both" ? 3 : 8)};
    });
    routes = groups.flatMap((g) => g.ranked);
    const best = groups.flatMap((g) => g.best);
    // In the default view, selection never adds a route outside the visible ranking.
    const rankedSet = new Set(best);
    const drawn = allConnections
      ? [...routes.filter(r => r.n > 0 && !rankedSet.has(r)), ...best.filter(r => r.n > 0)]
      : best;
    const retained = keep && drawn.find((r) => r.p.id === selectedId && r.dir === selectedWay);
    const selected = retained || best[0];
    if (!retained) active = false;
    other.innerHTML = cityOptions(provinces.filter((q) => q !== p));
    if (chartManual && previousChart !== p.id && findCity(previousChart)) other.value = previousChart;
    else { chartManual = false; other.value = selected.p.id; }
    $("#flowHeading").textContent = p.name+" · "+years[i]+(way === "both" ? " · İki yön" : way === "out" ? " · Verilen göç" : " · Alınan göç");
    $("#flowTotal").innerHTML = groups.map((g) => `<span class="${g.dir === "in" ? "incoming" : "outgoing"}">${g.dir === "in" ? "Gelen" : "Giden"} <b>${fmt(g.total)}</b></span>`).join("");
    $("#flowListTitle").textContent = way === "both" ? "En büyük akışlar" : way === "out" ? "En çok göç verilen 8 il" : "En çok göç alınan 8 il";
    $("#flowAll").checked = allConnections;
    $("#flowShare").textContent = (allConnections
      ? "Haritada " + fmt(drawn.length) + " yönlü akış var; sıralama ve renkli iller en büyük bağlantılara ait. Sıfır kişilik akış çizilmez. "
      : "") + "Pay, ilgili yöndeki toplam göçe göre hesaplanır. Kalınlık iki yön arasında ortak; ton, yönün en büyük akışına göre değişir.";
    $("#saveRoutes").innerHTML = icons("download") + (way === "both" ? "160 bağlantıyı indir" : "80 bağlantıyı indir");
    const host = $("#flowMap");
    host.setAttribute("aria-label", allConnections ? "Seçilen ilin "+fmt(drawn.length)+" yönlü göç akışı" : way === "both" ? "En çok alınan ve verilen üç göç akışı" : "En büyük sekiz göç akışı");
    // Province fill encodes membership in the displayed ranking, not net migration.
    const incoming = new Set(best.filter(r=>r.dir==="in").map(r=>r.p.id));
    const outgoing = new Set(best.filter(r=>r.dir==="out").map(r=>r.p.id));
    const membership = q => q === p ? "center" : incoming.has(q.id) && outgoing.has(q.id) ? "both"
      : incoming.has(q.id) ? "in" : outgoing.has(q.id) ? "out" : "none";
    const fills = {center:"var(--ink)", in:"var(--flow-province-in)", out:"var(--flow-province-out)",
      both:"url(#flow-both-province)", none:"var(--land)"};
    const shapes = national(host).attr("data-flow-membership",membership)
      .attr("fill",q=>fills[membership(q)]).on("click", (_,q) => {
      if (q !== p) { city.value=q.id; drawFlows(); }
    });
    shapes.append("title").text((q) => {
      const label={center:"Merkez il",in:"Alınan göç sıralamasında",out:"Verilen göç sıralamasında",both:"Her iki sıralamada"};
      const kind=membership(q);
      return q.name+(label[kind]?" · "+label[kind]:"");
    });
    const map = d3.select(host).attr("viewBox","40 44 1360 720");
    const pattern = map.append("defs").append("pattern").attr("id","flow-both-province")
      .attr("patternUnits","userSpaceOnUse").attr("width",14).attr("height",14)
      .attr("patternTransform","rotate(40)");
    pattern.append("rect").attr("width",7).attr("height",14).attr("fill","var(--flow-province-in)");
    pattern.append("rect").attr("x",7).attr("width",7).attr("height",14).attr("fill","var(--flow-province-out)");
    $("#flowLegendIn").hidden = way === "out";
    $("#flowLegendOut").hidden = way === "in";
    $("#flowLegendBoth").hidden = way !== "both";
    const large = host.clientWidth < 590, size = large ? 22 : 15;
    const lineWidth = d3.scaleSqrt([0, d3.max(best,(r)=>r.n)||1],[1.5, large?13:10]);
    const routeData = drawn.map((r)=>{
      const [x,y]=anchor(r.from), [a,b]=anchor(r.to);
      const length=Math.hypot(a-x,b-y)||1, lift=Math.min(195,length*.29);
      // Reversing direction reverses the normal, so reciprocal flows stay separate.
      const cx=Math.max(52,Math.min(1388,(a+x)/2-(b-y)/length*lift)),
        cy=Math.max(56,Math.min(752,(b+y)/2+(a-x)/length*lift));
      return {...r,ranked:rankedSet.has(r),curve:[x,y,cx,cy,a,b],d:`M${x} ${y} Q${cx} ${cy} ${a} ${b}`};
    });
    const arcs=map.append("g").selectAll("g.route").data(routeData).join("g")
      .attr("class",r=>r.ranked?"route":"route background-flow").on("click",(_,r)=>highlightRoute(r));
    arcs.append("path").attr("d",r=>r.d).attr("fill","none").attr("stroke","transparent")
      .attr("stroke-width",r=>r.ranked?(large?30:20):Math.max(5,lineWidth(r.n)+3));
    arcs.append("path").attr("d",r=>r.d).attr("fill","none").attr("stroke",r=>r.paint)
      .attr("stroke-linecap","round").attr("stroke-width",r=>lineWidth(r.n));
    const arrowColor = r => r.dir === "in" ? "var(--flow-chevron-in)" : "var(--flow-chevron-out)";
    const arrow = "M-7 -6 L6 0 L-7 6 L-3 0 Z";
    arcs.each(function(r){
      const track=makeTrack(r.curve), layer=d3.select(this);
      const spacing=r.ranked?(large?80:58):(large?145:110);
      const arrows=Math.max(2,Math.ceil(track.length/spacing));
      const arrowScale=Math.min(r.ranked?(large?1.95:1.5):(large?1.5:1.05),track.length/arrows/20);
      for(let j=0;j<arrows;j++){
        const motion=layer.append("g").attr("class","flow-motion").attr("pointer-events","none");
        motion.append("path").attr("d",arrow).attr("transform",`scale(${arrowScale})`)
          .attr("fill",arrowColor(r));
        track.nodes.push(motion.node());
      }
      // Direction arrows are visible from the first paint, even if motion
      // is disabled, reduced, or the animation frame hasn't arrived.
      placeArrows(track,0);
      arrowTracks.push(track);
    });
    syncFlowMotion();
    arcs.append("title").text(r=>`${r.from.name} → ${r.to.name} · ${fmt(r.n)} kişi · %${fmt(r.share*100,1)}`);
    const [x,y]=anchor(p);
    // Label only the highest-ranked endpoints even when every route is shown.
    const taken = [];
    function badge(q, label, center) {
      const [a, b] = anchor(q),
        fs = large ? 39 : 23;
      const w = label.length * fs * 0.63 + 20,
        h = fs + 14;
      const candidates = [];
      for (const v of [1, 2, 3, 4, 5]) {
        const vertical = b > 540 ? 1 : -1;
        for (const sign of [vertical, -vertical]) {
          for (const u of [0, 1, -1]) {
            const left = Math.max(48, Math.min(1392 - w, a - w / 2 + u * w * 0.68)),
              top = b + sign * (v * (h * 0.78) + 9) - h / 2;
            if (top < 55 || top + h > 758) continue;
            if (
              taken.some(
                (box) =>
                  left < box.x + box.w + 8 &&
                  left + w > box.x - 8 &&
                  top < box.y + box.h + 7 &&
                  top + h > box.y - 7,
              )
            )
              continue;
            if (
              [p, ...best.map((r) => r.p)].some((d) => {
                const [m, n] = anchor(d);
                return left - size < m && m < left + w + size && top - size < n && n < top + h + size;
              })
            )
              continue;
            candidates.push({ x: left, y: top, w, h });
          }
        }
      }
      const box = candidates[0];
      if (!box) return;
      taken.push(box);
      const g = map
        .append("g")
        .attr("class", "map-tag")
        .on("click", () => {
          if (!center) highlightRoute(best.find((r) => r.p === q));
        });
      g.append("path")
        .attr("d", `M${a} ${b}L${box.x + w / 2} ${box.y + h / 2}`)
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 1.8);
      if (center)
        g.append("rect")
          .attr("x", box.x)
          .attr("y", box.y)
          .attr("width", w)
          .attr("height", h)
          .attr("rx", 5)
          .attr("fill", "var(--ink)");
      g.append("text")
        .attr("x", box.x + w / 2)
        .attr("y", box.y + h * 0.5 + fs * 0.35)
        .attr("text-anchor", "middle")
        .attr("fill", center ? "var(--surface)" : "var(--ink)")
        .style("font-size", fs + "px")
        .attr("font-weight", 670)
        .attr("stroke", center ? "none" : "var(--surface)")
        .attr("stroke-width", 6)
        .attr("paint-order", "stroke")
        .text(label);
    }

    badge(p,p.name,true);
    const endpoints = [...new Set(best.map((r)=>r.p))];
    endpoints.forEach(q=>badge(q,q.name,false));
    const markers=map.selectAll("g.endpoint").data(endpoints).join("g").attr("class","endpoint")
      .attr("transform",q=>"translate("+anchor(q)+")");
    markers.each(function(q){
      const group=best.filter(r=>r.p===q), root=d3.select(this);
      group.forEach((r,j)=>{
        const dx=group.length===2?(j===0?-size*.78:size*.78):0;
        const g=root.append("g").attr("transform",`translate(${dx},0)`).on("click",()=>highlightRoute(r));
        g.append("circle").attr("r",group.length===2?size*.77:size).attr("fill","var(--surface)")
          .attr("stroke",r.paint).attr("stroke-width",3);
        g.append("text").attr("text-anchor","middle").attr("y",size*.36).attr("font-size",size*(group.length===2?.85:1.12))
          .attr("font-weight",700).attr("fill","var(--ink)").text(r.rank);
      });
    });
    map.append("circle").attr("cx",x).attr("cy",y).attr("r",size*.8).attr("fill","var(--ink)")
      .attr("stroke","var(--surface)").attr("stroke-width",4);
    $("#flowList").innerHTML=groups.map(g=>{
      const share=d3.sum(g.best,r=>r.share)*100;
      return `<div class="flow-group"><div class="flow-group-head"><strong class="${g.dir==="in"?"incoming":"outgoing"}">${g.dir==="in"?"Alınan göç":"Verilen göç"}</strong><span>Toplam pay %${fmt(share,1)}</span></div>`
        +g.best.map(r=>`<button data-to="${r.p.id}" data-dir="${r.dir}"><i>${r.rank}</i><em>${r.p.name}<small>%${fmt(r.share*100,1)}</small></em><span><u style="background:${r.paint};width:${r.n/(g.best[0].n||1)*100}%"></u></span><b>${fmt(r.n)}</b></button>`).join("")+"</div>";
    }).join("");
    all("#flowList [data-to]").forEach(b=>b.onclick=()=>{
      highlightRoute(routes.find(r=>r.p.id===b.dataset.to&&r.dir===b.dataset.dir));
    });
    highlightRoute(selected, active, !chartManual);
  }
  city.onchange = () => drawFlows();
  fy.onchange = () => drawFlows(true);
  $("#flowAll").onchange = () => {
    allConnections = $("#flowAll").checked;
    drawFlows(true);
  };
  // The comparison selector supports all 80 peers without changing the ranked map.
  other.onchange = () => { chartManual = true; drawRouteChart(); };
  all("[data-way]").forEach(
    (b) =>
      (b.onclick = () => {
        way = b.dataset.way;
        drawFlows();
      }),
  );
  function flowCsv(full) {
    const items = [["Yıl", "Çıkış ili", "Varış ili", "Kişi"]];
    if (full) {
      years.forEach((year, i) =>
        provinces.forEach((a) =>
          provinces.forEach((b) => {
            if (a !== b) items.push([year, a.name, b.name, count(i, a, b)]);
          }),
        ),
      );
    } else routes.forEach((r) => items.push([years[fy.value], r.from.name, r.to.name, r.n]));
    download(
      items.map((row) => row.join(";")).join("\r\n"),
      full ? "iller-arasi-2018-2025" : "akis-" + city.value + "-" + years[fy.value] + "-" + way,
    );
  }
  $("#saveRoutes").onclick = () => flowCsv(false);
  $("#flowMotion").onchange = syncFlowMotion;
  motionPreference?.addEventListener?.("change", syncFlowMotion);
  document.addEventListener("visibilitychange",syncFlowMotion);
  let currentWidth = 0;
  new ResizeObserver(() => {
    const w = $("#flowMap").clientWidth;
    if(!w){currentWidth=0;stopFlowMotion();return;}
    if (currentWidth !== w) {
      currentWidth = w;
      drawFlows(true);
    }
  }).observe($("#flowMap"));

  // Synchronized maps and a pair of annual series.
  const metric = options("#compareMetric", rateOptions, "outRate");
  const aYear = options("#leftYear", yearOptions, 4),
    bYear = options("#rightYear", yearOptions, 5);
  const aCity = options("#leftCity", cityList, "44"),
    bCity = options("#rightCity", cityList, "31");
  const rate = (v, k) => "‰" + (k === "netRate" ? signed(v) : fmt(v, 2));
  function drawCompare() {
    if (!$("#compareChart").clientWidth) return;
    const k = metric.value,
      p = findCity(aCity.value),
      q = findCity(bCity.value);
    const a = +aYear.value,
      b = +bYear.value;
    function selectCity(code) {
      if (code === bCity.value) bCity.value = aCity.value;
      aCity.value = code;
      aCity.dataset.previous = code;
      bCity.dataset.previous = bCity.value;
      drawCompare();
    }
    const series = [p, q].map((d, j) => ({
      name: d.name,
      values: d.years.map((v) => v[k]),
      color: j ? "var(--teal)" : "var(--coral)",
    }));
    ["left", "right"].forEach((name, i) => {
      const idx = i ? b : a,
        id = "#" + name;
      const map = $(id + "Map");
      map.setAttribute("aria-label", years[idx] + " · " + title[k]);
      const shapes = national(map)
        .attr("fill", (d) => scales[k](d.years[idx][k]))
        .on("click", (_, d) => selectCity(d.id));
      shapes.append("title").text((d) => d.name + " · " + rate(d.years[idx][k], k));
      shapes
        .filter((d) => d === p || d === q)
        .attr("stroke", "#102638")
        .attr("stroke-width", 5)
        .raise();
      [p, q].forEach((d, j) => {
        const [x, y] = anchor(d);
        d3.select(map)
          .append("circle")
          .attr("cx", x)
          .attr("cy", y)
          .attr("r", 16)
          .attr("fill", series[j].color)
          .attr("stroke", "white")
          .attr("stroke-width", 4)
          .attr("pointer-events", "none");
      });
      $(id + "Read").textContent = p.name + " · " + rate(p.years[idx][k], k);
    });
    $("#twinLegend").innerHTML = legend(k);
    $("#compareTitle").textContent = title[k] + " (‰)";
    $("#compareSeries").innerHTML = series
      .map((s, j) => `<span class="${j ? "incoming" : "outgoing"}">${s.name}</span>`)
      .join("");
    linePlot("#compareChart", series, true, null);
    $("#compareReading").innerHTML = series
      .map(
        (s) =>
          `<div><strong>${s.name}</strong>${years[a]} → ${years[b]} &nbsp; ${rate(s.values[a], k)} → ${rate(s.values[b], k)} <b>${signed(s.values[b] - s.values[a])} binde puan</b></div>`,
      )
      .join("");
  }
  for (const [a, b] of [
    [aYear, bYear],
    [bYear, aYear],
    [aCity, bCity],
    [bCity, aCity],
  ]) {
    a.dataset.previous = a.value;
    a.onchange = () => {
      if (a.value === b.value) {
        b.value = a.dataset.previous;
        b.dataset.previous = b.value;
      }
      a.dataset.previous = a.value;
      drawCompare();
    };
  }
  metric.onchange = drawCompare;
  new ResizeObserver(drawCompare).observe($("#compareChart"));

  // Keep eight columns visible on a small display. The underlying cells always contain the rates.
  const heatValues = $("#heatValues");
  heatValues.checked = innerWidth > 680;
  heatValues.onchange = () => $("#heat").classList.toggle("compact", !heatValues.checked);
  heatValues.onchange();
  const hm = options("#heatMetric", rateOptions, "netRate");
  let sortYear = 5,
    asc = false;
  function heat() {
    const k = hm.value,
      query = normalized($("#heatSearch").value);
    const rows = provinces
      .filter((p) => normalized(p.name).includes(query))
      .sort(
        (a, b) =>
          (asc ? 1 : -1) *
          (sortYear === -1
            ? a.name.localeCompare(b.name, "tr")
            : a.years[sortYear][k] - b.years[sortYear][k]),
      );
    $("#heatLegend").innerHTML = legend(k);
    const heads = ["İl", ...years]
      .map((v, i) => {
        const selected = sortYear === i - 1;
        const txt = i ? '<span class="century">20</span>' + String(v).slice(-2) : v;
        return `<th scope="col" ${selected ? 'aria-sort="' + (asc ? "ascending" : "descending") + '"' : ""}><button aria-label="${v}" data-heat-year="${i - 1}">${txt}${selected ? (asc ? " ↑" : " ↓") : ""}</button></th>`;
      })
      .join("");
    const body = rows
      .map(
        (p) =>
          `<tr><td><button data-heat-city="${p.id}">${p.name}</button></td>${p.years
            .map((r, i) => {
              const v = r[k],
                color = scales[k](v),
                rgb = d3.rgb(color);
              const light = [rgb.r, rgb.g, rgb.b]
                .map((v) => v / 255)
                .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
              const ink =
                light[0] * 0.2126 + light[1] * 0.7152 + light[2] * 0.0722 > 0.179 ? "#081520" : "white";
              return `<td><button data-v="${i}" data-p="${p.id}" style="background:${color};color:${ink}" aria-label="${p.name} ${years[i]} ${rate(v, k)}">${k === "netRate" ? signed(v) : fmt(v, 2)}</button></td>`;
            })
            .join("")}</tr>`,
      )
      .join("");
    $("#heat").innerHTML =
      `<thead><tr>${heads}</tr></thead><tbody>${body || '<tr><td colspan="9">Eşleşen il bulunamadı.</td></tr>'}</tbody>`;
    $("#heatRead").textContent = rows.length + " il · Ayrıntı için bir hücre seç.";
    $(".heat-scroll").scrollTop = 0;
  }
  function showCell(e) {
    const btn = e.target.closest("[data-v]");
    if (!btn) return;
    const p = findCity(btn.dataset.p),
      i = +btn.dataset.v,
      v = p.years[i][hm.value];
    $("#heatRead").textContent = `${p.name} · ${years[i]} · ${rate(v, hm.value)}`;
    $("#heat .cellFocus")?.classList.remove("cellFocus");
    btn.classList.add("cellFocus");
  }
  $("#heat").onpointerover = showCell;
  $("#heat").onfocusin = showCell;
  $("#heat").onclick = (e) => {
    showCell(e);
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.hasAttribute("data-heat-year")) {
      const i = +btn.dataset.heatYear;
      asc = i === sortYear ? !asc : i === -1;
      sortYear = i;
      heat();
      $("#heat [aria-sort] button").focus({ preventScroll: true });
    } else if (btn.dataset.heatCity)
      openCity(findCity(btn.dataset.heatCity), sortYear < 0 ? state.year : sortYear, hm.value);
  };
  $("#heatSearch").oninput = hm.onchange = heat;
  function openCity(p, i, k) {
    state.year = i;
    state.metric = k;
    state.grid = false;
    state.city = p;
    location.hash = "harita";
  }

  // The displayed ten change each year, but the scale spans the union across all years.
  const rm = options("#raceMetric", rateOptions, "outRate"),
    order = $("#raceOrder");
  let current = 0,
    timer;
  const play = $("#racePlay");
  function stopRace() {
    clearInterval(timer);
    timer = null;
    play.innerHTML = icons("play") + "Oynat";
  }
  function race() {
    const k = rm.value,
      asc = order.value === "asc";
    const data = years.map((y, i) =>
      provinces
        .map((p) => ({ p, v: p.years[i][k] }))
        .sort((a, b) => (asc ? 1 : -1) * (a.v - b.v))
        .slice(0, 10),
    );
    const [lo, hi] = d3.extent(data.flat(), (r) => r.v);
    const scale = d3.scaleLinear([Math.min(0, lo), Math.max(0, hi)], [0, 100]);
    const sorted = data[current];
    $("#raceTitle").textContent = title[k] + " (‰)";
    $("#raceYear").textContent = years[current];
    $("#raceNote").textContent =
      `Çubukların ölçeği sekiz yıl için sabit. ${years[current]} yılında ${asc ? "en düşük" : "en yüksek"} hız ${sorted[0].p.name} ilinde ${rate(sorted[0].v, k)} oldu.`;
    all("#raceYears button").forEach((b, i) => b.setAttribute("aria-pressed", current === i));
    const host = d3.select("#race");
    const rows = host.selectAll("button").data(sorted, (r) => r.p.id);
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 620;
    rows
      .exit()
      .attr("disabled", true)
      .interrupt()
      .transition()
      .duration(duration * 0.6)
      .style("opacity", 0)
      .remove();
    const fresh = rows
      .enter()
      .append("button")
      .style("top", "100%")
      .style("opacity", 0)
      .html("<i></i><span></span><u><b></b></u><strong></strong>");
    const visible = fresh
      .merge(rows)
      .attr("disabled", null)
      .order()
      .on("click", (_, r) => openCity(r.p, current, k));
    visible.select("i").text((_, i) => String(i + 1).padStart(2, "0"));
    visible.select("span").text((r) => r.p.name);
    visible.select("strong").text((r) => (k === "netRate" ? signed(r.v) : fmt(r.v, 2)));
    visible.select("u").style("--zero", scale(0) + "%");
    visible
      .select("b")
      .style("background", (r) => (k === "outRate" || r.v < 0 ? "var(--coral)" : "var(--teal)"))
      .interrupt()
      .transition()
      .duration(duration)
      .style("left", (r) => Math.min(scale(r.v), scale(0)) + "%")
      .style("width", (r) => Math.abs(scale(r.v) - scale(0)) + "%");
    visible
      .interrupt()
      .transition()
      .duration(duration)
      .style("opacity", 1)
      .style("top", (_, i) => i * 10 + "%");
  }
  $("#raceYears").innerHTML = years.map((y, i) => `<button data-ry="${i}">${y}</button>`).join("");
  all("[data-ry]").forEach(
    (b, i) =>
      (b.onclick = () => {
        stopRace();
        current = i;
        race();
      }),
  );
  play.onclick = () => {
    if (timer) {
      stopRace();
      return;
    }
    if (current === 7) {
      current = 0;
      race();
    }
    play.innerHTML = icons("pause") + "Duraklat";
    timer = setInterval(() => {
      current++;
      race();
      if (current === 7) stopRace();
    }, 1750);
  };
  order.onchange = rm.onchange = () => {
    stopRace();
    race();
  };
  return {
    stopRace,
    flowCsv,
    selection(page, {selected, flag, cityId, year, restore}) {
      if (page === "akis") {
        way = selected("yon", way, ["both", "in", "out"]);
        allConnections = $("#flowAll").checked;
        const route = cityId("bag",selectedId || "");
        selectedWay = selected("akis",selectedWay,["in","out"]);
        active = flag("vurgu",active);
        const peer = cityId("karsi",chartManual ? other.value : "");
        if (restore) {
          selectedId = findCity(route) ? route : null;
          chartManual = !!findCity(peer) && peer !== city.value;
          other.innerHTML = cityOptions(provinces.filter(p=>p.id!==city.value));
          other.value = chartManual ? peer : selectedId || "";
        }
      } else if (page === "matris") {
        sortYear = selected("sutun",sortYear,[-1,...years.map((_,i)=>i)]);
        asc = flag("artan",asc);
        if (restore) heatValues.onchange();
      } else if (page === "siralama") current = year("yil",current);
    },
    showRoutes(id, year = 5) {
      city.value = id;
      fy.value = year;
      way = "both";
      allConnections = false;
      selectedId = null;
      chartManual = false;
      active = false;
      other.value = "";
    },
    render(page) {
      if(page !== "akis")stopFlowMotion();
      if (page === "akis") drawFlows(!!other.value || !!selectedId);
      if (page === "karsilastir") drawCompare();
      if (page === "matris") heat();
      if (page === "siralama") race();
    },
  };
}
