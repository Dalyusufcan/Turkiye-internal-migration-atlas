/* Exercise the real offline package in Chromium. The test bundle stays outside dist. */
"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright-core");
const url = pathToFileURL(resolve(process.argv[2] || "dist/index.html")).href;
const pngSignature = "89504e470d0a1a0a";

async function check(browser, width, height) {
  const mobile = width < 600;
  const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    reducedMotion:"reduce",offline:true,acceptDownloads:true});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", err => { console.error(err); errors.push(err.message); });
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("request", req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  const el = selector => page.locator(selector);
  const frame = async () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  async function go(hash) {
    await page.goto(url+"#"+hash);
    const view = hash.split("?")[0];
    await el("#"+(view==="pga" ? "harita" : view)).waitFor({state:"visible"});
    await frame();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1, view+" overflows "+width+"px viewport by "+overflow+"px");
    const oversized = await el("main a.link svg").evaluateAll(icons => icons
      .filter(icon => icon.getBoundingClientRect().height > 24)
      .map(icon => icon.parentElement.textContent.trim()));
    assert.deepEqual(oversized,[],view+" link icon height");
    assert.deepEqual(errors,[],view+" browser errors: "+errors.join("\n"));
  }
  async function link() {
    await el("#shareView").click();
    const value = await el("#viewAddress").inputValue();
    assert.ok(value.startsWith("https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#"));
    await el("#closeModal").click();
    return new URL(value).hash.slice(1);
  }
  async function image(format, index=0) {
    await el("#shareView").click();
    await el("#figureChoice").selectOption(String(index));
    const [dl] = await Promise.all([page.waitForEvent("download",{timeout:20000}),
      el('[data-image="'+format+'"]').click()]);
    const data = readFileSync(await dl.path());
    assert.ok(dl.suggestedFilename().endsWith("."+format));
    if (format === "png") {
      assert.equal(data.subarray(0,8).toString("hex"),pngSignature);
      assert.ok(data.readUInt32BE(16)>=1300 && data.length>10000);
    } else {
      assert.match(data.toString(),/Türkiye İç Göç Atlası/);
      assert.doesNotMatch(data.toString(),/var\(--|file:\/\/|NaN|undefined|<script/);
    }
    await el("#closeModal").click();
    return data.toString();
  }
  // Pixel comparisons use the same browser, theme, dimensions and fonts. No cross-OS golden images.
  const snap = id => el(id).screenshot({animations:"disabled"});
  try {
    await go("arastirma");
    assert.match(await el("#outsideComparison").innerText(),/1,54/);
    await el('[data-hazard-group="top_third"]').click();
    await el('[data-hazard-period="2024_2025"]').click();
    assert.match(await el("#outsideComparison").innerText(),/23 yüksek/);
    const research = await link();
    await go("harita");
    await go(research);
    assert.match(await el("#outsideCaption").innerText(),/Üst üçte bir · 2024–2025/);
    await go("akis?il=33&yil=2023&yon=out");
    await el('#flowList [data-to="27"]').click();
    await el("#flowYear").selectOption("4");
    assert.equal(await el("#flowMap .route").count(),8);
    assert.doesNotMatch(await el("#flowMap").textContent(),/Mersin → Gaziantep/);
    assert.equal(await el("#flowList [data-to='27']").count(),0);
    assert.ok(await el("#flowMap .flow-motion path").count() >= 16);
    await el("#otherCity").selectOption("27");
    const route = await link();
    await go("profil?il=34&yil=2023");
    assert.match(await el("#profileStats").innerText(),/581.330/);
    await el("#profileCity").selectOption("44");
    await el("#profileDiff").click();
    await el("#diffMap").waitFor({state:"visible"});
    assert.equal(await el("#diffCity").inputValue(),"44");
    assert.equal(await el("#diffMap path[role=button]").count(),81);
    const before = await snap("#diffMap");
    await el("#diffPeriod").selectOption("2024_2025");
    await frame();
    const after = await snap("#diffMap");
    assert.ok(!before.equals(after) && after.length>3000,"period change must repaint the map");
    const delta = await link();
    await go(route);
    assert.equal(await el("#otherCity").inputValue(),"27");
    assert.equal(await el("#flowYear").inputValue(),"4");
    assert.equal(await el("#flowMap .route").count(),8);
    await el("#flowAll + span").click();
    assert.ok(await el("#flowMap .route").count()>=79);
    await go(delta);
    assert.equal(await el("#diffPeriod").inputValue(),"2024_2025");
    assert.ok(after.equals(await snap("#diffMap")), "visual regression on permalink restoration");
    await go("yonler");
    assert.equal(await el("#bandRows tr").count(),4);
    assert.match(await el("#bandShares").innerText(),/38,00/);
    await el("#bandPeriod").selectOption("baseline");
    assert.match(await el("#bandShares").innerText(),/34,61/);
    assert.match(await image("svg"),/PGA akışları/);
    await image("png");
    await el("#shareView").click();
    await el("#present").click();
    await el("#exitPresentation").waitFor({state:"visible"});
    assert.ok(!await el("header").isVisible());
    await el("#exitPresentation").click();
    await el("header").waitFor({state:"visible"});
    await go("pga?il=80&katman=grid");
    assert.equal(await el("#gridMap").getAttribute("aria-pressed"),"true");
    await go("pga-siralama");
    const order = el("#pgaRankRows button");
    assert.equal(await order.count(),81);
    const [first,second] = await Promise.all([order.nth(0).boundingBox(),order.nth(1).boundingBox()]);
    assert.ok(second.y>first.y && second.x===first.x);
    await go("pga-veri");
    await go("pga");
    assert.equal(await el("#gridMap").getAttribute("aria-pressed"),"true");
    assert.equal(await el("#city").textContent(),"Osmaniye");
    await go("pga?il=34&katman=smooth&odak=1&ilce=0");
    assert.equal(await el("#district").inputValue(),"0");
    if (!mobile) assert.match(await image("svg"),/data:image\/png;base64/);
    await go("harita?il=34&yil=2023&olcut=netRate");
    assert.equal(await el("#selectedYear").innerText(),"2023");
    if (!mobile) {
      assert.match(await image("svg"),/figureKey/);
      assert.match(await image("svg",1),/linearGradient/);
      await image("png");
    }
    for (const view of ["karsilastir","matris","siralama","veri","laboratuvar"]) await go(view);
    await go("laboratuvar?sekme=anomaly&il=06&olcut=outRate");
    assert.equal(await el("#anomalyMap path").count(),81);
    await go("profil?il=99&yil=1900&olcut=bad");
    assert.equal(await el("#profileChart svg").count(),1);
    await el("#themePicker").click();
    await go("yonler?grup=top_third&donem=2024_2025");
    assert.equal(await el("html").getAttribute("data-theme"),"dark");
    assert.match(await el("#bandHeading").textContent(),/27 yüksek/);
    assert.deepEqual(errors,[]);
    console.log(width+"×"+height+" offline Chrome navigation, downloads and visual roundtrip PASS");
  } catch (e) {
    console.error(width, page.url(), errors, await el("#shareFeedback").allTextContents());
    throw e;
  } finally { await page.close(); }
}

(async()=>{
  const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:"chrome"});
  try { await check(browser,1440,960); await check(browser,390,844); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
