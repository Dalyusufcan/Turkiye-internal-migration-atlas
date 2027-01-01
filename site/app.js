(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const { years, provinces, grid, models, flows, detail, lab, hazard, istanbul } = JSON.parse($("#payload").textContent);
  const icons = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  const fmt = (value, digits = 0) =>
    Number(value)
      .toLocaleString("tr-TR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
      .replace("-", "−");
  const signed = (n, places = 2) => (n > 0 ? "+" : "") + fmt(n, places);
  const normalized = (s) =>
    s
      .trim()
      .toLocaleLowerCase("tr-TR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("ı", "i");
  const findCity = (id) => provinces.find((p) => p.id === id);
  const title = {
    netRate: "Net göç hızı",
    inRate: "Alınan göç hızı",
    outRate: "Verilen göç hızı",
    pga: "Ortalama PGA",
  };
  const means = (p) => d3.mean(p.years.slice(0, 5), (r) => r[state.flow + "Rate"]);
  const state = {
    year: 7,
    metric: "netRate",
    city: findCity("34"),
    page: "arastirma",
    labels: true,
    grid: false,
    smooth: false,
    focus: false,
    cityChosen: false,
    flow: "out",
    period: "2023",
    sort: "netRate",
    asc: false,
  };
  let migrationMetric = "netRate", migrationCity = state.city, pgaCity = findCity("06"), pgaMode = false, pgaView = "mean";
  let playTimer,
    tableRows = [];
  const value = (p) => (state.metric === "pga" ? p.pga : p.years[state.year][state.metric]);
  const metricValue = (n) =>
    state.metric === "pga" ? fmt(n, 3) + " g" : (state.metric === "netRate" ? signed(n) : fmt(n, 2)) + "‰";
  const metricColor = (n) => (n < 0 ? "negative" : "positive");
  const colors = {
    netRate: ["#a93028", "#df684c", "#f6b397", "#f6f1e9", "#b9d8ec", "#6ba6d4", "#2676ac", "#143d67"],
    inRate: ["#edf5fb", "#cbdfea", "#8ebfe3", "#4986b6", "#1b609d", "#102f57"],
    outRate: ["#fff1df", "#ffddba", "#f9b284", "#f27951", "#c13e29", "#86202c"],
    pga: ["#ffffff", "#ffdddd", "#ffa4a4", "#f76363", "#dc2929"],
    change: ["#225c96", "#77acd0", "#cee2ed", "#faf9f5", "#f8c5ac", "#eb7959", "#a52129"],
  };
  const scales = {
    netRate: d3.scaleLinear([-20, -10, -5, 0, 3, 6, 10, 20], colors.netRate).clamp(true),
    inRate: d3.scaleLinear([15, 25, 35, 45, 65, 95], colors.inRate).clamp(true),
    outRate: d3.scaleLinear([15, 25, 35, 45, 65, 95], colors.outRate).clamp(true),
    pga: d3
      .scaleLinear(
        d3.range(9).map((n) => n / 10),
        colors.pga.concat(["#b30e0e", "#900000", "#700000", "#4b0000"]),
      )
      .clamp(true),
    change: d3.scaleLinear([-25, -10, -5, 0, 5, 10, 25], colors.change).clamp(true),
  };
  function legend(metric) {
    const bands = {
      netRate: [-20, -10, 0, 10, 20],
      inRate: [15, 35, 55, 75, 95],
      outRate: [15, 35, 55, 75, 95],
      pga: [0, 0.2, 0.4, 0.6, 0.8],
      change: [-25, -12.5, 0, 12.5, 25],
    };
    const stops = bands[metric],
      interpolator = scales[metric];
    const ramp = d3.range(41).map((i) => interpolator(stops[0] + ((stops[4] - stops[0]) * i) / 40));
    const labels = stops.map(
      (t, i) =>
        "<span>" +
        (metric === "pga" ? "" : i === 0 ? "≤" : i === 4 ? "≥" : "") +
        (t > 0 && ["netRate", "change"].includes(metric) ? "+" : "") +
        fmt(t, Number.isInteger(t) ? 0 : 1) +
        "</span>",
    );
    const heading =
      metric === "pga" ? "PGA (g)" : metric === "change" ? "Değişim (binde puan)" : title[metric] + " (‰)";
    return (
      '<div class="scale"><strong>' +
      heading +
      '</strong><div class="gradient" style="background:linear-gradient(90deg,' +
      ramp.join(",") +
      ')"></div><div class="ticks">' +
      labels.join("") +
      "</div></div>"
    );
  }
  const svg = d3.select("#turkiye"),
    stage = svg.append("g"),
    geo = stage.append("g");
  const seas = geo.append("g").attr("class", "sea");
  const lands = geo
    .append("g")
    .selectAll("path")
    .data(provinces)
    .join("path")
    .attr("class", "land")
    .attr("d", (p) => p.path)
    .attr("stroke", "white")
    .attr("stroke-linejoin", "round")
    .attr("stroke-width", 1.9)
    .attr("role", "img")
    .on("click", (event, p) => {
      if (event.defaultPrevented) return;
      if (terrain.high()) terrain.selectPoint(event, p);
      else choose(p);
    });
  const overlay = geo.append("g").attr("class", "gridlines");
  const highlight = geo
    .append("path")
    .attr("class", "pinned")
    .attr("fill", "none")
    .attr("stroke", "#132b39")
    .attr("stroke-linejoin", "round")
    .attr("vector-effect", "non-scaling-stroke")
    .attr("stroke-width", 2.1);
  const labels = svg.append("g").attr("class", "label-layer");
  const pin = svg.append("g").attr("class", "pinned");
  const photo = $("#viewport");
  let width = 0,
    height = 0,
    scale = 1,
    dx = 0,
    dy = 0,
    transform = d3.zoomIdentity;
  const zoom = d3
    .zoom()
    .scaleExtent([1, 7])
    .filter((e) =>
      e.type === "wheel"
        ? state.metric !== "pga" && (e.ctrlKey || e.metaKey)
        : !e.button &&
          !(e.type === "mousedown" && (e.sourceCapabilities?.firesTouchEvents || transform.k <= 1)) &&
          !terrain.animating() &&
          (e.type !== "touchstart" ||
            transform.k > 1 ||
            e.touches.length >= 2 ||
            $("#atlas").classList.contains("expanded")),
    )
    .on("start", hideTip)
    .on("zoom", (e) => {
      transform = e.transform;
      stage.attr("transform", transform);
      svg.classed("drag", transform.k > 1);
      $("#zoomMinus").disabled = transform.k <= 1;
      $("#zoomPlus").disabled = transform.k >= zoom.scaleExtent()[1] - 0.001;
      drawLabels(false);
    });
  zoom.on("end.detail", () => {
    if (terrain.high()) terrain.paint();
  });
  svg.call(zoom).on("dblclick.zoom", null);
  function reset() {
    svg.call(zoom.transform, d3.zoomIdentity);
  }
  function locate(p, center = true) {
    const [x, y] = center && p.anchor ? p.anchor : [p.x, p.y];
    return transform.apply([dx + x * scale, dy + y * scale]);
  }
  function resizeMap(force = false) {
    if (!photo.clientWidth) return;
    if (force !== true && width === photo.clientWidth && height === photo.clientHeight) return;
    width = photo.clientWidth;
    height = photo.clientHeight;
    const pad = width < 600 ? 10 : 26;
    scale = Math.min((width - 2 * pad) / 1320, (height - 75) / 576);
    dx = (width - 1440 * scale) / 2;
    dy = (height - 892 * scale) / 2 - (width < 600 ? 20 : 12);
    svg.attr("viewBox", [0, 0, width, height]);
    geo.attr("transform", "translate(" + dx + "," + dy + ") scale(" + scale + ")");
    zoom
      .extent([
        [0, 0],
        [width, height],
      ])
      .translateExtent([
        [0, 0],
        [width, height],
      ]);
    if (state.focus) terrain.fitProvince(true);
    else reset();
  }
  const priority = "34 06 35 07 42 55 25 65 01 21 16 58 61 44 38 27 26 22 48 31 63 17 23 52 20 37".split(" ");
  const labelOrder = provinces.slice().sort((a, b) => rank(a) - rank(b));
  function rank(p) {
    const idx = priority.indexOf(p.id);
    return idx < 0 ? 100 : idx;
  }
  function drawLabels(fine = true) {
    if (!width) return;
    if (terrain.high()) {
      terrain.paint(fine);
      return;
    }
    if (state.grid) terrain.drawCursor();
    const k = transform.k,
      pga = state.metric === "pga";
    const [sx, sy] = locate(state.city);
    const size = width >= 720 ? 12 : width >= 510 ? 11 : 10;
    const selectedInView = sx >= 0 && sx <= width && sy >= 0 && sy <= height;
    const badge = state.city.name + "   " + metricValue(value(state.city));
    const bw = measure(badge, size, 650) + 24,
      bh = 32;
    const left = Math.max(6, Math.min(width - bw - 6, sx - bw / 2)),
      top = sy < 52 ? sy + 12 : sy - 47;
    const taken = [];
    pin.selectAll("*").remove();
    if (selectedInView && !state.grid) {
      const onTop = top < sy;
      pin
        .append("line")
        .attr("x1", sx)
        .attr("x2", sx)
        .attr("y1", sy)
        .attr("y2", onTop ? top + bh : top)
        .attr("stroke", "#173046")
        .attr("stroke-width", 1.6);
      pin
        .append("circle")
        .attr("cx", sx)
        .attr("cy", sy)
        .attr("r", 4)
        .attr("fill", "#142b3c")
        .attr("stroke", "white")
        .attr("stroke-width", 2);
      pin
        .append("rect")
        .attr("x", left)
        .attr("y", top)
        .attr("width", bw)
        .attr("height", bh)
        .attr("rx", 8)
        .attr("fill", "#172e40")
        .style("filter", "drop-shadow(0 2px 3px #16334828)");
      pin
        .append("text")
        .attr("x", left + bw / 2)
        .attr("y", top + bh / 2 + size * 0.33)
        .attr("font-size", size)
        .attr("fill", "white")
        .attr("font-weight", 640)
        .attr("text-anchor", "middle")
        .attr("xml:space", "preserve")
        .text(badge);
      taken.push([left - 3, top - 2, left + bw + 3, top + bh + 2]);
    }
    seas.selectAll("*").remove();
    if (k < 1.7 && width > 420) {
      for (const [name, x, y, angle] of [
        ["KARADENİZ", 824, 175, 0],
        ["AKDENİZ", 602, 722, 0],
        ["EGE DENİZİ", 74, 479, -85],
      ]) {
        seas
          .append("text")
          .attr("transform", "translate(" + x + "," + y + ") rotate(" + angle + ")")
          .attr("font-size", Math.min(17, 10 / scale))
          .attr("text-anchor", "middle")
          .text(name);
      }
    }
    const items = [],
      guides = [];
    if (state.labels)
      for (const p of labelOrder) {
        if (p === state.city && !state.grid) continue;
        const [x, y] = locate(p, false);
        if ((!pga || state.grid) && k < 1.45 && rank(p) >= (width < 480 ? 9 : width < 700 ? 14 : 22))
          continue;
        const val = pga && !state.grid ? fmt(p.pga, 2) : p.name;
        const fs = pga && !state.grid ? Math.min(13, Math.max(10, scale * k * 16)) : size;
        const w = measure(val, fs, 600) / 2 + 2;
        const rect = [x - w, y - fs * 0.66, x + w, y + fs * 0.66];
        if (
          rect[0] < 3 ||
          rect[2] > width - 3 ||
          rect[1] < 4 ||
          rect[3] > height - 4 ||
          taken.some((r) => rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1])
        )
          continue;
        if (k < 1.4 && width < 525 && pga && rank(p) > 20) continue;
        taken.push(rect);
        const rgb = d3.rgb(scales[state.metric](value(p)));
        if (p.anchor) {
          const [ax, ay] = locate(p);
          const factor = Math.min(0.87, Math.max(0.22, 1 - w / Math.hypot(x - ax, y - ay)));
          guides.push({ ax, ay, endX: ax + factor * (x - ax), endY: ay + factor * (y - ay) });
        }
        const white = !p.anchor && !state.grid && 0.21 * rgb.r + 0.72 * rgb.g + 0.07 * rgb.b < 132;
        items.push({ x, y: y + fs * 0.34, val, fs, white });
      }
    labels
      .selectAll("line")
      .data(guides)
      .join("line")
      .attr("x1", (d) => d.ax)
      .attr("y1", (d) => d.ay)
      .attr("x2", (d) => d.endX)
      .attr("y2", (d) => d.endY)
      .attr("stroke", "#203c4c")
      .attr("stroke-width", 1.1);
    labels
      .selectAll("text")
      .data(items)
      .join("text")
      .attr("text-anchor", "middle")
      .attr("x", (d) => d.x)
      .attr("y", (d) => d.y)
      .attr("font-size", (d) => d.fs)
      .attr("font-weight", 600)
      .attr("fill", (d) => (d.white ? "white" : "#183440"))
      .attr("paint-order", "stroke")
      .attr("stroke", (d) => (d.white ? "#18354542" : "#ffffffa8"))
      .attr("stroke-width", 2.2)
      .text((d) => d.val);
  }
  const ctx = document.createElement("canvas").getContext("2d");
  function measure(str, size, weight) {
    ctx.font = weight + " " + size + "px Inter, sans-serif";
    return ctx.measureText(str).width;
  }
  function hideTip() {
    $("#tooltip").hidden = true;
  }
  function showTip(event, str) {
    if (event.pointerType === "touch" || event.buttons) return;
    const tt = $("#tooltip"),
      b = photo.getBoundingClientRect();
    tt.textContent = str;
    tt.hidden = false;
    tt.style.left = Math.max(5, Math.min(width - tt.offsetWidth - 5, event.clientX - b.left + 13)) + "px";
    tt.style.top = Math.max(4, event.clientY - b.top - 46) + "px";
  }
  lands
    .on("pointermove", (e, p) => {
      if (terrain.high()) return terrain.preview(e, p);
      if (!state.grid && p !== state.city) showTip(e, p.name + " · " + metricValue(value(p)));
    })
    .on("pointerleave", hideTip);
  function drawGrid() {
    overlay.attr("display", state.grid && !state.focus ? null : "none");
    if (!state.grid || state.focus || overlay.node().childNodes.length) return;
    svg
      .append("defs")
      .append("clipPath")
      .attr("id", "country")
      .selectAll("path")
      .data(provinces)
      .join("path")
      .attr("d", (p) => p.path);
    overlay
      .style("pointer-events", "auto")
      .append("g")
      .attr("clip-path", "url(#country)")
      .append("g")
      .attr("transform", "scale(.1)")
      .attr("shape-rendering", "crispEdges")
      .selectAll("path")
      .data(grid)
      .join("path")
      .attr("d", (d) => d[0])
      .attr("fill", (_, i) => scales.pga(detail.values[detail.cells[i]]))
      .attr("data-node", (_, i) => detail.cells[i])
      .attr("class", "cell");
    overlay
      .append("g")
      .style("pointer-events", "none")
      .selectAll("path")
      .data(provinces)
      .join("path")
      .attr("d", (p) => p.path)
      .attr("stroke", "#64232391")
      .attr("stroke-width", 1.2)
      .attr("fill", "none");

    overlay
      .on("pointermove", (e) => {
        if (e.target.__data__) showTip(e, "PGA · " + e.target.__data__[2]);
      })
      .on("pointerleave", hideTip)
      .on("click", (e) => {
        if (e.defaultPrevented || !e.target.__data__) return;
        const point = svg.node().createSVGPoint();
        [point.x, point.y] = d3.pointer(e, geo.node());
        const hit = lands.nodes().find((el) => el.isPointInFill(point));
        if (hit) terrain.selectPoint(e, hit.__data__, Number(e.target.dataset.node));
      });
  }
  function renderMap() {
    const pga = state.metric === "pga";
    all("[data-metric]").forEach((b) => {
      b.hidden = pga !== (b.dataset.metric === "pga");
      b.setAttribute("aria-pressed", b.dataset.metric === state.metric);
    });
    $("#harita").setAttribute("aria-label", pga ? "PGA haritası" : "Göç haritası");
    $("#timeline").hidden = pga;
    $("#hazard").hidden = !pga;
    $("#gridMap").setAttribute("aria-pressed", state.grid);
    $("#meanMap").setAttribute("aria-pressed", !state.grid && !state.smooth);
    $("#labelCaption").textContent = pga && !state.grid ? "PGA değerleri" : "İl adları";
    $("#legend").innerHTML = legend(state.metric);
    if (pga && state.smooth) {
      const missing = document.createElement("span");
      missing.className = "no-sample";
      missing.textContent = "Veri yok";
      $("#legend strong").append(missing);
    }
    $("#labels").checked = state.labels;
    $("#yearRail").style.setProperty("--progress", (state.year / 7) * 100 + "%");
    all("[data-year]").forEach((b) => {
      const i = +b.dataset.year;
      b.classList.toggle("played", i <= state.year);
      b.setAttribute("aria-pressed", i === state.year);
    });
    lands
      .attr("fill", (p) => scales[state.metric](value(p)))
      .attr("aria-label", (p) => p.name + " " + metricValue(value(p)));
    highlight.attr("d", state.city.path);
    drawGrid();
    hideTip();
    renderProfile();
    terrain.showDetails();
    drawLabels();
    renderRanking();
  }
  function choose(p) {
    state.city = p;
    state.cityChosen = true;
    hideTip();
    if (state.page !== "harita") {
      state.grid = false;
      location.hash = pgaMode ? "pga" : "harita";
      return;
    }
    if (state.focus) {
      terrain.chosen();
      return;
    }
    const [x, y] = locate(p);
    if (x < 0 || y < 0 || x > width || y > height) reset();
    highlight.attr("d", p.path);
    renderProfile();
    terrain.chosen();
    drawLabels();
  }
  function stop() {
    clearInterval(playTimer);
    playTimer = null;
    const b = $("#playYears");
    b.innerHTML = icons("play");
    b.title = "Yılları oynat";
    b.setAttribute("aria-label", b.title);
  }
  function setYear(index) {
    state.year = index;
    $("#filterYear").value = index;
    renderMap();
  }
  $("#yearRail").innerHTML = years.map((y, i) => '<button data-year="' + i + '">' + y + "</button>").join("");
  all("[data-year]").forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        setYear(+b.dataset.year);
      }),
  );
  $("#playYears").onclick = () => {
    if (playTimer) {
      stop();
      return;
    }
    const b = $("#playYears");
    b.innerHTML = icons("pause");
    b.title = "Duraklat";
    b.setAttribute("aria-label", b.title);
    if (state.year === 7) setYear(0);
    playTimer = setInterval(() => {
      if (state.year < 7) setYear(state.year + 1);
      if (state.year === 7) stop();
    }, 1300);
  };
  all("[data-metric]").forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        if (!pgaMode && b.dataset.metric !== "pga") {
          state.metric = migrationMetric = b.dataset.metric;
        }
        renderMap();
      }),
  );
  $("#labels").onchange = (e) => {
    state.labels = e.target.checked;
    drawLabels();
  };
  $("#zoomPlus").onclick = () => (state.metric === "pga" ? terrain.step(1) : svg.call(zoom.scaleBy, 1.5));
  $("#zoomMinus").onclick = () =>
    state.metric === "pga" ? terrain.step(-1) : svg.call(zoom.scaleBy, 1 / 1.5);
  $("#resetMap").onclick = () => (state.focus ? terrain.leave() : reset());
  function expand() {
    const on = $("#atlas").classList.toggle("expanded");
    const button = $("#expandMap");
    button.title = on ? "Küçült" : "Haritayı büyüt";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = icons(on ? "close" : "expand");
    resizeMap();
  }
  $("#expandMap").onclick = expand;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || modal.open) return;
    if (document.body.classList.contains("presenting")) leavePresentation();
    else if ($("#atlas").classList.contains("expanded")) expand();
    else if (state.focus) terrain.leave();
  });

  function stat(icon, name, amount) {
    return (
      '<div class="stat"><span class="miniIcon ' +
      icon +
      '">' +
      icons(icon) +
      "</span>" +
      name +
      "<strong>" +
      amount +
      "</strong></div>"
    );
  }
  function renderProfile() {
    const p = state.city,
      r = p.years[state.year],
      isPga = state.metric === "pga",
      n = value(p);
    $("#city").textContent = p.name;
    $("#picker").setAttribute("aria-label", p.name + ", il değiştir");
    $("#selectedYear").textContent = isPga ? "ESHM20" : years[state.year];
    const prev = p.years[state.year - 1],
      diff = prev && !isPga ? n - prev[state.metric] : 0;
    const message = isPga
      ? '<div id="gridValue">' +
        (state.grid ? "Hücre seçerek PGA değerini gör" : "Nüfus ağırlıksız nokta ortalaması") +
        "</div>"
      : prev
        ? '<span class="tag ' +
          metricColor(diff) +
          '">' +
          icons(diff >= 0 ? "out" : "in") +
          signed(diff) +
          "</span> önceki yıla göre binde puan"
        : "İlk gözlem yılı";
    const main = isPga ? fmt(n, 3) : state.metric === "netRate" ? signed(n) : fmt(n, 2);
    const stats = isPga
      ? stat("activity", "En düşük PGA", fmt(p.low, 3) + " g") +
        stat("activity", "En yüksek PGA", fmt(p.high, 3) + " g") +
        stat("activity", "Standart sapma", fmt(detail.byCode[p.id].sd, 3) + " g") +
        stat("net", "Model noktası", fmt(p.sites))
      : stat("in", "Alınan göç", fmt(r.arrivals)) +
        stat("out", "Verilen göç", fmt(r.departures)) +
        stat("net", "Net göç", signed(r.net, 0));
    $("#profile").innerHTML =
      '<div class="pop">' +
      (isPga ? "Referans kaya · 475 yıl" : "Nüfus · " + fmt(r.pop)) +
      '</div><div class="metric-label">' +
      title[state.metric] +
      '</div><div class="big">' +
      main +
      "<small>" +
      (isPga ? " g" : "‰") +
      '</small></div><div class="delta">' +
      message +
      '</div><div class="stats">' +
      stats +
      "</div>";

    drawCity();
  }
  const tip = document.createElement("div");
  tip.id = "chartTip";
  tip.hidden = true;
  document.body.append(tip);
  function linePlot(container, series, rate, index, onSelect) {
    const el = $(container),
      w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const l = rate ? 33 : 51,
      b = h - 24,
      r = w - 15,
      t = 14;
    const x = d3.scaleLinear([0, 7], [l, r]);
    const [low, peak] = d3.extent(series.flatMap((s) => s.values));
    const y = d3.scaleLinear([Math.min(0, low * 1.07), Math.max(0, peak * 1.07)], [b, t]).nice(4);
    const chart = d3
      .select(el)
      .html("")
      .append("svg")
      .attr("viewBox", [0, 0, w, h])
      .attr("role", "img")
      .attr(
        "aria-label",
        series
          .map(
            (s) =>
              s.name +
              " " +
              s.values
                .map((v, i) => years[i] + " " + fmt(v, rate ? 2 : 0) + (rate ? "‰" : " kişi"))
                .join(", "),
          )
          .join(". "),
      );
    const defs = chart.append("defs");
    const txt = (a, z, str, anchor = "middle") =>
      chart
        .append("text")
        .attr("class", "chartText")
        .attr("x", a)
        .attr("y", z)
        .attr("text-anchor", anchor)
        .text(str);
    const ticks = y.ticks(h > 200 ? 5 : 3);
    ticks.forEach((v) => {
      chart
        .append("line")
        .attr("x1", l)
        .attr("x2", r)
        .attr("y1", y(v))
        .attr("y2", y(v))
        .attr("stroke", "var(--line)")
        .attr("stroke-dasharray", v ? "3 4" : null);
      txt(
        l - 7,
        y(v) + 3.7,
        rate
          ? fmt(v, Number.isInteger(v) ? 0 : 1)
          : v >= 1000
            ? fmt(v / 1000, v % 1000 ? 1 : 0) + " bin"
            : fmt(v),
        "end",
      );
    });
    const visible = w >= 390 ? [0, 1, 2, 3, 4, 5, 6, 7] : w >= 248 ? [0, 2, 5, 7] : [0, 3, 7];
    visible.forEach((i) => txt(x(i), b + 20, years[i]));
    if (rate && container === "#groupChart")
      chart
        .append("rect")
        .attr("x", x(state.period === "2023" ? 4.62 : 5.62))
        .attr("width", x(state.period === "2023" ? 5.38 : 7) - x(state.period === "2023" ? 4.62 : 5.62))
        .attr("y", t)
        .attr("height", b - t)
        .attr("fill", "var(--shade)")
        .attr("opacity", 0.6);
    const line = d3
      .line()
      .x((v, i) => x(i))
      .y((v) => y(v))
      .curve(d3.curveLinear);
    const area = d3
      .area()
      .x((v, i) => x(i))
      .y1((v) => y(v))
      .y0(y(0))
      .curve(d3.curveLinear);
    series.forEach((s, j) => {
      const id = el.id + "-fade-" + j;
      const fill = defs
        .append("linearGradient")
        .attr("id", id)
        .attr("x1", 0)
        .attr("x2", 0)
        .attr("y1", 0)
        .attr("y2", 1);
      [0, 1].forEach((n) =>
        fill
          .append("stop")
          .attr("offset", n)
          .attr("stop-color", s.color)
          .attr("stop-opacity", n ? 0 : 0.14),
      );
      chart
        .append("path")
        .attr("d", area(s.values))
        .attr("fill", "url(#" + id + ")");
      chart
        .append("path")
        .attr("d", line(s.values))
        .attr("stroke", s.color)
        .attr("fill", "none")
        .attr("stroke-width", 2.4);
      if (rate)
        chart
          .append("g")
          .selectAll("circle")
          .data(s.values)
          .join("circle")
          .attr("cx", (v, i) => x(i))
          .attr("cy", y)
          .attr("r", 4)
          .attr("fill", s.color)
          .attr("stroke", "white")
          .attr("stroke-width", 1.6);
    });
    const guide = chart
      .append("line")
      .attr("y1", t)
      .attr("y2", b)
      .attr("stroke", "#aab9c7")
      .attr("stroke-dasharray", "3 3");
    const dots = series.map((s) =>
      chart
        .append("circle")
        .attr("fill", s.color)
        .attr("r", 4.6)
        .attr("stroke", "white")
        .attr("stroke-width", 1.8),
    );
    function mark(i) {
      guide
        .attr("x1", x(i))
        .attr("x2", x(i))
        .attr("opacity", i == null ? 0 : 1);
      dots.forEach((dot, j) =>
        dot
          .attr("opacity", i == null ? 0 : 1)
          .attr("cx", x(i))
          .attr("cy", y(series[j].values[i])),
      );
    }
    mark(index);
    const nearest = (e) => Math.min(7, Math.max(0, Math.round(x.invert(d3.pointer(e, chart.node())[0]))));
    function details(e) {
      const i = nearest(e);
      mark(i);
      tip.innerHTML =
        "<strong>" +
        years[i] +
        "</strong>" +
        series
          .map((s) => "<br>" + s.name + " · " + fmt(s.values[i], rate ? 2 : 0) + (rate ? "‰" : " kişi"))
          .join("");
      tip.hidden = false;
      tip.style.left = Math.max(8, Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 10)) + "px";
      tip.style.top = Math.max(6, e.clientY - tip.offsetHeight - 12) + "px";
    }
    chart
      .append("rect")
      .attr("width", w)
      .attr("height", h)
      .attr("fill", "transparent")
      .style("cursor", onSelect ? "pointer" : "crosshair")
      .on("pointermove", details)
      .on("pointerleave", () => {
        mark(index);
        tip.hidden = true;
      })
      .on("click", (e) => {
        if (onSelect) {
          tip.hidden = true;
          onSelect(nearest(e));
        } else details(e);
      });
  }
  function drawCity() {
    const p = state.city,
      yearly = state.metric !== "pga";
    linePlot(
      "#cityChart",
      [
        { name: "Alınan", color: "var(--teal)", values: p.years.map((v) => v.arrivals) },
        { name: "Verilen", color: "var(--coral)", values: p.years.map((v) => v.departures) },
      ],
      false,
      yearly ? state.year : null,
      yearly
        ? (i) => {
            stop();
            setYear(i);
          }
        : null,
    );
  }
  const rankRow = (p, amount, max, color, label, i) =>
    '<button class="rankrow" data-id="' +
    p.id +
    '">' +
    (i == null ? "" : '<span class="index">' + (i + 1) + "</span>") +
    '<span class="name">' +
    p.name +
    '</span><span class="bar"><i style="background:' +
    color +
    ";width:" +
    (100 * Math.abs(amount)) / (max || 1) +
    '%"></i></span><strong>' +
    label +
    "</strong></button>";
  function renderRanking() {
    const key = state.metric,
      pga = key === "pga",
      net = key === "netRate";
    const ordered = provinces.slice().sort((a, b) => value(b) - value(a)),
      max = d3.max(ordered, (p) => Math.abs(value(p)));
    $("#ranks").innerHTML = [ordered.slice(0, 5), ordered.slice(-5).reverse()]
      .map(
        (items, j) =>
          "<div><h3>" +
          (j ? "En düşük" : "En yüksek") +
          " · " +
          title[key].toLocaleLowerCase("tr-TR") +
          "</h3>" +
          items
            .map((p, i) =>
              rankRow(
                p,
                value(p),
                max,
                pga || key === "outRate" || (net && value(p) < 0) ? "var(--coral)" : "var(--teal)",
                metricValue(value(p)),
                i,
              ),
            )
            .join("") +
          "</div>",
      )
      .join("");
    const movers = d3.sum(provinces, (p) => p.years[state.year].arrivals);
    const prev = state.year ? d3.sum(provinces, (p) => p.years[state.year - 1].arrivals) : null;
    const gain = provinces.filter((p) => p.years[state.year].net > 0).length;
    const loss = provinces.filter((p) => p.years[state.year].net < 0).length;
    const change = prev ? (movers / prev - 1) * 100 : null;
    const national =
      '<div class="row"><h2>Türkiye geneli</h2><span class="pill">' +
      years[state.year] +
      "</span></div>" +
      '<p class="sub">İller arasında göç eden kişi sayısı</p><div class="big">' +
      fmt(movers) +
      '</div><div class="delta">' +
      (prev
        ? '<span class="tag ' +
          metricColor(change) +
          '">' +
          icons(change > 0 ? "out" : "in") +
          "%" +
          fmt(Math.abs(change), 1) +
          "</span> önceki yıla göre"
        : "İlk gözlem yılı") +
      '</div><div class="split"><i style="flex:' +
      gain +
      '"></i><i style="flex:' +
      loss +
      '"></i></div><div class="series"><span class="incoming">Net göç alan ' +
      gain +
      ' il</span><span class="outgoing">Net göç veren ' +
      loss +
      " il</span></div>";
    $("#summary").innerHTML = pga
      ? '<h2>Deprem tehlikesi</h2><p class="sub">İl içinde kalan model noktaları</p><div class="big">' +
        fmt(d3.sum(provinces, (p) => p.sites)) +
        '</div><p class="note">PGA, referans kayadaki en büyük yer ivmesidir. 50 yılda %10 aşılma olasılığını esas alan model uzun dönemli tehlikeyi gösterir. Bu değerlerden bina hasarı hesaplanamaz.</p>'
      : national;
  }
  function drawGroups() {
    const field = state.flow + "Rate",
      out = state.flow === "out";
    const meansOf = (active) =>
      years.map((_, i) =>
        d3.mean(
          provinces.filter((p) => p.affected === active),
          (p) => p.years[i][field],
        ),
      );
    const a = meansOf(true),
      b = meansOf(false);
    $("#groupTitle").textContent = (out ? "Verilen" : "Alınan") + " göç hızı (‰)";
    linePlot(
      "#groupChart",
      [
        { name: "11 il", color: "var(--coral)", values: a },
        { name: "70 il", color: "var(--teal)", values: b },
      ],
      true,
      null,
    );
    const oneYear = state.period === "2023";
    const summary = (values) => fmt(oneYear ? values[5] : d3.mean(values.slice(6)), 2);
    $("#groupReading").textContent =
      (oneYear ? "2023’te" : "2024–2025’te") +
      " ortalama hız 11 ilde ‰" +
      summary(a) +
      ", diğer 70 ilde ‰" +
      summary(b) +
      " oldu.";
  }
  function intervalChart(r) {
    const x = d3.scaleLinear([-18, 54], [5, 345]);
    return (
      '<svg viewBox="0 0 350 45" aria-hidden="true"><path d="M5 20H345" stroke="#dbe4e9"/><path d="M' +
      x(0) +
      ' 3V30" stroke="#8397a4"/>' +
      '<path d="M' +
      x(r.ci_low) +
      " 20H" +
      x(r.ci_high) +
      "M" +
      x(r.ci_low) +
      " 14v12M" +
      x(r.ci_high) +
      ' 14v12" stroke="var(--teal)" stroke-width="2.5"/>' +
      '<circle cx="' +
      x(r.estimate) +
      '" cy="20" r="5.5" fill="var(--teal)"/><text x="' +
      x(0) +
      '" y="44" text-anchor="middle" class="chartText">0</text></svg>'
    );
  }
  function renderAnalysis() {
    all("[data-flow]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.flow === state.flow));
    all("[data-window]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.window === state.period));
    drawGroups();
    const flow = state.flow,
      field = flow + "Rate",
      id = state.period + "_" + flow;
    $("#intervals").innerHTML = ["2023", "2024_2025"]
      .map((per) => {
        const r = models.did[per + "_" + flow];
        return (
          '<div class="inter' +
          (per === state.period ? " selected" : "") +
          '"><div class="row"><strong>' +
          per.replace("_", "–") +
          "</strong><h2>" +
          signed(r.estimate) +
          "</h2></div>" +
          intervalChart(r) +
          '<div class="row"><span>%95 GA · ' +
          fmt(r.ci_low, 2) +
          " / " +
          fmt(r.ci_high, 2) +
          "</span><span>Holm p = " +
          fmt(r.p_holm, 3) +
          "</span></div></div>"
        );
      })
      .join("");
    const delta = (p) =>
      (state.period === "2023" ? p.years[5][field] : d3.mean(p.years.slice(6), (y) => y[field])) - means(p);
    const direction = flow === "out" ? "Verilen" : "Alınan";
    $("#changeTitle").textContent =
      direction + " göç hızı · 2018–2022 ortalamasından fark · " + state.period.replace("_", "–");
    const map = d3
      .select("#changeMap")
      .html("")
      .append("svg")
      .attr("viewBox", "40 120 1360 650")
      .attr("role", "img")
      .attr("aria-label", $("#changeTitle").textContent);
    map
      .selectAll("path")
      .data(provinces.slice().sort((a, b) => a.affected - b.affected))
      .join("path")
      .attr("d", (p) => p.path)
      .attr("fill", (p) => scales.change(delta(p)))
      .attr("stroke", (p) => (p.affected ? "#112f43" : "#97a9b6"))
      .attr("stroke-width", (p) => (p.affected ? 2.8 : 1.1))
      .append("title")
      .text((p) => p.name + " · " + signed(delta(p)) + " binde puan");
    $("#changeLegend").innerHTML = legend("change");
    const group = provinces.filter((p) => p.affected).sort((a, b) => delta(b) - delta(a));
    const max = d3.max(group, (p) => Math.abs(delta(p)));
    $("#regionalList").innerHTML = group
      .map((p) => rankRow(p, delta(p), max, delta(p) > 0 ? "#e57653" : "#3b82b3", signed(delta(p))))
      .join("");
    const pickChange = (p) => {
      research.mark(p);
      $("#changeReadout").textContent = p.name + " · " + signed(delta(p)) + " binde puan";
      all("#regionalList button").forEach((b) => b.classList.toggle("active", b.dataset.id === p.id));
      map.selectAll("path").classed("picked", (item) => item === p);
    };
    map.selectAll("path").on("click", (_, p) => pickChange(p));
    all("#regionalList button").forEach(
      (b) =>
        (b.onclick = (event) => {
          event.stopPropagation();
          pickChange(findCity(b.dataset.id));
        }),
    );
    research.attach(delta, pickChange, group[0]);
    const model = models.did[id],
      pga = models.pga[id];
    $("#notes").innerHTML =
      "<div><h3>Önceki eğilim sürseydi</h3><p>" +
      direction +
      " göç hızında " +
      state.period.replace("_", "–") +
      " dönemindeki değişim 11 ilde " +
      signed(model.affected_change) +
      ", diğer 70 ilde " +
      signed(model.other_change) +
      " binde puan. İki grubun değişimleri arasındaki fark " +
      signed(model.estimate) +
      " binde puan. Her ilin 2018–2022 eğilimini uzatırsak bu fark " +
      signed(model.trend_adjusted) +
      " puan oluyor (%95 GA " +
      fmt(model.trend_low, 2) +
      " ile " +
      fmt(model.trend_high, 2) +
      ").</p>" +
      "<p>Ön dönemde grupların aynı eğilimi izlediğinden emin olamıyoruz. Diğer 70 il de göç hareketlerinden etkilenebilir. Bu karşılaştırma depremin tek başına neden olduğu göçü veya geri dönen kişi sayısını belirleyemez.</p></div>" +
      "<div><h3>Uzun dönemli deprem tehlikesi</h3><p>İl ortalaması PGA’daki 0,10 g artış başına " +
      direction.toLocaleLowerCase("tr-TR") +
      " göç hızındaki değişim için tahmin edilen eğim " +
      signed(pga.beta_per_01g) +
      " binde puan (%95 GA " +
      fmt(pga.ci_low, 2) +
      " ile " +
      fmt(pga.ci_high, 2) +
      ", Holm p = " +
      fmt(pga.p_holm, 3) +
      ").</p><p>İl ortalamaları nüfus ağırlığı içermiyor. Dört karşılaştırmanın hiçbirinde %5 düzeyinde anlamlı doğrusal ilişki saptanmadı. Model, 6 Şubat’ta gerçekleşen sarsıntıyı ölçmüyor.</p></div>";
  }
  all("[data-flow]").forEach(
    (b) =>
      (b.onclick = () => {
        state.flow = b.dataset.flow;
        renderAnalysis();
      }),
  );
  all("[data-window]").forEach(
    (b) =>
      (b.onclick = () => {
        state.period = b.dataset.window;
        renderAnalysis();
      }),
  );

  const columns = [
    ["name", "İl"],
    ["pop", "Nüfus"],
    ["arrivals", "Alınan"],
    ["departures", "Verilen"],
    ["net", "Net göç"],
    ["inRate", "Alınan (‰)"],
    ["outRate", "Verilen (‰)"],
    ["netRate", "Net hız (‰)"],
    ["pga", "PGA (g)"],
  ];
  function rowOf(p, i) {
    return { id: p.id, name: p.name, year: years[i], ...p.years[i], pga: p.pga, group: p.affected ? 1 : 0 };
  }
  function renderTable() {
    const q = normalized($("#query").value),
      f = $("#filterGroup").value;
    const dir = state.asc ? 1 : -1,
      key = state.sort;
    tableRows = provinces
      .filter((p) => normalized(p.name).includes(q) && (f === "all" || p.affected === (f === "region")))
      .map((p) => rowOf(p, state.year))
      .sort((a, b) => dir * (key === "name" ? a.name.localeCompare(b.name, "tr") : a[key] - b[key]));
    $("#tableCount").textContent = years[state.year] + " · " + tableRows.length + " il";
    $("#filteredCsv").disabled = !tableRows.length;
    $("#tableHead").innerHTML =
      "<tr>" +
      columns
        .map(
          ([id, label]) =>
            '<th scope="col" ' +
            (id === key ? 'aria-sort="' + (state.asc ? "ascending" : "descending") + '"' : "") +
            '><button data-sort="' +
            id +
            '">' +
            label +
            " " +
            (key === id ? (state.asc ? "↑" : "↓") : "↕") +
            "</button></th>",
        )
        .join("") +
      "</tr>";
    $("#tableBody").innerHTML =
      tableRows
        .map(
          (r) =>
            "<tr>" +
            columns
              .map(([k]) => {
                if (k === "name") return '<td><button data-id="' + r.id + '">' + r.name + "</button></td>";
                const n = r[k],
                  precision = k === "pga" ? 3 : k.endsWith("Rate") ? 2 : 0;
                return k === "net" || k === "netRate"
                  ? '<td class="' + metricColor(n) + '">' + signed(n, precision) + "</td>"
                  : "<td>" + fmt(n, precision) + "</td>";
              })
              .join("") +
            "</tr>",
        )
        .join("") || '<tr><td colspan="9">Eşleşen il bulunamadı.</td></tr>';
  }
  $("#tableHead").onclick = (e) => {
    const b = e.target.closest("[data-sort]");
    if (!b) return;
    const key = b.dataset.sort;
    state.asc = state.sort === key ? !state.asc : key === "name";
    state.sort = key;
    renderTable();
    $("#tableHead [aria-sort] button").focus({ preventScroll: true });
  };
  $("#query").oninput = renderTable;
  $("#filterGroup").onchange = renderTable;
  $("#filterYear").innerHTML = years
    .map((year, i) => '<option value="' + i + '">' + year + "</option>")
    .join("");
  $("#filterYear").onchange = (e) => {
    state.year = +e.target.value;
    renderTable();
  };
  $("#seeAll").onclick = () => {
    if (pgaMode) { location.hash = "pga-siralama"; return; }
    state.sort = state.metric;
    state.asc = false;
    $("#query").value = "";
    $("#filterGroup").value = "all";
    location.hash = "veri";
  };
  function csv(rows, filename) {
    const fields = [["year", "Yıl"], ["id", "İl kodu"], ...columns, ["group", "Deprem bölgesi (1=evet)"]];
    const records = rows.map((r) => fields.map(([k]) => String(r[k]).replace(".", ",")));
    const body = [fields.map((c) => c[1]), ...records].map((r) => r.join(";")).join("\r\n");
    download(body, filename);
  }
  function download(body, filename) {
    const url = URL.createObjectURL(new Blob(["\uFEFF", body], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename + ".csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  $("#filteredCsv").onclick = () => csv(tableRows, "goc-" + years[state.year] + "-secim");
  const modal = $("#modal"),
    content = $("#modalContent");
  function openDialog(title, html) {
    stop();
    explorer.stopRace();
    $("#modalHeading").textContent = title;
    content.innerHTML = html;
    modal.showModal();
    modal.scrollTop = 0;
  }
  $("#closeModal").onclick = () => modal.close();
  modal.onclick = (e) => {
    const box = modal.getBoundingClientRect();
    if (
      e.target === modal &&
      (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    )
      modal.close();
  };
  $("#picker").onclick = () => {
    openDialog(
      "İl seç",
      '<label class="find"><svg><use href="#search"/></svg><input type="search" id="citySearch" placeholder="İl adı ara" aria-label="İl adı ara"></label><div id="choices"></div>',
    );
    const search = $("#citySearch");
    function match() {
      const list = provinces
        .filter((p) => normalized(p.name).includes(normalized(search.value)))
        .sort((a, b) => a.name.localeCompare(b.name, "tr"));
      $("#choices").innerHTML =
        list
          .map(
            (p) =>
              '<button data-id="' +
              p.id +
              '" aria-pressed="' +
              (p === state.city) +
              '">' +
              p.name +
              "</button>",
          )
          .join("") || "<p>İl bulunamadı.</p>";
      $("#choices").scrollTop = 0;
    }
    search.oninput = match;
    search.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        $("#choices button")?.click();
      }
    };
    match();
    search.focus();
  };
  $("#method").onclick = $("#sources").onclick = () => {
    openDialog("Yöntem ve kaynaklar", $("#methodInfo").innerHTML);
    content.querySelectorAll("a").forEach((a) => {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    });
  };
  $("#detailMethod").onclick = $("#mapHelp").onclick = () => {
    const info = $("#methodInfo").content.querySelector("#pgaMethod");
    openDialog("PGA haritasını okuma", info.innerHTML);
  };
  $("#export").onclick = () => {
    openDialog(
      "Veri indir",
      "<p>CSV dosyalarında il nüfusu, göç sayıları ve hızları, nüfus ağırlıksız ortalama PGA ve deprem bölgesi göstergesi yer alır.</p>" +
        '<button class="download-row" id="allCsv">' +
        icons("download") +
        '2018–2025<span>648 satır · CSV</span></button><button class="download-row" id="oneCsv">' +
        icons("download") +
        years[state.year] +
        "<span>81 il · CSV</span></button>" +
        '<button class="download-row" id="flowCsv">' +
        icons("download") +
        "İller arası akışlar<span>51.840 satır · CSV</span></button>",
    );
    $("#flowCsv").onclick = () => explorer.flowCsv(true);
    $("#allCsv").onclick = () =>
      csv(
        years.flatMap((y, i) => provinces.map((p) => rowOf(p, i))),
        "turkiye-ic-goc-2018-2025",
      );
    $("#oneCsv").onclick = () =>
      csv(
        provinces.map((p) => rowOf(p, state.year)),
        "turkiye-ic-goc-" + years[state.year],
      );
  };
  document.addEventListener("click", (e) => {
    const target = e.target.closest("[data-id]");
    if (!target) return;
    if (modal.open) modal.close();
    stop();
    choose(findCity(target.dataset.id));
    if (target.closest(".ranking")) window.scrollTo(0, 0);
  });
  function setTheme(theme) {
    const dark=theme==="dark", button=$("#themePicker");
    document.documentElement.dataset.theme=theme;
    button.setAttribute("aria-checked",String(dark));
    button.title=dark?"Gündüz moduna geç":"Gece moduna geç";
    $("meta[name=theme-color]").content=dark?"#141b24":"#faf9f5";
  }
  let initialTheme = "light";
  try {
    if (localStorage.getItem("atlas-theme") === "dark") initialTheme = "dark";
  } catch {}
  setTheme(initialTheme);
  $("#themePicker").onclick=()=>{
    const theme=document.documentElement.dataset.theme==="dark"?"light":"dark";
    setTheme(theme);
    try {
      localStorage.setItem("atlas-theme",theme);
    } catch {}
  };
  const cityOptions = (list) =>
    list
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "tr"))
      .map((p) => '<option value="' + p.id + '">' + p.name + "</option>")
      .join("");
  const shared = { $, all, provinces, years, findCity, fmt, signed, state, cityOptions };
  const terrain = createDetailMap({
    ...shared,
    labelOrder,
    detail,
    svg,
    geo,
    zoom,
    lands,
    highlight,
    labels,
    pin,
    seas,
    icons,
    scales,
    getView: () => ({
      width,
      height,
      dx,
      dy,
      scale,
      k: transform.k,
      ox: transform.x + dx * transform.k,
      oy: transform.y + dy * transform.k,
      f: scale * transform.k,
    }),
    renderMap,
    choose,
    hideTip,
    showTip,
    measure,
  });
  const explorer = createExplore({
    ...shared,
    flows,
    normalized,
    icons,
    scales,
    legend,
    title,
    linePlot,
    download,
  });
  const research = createResearch({ ...shared, models, hazard, istanbul, linePlot, showRoutes: explorer.showRoutes });
  const laboratory = createLab({ ...shared, lab, flows, download });
  const views = createViews({
    ...shared, hazard, flows, download, scales, legend, title, linePlot,
    showRoutes: explorer.showRoutes, showPga: p => { pgaCity = p; pgaView = "mean"; },
  });
  $("#mapProfile").onclick = () => { if (pgaMode) migrationCity = state.city; };
  const pgaPages = ["pga", "pga-siralama", "pga-veri"];
  const pgaColumns = [["name","İl"],["pga","Ortalama (g)"],["low","En düşük (g)"],["high","En yüksek (g)"],["sd","Std. sapma (g)"],["sites","Model noktası"]];
  let pgaSort = "pga", pgaAsc = false, pgaRows = [];
  function pgaRecord(p) { return {...p, sd:detail.byCode[p.id].sd}; }
  function pgaTable() {
    const q = normalized($("#pgaQuery").value);
    pgaRows = provinces.filter(p=>normalized(p.name).includes(q)).map(pgaRecord).sort((a,b)=>(pgaAsc?1:-1)*(pgaSort==="name"?a.name.localeCompare(b.name,"tr"):a[pgaSort]-b[pgaSort]));
    $("#pgaTableCount").textContent = pgaRows.length+" il";
    $("#pgaTableCsv").disabled = !pgaRows.length;
    $("#pgaTableHead").innerHTML = "<tr>"+pgaColumns.map(([k,label])=>`<th scope="col" ${pgaSort===k?'aria-sort="'+(pgaAsc?"ascending":"descending")+'"':""}><button data-pga-sort="${k}">${label} ${pgaSort===k?(pgaAsc?"↑":"↓"):"↕"}</button></th>`).join("")+"</tr>";
    $("#pgaTableBody").innerHTML = pgaRows.map(p=>"<tr>"+pgaColumns.map(([k])=>k==="name"?`<td><button data-id="${p.id}" ${state.city.id===p.id?'class="pga-selected"':""}>${p.name}</button></td>`:`<td>${fmt(p[k],k==="sites"?0:3)}</td>`).join("")+"</tr>").join("")||'<tr><td colspan="6">Eşleşen il bulunamadı.</td></tr>';
  }
  function pgaRanking() {
    const direction = $("#pgaOrder").value==="desc"?-1:1;
    const ordered=provinces.slice().sort((a,b)=>direction*(a.pga-b.pga));
    const split=Math.ceil(ordered.length/2);
    // Two consecutive columns, rather than alternating ranks across a row.
    $("#pgaRankRows").innerHTML=[ordered.slice(0,split),ordered.slice(split)].map((column,j)=>
      '<div class="pga-rank-column">'+column.map((p,i)=>
        rankRow(p,p.pga,.8,scales.pga(p.pga),fmt(p.pga,3)+" g",j*split+i)).join("")+"</div>"
    ).join("");
    all("#pgaRankRows button").forEach(b=>b.classList.toggle("pga-selected",b.dataset.id===state.city.id));
  }
  function pgaCsv(rows, name) {
    const fields=[["id","İl kodu"],...pgaColumns];
    download([fields.map(([,label])=>label),...rows.map(p=>fields.map(([k])=>String(p[k]).replace(".",",")))].map(r=>r.join(";")).join("\r\n"),name);
  }
  $("#pgaOrder").onchange=pgaRanking;
  $("#pgaQuery").oninput=pgaTable;
  $("#pgaTableHead").onclick=e=>{
    const b=e.target.closest("[data-pga-sort]"); if(!b)return;
    const k=b.dataset.pgaSort; pgaAsc=pgaSort===k?!pgaAsc:k==="name"; pgaSort=k; pgaTable();
    $("#pgaTableHead [aria-sort] button").focus({preventScroll:true});
  };
  $("#pgaTableCsv").onclick=()=>pgaCsv(pgaRows,"pga-il-istatistikleri");
  $("#pgaRankCsv").onclick=()=>pgaCsv(provinces.map(pgaRecord).sort((a,b)=>($("#pgaOrder").value==="desc"?-1:1)*(a.pga-b.pga)),"pga-il-siralamasi");
  // Only read known controls and valid options from the fragment. No remote state.
  const fieldsByPage = {
    akis: {il:"flowCity", yil:"flowYear", tum:"flowAll", hareket:"flowMotion"},
    yonler: {grup:"bandGroup", donem:"bandPeriod"},
    profil: {olcut:"profileRate"},
    fark: {olcut:"diffRate", ilk:"diffBase", son:"diffPeriod"},
    karsilastir: {olcut:"compareMetric", a:"leftCity", b:"rightCity", ilk:"leftYear", son:"rightYear"},
    matris: {olcut:"heatMetric", ara:"heatSearch", deger:"heatValues"},
    siralama: {olcut:"raceMetric", sira:"raceOrder"},
    veri: {ara:"query", grup:"filterGroup"},
    "pga-veri": {ara:"pgaQuery"},
    "pga-siralama": {sira:"pgaOrder"},
    pga: {ilceler:"showDistricts", yerlesim:"showUrban", noktalar:"showNodes"},
    laboratuvar: {olcut:"labMetric", baz:"labBaseline", donem:"labPeriod", ornek:"labSample",
      agirlik:"labWeight", guven:"labConfidence", il:"labCity", yon:"labWay"},
  };
  function viewParams(page, restore) {
    const params = restore || new URLSearchParams();
    const selected = (key, current, options) => {
      if (!restore) params.set(key, current);
      return options.find(v => String(v) === params.get(key)) ?? current;
    };
    const flag = (key, current) => selected(key, current ? 1 : 0, [0,1]) === 1;
    const cityId = (key, id) => selected(key, id, provinces.map(p => p.id));
    const year = (key,i) => years.indexOf(selected(key, years[i], years));
    const filters = Object.hasOwn(fieldsByPage, page) ? fieldsByPage[page] : {};
    for (const [key, id] of Object.entries(filters)) {
      const control = $("#" + id);
      if (control.type === "checkbox") {
        control.checked = flag(key,control.checked);
      } else if (control.type === "search") {
        if (restore && params.has(key)) control.value = params.get(key).slice(0,80);
        else if (control.value) params.set(key,control.value);
      } else if (["flowYear","leftYear","rightYear"].includes(id)) {
        control.value = year(key, +control.value);
      } else {
        control.value = selected(key,control.value,Array.from(control.options, o => o.value));
      }
      if (restore && page === "karsilastir" && control.dataset.previous !== undefined)
        control.dataset.previous = control.value;
    }
    if (["harita","profil","fark",...pgaPages].includes(page)) {
      const id = cityId("il",state.city.id);
      if (restore && params.has("il")) { state.city = findCity(id); state.cityChosen = true; }
    }
    if (["harita","profil","veri"].includes(page)) state.year = year("yil", state.year);
    if (page === "harita") state.metric = selected("olcut",state.metric,["netRate","inRate","outRate"]);
    if (page === "pga" || page === "harita") state.labels = flag("etiket",state.labels);
    if (page === "pga") {
      const layer = restore ? pgaView : state.grid ? "grid" : state.smooth ? "smooth" : "mean";
      pgaView = selected("katman",layer,["grid","smooth","mean"]);
      if (!restore && state.focus) {
        params.set("odak","1");
        if ($("#district").value) params.set("ilce",$("#district").value);
      }
    }
    if (page === "veri") {
      state.sort = selected("sutun",state.sort,columns.map(c=>c[0]));
      state.asc = flag("artan",state.asc);
    }
    if (page === "pga-veri") {
      pgaSort = selected("sutun",pgaSort,pgaColumns.map(c=>c[0]));
      pgaAsc = flag("artan",pgaAsc);
    }
    if (page === "laboratuvar") laboratory.selection(selected);
    if (page === "arastirma" || page === "deprem") research.selection(selected,!!restore);
    explorer.selection(page, {selected, flag, cityId, year, restore});
    return params;
  }
  function sharedUrl() {
    const page = pgaMode && state.page === "harita" ? "pga" :
      state.page === "arastirma" && $("#deprem").getBoundingClientRect().top < innerHeight/2 ? "deprem" : state.page;
    const base = location.protocol === "file:" ? "https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/" :
      location.origin + location.pathname;
    return base + "#" + page + "?" + viewParams(page);
  }
  const bindFigures = createFigures({ ...shared, scales, title });
  $("#shareView").onclick = () => {
    openDialog("Paylaş ve sun", $("#sharing").innerHTML);
    const url = $("#viewAddress");
    url.value = sharedUrl();
    bindFigures();
    url.onfocus = () => url.select();
    $("#copyView").onclick = async () => {
      try {
        await navigator.clipboard.writeText(url.value);
        $("#shareFeedback").textContent = "Bağlantı kopyalandı.";
      } catch {
        url.focus();
        url.select();
        $("#shareFeedback").textContent = "Bağlantıyı seçtik. Kopyalama komutunu kullanabilirsin.";
      }
    };
    $("#present").onclick = () => {
      modal.close();
      document.body.classList.add("presenting");
      $("#exitPresentation").focus({preventScroll:true});
      if (document.fullscreenEnabled && !document.fullscreenElement)
        document.documentElement.requestFullscreen().catch(() => {});
    };
  };
  function leavePresentation() {
    if (!document.body.classList.contains("presenting")) return;
    document.body.classList.remove("presenting");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    $("#shareView").focus({preventScroll:true});
  }
  $("#exitPresentation").onclick = leavePresentation;
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) leavePresentation();
  });

  function route() {
    const [raw, query] = location.hash.slice(1).split("?",2);
    const nextPga = pgaPages.includes(raw);
    const params = query ? new URLSearchParams(query) : null;
    const hash = raw === "pga" ? "harita" : raw;
    if (pgaMode && state.page === "harita") pgaView = state.smooth ? "smooth" : state.grid ? "grid" : "mean";
    if (state.focus || state.smooth || state.grid) terrain.clear();
    if (nextPga !== pgaMode) {
      if (nextPga) {
        migrationCity=state.city; migrationMetric=state.metric;
        state.city=pgaCity; state.metric="pga";
      } else {
        pgaCity=state.city; state.city=migrationCity; state.metric=migrationMetric;
      }
      pgaMode=nextPga;
    }
    const pages=all("#tabs a").map(a=>a.hash.slice(1));
    const labPage=hash==="laboratuvar", article=!nextPga&&!pages.includes(hash)&&!labPage;
    state.page=article?"arastirma":hash;
    all("main>section").forEach(s=>s.hidden=!(s.id===state.page||(article&&s.id==="deprem")));
    $("#tabs").hidden=article||labPage||nextPga;
    $("#pgaTabs").hidden=!nextPga;
    all("nav a").forEach(a=>{
      const key=a.closest("#mainNav")?(nextPga?"pga":article?"arastirma":labPage?"laboratuvar":"harita"):nextPga?raw:state.page;
      if(a.hash==="#"+key)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
    });
    explorer.stopRace();
    if (params) viewParams(raw, params);
    if(!nextPga) { explorer.render(state.page); views.render(state.page); }
    if($("#atlas").classList.contains("expanded"))expand();
    stop();tip.hidden=true;
    $("#filterYear").value=state.year;
    if(state.page==="harita"){
      resizeMap(true);
      if(nextPga && pgaView !== "mean") terrain.change(pgaView); else renderMap();
      if (nextPga && params?.get("odak") === "1") terrain.restoreFocus(params.get("ilce"), state.labels);
    }
    if(state.page==="veri")renderTable();
    if(state.page==="pga-siralama")pgaRanking();
    if(state.page==="pga-veri")pgaTable();
    if(labPage)laboratory.render();
    if(article){research.drawStory();renderAnalysis();}
    if(hash==="deprem")$("#deprem").scrollIntoView();else window.scrollTo(0,0);
  }
  window.addEventListener("hashchange", route);
  // A click on the current tab must also return to the top of the page.
  all("nav a, .brand").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (a.hash === location.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        window.scrollTo(0, 0);
      }
    }),
  );
  window.addEventListener(
    "scroll",
    () => {
      tip.hidden = true;
    },
    { passive: true },
  );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
      explorer.stopRace();
    }
  });
  new ResizeObserver(resizeMap).observe(photo);
  new ResizeObserver(drawCity).observe($("#cityChart"));
  new ResizeObserver(() => {
    if (state.page === "arastirma") drawGroups();
  }).observe($("#groupChart"));
  document.fonts.ready.then(drawLabels);
  route();
})();

