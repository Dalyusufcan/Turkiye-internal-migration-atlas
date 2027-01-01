"use strict";

// The atlas uses ellipsoidal Lambert azimuthal equal-area, centred on 35° E, 39° N.
// Keep the regular grid in lon/lat space: the stored SVG is already projected.
function createPgaField({ origin, x0, y0, nx, ny, values }) {
  const [left, top, scale] = origin;
  const deg = Math.PI / 180,
    e2 = 0.0066943799901413165,
    e = Math.sqrt(e2),
    a = 6378137;
  const q = (s) => (1 - e2) * (s / (1 - e2 * s * s) + Math.atanh(e * s) / e);
  const pole = q(1),
    r = a * Math.sqrt(pole / 2),
    s0 = Math.sin(39 * deg),
    b0 = q(s0) / pole,
    c0 = Math.sqrt(1 - b0 * b0);
  const D = (a * Math.cos(39 * deg)) / (r * c0 * Math.sqrt(1 - e2 * s0 * s0));
  function project(lon, lat) {
    const b = q(Math.sin(lat * deg)) / pole,
      c = Math.sqrt(1 - b * b),
      d = (lon - 35) * deg;
    const f = r * Math.sqrt(2 / (1 + b * b0 + c * c0 * Math.cos(d)));
    return [
      60 + (D * f * c * Math.sin(d) - left) * scale,
      158 + (top - (f / D) * (c0 * b - b0 * c * Math.cos(d))) * scale,
    ];
  }
  function unproject(x, y) {
    const X = ((x - 60) / scale + left) / D,
      Y = (top - (y - 158) / scale) * D;
    const d2 = (X * X + Y * Y) / (r * r);
    if (d2 >= 4) return [NaN, NaN];
    const u = 1 - d2 / 2,
      v = Math.sqrt(1 - d2 / 4) / r;
    const lon = 35 + Math.atan2(X * v, c0 * u - b0 * Y * v) / deg;
    const b = b0 * u + c0 * Y * v,
      target = b * pole;
    let s = b;
    for (let i = 0; i < 3; i++) s += ((target - q(s)) * (1 - e2 * s * s) ** 2) / (2 * (1 - e2));
    return [lon, Math.asin(s) / deg];
  }
  const z = Float64Array.from(values, (v) => (v == null ? NaN : v));
  function node(key) {
    if (key < 0 || key >= z.length || !Number.isFinite(z[key])) return null;
    const lon = x0 + (key % nx) / 10,
      lat = y0 + Math.floor(key / nx) / 10;
    return { lon, lat, value: z[key], kind: "node", key };
  }
  const round = (v) => (Math.abs(v - Math.round(v)) < 1e-8 ? Math.round(v) : v);
  function at(u, v) {
    if (!(u >= 0 && u <= nx - 1 && v >= 0 && v <= ny - 1)) return NaN;
    const i = Math.floor(u),
      j = Math.floor(v),
      m = i + j * nx,
      fx = u - i,
      fy = v - j;
    const south = fx === 0 ? z[m] : (1 - fx) * z[m] + fx * z[m + 1];
    if (fy === 0) return south;
    const north = fx === 0 ? z[m + nx] : (1 - fx) * z[m + nx] + fx * z[m + nx + 1];
    return south * (1 - fy) + north * fy;
  }
  function sample(lon, lat, raw = false) {
    const u = round((lon - x0) * 10),
      v = round((lat - y0) * 10);
    if (raw || (Number.isInteger(u) && Number.isInteger(v))) {
      const col = Math.round(u),
        row = Math.round(v);
      if (col >= 0 && col < nx && row >= 0 && row < ny) {
        const result = node(col + nx * row);
        if (result) return result;
      }
    }
    const value = raw ? NaN : at(u, v);
    return { lon, lat, value, kind: Number.isFinite(value) ? "estimate" : "missing" };
  }
  return { sample, project, unproject, node, at };
}

