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
  let way = "out",
    routes = [];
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
  function highlightRoute(p) {
    other.value = p.id;
    const { from, to, n } = routes.find((r) => r.p === p);
    const i = +fy.value;
    $("#flowCaption").innerHTML =
      `<strong>${from.name} → ${to.name}</strong><b>${fmt(n)} kişi</b><span>Ters yönde ${fmt(count(i, to, from))} kişi</span>`;
    all("#flowList button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.to === p.id));
    d3.selectAll("#flowMap .route")
      .classed("highlight", (r) => r.p === p)
      .classed("muted", (r) => r.p !== p)
      .filter((r) => r.p === p)
      .raise();
    drawRouteChart();
  }
  function drawFlows(keep = false) {
    const p = findCity(city.value),
      out = way === "out",
      i = +fy.value;
    const previous = other.value;
    all("[data-way]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.way === way));
    routes = provinces
      .filter((q) => q !== p)
      .map((q) => {
        const [from, to] = out ? [p, q] : [q, p];
        return { p: q, from, to, n: count(i, from, to) };
      })
      .sort((a, b) => b.n - a.n);
    const total = d3.sum(routes, (d) => d.n),
      best = routes.slice(0, 8),
      share = (d3.sum(best, (d) => d.n) / total) * 100;
    const selected = (keep && previous !== p.id && findCity(previous)) || best[0].p;
    other.innerHTML = cityOptions(provinces.filter((q) => q !== p));
    $("#flowHeading").textContent = p.name + " · " + years[i] + (out ? " · Verilen göç" : " · Alınan göç");
    $("#flowTotal").textContent = fmt(total) + " kişi";
    $("#flowListTitle").textContent = out ? "En çok göç verilen 8 il" : "En çok göç alınan 8 il";
    $("#flowShare").textContent =
      `İlk sekiz ilin toplam akıştaki payı %${fmt(share, 1)}. Kalınlık ölçeği seçime göre değişir.`;
    const paint = out ? "var(--coral)" : "var(--teal)";
    const host = $("#flowMap");
    const shapes = national(host)
      .attr("fill", (q) => (q === p ? paint : "var(--land)"))
      .on("click", (_, q) => {
        if (q !== p) {
          city.value = q.id;
          drawFlows();
        }
      });
    shapes.append("title").text((q) => q.name);
    const map = d3.select(host).attr("viewBox", "40 44 1360 720");
    const large = host.clientWidth < 590;
    const size = large ? 22 : 15;
    const lineWidth = d3.scaleSqrt([0, best[0].n], [1, large ? 14 : 10]);
    const extra = routes.find((r) => r.p === selected);
    const drawn = best.includes(extra) ? best : [...best, extra];
    const routeData = drawn.map((r) => {
      const [x, y] = anchor(r.from),
        [a, b] = anchor(r.to);
      const lift = Math.min(240, Math.hypot(a - x, b - y) * 0.36);
      const cx = (a + x) / 2 + (b - y) * 0.08,
        cy = Math.max(22, (y + b) / 2 - lift);
      return { ...r, d: `M${x} ${y} Q${cx} ${cy} ${a} ${b}` };
    });
    const arcs = map
      .append("g")
      .selectAll("g.route")
      .data(routeData)
      .join("g")
      .attr("class", "route")
      .on("click", (_, r) => highlightRoute(r.p));
    arcs
      .append("path")
      .attr("d", (r) => r.d)
      .attr("fill", "none")
      .attr("stroke", "transparent")
      .attr("stroke-width", large ? 24 : 16);
    arcs
      .append("path")
      .attr("d", (r) => r.d)
      .attr("fill", "none")
      .attr("stroke", paint)
      .attr("stroke-width", (r) => lineWidth(r.n));
    arcs.each(function (r) {
      const path = this.querySelector("path"),
        at = path.getTotalLength() * 0.57;
      const a = path.getPointAtLength(at),
        b = path.getPointAtLength(at + 1),
        angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      d3.select(this)
        .append("path")
        .attr("d", "M-10 -10 L3 0 L-10 10")
        .attr("transform", `translate(${a.x} ${a.y})rotate(${angle})scale(${large ? 1.6 : 1})`)
        .attr("fill", "none")
        .attr("stroke", paint)
        .attr("stroke-width", 5)
        .attr("stroke-linejoin", "round");
    });
    arcs.append("title").text((r) => r.from.name + " → " + r.to.name + " · " + fmt(r.n) + " kişi");
    const [x, y] = anchor(p);
    // Place the origin first. Reserve space for all endpoint markers before naming other provinces.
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
              [p, ...drawn.map((r) => r.p)].some((d) => {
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
          if (!center) highlightRoute(q);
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
    badge(p, p.name, true);
    drawn.forEach((r, j) => {
      if (!large || j < 3 || r.p === selected) badge(r.p, r.p.name, false);
    });
    const markers = map
      .selectAll("g.endpoint")
      .data(drawn)
      .join("g")
      .attr("class", "endpoint")
      .attr("transform", (d) => "translate(" + anchor(d.p) + ")")
      .on("click", (_, r) => highlightRoute(r.p));
    markers
      .append("circle")
      .attr("r", size)
      .attr("fill", "var(--surface)")
      .attr("stroke", paint)
      .attr("stroke-width", 3);
    markers
      .append("text")
      .attr("text-anchor", "middle")
      .attr("y", size * 0.4)
      .attr("font-size", size * 1.12)
      .attr("font-weight", 700)
      .attr("fill", "var(--ink)")
      .text((_, i) => (i < 8 ? i + 1 : "·"));
    map
      .append("circle")
      .attr("cx", x)
      .attr("cy", y)
      .attr("r", size * 0.8)
      .attr("fill", "var(--ink)")
      .attr("stroke", "var(--surface)")
      .attr("stroke-width", 4);
    $("#flowList").innerHTML = best
      .map(
        (r, j) =>
          `<button data-to="${r.p.id}"><i>${j + 1}</i><em>${r.p.name}</em><span><u style="background:${paint};width:${(r.n / best[0].n) * 100}%"></u></span><b>${fmt(r.n)}</b></button>`,
      )
      .join("");
    all("[data-to]").forEach(
      (b) =>
        (b.onclick = () => {
          other.value = b.dataset.to;
          drawFlows(true);
          $("#flowList [aria-pressed=true]").focus({ preventScroll: true });
        }),
    );
    highlightRoute(selected);
  }
  city.onchange = () => drawFlows();
  fy.onchange = () => drawFlows(true);
  other.onchange = () => drawFlows(true);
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
  let currentWidth = 0;
  new ResizeObserver(() => {
    const w = $("#flowMap").clientWidth;
    if (w && currentWidth !== w) {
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
    showRoutes(id) {
      city.value = id;
      fy.value = 5;
      way = "out";
      other.value = "";
    },
    render(page) {
      if (page === "akis") drawFlows(!!other.value);
      if (page === "karsilastir") drawCompare();
      if (page === "matris") heat();
      if (page === "siralama") race();
    },
  };
}
