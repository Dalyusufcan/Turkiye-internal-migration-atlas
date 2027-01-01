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

function createViews({ $, years, hazard, flows, fmt, signed, download }) {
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
  return { render(page) {
    if (page === "yonler") drawBands();
  }};
}
