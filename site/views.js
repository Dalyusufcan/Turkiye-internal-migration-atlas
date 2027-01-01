"use strict";

// Rows are origins. Pool the counts before taking shares, including within-group moves.
function groupFlows(flows, indices, ids) {
  const high = new Set(ids.map(Number));
  const matrix = [[0, 0], [0, 0]];
  for (const i of indices) {
    flows[i].forEach((row, from) => {
      const totals = matrix[high.has(from + 1) ? 0 : 1];
      row.forEach((n, to) => {
        if (from !== to) totals[high.has(to + 1) ? 0 : 1] += n;
      });
    });
  }
  return matrix.flatMap((row, from) => row.map((count, to) => ({
    from, to, count, annual: count / indices.length, share: count / (row[0] + row[1]),
  })));
}

function periodChange(p, field, first, last) {
  const mean = indices => indices.reduce((sum,i) => sum + p.years[i][field], 0) / indices.length;
  const before = mean(first), after = mean(last);
  return { p, before, after, delta: after - before };
}

function createViews({ $, years, provinces, findCity, cityOptions, state, hazard, flows, fmt, signed,
                       download, scales, title, legend, linePlot, showRoutes, showPga }) {
  const reference = [0, 1, 2, 3, 4];
  const period = $("#bandPeriod"), group = $("#bandGroup");
  period.innerHTML = '<option value="baseline">2018–2022 ort.</option>' +
    years.map(y => `<option>${y}</option>`).join("") + '<option value="2024_2025">2024–2025 ort.</option>';
  period.value = "2023";
  const indices = key => key === "baseline" ? reference : key === "2024_2025" ? [6, 7] : [years.indexOf(+key)];
  const label = select => select.selectedOptions[0].textContent;
  const names = ["Yüksek PGA", "Diğer iller"];
  const percent = n => "%" + fmt(n * 100, 2);
  const direction = row => names[row.from] + " → " + names[row.to];
  const csv = (rows, name) => download(rows.map(row => row.join(";")).join("\r\n"), name);
  const decimal = n => n.toFixed(5).replace(".", ",");

  function sankey(rows) {
    const tones = ["var(--coral)", "var(--teal)"];
    const total = rows.reduce((sum, r) => sum + r.annual, 0);
    const k = 266 / total, top = 43, gap = 30;
    const nodes = ["from", "to"].map(side => {
      const high = rows.filter(r => r[side] === 0).reduce((sum, r) => sum + r.annual, 0);
      return [{ y: top, n: high }, { y: top + k * high + gap, n: total - high }];
    });
    const offsets = nodes.map(side => side.map(d => d.y));
    let html = "";
    for (const row of rows) {
      const a = offsets[0][row.from], b = offsets[1][row.to], h = k * row.annual;
      html += `<path d="M148 ${a} C335 ${a} 365 ${b} 552 ${b} v${h} C365 ${b+h} 335 ${a+h} 148 ${a+h}Z"
        fill="${tones[row.from]}" fill-opacity=".58"><title>${direction(row)} · ${fmt(row.annual)} kişi · ${percent(row.share)}</title></path>`;
      offsets[0][row.from] += h;
      offsets[1][row.to] += h;
    }
    nodes.forEach((side, j) => {
      const x = j ? 570 : 130, anchor = j ? "start" : "end";
      html += `<text x="${x}" y="25" text-anchor="${anchor}">${j ? "Varış" : "Çıkış"}</text>`;
      side.forEach(({ y, n }, i) => {
        const mid = y + k * n / 2;
        html += `<rect x="${j ? 552 : 138}" y="${y}" width="10" height="${k*n}" rx="2" fill="${tones[i]}"/>
          <text x="${x}" y="${mid-5}" text-anchor="${anchor}">${names[i]}</text>
          <text x="${x}" y="${mid+19}" text-anchor="${anchor}" font-weight="700">${fmt(n)}</text>`;
      });
    });
    $("#bandChart").innerHTML = html;
  }

  function drawBands() {
    const g = hazard.groups[group.value];
    const rows = groupFlows(flows, indices(period.value), g.ids);
    const base = groupFlows(flows, reference, g.ids);
    const title = label(period) + " · " + label(group);
    $("#bandHeading").textContent = title + " · " + g.high_n + " yüksek PGA / " + g.other_n + " diğer il";
    sankey(rows);
    const delta = i => (rows[i].share - base[i].share) * 100;
    $("#bandShares").innerHTML = [1, 2].map(i => `<div>
      <span>${direction(rows[i])}</span><strong>${percent(rows[i].share)}</strong>
      <span>${fmt(rows[i].annual)} kişi / yıl</span>
      <small>2018–2022 payına göre ${signed(delta(i))} yüzde puan</small></div>`).join("");
    $("#bandRows").innerHTML = rows.map((r, i) => `<tr><td>${direction(r)}</td><td>${fmt(r.annual)}</td>
      <td>${percent(r.share)}</td><td>${percent(base[i].share)}</td><td>${signed(delta(i))}</td></tr>`).join("");
    $("#bandCsv").onclick = () => csv([
      ["Dönem", "Grup tanımı", "Çıkış", "Varış", "Toplam kişi", "Yıllık kişi", "Çıkışta pay (%)", "2018–2022 payı (%)", "Fark (yüzde puan)"],
      ...rows.map((r,i) => [label(period), label(group), names[r.from], names[r.to], r.count,
        decimal(r.annual), decimal(r.share*100), decimal(base[i].share*100), decimal(delta(i))]),
    ], "pga-akislari-" + group.value + "-" + period.value);
  }
  period.onchange = group.onchange = drawBands;

  const fields = ["inRate", "outRate", "netRate"];
  for (const id of ["#profileRate", "#diffRate"]) {
    $(id).innerHTML = fields.map(k => `<option value="${k}">${title[k]}</option>`).join("");
    $(id).value = "outRate";
  }
  $("#profileYear").innerHTML = years.map(y => `<option>${y}</option>`).join("");
  $("#diffBase").innerHTML = $("#diffPeriod").innerHTML = period.innerHTML;
  $("#diffPeriod").value = "2023";
  $("#diffCity").innerHTML = $("#profileCity").innerHTML = cityOptions(provinces);
  const setCity = id => { state.city = findCity(id); state.cityChosen = true; };
  const diffMap = d3.select("#diffMap");
  const shapes = diffMap.selectAll("path").data(provinces).join("path")
    .attr("d", p => p.path).attr("role", "button").attr("tabindex", 0)
    .on("click", (_, p) => chooseDiff(p.id))
    .on("keydown", (e, p) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); chooseDiff(p.id); }
    });
  shapes.append("title");
  const outline = diffMap.append("path").attr("class","diff-outline").attr("aria-hidden","true");
  const diffBase = $("#diffBase"), diffPeriod = $("#diffPeriod");
  let differences;
  function chooseDiff(id) {
    setCity(id);
    $("#diffCity").value = id;
    const {p, before, after, delta} = differences.find(r => r.p.id === id);
    shapes.attr("aria-pressed", city => city === p);
    outline.attr("d",p.path);
    $("#diffRead").innerHTML = `<strong>${signed(delta)}</strong> binde puan
      <p class="row">${label(diffBase)} <b>${fmt(before,2)}‰</b></p>
      <p class="row">${label(diffPeriod)} <b>${fmt(after,2)}‰</b></p>`;
  }
  function drawDiff() {
    const field = $("#diffRate").value, first = indices(diffBase.value), last = indices(diffPeriod.value);
    differences = provinces.map(p => periodChange(p, field, first, last));
    const values = new Map(differences.map(r => [r.p,r.delta]));
    $("#diffHeading").textContent = title[field] + " · " + label(diffBase) + " → " + label(diffPeriod);
    const describe = p => p.name + " · " + signed(values.get(p)) + " binde puan";
    shapes.attr("fill", p => scales.change(values.get(p))).attr("aria-label", describe);
    shapes.select("title").text(describe);
    $("#diffLegend").innerHTML = legend("change");
    const peaks = differences.slice().sort((a,b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0,5);
    $("#diffLeaders").innerHTML = peaks.map(({p,delta}) =>
      `<button data-pick="${p.id}"><span>${p.name}</span><b class="${delta > 0 ? "outgoing" : "incoming"}">${signed(delta)}</b></button>`).join("");
    chooseDiff(state.city.id);
    $("#diffCsv").onclick = () => csv([
      ["İl", "Gösterge", "İlk dönem", "İkinci dönem", "İlk hız (‰)", "İkinci hız (‰)", "Fark (binde puan)"],
      ...differences.map(r => [r.p.name, title[field],label(diffBase),label(diffPeriod),
        decimal(r.before),decimal(r.after),decimal(r.delta)]),
    ], "fark-" + field + "-" + diffBase.value + "-" + diffPeriod.value);
  }
  $("#diffCity").onchange = e => chooseDiff(e.target.value);
  $("#diffLeaders").onclick = e => {
    const b = e.target.closest("[data-pick]");
    if (b) chooseDiff(b.dataset.pick);
  };
  for (const control of [diffBase,diffPeriod,$("#diffRate")]) control.onchange = drawDiff;

  function drawTrend() {
    if (state.page !== "profil") return;
    const p = state.city, field = $("#profileRate").value;
    const others = provinces.filter(q => q !== p);
    linePlot("#profileChart", [
      {name:p.name, color:"var(--coral)", values:p.years.map(r=>r[field])},
      {name:"Diğer 80 il", color:"var(--teal)", values:years.map((_,i)=>d3.mean(others,q=>q.years[i][field]))},
    ], true, state.year, i => { state.year = i; drawProfile(); });
  }
  new ResizeObserver(drawTrend).observe($("#profileChart"));
  function drawProfile() {
    const p = state.city, i = state.year, row = p.years[i];
    $("#profileCity").value = p.id;
    $("#profileYear").value = years[i];
    $("#profileHeading").textContent = p.name + " · " + years[i];
    $("#profileName").textContent = p.name;
    $("#profileArea").textContent = "İl profili · " + (p.affected ? "SBB deprem bölgesi" : "SBB deprem bölgesi dışında");
    $("#profileStats").innerHTML = [
      ["Yıl sonu nüfusu", fmt(row.pop)], ["Alınan göç", fmt(row.arrivals)],
      ["Verilen göç", fmt(row.departures)], ["Net göç", signed(row.net,0)],
    ].map(([k,v]) => `<div class="panel"><span>${k}</span><strong>${v}</strong></div>`).join("");
    $("#profileChanges").innerHTML = fields.map(k => {
      const a = periodChange(p,k,reference,[5]), b = periodChange(p,k,reference,[6,7]);
      return `<tr><td>${title[k]}</td><td>${fmt(a.before,2)}</td><td>${signed(a.delta)}</td><td>${signed(b.delta)}</td></tr>`;
    }).join("");
    const rank = provinces.filter(q => q.pga > p.pga).length + 1;
    $("#profileHazard").innerHTML = `<strong>${fmt(p.pga,3)} g</strong> · ${rank}. sıra
      <p class="sub">İl ortalaması · ${p.pga >= .2 ? "≥ 0,20 g" : "0,20 g altı"}</p>
      <p class="note">ESHM20 · ${p.sites} nokta · ${fmt(p.low,3)}–${fmt(p.high,3)} g. Uzun dönemli tehlike, referans kaya.</p>`;
    $("#profilePartners").innerHTML = ["En çok göç aldığı il", "En çok göç verdiği il"].map((name,j) => {
      const count = q => j ? flows[i][+p.id-1][+q.id-1] : flows[i][+q.id-1][+p.id-1];
      const q = d3.greatest(provinces.filter(q => q !== p), count);
      return `<h3>${name}</h3><p class="row">${q.name}<b>${fmt(count(q))} kişi</b></p>`;
    }).join("");
    $("#profilePga").onclick = () => showPga(p);
    $("#profileRoutes").onclick = () => showRoutes(p.id, i);
    $("#profileDiff").onclick = () => {
      $("#diffRate").value = $("#profileRate").value;
      diffBase.value = "baseline";
      diffPeriod.value = years[i];
    };
    drawTrend();
  }
  $("#profileCity").onchange = e => { setCity(e.target.value); drawProfile(); };
  $("#profileYear").onchange = e => { state.year = years.indexOf(+e.target.value); drawProfile(); };
  $("#profileRate").onchange = drawTrend;

  return { render(page) {
    if (page === "profil") drawProfile();
    if (page === "fark") drawDiff();
    if (page === "yonler") drawBands();
  }};
}