function createDetailMap({
  $,
  state,
  provinces,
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
  fmt,
  scales,
  getView,
  renderMap,
  choose,
  hideTip,
  showTip,
  measure,
}) {
  const field = createPgaField(detail);
  const canvas = $("#surface"),
    context = canvas.getContext("2d"),
    buffer = document.createElement("canvas");
  const source = buffer.getContext("2d");
  const palette = Array.from({ length: 8001 }, (_, i) => d3.rgb(scales.pga(i / 10000)));
  const country = new Path2D(provinces.map((p) => p.path).join(""));
  const group = geo.append("g").attr("class", "detail-layers");
  const defs = svg.append("defs");
  const hatch = defs
    .append("pattern")
    .attr("id", "urbanHatch")
    .attr("patternUnits", "userSpaceOnUse")
    .attr("height", 6)
    .attr("width", 6);
  hatch
    .append("path")
    .attr("d", "M-1 1L1 -1M0 6L6 0M5 7L7 5")
    .attr("stroke", "#334650")
    .attr("stroke-width", 1.65);
  const urban = group
    .append("path")
    .attr("class", "urban")
    .attr("fill", "url(#urbanHatch)")
    .attr("fill-rule", "evenodd");
  const lines = group.append("g").attr("class", "districts");
  const rim = group.append("path").attr("class", "rim");
  const marks = svg.insert("g", ".label-layer").attr("class", "sampling-grid");
  const cursor = svg.append("g").attr("class", "map-cursor");
  const points = detail.values.flatMap((value, k) => {
    if (value == null) return [];
    const item = field.node(k);
    const [x, y] = field.project(item.lon, item.lat);
    return [{ ...item, x, y }];
  });
  let loaded = null,
    districts = [],
    outline,
    nodes = [],
    selected = null,
    point = null,
    armed = false;
  let lastDoubleTap = -Infinity,
    fit = 1,
    previousMode = "mean",
    previousLabels = true,
    lastTap,
    waiting = 0,
    busy = false;
  const pga = () => state.metric === "pga";
  const high = () => pga() && (state.smooth || state.focus);
  const mode = () => (state.grid ? "grid" : state.smooth ? "smooth" : "mean");
  const meta = () => detail.byCode[state.city.id];
  const enabled = () => pga() && state.page === "harita";
  const inside = (path, x, y) => context.isPointInPath(path, x, y, "evenodd");
  const coordinate = (lon, lat) => fmt(lat, 5) + "° K · " + fmt(lon, 5) + "° D";
  const heading = (reading) =>
    reading.kind === "node" ? "Model noktası" : reading.kind === "estimate" ? "Enterpolasyon" : "Veri yok";
  function elevation(reading) {
    return Number.isFinite(reading.value) ? fmt(reading.value, 4) + " g" : "Yeterli komşu yok";
  }
  function switchMode(next) {
    state.grid = next === "grid";
    state.smooth = next === "smooth";
    point = null;
  }
  function buildLayers() {
    const d = meta();
    loaded = state.city;
    outline = new Path2D(d.outline);
    nodes = points.filter((p) => inside(outline, p.x, p.y));
    districts = d.districts.map(([name, x, y, size, path]) => ({
      name,
      x,
      y,
      size,
      path,
      shape: new Path2D(path),
    }));
    lines
      .attr("display", null)
      .selectAll("path")
      .data(districts)
      .join("path")
      .attr("d", (d) => d.path)
      .attr("fill-rule", "evenodd")
      .each(function (d) {
        d.box = this.getBBox();
      });
    rim.attr("d", d.outline);
    urban.attr("d", d.urban);
    const options = districts
      .map((d, i) => ({ i, name: d.name }))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
    $("#district").replaceChildren(
      new Option("Tüm ilçeler · " + districts.length, ""),
      ...options.map((d) => new Option(d.name, d.i)),
    );
    selected = null;
  }

  function showDetails() {
    const active = pga(),
      local = active && state.focus;
    $("#atlas").classList.toggle("hazard-view", active);
    $("#atlas").classList.toggle("local", local);
    $("#atlas").classList.toggle("continuous", high());
    $("#harita").classList.toggle("pga-active", active);
    $("#focusTools").hidden = !active;
    $("#pointCard").hidden = $("#distribution").hidden = !active;
    $("#pgaFoot").hidden = !active;
    $("#layers").hidden = $("#district").hidden = !local;
    $(".mini").hidden = active;
    $("#focusProvince").innerHTML = local
      ? icons("back") + "Türkiye"
      : icons("expand") + state.city.name + " · İl görünümü";
    $("#focusProvince").title = local ? "Türkiye haritasına dön" : "İlçeleri ve sürekli PGA yüzeyini göster";
    $("#labelCaption").textContent = local
      ? "İlçe adları"
      : active && mode() === "mean"
        ? "PGA değerleri"
        : "İl adları";
    $("#labels").disabled = local && !$("#showDistricts").checked;
    $("#smoothMap").setAttribute("aria-pressed", active && state.smooth);
    $("#turkiye").setAttribute(
      "aria-label",
      local
        ? state.city.name + " ilçeleri ve PGA"
        : active
          ? "Türkiye deprem tehlikesi, PGA"
          : "Türkiye illeri",
    );
    if (!active) armed = false;
    $("#harita").setAttribute("aria-label", active ? "PGA deprem tehlikesi haritası" : "Göç haritası");
    group.attr("display", local ? null : "none");
    if (local && loaded !== state.city) buildLayers();
    highlight.attr("display", local ? "none" : null);
    lands
      .attr("d", (p) => (local ? detail.byCode[p.id].outline : p.path))
      .attr("fill-rule", "evenodd")
      .classed("neighbor", (p) => local && p !== state.city);
    canvas.hidden = !high();
    if (!high()) {
      cursor.selectAll("*").remove();
      marks.selectAll("*").remove();
    }
    if (active) {
      distribution();
      showReading();
    }
  }
  // Sample every pixel in model space. Linearize only the inverse projection along short scanline segments.
  function raster({ width: w, height: h, ox, oy, f }, fine) {
    if (!high() || !w || !h) return;
    const res = fine
      ? Math.min(2, devicePixelRatio, Math.sqrt(2100000 / (w * h)))
      : Math.min(0.8, Math.sqrt(240000 / (w * h)));
    const W = Math.max(1, Math.round(w * res)),
      H = Math.max(1, Math.round(h * res));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = buffer.width = W;
      canvas.height = buffer.height = H;
    }
    const image = source.createImageData(W, H),
      data = image.data;
    const raw = state.grid,
      step = Math.max(2, Math.min(40, Math.round(f * res * 24)));
    const { x0, y0, nx, ny, values } = detail;
    for (let j = 0; j < H; j++) {
      const y = (((j + 0.5) * h) / H - oy) / f;
      if (y < 145 || y > 756) continue;
      let start = field.unproject(((0.5 * w) / W - ox) / f, y);
      for (let i = 0; i < W; i += step) {
        const end = field.unproject((((i + step + 0.5) * w) / W - ox) / f, y);
        const du = ((end[0] - start[0]) * 10) / step,
          dv = ((end[1] - start[1]) * 10) / step;
        let u = (start[0] - x0) * 10,
          v = (start[1] - y0) * 10;
        for (let k = i; k < Math.min(i + step, W); k++, u += du, v += dv) {
          let z;
          if (raw) {
            const a = Math.round(u),
              b = Math.round(v);
            z = a >= 0 && a < nx && b >= 0 && b < ny ? values[a + b * nx] : null;
          } else z = field.at(u, v);
          const color = Number.isFinite(z) ? palette[Math.round(z * 10000)] : null;
          const offset = (j * W + k) * 4;
          data[offset] = color ? color.r : 208;
          data[offset + 1] = color ? color.g : 212;
          data[offset + 2] = color ? color.b : 217;
          data[offset + 3] = 255;
        }
        start = end;
      }
    }
    source.putImageData(image, 0, 0);
    context.clearRect(0, 0, W, H);
    context.save();
    context.setTransform((f * W) / w, 0, 0, (f * H) / h, (ox * W) / w, (oy * H) / h);
    context.clip(state.focus ? outline : country, "evenodd");
    context.resetTransform();
    context.drawImage(buffer, 0, 0);
    context.restore();
  }
  function overlaps(a, b) {
    return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  }
  function drawCursor(used = []) {
    const { ox, oy, f, width: w, height: h } = getView();
    cursor.selectAll("*").remove();
    if (point) {
      const xx = ox + f * point.x,
        yy = oy + f * point.y;
      const label = point.kind === "node" ? "Model" : point.kind === "estimate" ? "Ara değer" : "";
      const caption = (label ? label + " · " : "") + elevation(point);
      const bw = measure(caption, 12, 680) + 22;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) {
        const bx = Math.max(5, Math.min(w - bw - 5, xx - bw / 2));
        let by = yy < 98 ? yy + 13 : yy - 43;
        if (yy > h - 99 && bx < w * 0.65) by = Math.min(by, h - 115);
        cursor.append("circle").attr("cx", xx).attr("cy", yy).attr("r", 5);
        cursor.append("rect").attr("x", bx).attr("y", by).attr("width", bw).attr("height", 29).attr("rx", 6);
        cursor
          .append("text")
          .attr("x", bx + bw / 2)
          .attr("y", by + 19)
          .attr("text-anchor", "middle")
          .text(caption);
        used.push([bx - 3, by - 4, bx + bw + 3, by + 35], [xx - 8, yy - 8, xx + 8, yy + 8]);
      }
    }
  }
  function drawText({ width: w, height: h, ox, oy, f }) {
    const local = state.focus,
      show = local && $("#showDistricts").checked;
    const hasNodes = local && $("#showNodes").checked;
    hatch.attr("patternTransform", "scale(" + 1 / f + ")");
    urban.attr("display", $("#showUrban").checked ? null : "none");
    lines.attr("display", show ? null : "none");
    lines.selectAll("path").classed("active", (d) => d === selected);
    const used = [
      [0, 0, Math.min(w, local ? 274 : 217), 51],
      [w - 63, 0, w, 83],
      [0, h - 77, w < 681 ? 177 : 289, h],
      [w - 70, h - 140, w, h],
    ];
    const fs = w < 480 ? 10.5 : 12;
    const items = [];
    drawCursor(used);
    if (state.labels && (!local || show)) {
      const priority = local ? selected : state.city;
      const list = local ? districts : labelOrder;
      for (const d of priority ? [priority, ...list.filter((x) => x !== priority)] : list) {
        const [mx, my] = d.anchor || [d.x, d.y];
        const x = ox + f * mx,
          y = oy + f * my;
        if (local && d !== selected && d.size * f < 6) continue;
        const half = measure(d.name, fs, 620) / 2 + 4,
          box = [x - half, y - 9, x + half, y + 9];
        if (x - half < 2 || y < 10 || x + half > w - 2 || y + 10 > h || used.some((a) => overlaps(a, box)))
          continue;
        if (!local && items.length >= (w < 480 ? 10 : 32)) break;
        used.push(box);
        items.push({ x, y, name: d.name });
      }
    }
    labels.selectAll("line").remove();
    labels
      .selectAll("text")
      .data(items)
      .join("text")
      .attr("x", (d) => d.x)
      .attr("y", (d) => d.y + fs * 0.33)
      .attr("font-size", fs)
      .attr("fill", "#1b2c3a")
      .attr("stroke", "#ffffffeb")
      .attr("stroke-width", 3.1)
      .attr("text-anchor", "middle")
      .attr("paint-order", "stroke")
      .attr("font-weight", 610)
      .text((d) => d.name);
    marks
      .selectAll("circle")
      .data(hasNodes ? nodes : [])
      .join("circle")
      .attr("cx", (d) => ox + f * d.x)
      .attr("cy", (d) => oy + f * d.y)
      .attr("r", Math.max(1.5, Math.min(4.2, f * 0.78)));
  }
  function paint(fine = true) {
    if (!high()) return;
    const view = getView();
    if (!view.width || !view.height) return;
    pin.selectAll("*").remove();
    seas.selectAll("*").remove();
    raster(view, fine);
    drawText(view);
  }
  function distribution() {
    const chart = d3.select("#pgaBars");
    const { bins } = meta(),
      peak = Math.max(...bins),
      peakIndex = bins.indexOf(peak);
    const info = $("#binValue");
    const description = (i) => fmt(i * 0.02, 2) + "–" + fmt((i + 1) * 0.02, 2) + " g · " + bins[i] + " nokta";
    const reset = () => {
      info.textContent = description(peakIndex);
    };
    reset();
    chart.selectAll("*").remove();
    chart.attr(
      "aria-label",
      state.city.name + " ilindeki model noktaları. En sık aralık " + description(peakIndex),
    );
    chart.append("path").attr("d", "M0 62H300").attr("stroke", "var(--line)");
    chart
      .selectAll(".bin")
      .data(bins)
      .join("rect")
      .attr("class", "bin")
      .attr("x", (_, i) => i * 7.5 + 0.65)
      .attr("y", (n) => 62 - (n / peak) * 52)
      .attr("width", 6.2)
      .attr("height", (n) => (n / peak) * 52)
      .attr("rx", 1.3)
      .attr("fill", (_, i) => scales.pga((i + 0.5) / 50))
      .attr("stroke", "var(--red)")
      .attr("stroke-opacity", 0.38);
    chart
      .append("path")
      .attr("d", "M" + state.city.pga * 375 + " 3v59")
      .attr("stroke", "var(--ink)")
      .attr("stroke-dasharray", "3 2");
    chart
      .append("path")
      .attr("class", "indicator")
      .attr("d", "M-4 0H4L0 6ZM0 6v56")
      .attr("fill", "var(--ink)")
      .attr("stroke", "var(--ink)")
      .attr("display", "none");
    chart
      .selectAll(".hit")
      .data(bins)
      .join("rect")
      .attr("class", "hit")
      .attr("fill", "transparent")
      .attr("height", 63)
      .attr("x", (_, i) => i * 7.5)
      .attr("width", 7.5)
      .each(function (_, i) {
        d3.select(this).on("pointerenter pointerdown", () => {
          info.textContent = description(i);
        });
      });
    chart.on("pointerleave", reset);
  }
  function showReading() {
    if (!pga()) return;
    const local = state.focus;
    $("#clearPoint").hidden = !point;
    const content = $("#spotInfo");
    const marker = d3.select("#pgaBars .indicator");
    if (point && Number.isFinite(point.value))
      marker.attr("display", null).attr("transform", "translate(" + point.value * 375 + ",0)");
    else marker.attr("display", "none");
    $("#spotTitle").textContent = point ? point.name : "Nokta inceleme";
    if (point) {
      const p = point;
      content.innerHTML = `<div class="spot-size">${elevation(p)} <span>${heading(p)}</span></div>
      <div class="coords">${coordinate(p.lon, p.lat)}</div><p>${p.kind === "node" ? "Özgün ESHM20 noktasının konumu ve değeri." : p.kind === "estimate" ? "Komşu ESHM20 noktalarından hesaplandı." : "Konum, modelin desteklediği alanın kenarında."}</p>`;
      $("#gridValue").textContent = state.grid
        ? "Seçilen hücre · " + elevation(point)
        : "İl içindeki noktaların basit ortalaması";
    } else {
      const hint = local
        ? "Bir konuma dokunarak koordinatını ve PGA değerini gör. Özgün değerleri seçmek için model noktalarını aç."
        : mode() === "mean"
          ? "Bir il seçip tekerleği ileri çevir veya seçtiğin ile çift dokun. İlçe sınırları ve yerleşim dokusu açılır."
          : "Haritada bir konum seç. İlçeleri görmek için seçili ile yakınlaş.";
      content.innerHTML = `<p>${hint}</p>`;
      $("#gridValue").textContent = "İl içindeki noktaların basit ortalaması";
    }
  }
  function read(x, y, city, actual, forceNode) {
    if (state.focus && !inside(outline, x, y)) return null;

    let result = actual;
    if (!result && state.focus && $("#showNodes").checked) {
      const tolerance = (forceNode ? 8 : 4.5) / getView().f;
      let nearest = tolerance;
      for (const n of nodes) {
        const diff = Math.hypot(x - n.x, y - n.y);
        if (diff < nearest) {
          nearest = diff;
          result = n;
        }
      }
    }
    if (!result) result = field.sample(...field.unproject(x, y), state.grid);
    const [mx, my] = result.kind === "node" ? field.project(result.lon, result.lat) : [x, y];
    const d = state.focus ? districts.find((d) => inside(d.shape, mx, my)) : null;
    return { ...result, x: mx, y: my, name: city.name + (d ? " · " + d.name : "") };
  }
  function selectPoint(event, p, key) {
    if (!pga() || event.defaultPrevented || busy || performance.now() - lastDoubleTap < 340) return;
    if (state.focus && p !== state.city) return;
    const [x, y] = d3.pointer(event, geo.node());
    const result = read(x, y, p, key != null ? field.node(key) : null, event.pointerType === "touch");
    if (!state.focus) choose(p);
    point = result;
    showReading();
    hideTip();
    if (high()) drawText(getView());
    else drawCursor();
  }
  function preview(event, p) {
    if (!high() || event.buttons || event.pointerType === "touch" || (state.focus && p !== state.city))
      return;
    const [x, y] = d3.pointer(event, geo.node());
    const hit = read(x, y, p);
    if (hit) showTip(event, hit.name + " · " + elevation(hit));
    else hideTip();
  }

  // Fit in viewport pixels. Reserve space for controls rather than scaling around the cursor.
  function frame(bounds, local = true) {
    const { width: w, height: h, dx, dy, scale } = getView();
    const pad = w < 520 ? 15 : 40,
      top = local ? 54 : 25,
      bottom = w < 550 ? 76 : 71;
    let k = Math.min((w - pad * 2) / (bounds.width * scale), (h - top - bottom) / (bounds.height * scale));
    k = Math.max(1, Math.min(240, k * 0.96));
    const x = dx + scale * (bounds.x + bounds.width / 2),
      y = dy + scale * (bounds.y + bounds.height / 2);
    return d3.zoomIdentity.translate(w / 2 - x * k, (h + top - bottom) / 2 - y * k).scale(k);
  }
  function animate(target, immediate = false, done = null) {
    svg.interrupt();
    hideTip();
    busy = true;
    const finish = () => {
      busy = false;
      if (done) done();
    };
    if (immediate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      svg.call(zoom.transform, target);
      finish();
    } else {
      svg
        .transition()
        .duration(460)
        .ease(d3.easeCubicInOut)
        .call(zoom.transform, target)
        .on("interrupt.map", () => {
          busy = false;
        })
        .on("end.map", finish);
    }
  }
  function fitProvince(immediate = false) {
    if (!state.focus || !$("#viewport").clientWidth) return;
    const target = frame(rim.node().getBBox());
    fit = target.k;
    zoom.scaleExtent([fit, Math.min(380, fit * 12)]);
    const b = rim.node().getBBox(),
      { dx, dy, scale, width, height } = getView();
    zoom.translateExtent([
      [dx + b.x * scale - (width * 0.3) / fit, dy + b.y * scale - (height * 0.3) / fit],
      [
        dx + (b.x + b.width) * scale + (width * 0.3) / fit,
        dy + (b.y + b.height) * scale + (height * 0.3) / fit,
      ],
    ]);
    if (selected) {
      const near = frame(selected.box);
      const k = Math.max(fit, Math.min(near.k, zoom.scaleExtent()[1]));
      const x = dx + (selected.box.x + selected.box.width / 2) * scale;
      const y = dy + (selected.box.y + selected.box.height / 2) * scale;
      animate(d3.zoomIdentity.translate(width / 2 - k * x, height / 2 - 10 - k * y).scale(k), immediate);
    } else animate(target, immediate);
  }
  function normalExtent() {
    const { width, height } = getView();
    zoom.scaleExtent([1, 7]).translateExtent([
      [0, 0],
      [width, height],
    ]);
  }
  function enter(p = state.city, immediate = false) {
    if (!enabled()) return;
    const keep = !state.focus && state.smooth ? point : null;
    if (!state.focus) {
      previousMode = mode();
      previousLabels = state.labels;
    }
    armed = true;
    state.city = p;
    state.focus = true;
    state.labels = true;
    state.cityChosen = true;
    selected = null;
    switchMode("smooth");
    renderMap();
    // İlçeler yüklenince ulusal yüzeydeki konumu yeni sınırlarla tekrar eşleştir.
    if (keep) {
      point = read(keep.x, keep.y, p, keep);
      showReading();
    }
    $("#district").value = "";
    fitProvince(immediate);
  }
  function leave(immediate = false) {
    if (!state.focus) return;
    const keep = state.smooth && previousMode === "smooth" ? point : null;
    point = null;
    selected = null;
    animate(d3.zoomIdentity, immediate, () => {
      state.focus = false;
      state.labels = previousLabels;
      switchMode(previousMode);
      if (keep && inside(country, keep.x, keep.y)) point = keep;
      normalExtent();
      renderMap();
    });
  }
  function clear() {
    svg.interrupt();
    busy = false;
    if (state.focus) state.labels = previousLabels;
    selected = point = lastTap = null;
    state.focus = false;
    armed = false;
    switchMode("mean");
    normalExtent();
    svg.call(zoom.transform, d3.zoomIdentity);
  }
  function change(next) {
    if (next === mode()) return;
    if (state.focus && next === "mean") {
      previousMode = "mean";
      leave();
      return;
    }
    switchMode(next);
    renderMap();
  }
  function step(direction, mouse = null) {
    if (state.focus && direction < 0 && getView().k <= fit * 1.005) {
      leave();
      return;
    }
    if (!state.focus && enabled() && direction > 0) {
      enter();
      return;
    }
    const factor = direction > 0 ? 1.6 : 1 / 1.6;
    const zoomed = d3.zoomTransform(svg.node());
    if (state.focus && direction < 0 && zoomed.k * factor <= fit) {
      selected = null;
      $("#district").value = "";
      fitProvince();
      return;
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      svg.interrupt().transition().duration(230).call(zoom.scaleBy, factor, mouse);
    } else svg.call(zoom.scaleBy, factor, mouse);
  }
  function chosen() {
    state.cityChosen = true;
    if (!enabled()) return;
    armed = true;
    point = null;
    if (state.focus) {
      enter();
      return;
    }
    showDetails();
  }
  svg.on(
    "wheel.focus",
    (e) => {
      if (!enabled() || e.ctrlKey || e.metaKey || !e.deltaY || Math.abs(e.deltaY) < Math.abs(e.deltaX))
        return;
      if (!state.focus && (!armed || e.deltaY > 0)) return;
      e.preventDefault();
      const now = performance.now(),
        direction = e.deltaY < 0 ? 1 : -1;
      if (busy || now < waiting) {
        waiting = now + 125;
        return;
      }
      waiting = now + 240;
      step(direction, d3.pointer(e, svg.node()));
    },
    { passive: false },
  );
  svg.on("dblclick.focus", (e) => {
    if (
      !enabled() ||
      e.defaultPrevented ||
      performance.now() - lastDoubleTap < 400 ||
      !e.target.matches(".land,.cell")
    )
      return;
    e.preventDefault();
    if (!state.focus) enter();
    else if (!busy) step(1, d3.pointer(e, svg.node()));
  });
  // Native double-tap zoom is not consistent across mobile WebViews.
  svg.on("pointerup.focus", (e) => {
    if (!enabled() || e.pointerType !== "touch" || !e.isPrimary || busy || !e.target.matches(".land,.cell"))
      return;
    const now = performance.now();
    if (lastTap && now - lastTap.t < 340 && Math.hypot(lastTap.x - e.clientX, lastTap.y - e.clientY) < 24) {
      lastTap = null;
      lastDoubleTap = now;
      if (!state.focus) enter();
      else step(1, d3.pointer(e, svg.node()));
    } else lastTap = { x: e.clientX, y: e.clientY, t: now };
  });
  $("#district").onchange = (e) => {
    selected = e.target.value === "" ? null : districts[+e.target.value];
    if (selected) $("#showDistricts").checked = true;
    point = null;
    showDetails();
    fitProvince();
  };
  $("#focusProvince").onclick = () => (state.focus ? leave() : enter());
  $("#clearPoint").onclick = () => {
    point = null;
    showReading();
    cursor.selectAll("*").remove();
  };
  for (const id of ["#showDistricts", "#showUrban", "#showNodes"]) {
    $(id).onchange = () => {
      showDetails();
      drawText(getView());
    };
  }
  $("#meanMap").onclick = () => change("mean");
  $("#gridMap").onclick = () => change("grid");
  $("#smoothMap").onclick = () => change("smooth");
  return {
    animating: () => busy,
    paint,
    showDetails,
    chosen,
    step,
    change,
    restoreFocus(district, labels) {
      enter(state.city, true);
      state.labels = labels;
      if (district !== null && districts.some((_,i) => String(i) === district)) {
        selected = districts[+district];
        $("#district").value = district;
      }
      renderMap();
      fitProvince(true);
    },
    clear,
    leave,
    fitProvince,
    selectPoint,
    preview,
    high,
    drawCursor,
  };
}
