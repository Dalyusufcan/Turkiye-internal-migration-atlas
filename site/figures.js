"use strict";

// All artwork and data come from the open atlas. No renderer or web font request.
function createFigures({ $, all, years, state, title, scales, fmt, signed, findCity }) {
  const ns = "http://www.w3.org/2000/svg";
  function node(tag, attrs, parent, text) {
    const item = document.createElementNS(ns, tag);
    for (const [key,v] of Object.entries(attrs)) item.setAttribute(key,v);
    if (text !== undefined) item.textContent = text;
    if (parent) parent.append(item);
    return item;
  }
  const paintProps = ["fill","fill-opacity","fill-rule","stroke","stroke-opacity","stroke-width",
    "stroke-dasharray","stroke-linejoin","stroke-linecap","paint-order","opacity","visibility",
    "clip-path","vector-effect","stop-color","stop-opacity","shape-rendering"];
  const textProps = ["font-size","font-weight","text-anchor","dominant-baseline","letter-spacing","font-style"];
  function copyArtwork(source, definition = false) {
    const clone = source.cloneNode(false);
    const css = getComputedStyle(source);
    clone.removeAttribute("style");
    clone.removeAttribute("tabindex");
    clone.removeAttribute("aria-labelledby");
    clone.removeAttribute("aria-describedby");
    // Keep local URL references to defs even when the browser expands them to absolute URLs.
    const props = source.localName === "text" || source.localName === "tspan" ? paintProps.concat(textProps) : paintProps;
    for (const prop of props) {
      const v = css.getPropertyValue(prop).replace(/url\([^)]*#([\w.-]+)["']?\)/g, "url(#$1)");
      if (v && (clone.hasAttribute(prop) || !["none","1","auto","normal","visible"].includes(v) ||
          ["fill","stroke","opacity","stroke-width","fill-opacity","stroke-opacity"].includes(prop))) clone.setAttribute(prop,v);
    }
    definition ||= source.localName === "defs";
    for (const child of source.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) clone.append(child.cloneNode());
      else if (child.nodeType === Node.ELEMENT_NODE && (definition || child.localName === "defs" || getComputedStyle(child).display !== "none"))
        clone.append(copyArtwork(child, definition));
    }
    return clone;
  }
  const color = name => getComputedStyle(document.documentElement).getPropertyValue("--"+name).trim();
  const label = id => $(id).selectedOptions[0]?.textContent || "";
  const txt = id => $(id)?.textContent.trim();
  const text = (svg,x,y,value,size,attrs={}) => node("text",{x,y,"font-size":size,fill:color("ink"),...attrs},svg,value);
  function heatmap() {
    const rows = all("#heat tbody tr");
    const svg = node("svg",{viewBox:`0 0 1150 ${(rows.length+1)*30}`});
    years.forEach((y,i)=>text(svg,246+i*120,22,y,17,{"text-anchor":"middle"}));
    rows.forEach((row,j)=>{
      const y = (j+1)*30;
      text(svg,4,y+21,row.cells[0].textContent,17);
      row.querySelectorAll("[data-v]").forEach((b,i)=>{
        node("rect",{x:187+i*120,y,width:118,height:28,fill:b.style.backgroundColor},svg);
        text(svg,246+i*120,y+21,b.textContent,16,{fill:b.style.color,"text-anchor":"middle"});
      });
    });
    return svg;
  }
  function bars(pga) {
    const rows = all(pga ? "#pgaRankRows button" : "#race button:not(:disabled)").map(b=>{
      const p = pga ? findCity(b.dataset.id) : d3.select(b).datum().p;
      return {p,n:pga ? p.pga : p.years[years.indexOf(+txt("#raceYear"))][$("#raceMetric").value]};
    });
    const svg = node("svg",{viewBox:`0 0 1150 ${rows.length*35}`});
    const x = d3.scaleLinear(pga ? [0,.8] : [Math.min(0,...rows.map(r=>r.n)), Math.max(0,...rows.map(r=>r.n))],[255,1010]);
    rows.forEach(({p,n},i)=>{
      const y=i*35+23;
      text(svg,1,y,(i+1)+". "+p.name,18);
      node("rect",{x:Math.min(x(0),x(n)),y:y-13,width:Math.abs(x(n)-x(0)),height:10,rx:3,
        fill:pga ? scales.pga(n) : color(n<0 || $("#raceMetric").value==="outRate"?"coral":"teal")},svg);
      text(svg,1140,y,pga?fmt(n,3)+" g":fmt(n,2)+"‰",18,{"text-anchor":"end"});
    });
    node("path",{d:"M"+x(0)+" 0v"+rows.length*35,stroke:color("muted")},svg);
    return svg;
  }

  function options() {
    const list = [];
    function add(selector,heading,caption="",scale=null,generate=null) {
      const el = $(selector);
      if (el && el.getBoundingClientRect().width && (generate || el.viewBox.baseVal.width))
        list.push({el,heading,caption,scale,generate});
    }
    const m = state.metric, city = state.city.name, year = years[state.year];
    const pairKey = "Turuncu · " + label("#leftCity") + "     Mavi · " + label("#rightCity");
    const groupKey = "Turuncu · Deprem bölgesi     Mavi · Diğer iller";
    switch (state.page) {
      case "harita": {
        const layer = state.focus ? label("#district") : state.grid ? "Model ızgarası" : state.smooth ? "Sürekli yüzey" : "İl ortalaması";
        add("#turkiye",m==="pga" ? "Deprem tehlikesi · "+city : title[m]+" · "+year,
          m==="pga" ? layer+" · Referans kaya · 475 yıl" : "Seçili il · "+city,m);
        add("#cityChart svg",city+" · Yıllık göç (kişi)","Mavi · Alınan     Turuncu · Verilen");
        add("#pgaBars",city+" · PGA dağılımı","Model noktaları · 0 ile 0,8 g arası");
        break;
      }
      case "arastirma":
        add(".locator svg","Yüksek PGA grubu",txt("#highHazardCaption"));
        add("#istanbulRateChart svg","İstanbul · "+txt("#istanbulChartTitle"),"Turuncu · İstanbul     Mavi · Diğer 80 il");
        add("#outMap","Verilen göç hızındaki artış · 2023","2018–2022 ortalamasına göre fark · binde puan");
        add("#inMap","Alınan göç hızındaki artış · 2024–2025","2018–2022 ortalamasına göre fark · binde puan");
        add("#storyChart svg","Verilen göç hızının seyri (‰)",groupKey);
        add("#groupChart svg",txt("#groupTitle"),groupKey);
        add("#changeMap svg",txt("#changeTitle"),"Koyu sınırlar · Deprem bölgesindeki 11 il","change");
        add("#boxplot svg","İllerin dağılımı · "+txt(".analysisLabel"),groupKey);
        add("#scatter svg","PGA ve göç · "+txt(".analysisLabel"),groupKey);
        break;
      case "akis":
        add("#flowMap",txt("#flowHeading"),"Mavi · Gelen     Turuncu · Giden     Çizgi kalınlığı · Kişi sayısı");
        add("#routeChart svg",label("#flowCity")+" ↔ "+label("#otherCity")+" · Kişi",
          "Turuncu · "+label("#flowCity")+" çıkışlı     Mavi · "+label("#otherCity")+" çıkışlı");
        break;
      case "yonler":
        add("#bandChart","PGA akışları · "+txt("#bandHeading"),"Yıllık kişi sayısı · Şerit rengi çıkış grubunu gösterir");
        break;
      case "fark": add("#diffMap",txt("#diffHeading"),"İkinci dönem eksi ilk dönem · binde puan","change"); break;
      case "profil":
        add("#profileChart svg",city+" · "+label("#profileRate")+" (‰)","Turuncu · "+city+"     Mavi · Diğer 80 ilin ortalaması");
        break;
      case "karsilastir":
        for (const side of ["left","right"]) add("#"+side+"Map",label("#compareMetric")+" · "+label("#"+side+"Year"),pairKey,$("#compareMetric").value);
        add("#compareChart svg",txt("#compareTitle"),pairKey);
        break;
      case "matris":
        if ($("#heat [data-v]")) add("#heat","Isı haritası · "+label("#heatMetric")+" (‰)","2018–2025",$("#heatMetric").value,heatmap);
        break;
      case "siralama": add("#race",txt("#raceTitle")+" · "+txt("#raceYear"),label("#raceOrder"),null,()=>bars(false)); break;
      case "pga-siralama": add("#pgaRankRows","İllerin PGA sıralaması","İl ortalamaları · 0–0,8 g · Referans kaya · 475 yıl",null,()=>bars(true)); break;
      case "laboratuvar":
        add("#labTrends svg",label("#labMetric")+" hızı (‰) · "+label("#labSample"),groupKey+" · "+label("#labWeight"));
        add("#recoveryChart svg",txt("#recoveryTitle"),"Referans · "+label("#labBaseline"));
        add("#anomalyMap","Standart sapma · "+label("#labMetric")+" · "+label("#labPeriod"),
          "Referans · "+label("#labBaseline")+"     Mavi ≤ −3      Beyaz 0      Kırmızı ≥ +3");
        break;
    }
    return list;
  }

  function compose({el,heading,caption,scale,generate}) {
    const chart = generate ? generate() : copyArtwork(el);
    const box = chart.viewBox.baseVal, width = 1400, inner = width - 96;
    const h = Math.round(inner * box.height / box.width);
    const height = h + (scale ? 258 : 194);
    const svg = node("svg",{width,height,viewBox:`0 0 ${width} ${height}`,"font-family":"Arial, sans-serif"});
    node("title",{},svg,heading);
    node("rect",{width,height,fill:color("surface")},svg);
    text(svg,48,48,heading,Math.min(32,Math.floor(2030/heading.length)),{"font-weight":700});
    text(svg,48,84,caption,20,{fill:color("muted")});
    if (el.id === "turkiye" && !$("#surface").hidden) {
      // The interpolated PGA is a raster. Preserve the exact pixels under the vector overlay.
      node("image",{href:$("#surface").toDataURL(),x:48,y:105,width:inner,height:h,preserveAspectRatio:"none"},svg);
    }
    for (const [k,v] of Object.entries({x:48,y:105,width:inner,height:h})) chart.setAttribute(k,v);
    svg.append(chart);
    if (scale) {
      const values = {pga:[0,.2,.4,.6,.8],change:[-25,-12.5,0,12.5,25],netRate:[-20,-10,0,10,20],
        inRate:[15,35,55,75,95],outRate:[15,35,55,75,95]}[scale];
      const grad = node("linearGradient",{id:"figureKey"},node("defs",{},svg));
      for(let i=0;i<=40;i++) node("stop",{offset:i/40,"stop-color":scales[scale](values[0]+(values[4]-values[0])*i/40)},grad);
      node("rect",{x:470,y:h+126,width:460,height:14,fill:"url(#figureKey)"},svg);
      values.forEach((v,i)=>text(svg,470+i*115,h+164,(scale==="pga"?"":i===0?"≤ ":i===4?"≥ ":"")+fmt(v,Number.isInteger(v)?0:1),18,{"text-anchor":"middle"}));
      text(svg,960,h+141,scale==="pga"?"g":scale==="change"?"binde puan":"‰",19);
    }
    node("path",{d:`M48 ${height-58}H1352`,stroke:color("line")},svg);
    text(svg,48,height-24,"Türkiye İç Göç Atlası  ·  TÜİK 2018–2025  ·  ESHM20, Danciu vd. (2021) © ETH Zurich 2020, CC BY 4.0  ·  Yerleşim örtüsü DLR WSF 2019",16,{fill:color("muted")});
    return {xml:new XMLSerializer().serializeToString(svg),width,height};
  }
  async function save(figure, format) {
    const {xml,width,height} = compose(figure);
    let file = new Blob([xml],{type:"image/svg+xml;charset=utf-8"});
    if (format === "png") {
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
      await img.decode();
      const canvas = document.createElement("canvas");
      const scale = Math.min(2, 6000/height);
      canvas.width = Math.round(width*scale);
      canvas.height = Math.round(height*scale);
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      file = await new Promise(resolve => canvas.toBlob(resolve,"image/png"));
      if (!file) throw new Error("PNG oluşturulamadı");
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = "atlas-" + (figure.el.id || figure.el.parentNode.id || state.page) + "." + format;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  return function bind() {
    const items = options();
    $("#figureTools").hidden = !items.length;
    const select = $("#figureChoice");
    items.forEach(({heading},i)=>select.add(new Option(heading,i)));
    all("[data-image]").forEach(button => button.onclick = async () => {
      const feedback = $("#shareFeedback");
      feedback.textContent = "Görsel hazırlanıyor…";
      try {
        await save(items[+select.value],button.dataset.image);
        feedback.textContent = "Görsel hazır. İndirme başlatıldı.";
      } catch (error) {
        console.error(error);
        feedback.textContent = "Görsel oluşturulamadı. Diğer biçimi deneyebilirsin.";
      }
    });
  };
}
