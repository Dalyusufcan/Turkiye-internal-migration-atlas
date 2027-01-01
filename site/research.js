"use strict";
/* Linked editorial maps, scroll narrative and related statistical views. */
function createResearch({
  $,
  all,
  provinces,
  years,
  findCity,
  fmt,
  signed,
  models,
  hazard,
  istanbul,
  linePlot,
  state,
  cityOptions,
  showRoutes,
}) {
  const region = provinces.filter((p) => p.affected);
  const color = (p) => (p.affected ? "var(--coral)" : "var(--teal)");
  const keyText = (el, x, y, t, anchor = "middle") =>
    el
      .append("text")
      .attr("x", x)
      .attr("y", y)
      .attr("text-anchor", anchor)
      .attr("class", "chartText")
      .text(t);
  const periods = [
    ["out", 5, 6],
    ["in", 6, 8],
  ].map(([dir, start, end]) => {
    const field = dir + "Rate";
    const rows = provinces
      .map((p) => {
        const before = d3.mean(p.years.slice(0, 5), (r) => r[field]);
        const after = d3.mean(p.years.slice(start, end), (r) => r[field]);
        return { p, before, after, delta: after - before };
      })
      .sort((a, b) => b.delta - a.delta);
    return Object.fromEntries(rows.map((row, i) => [row.p.id, { ...row, rank: i + 1 }]));
  });
  const locator = d3.select(".locator svg");
  locator
    .selectAll("path")
    .data(provinces)
    .join("path")
    .attr("d", (p) => p.path)
    .attr("fill", "var(--land)")
    .attr("stroke", "var(--paper)")
    .attr("stroke-width", 2);
  locator.selectAll("path").append("title").text(p=>p.name+" · "+fmt(p.pga,3)+" g");
  const groupNames={fixed_020:"0,20 g ve üzeri",top_third:"Üst üçte bir",top_quartile:"Üst çeyrek"};
  let hazardPeriod="2023", hazardGroup=hazard.primary;
  const interval=(r, estimate, max, color)=>{
    const x=v=>150+v/max*130;
    return `<svg class="hazard-interval" viewBox="0 0 300 41" role="img" aria-label="Tahmin ${signed(estimate)}; %95 güven aralığı ${signed(r.ci_low)} ile ${signed(r.ci_high)}"><path d="M20 18H280" stroke="var(--line)"/><path d="M150 3V28" stroke="var(--muted)" stroke-dasharray="2 2"/><path d="M${x(r.ci_low)} 18H${x(r.ci_high)} M${x(r.ci_low)} 12V24 M${x(r.ci_high)} 12V24" stroke="${color}" stroke-width="2.5" fill="none"/><circle cx="${x(estimate)}" cy="18" r="4.5" fill="${color}"/><text class="chartText" x="20" y="39" text-anchor="middle">−${fmt(max)}</text><text class="chartText" x="150" y="39" text-anchor="middle">0</text><text class="chartText" x="280" y="39" text-anchor="middle">+${fmt(max)}</text></svg>`;
  };
  const groupMax=Math.ceil(Math.max(...[...Object.values(hazard.groups), ...Object.values(hazard.outside)].flatMap(g=>Object.values(g.models).flatMap(r=>[Math.abs(r.ci_low),Math.abs(r.ci_high)]))));
  const slopeMax=Math.ceil(Math.max(...Object.values(models.pga).flatMap(r=>[Math.abs(r.ci_low),Math.abs(r.ci_high)])));
  function drawHazard(){
    const group=hazard.groups[hazardGroup];
    all("[data-hazard-period]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.hazardPeriod===hazardPeriod));
    all("[data-hazard-group]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.hazardGroup===hazardGroup));
    locator.selectAll("path").attr("fill",p=>group.ids.includes(p.id)?"var(--coral)":"var(--land)");
    $("#highHazardCaption").textContent=group.high_n+" il · "+(hazardGroup==="fixed_020"?"PGA ≥ 0,20 g":"Son sıradaki PGA ≈ "+fmt(group.cutoff,4)+" g");
    $("#hazardGroupDescription").textContent=(hazardGroup===hazard.primary?"Birincil karşılaştırma: ":"Duyarlılık karşılaştırması: ")+groupNames[hazardGroup]+" · "+group.high_n+" il ve diğer "+group.other_n+" il.";
    const rows=["in","out"].map(dir=>[dir,group.models[hazardPeriod+"_"+dir],models.pga[hazardPeriod+"_"+dir]]);
    const significant=rows.some(([,g,p])=>g.p_holm_all<.05||p.p_holm<.05);
    $("#primaryConclusion").textContent=significant?"Seçilen dönemde anlamlı ilişki saptandı.":"Seçilen dönemde anlamlı fark veya doğrusal ilişki saptanmadı.";
    $("#hazardComparisons").innerHTML=rows.map(([dir,r])=>{
      const name=dir==="in"?"Alınan göç hızı":"Verilen göç hızı", color=dir==="in"?"var(--teal)":"var(--coral)";
      return `<div class="hazard-result"><h3>${name}</h3><div class="hazard-values"><div><span>Yüksek PGA · ${group.high_n} il</span><strong>${signed(r.high_change)}</strong></div><div><span>Diğer ${group.other_n} il</span><strong>${signed(r.other_change)}</strong></div></div><div class="row"><span>Değişim farkı</span><strong style="color:${color}">${signed(r.estimate)} binde puan</strong></div>${interval(r,r.estimate,groupMax,color)}<div class="hazard-foot"><span>%95 GA: [${signed(r.ci_low)}; ${signed(r.ci_high)}]</span><span>Ham p = ${fmt(r.p_raw,3)}</span><span>Holm (4) = ${fmt(r.p_holm,3)}</span><span>Holm (12) = ${fmt(r.p_holm_all,3)}</span></div></div>`;
    }).join("");
    $("#hazardSensitivity").innerHTML=Object.entries(hazard.groups).map(([key,g])=>{
      return `<div class="hazard-alt ${key===hazardGroup?"hazard-active":""}"><button data-hazard-pick="${key}"><strong>${groupNames[key]}</strong><span>${g.high_n} / ${g.other_n} il</span></button><div class="hazard-alt-estimates">`+["in","out"].map(dir=>{
        const r=g.models[hazardPeriod+"_"+dir];
        return `<div><span>${dir==="in"?"Alınan":"Verilen"} · binde puan</span><strong>${signed(r.estimate)}</strong>${interval(r,r.estimate,groupMax,dir==="in"?"var(--teal)":"var(--coral)")}<span>%95 GA [${signed(r.ci_low)}; ${signed(r.ci_high)}]</span><span>Holm (12) p = ${fmt(r.p_holm_all,3)}</span></div>`;
      }).join("")+"</div></div>";
    }).join("");
    all("[data-hazard-pick]").forEach(b=>b.onclick=()=>{hazardGroup=b.dataset.hazardPick;drawHazard();$("[data-hazard-pick='"+hazardGroup+"']").focus({preventScroll:true});});
    const outside = hazard.outside[hazardGroup];
    $("#outsideCaption").textContent = groupNames[hazardGroup] + " · " + hazardPeriod.replace("_", "–") +
      " · Binde puan olarak değişim farkı ve %95 güven aralığı. Kalan iller " + hazard.outside_clusters + " İBBS-2 bölgesinde.";
    $("#outsideComparison").innerHTML = rows.map(([dir, full]) => {
      const incoming = dir === "in";
      const results = [[group, full], [outside, outside.models[hazardPeriod + "_" + dir]]];
      return `<div class="hazard-result"><h3>${incoming ? "Alınan" : "Verilen"} göç hızı</h3>` +
        results.map(([g, r]) => `<div class="sample-result">
          <div class="row"><span>${g.high_n + g.other_n} il · ${g.high_n} yüksek / ${g.other_n} diğer</span><strong>${signed(r.estimate)}</strong></div>
          ${interval(r, r.estimate, groupMax, incoming ? "var(--teal)" : "var(--coral)")}
          <div class="hazard-foot"><span>%95 GA [${signed(r.ci_low)}, ${signed(r.ci_high)}]</span><span>Holm (12) p = ${fmt(r.p_holm_all, 3)}</span></div>
        </div>`).join("") + "</div>";
    }).join("");
    $("#hazardSlopes").innerHTML=rows.map(([dir,,r])=>`<div class="hazard-slope"><div><strong>${dir==="in"?"Alınan":"Verilen"} göç hızı</strong><span>${signed(r.beta_per_01g)} binde puan</span></div>${interval(r,r.beta_per_01g,slopeMax,dir==="in"?"var(--teal)":"var(--coral)")}<div><span>%95 GA: [${signed(r.ci_low)}; ${signed(r.ci_high)}]</span><span>Holm p = ${fmt(r.p_holm,3)}</span></div></div>`).join("");
    $(".primary-intro .sub").textContent="2018–2022 ortalamasına göre "+hazardPeriod.replace("_","–")+" değişimi; il başına eşit ağırlık.";
  }
  all("[data-hazard-period]").forEach(b=>b.onclick=()=>{hazardPeriod=b.dataset.hazardPeriod;drawHazard();});
  all("[data-hazard-group]").forEach(b=>b.onclick=()=>{hazardGroup=b.dataset.hazardGroup;drawHazard();});
  drawHazard();
  // A single-province case study, kept descriptive rather than inferring causality.
  const istCity=findCity(istanbul.id), istBefore=istanbul.periods.baseline, ist2023=istanbul.periods["2023"];
  const istLabels={inRate:"Alınan göç hızı",outRate:"Verilen göç hızı",netRate:"Net göç hızı"};
  let istMetric="outRate", istPeriod="2023";
  $("#istanbulPga").innerHTML=`<span>İl ortalaması PGA</span><strong>${fmt(istCity.pga,3)} g</strong><small>81 ilde ${istanbul.rank}. sıra · ≥ 0,20 g grubunda</small><small>Model noktaları: ${fmt(istCity.low,3)}–${fmt(istCity.high,3)} g</small><small>${hazard.groups.top_third.ids.includes(istCity.id)?"Üst üçte bir grubunda":"Üst üçte bir grubunun dışında"}</small>`;
  $("#istanbulSummary").innerHTML=[
    ["Alınan",ist2023.mean.arrivals],["Verilen",ist2023.mean.departures],["Net göç",ist2023.mean.net]
  ].map(([label,value],i)=>`<div><span>2023 · ${label}</span><strong class="${i===1||value<0?"outgoing":"incoming"}">${i===2?signed(value,0):fmt(value)}</strong><small>kişi</small></div>`).join("");
  function drawIstanbulChart(){
    const baseline=istBefore.mean[istMetric], a=ist2023.mean[istMetric], b=istanbul.periods["2024_2025"].mean[istMetric];
    const series=[{name:"İstanbul",color:"var(--coral)",values:istCity.years.map(r=>r[istMetric])},{name:"Diğer 80 il",color:"var(--teal)",values:istanbul.other_annual[istMetric]}];
    $("#istanbulChartTitle").textContent=istLabels[istMetric]+" (‰)";
    linePlot("#istanbulRateChart",series,true,5);
    all("[data-ist-metric]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.istMetric===istMetric));
    const labels={baseline:"2018–2022 ort.", "2023":"2023", "2024_2025":"2024–2025 ort."};
    $("#istanbulPeriods").innerHTML="<thead><tr><th>Dönem</th><th>İstanbul (‰)</th><th>Diğer 80 il (‰)</th><th>İstanbul değişimi (binde puan)</th><th>Diğer illerin değişimi (binde puan)</th></tr></thead><tbody>"+["baseline","2023","2024_2025"].map(key=>[key,istanbul.periods[key]]).map(([key,r])=>`<tr><th scope="row">${labels[key]}</th><td>${istMetric==="netRate"?signed(r.mean[istMetric]):fmt(r.mean[istMetric],2)}</td><td>${istMetric==="netRate"?signed(r.other[istMetric]):fmt(r.other[istMetric],2)}</td><td>${key==="baseline"?"—":signed(r.mean[istMetric]-baseline)}</td><td>${key==="baseline"?"—":signed(r.other[istMetric]-istBefore.other[istMetric])}</td></tr>`).join("")+"</tbody>";
    const otherDelta=ist2023.other[istMetric]-istBefore.other[istMetric];
    const relative=(a-baseline)-otherDelta;
    const peak=istCity.years[0].outRate>ist2023.mean.outRate?" İstanbul’un 2018 göç verme hızı 2023’ten daha yüksekti.":"";
    $("#istanbulComparison").textContent=`2023'te İstanbul’un ${istLabels[istMetric].toLocaleLowerCase("tr-TR")} önceki ortalamaya göre ${signed(a-baseline)} binde puan değişti; diğer 80 ilin ortalama değişiminden ${signed(relative)} puan farklıydı. 2024–2025 ortalamasında değişim ${signed(b-baseline)} puan oldu.`+(istMetric==="outRate"?peak:"");
  }
  function drawIstanbulFlows(){
    all("[data-ist-period]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.istPeriod===istPeriod));
    const period=istanbul.periods[istPeriod];
    $("#istanbulFlowGroups").innerHTML=["out","in"].map(dir=>{
      const row=period.flows[dir], base=istBefore.flows[dir], name=dir==="in"?"İstanbul'a gelen":"İstanbul'dan giden";
      return `<div class="istanbul-flow-result"><div class="row"><h4>${name}</h4><strong>${fmt(row.high_share*100,1)}%</strong></div><p class="sub">Karşı il ≥ 0,20 g · 2018–2022 payı %${fmt(base.high_share*100,1)} (${signed((row.high_share-base.high_share)*100,1)} yüzde puan)</p><div class="istanbul-share-bar" role="img" aria-label="Yüksek PGA payı yüzde ${fmt(row.high_share*100,1)}"><span style="width:${row.high_share*100}%"></span></div><div class="row istanbul-share-legend"><span>≥ 0,20 g</span><span>0,20 g altı · %${fmt((1-row.high_share)*100,1)}</span></div><h4>En büyük üç bağlantı</h4><div class="istanbul-flow-list">`+row.top.map(r=>{
        const city=findCity(r.id);
        return `<div><span>${city.name}<small>${fmt(city.pga,3)} g</small></span><b>${fmt(r.annual,istPeriod==="2023"?0:1)} kişi/yıl</b></div>`;
      }).join("")+"</div></div>";
    }).join("");
  }
  all("[data-ist-metric]").forEach(b=>b.onclick=()=>{istMetric=b.dataset.istMetric;drawIstanbulChart();});
  all("[data-ist-period]").forEach(b=>b.onclick=()=>{istPeriod=b.dataset.istPeriod;drawIstanbulFlows();});
  $("#istanbulRouteLink").onclick=()=>showRoutes("34");
  new ResizeObserver(drawIstanbulChart).observe($("#istanbulRateChart"));
  drawIstanbulChart();
  drawIstanbulFlows();
  $("#leaderCity").innerHTML = cityOptions(region);
  // Coordinates: marker centre, end of leader, and label baseline in the source SVG projection.
  const layouts = {
    46: [823, 544, 745, 445, 657, 415],
    44: [900, 481, 934, 438, 934, 388],
    "02": [926, 548, 1035, 675, 1035, 699],
    31: [771, 690, 833, 712, 848, 711],
  };
  const layers = [];
  function makePlate(selector, data) {
    const plate = d3.select(selector).attr("viewBox", "646 363 526 390");
    const bg = plate.append("g");
    bg.selectAll("path")
      .data(region)
      .join("path")
      .attr("d", (p) => p.path)
      .attr("fill", (p) => (data[p.id].rank <= 4 ? "var(--paint)" : "var(--land)"))
      .attr("stroke", "var(--paper)")
      .attr("stroke-width", 1.9)
      .attr("stroke-linejoin", "round")
      .attr("class", "interactive")
      .on("click", (_, p) => selectLeader(p))
      .append("title")
      .text((p) => p.name + " · " + signed(data[p.id].delta) + " binde puan");
    const outline = plate.append("path").attr("class", "outline");
    layers.push(outline);
    Object.entries(layouts).forEach(([id, [x, y, bx, by, lx, ly]]) => {
      const { p, rank, delta } = data[id];
      const g = plate
        .append("g")
        .attr("class", "plateLabel")
        .on("click", () => selectLeader(p));
      const path = `M${x},${y} L${bx},${by}`;
      [4.5, 1.25].forEach((v, i) =>
        g
          .append("path")
          .attr("d", path)
          .attr("stroke", i ? "var(--leader)" : "var(--paper)")
          .attr("stroke-width", v),
      );
      g.append("circle").attr("cx", x).attr("cy", y).attr("r", 14.5).attr("fill", "var(--white)");
      g.append("text")
        .attr("x", x)
        .attr("y", y + 6)
        .attr("text-anchor", "middle")
        .attr("class", "plateRank")
        .text(rank);
      g.append("text").attr("x", lx).attr("y", ly).text(p.name);
      g.append("text")
        .attr("x", lx)
        .attr("y", ly + 27)
        .attr("class", "plateValue")
        .text(signed(delta));
    });
  }
  function selectLeader(p) {
    $("#leaderCity").value = p.id;
    layers.forEach((path) => path.attr("d", p.path));
    periods.forEach((period, i) => {
      const { before, after, rank } = period[p.id];
      $(i ? "#leaderIn" : "#leaderOut").innerHTML =
        `<span>${i ? "Alınan · 2024–2025" : "Verilen · 2023"} · ${rank}. sıra</span><b>‰${fmt(before, 2)} <i>→</i> <strong>‰${fmt(after, 2)}</strong></b>`;
    });
  }
  makePlate("#outMap", periods[0]);
  makePlate("#inMap", periods[1]);
  selectLeader(findCity("44"));
  $("#leaderCity").onchange = (e) => selectLeader(findCity(e.target.value));
  $("#routeLink").onclick = () => showRoutes($("#leaderCity").value);
  const groups = [true, false].map((flag) => ({
    color: color({ affected: flag }),
    title: flag ? "11 il" : "70 il",
    values: years.map((_, i) =>
      d3.mean(
        provinces.filter((p) => p.affected === flag),
        (p) => p.years[i].outRate,
      ),
    ),
  }));
  let focus = 0;
  const steps = all(".passages article");
  function drawStory() {
    const el = $("#storyChart"),
      w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const x = d3.scaleLinear([0, 7], [30, w - 31]),
      y = d3.scaleLinear([15, 68], [h - 32, 18]);
    const svg = d3
      .select(el)
      .html("")
      .append("svg")
      .attr("viewBox", [0, 0, w, h])
      .attr("role", "img")
      .attr(
        "aria-label",
        groups
          .map((g) => g.title + " · " + g.values.map((v, i) => years[i] + " ‰" + fmt(v, 2)).join(", "))
          .join(". "),
      );
    const [start, end] = [
      [0, 4],
      [5, 5],
      [6, 7],
    ][focus];
    svg
      .append("rect")
      .attr("x", x(start - 0.34))
      .attr("y", 6)
      .attr("height", h - 37)
      .attr("width", x(end + 0.34) - x(start - 0.34))
      .attr("fill", "var(--shade)");
    [20, 30, 40, 50, 60].forEach((value) => {
      svg
        .append("path")
        .attr("d", `M25 ${y(value)}H${w - 10}`)
        .attr("stroke", "var(--line)")
        .attr("stroke-dasharray", "3 3");
      keyText(svg, 17, y(value) + 4, value, "end");
    });
    years.forEach((year, i) => {
      if (w >= 400 || [0, 2, 4, 5, 7].includes(i))
        keyText(svg, x(i), h - 9, year).classed("bold", i >= start && i <= end);
    });
    groups.forEach((g, j) => {
      const line = d3
        .line()
        .x((v, i) => x(i))
        .y(y);
      svg
        .append("path")
        .attr("d", line(g.values))
        .attr("stroke", g.color)
        .attr("fill", "none")
        .attr("stroke-width", 2.7)
        .attr("stroke-linejoin", "round");
      g.values.forEach((value, i) => {
        const active = i === end;
        svg
          .append("circle")
          .attr("cx", x(i))
          .attr("cy", y(value))
          .attr("r", active ? 6 : 3.8)
          .attr("stroke", "var(--paper)")
          .attr("stroke-width", 1.6)
          .attr("fill", g.color)
          .append("title")
          .text(g.title + " · " + years[i] + " · ‰" + fmt(value, 2));
        if (active)
          keyText(svg, x(i), y(value) + (g.values[i] > groups[1 - j].values[i] ? -14 : 23), fmt(value, 2))
            .attr("class", "annotation")
            .style("fill", g.color);
      });
    });
    steps.forEach((node, i) => node.classList.toggle("active", i === focus));
    all("#stepsNav button").forEach((node, i) => node.setAttribute("aria-pressed", i === focus));
  }
  function syncStep() {
    if ($("#arastirma").hidden) return;
    const box = $("#story").getBoundingClientRect();
    if (box.top > innerHeight || box.bottom < 0) return;
    const reading = innerWidth <= 800 ? innerHeight * 0.72 : innerHeight * 0.5;
    const index = d3.leastIndex(steps, (n) => {
      const r = n.getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - reading);
    });
    if (index !== focus) {
      focus = index;
      drawStory();
    }
  }
  window.addEventListener("scroll", syncStep, { passive: true });
  all("#stepsNav button").forEach(
    (b, i) =>
      (b.onclick = () => {
        const r = steps[i].getBoundingClientRect();
        window.scrollBy({
          top: r.top + r.height / 2 - innerHeight * (innerWidth <= 800 ? 0.72 : 0.5),
          behavior: "instant",
        });
        focus = i;
        drawStory();
      }),
  );
  new ResizeObserver(drawStory).observe($("#storyChart"));
  $("#probe").innerHTML = cityOptions(provinces);
  let chosen, selectPoint;
  function mark(p) {
    chosen = p;
    $("#probe").value = p.id;
    d3.selectAll(".plot circle.dot")
      .classed("chosen", (d) => d.p === p)
      .attr("r", (d) => (d.p === p ? 6.5 : d.p.affected ? 4.8 : 3.75))
      .filter((d) => d.p === p)
      .raise();
    const data = models.pga[state.period + "_" + state.flow];
    $("#pointInfo").textContent =
      `${p.name} · ${fmt(p.pga, 3)} g · ${signed(selectPoint.delta(p))} binde puan`;
    $("#fitLabel").textContent = "Doğrusal uyum · R² = " + fmt(data.r_squared, 3);
    d3.selectAll(".plot svg").each(function () {
      const plot = d3.select(this);
      plot.select(".pointLabel").remove();
      const dot = plot.select("circle.chosen");
      if (dot.empty()) return;
      const x = +dot.attr("cx"),
        y = +dot.attr("cy");
      const left = x > this.viewBox.baseVal.width / 2;
      keyText(plot, x + (left ? -10 : 10), y < 32 ? y + 5 : y - 10, p.name, left ? "end" : "start")
        .attr("class", "pointLabel")
        .attr("pointer-events", "none");
    });
  }
  function plot(selector) {
    const node = $(selector),
      w = node.clientWidth,
      h = node.clientHeight;
    const svg = d3.select(node).html("").append("svg").attr("viewBox", [0, 0, w, h]).attr("role", "group");
    return { w, h, svg };
  }
  function drawPlots() {
    if (!selectPoint || !$("#scatter").clientWidth) return;
    const { delta, pick } = selectPoint;
    const points = provinces.map((p) => ({ p, v: delta(p) })).sort((a, b) => a.p.affected - b.p.affected);
    const model = models.pga[state.period + "_" + state.flow];
    const span = d3.extent(points, (d) => d.v);
    const yDomain = [Math.min(0, span[0]), Math.max(0, span[1])];
    const label =
      (state.flow === "out" ? "Göç verme" : "Göç alma") +
      " hızındaki değişim · " +
      state.period.replace("_", "–") +
      " · binde puan";
    all(".analysisLabel").forEach((el) => (el.textContent = label));
    for (const kind of ["boxplot", "scatter"]) {
      const { w, h, svg } = plot("#" + kind);
      const left = 38,
        right = w - 17,
        bottom = h - 45;
      const y = d3.scaleLinear(yDomain, [bottom, 22]).nice(6);
      svg.attr("aria-label", (kind === "boxplot" ? "Kutu grafiği · " : "Saçılım grafiği · ") + label);
      y.ticks(6).forEach((value) => {
        svg
          .append("path")
          .attr("d", `M${left} ${y(value)}H${right}`)
          .attr("stroke", value ? "var(--line)" : "var(--muted)")
          .attr("stroke-dasharray", value ? "3 4" : null);
        keyText(svg, left - 6, y(value) + 4, signed(value, 0), "end");
      });
      let xPos;
      if (kind === "boxplot") {
        const xs = [left + (right - left) * 0.25, left + (right - left) * 0.75];
        const half = Math.min(38, (right - left) / 9);
        const medians = [];
        [true, false].forEach((flag, j) => {
          const sorted = points
            .filter((d) => d.p.affected === flag)
            .map((d) => d.v)
            .sort(d3.ascending);
          const [q1, median, q3] = [0.25, 0.5, 0.75].map((q) => d3.quantileSorted(sorted, q));
          const limit = 1.5 * (q3 - q1);
          const [low, high] = d3.extent(sorted.filter((v) => v >= q1 - limit && v <= q3 + limit));
          const c = xs[j],
            ink = groups[j].color;
          medians.push(`<span>${groups[j].title} · Medyan <b>${signed(median)}</b></span>`);
          svg
            .append("path")
            .attr("d", `M${c} ${y(low)}V${y(high)} M${c - 12} ${y(low)}h24 M${c - 12} ${y(high)}h24`)
            .attr("stroke", ink)
            .attr("stroke-width", 1.7);
          svg
            .append("rect")
            .attr("x", c - half)
            .attr("y", y(q3))
            .attr("height", y(q1) - y(q3))
            .attr("width", 2 * half)
            .attr("fill", ink)
            .attr("fill-opacity", 0.16)
            .attr("stroke", ink)
            .attr("stroke-width", 1.7)
            .append("title")
            .text(`Q1 ${signed(q1)} · Medyan ${signed(median)} · Q3 ${signed(q3)}`);
          svg
            .append("path")
            .attr("d", `M${c - half} ${y(median)}h${2 * half}`)
            .attr("stroke", ink)
            .attr("stroke-width", 3);
          keyText(svg, c, bottom + 25, flag ? "11 il" : "70 il").attr("class", "bold chartText");
        });
        xPos = (d) => xs[d.p.affected ? 0 : 1] + (((+d.p.id * 47) % 83) / 83 - 0.5) * half * 2.7;
        $("#boxNumbers").innerHTML = medians.join("");
      } else {
        const x = d3
          .scaleLinear(
            [
              0,
              Math.max(
                0.4,
                d3.max(provinces, (p) => p.pga),
              ),
            ],
            [left, right],
          )
          .nice(4);
        x.ticks(4).forEach((v) => keyText(svg, x(v), bottom + 18, fmt(v, 1)));
        keyText(svg, (left + right) / 2, h - 3, "Ortalama PGA (g)");
        xPos = (d) => x(d.p.pga);
        const line = d3
          .line()
          .x(x)
          .y((v) => y(model.intercept + model.beta_per_01g * v * 10));
        svg
          .append("path")
          .attr("d", line(d3.extent(provinces, (p) => p.pga)))
          .attr("stroke", "var(--ink)")
          .attr("stroke-width", 2)
          .attr("stroke-dasharray", "6 4");
      }
      svg
        .selectAll("circle.dot")
        .data(points)
        .join("circle")
        .attr("class", "dot")
        .attr("cx", xPos)
        .attr("cy", (d) => y(d.v))
        .attr("fill", (d) => color(d.p))
        .on("click", (_, d) => pick(d.p))
        .append("title")
        .text((d) => d.p.name + " · " + signed(d.v) + " binde puan · " + fmt(d.p.pga, 3) + " g");
    }
    mark(chosen);
  }
  $("#probe").onchange = (e) => selectPoint.pick(findCity(e.target.value));
  new ResizeObserver(drawPlots).observe($("#scatter"));
  return {
    drawStory,
    mark,
    selection(pick, restoring) {
      const windows = ["2023","2024_2025"];
      hazardGroup = pick("grup", hazardGroup, Object.keys(groupNames));
      hazardPeriod = pick("donem", hazardPeriod, windows);
      istMetric = pick("istanbul", istMetric, Object.keys(istLabels));
      istPeriod = pick("akis", istPeriod, windows);
      state.flow = pick("yon", state.flow, ["out","in"]);
      state.period = pick("bolge", state.period, windows);
      const leader = pick("lider", $("#leaderCity").value, region.map(p=>p.id));
      const probe = pick("il", $("#probe").value, provinces.map(p=>p.id));
      if (restoring) {
        chosen = findCity(probe);
        selectLeader(findCity(leader));
        drawHazard();
        drawIstanbulChart();
        drawIstanbulFlows();
      }
    },
    attach(delta, pick, initial) {
      selectPoint = { delta, pick };
      pick(chosen || initial);
      drawPlots();
    },
  };
}
