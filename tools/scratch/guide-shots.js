// Retakes the screenshots of lesson-06-scratch/scratch-guide/ in the real Scratch editor (Ukrainian UI).
// Needs Chrome and playwright-core (npm install playwright-core in any scratch folder, not in this repo).
// 1) python tools/scratch/make-sb3.py <steps-dir>   2) node tools/scratch/guide-shots.js lesson-06-scratch/scratch-guide lesson-06-scratch/assets <steps-dir>
const { chromium } = require("playwright-core");
const path = require("path");
const [OUT, ASSETS, STEPS] = process.argv.slice(2);

async function mark(page, items) {
  await page.evaluate(items => {
    document.querySelectorAll(".zz-mark").forEach(n => n.remove());
    items.forEach(([sel, n, pad, side]) => {
      let r;
      if (Array.isArray(sel)) r = { left: sel[0], top: sel[1], width: sel[2], height: sel[3] };
      else { const el = document.querySelector(sel); if (!el) { console.log("missing", sel); return; } r = el.getBoundingClientRect(); }
      pad = pad == null ? 4 : pad;
      const f = document.createElement("div");
      f.className = "zz-mark";
      Object.assign(f.style, { position: "fixed", zIndex: 99999, pointerEvents: "none", left: (r.left - pad) + "px", top: (r.top - pad) + "px",
        width: (r.width + pad * 2) + "px", height: (r.height + pad * 2) + "px", border: "4px solid #E5484D", borderRadius: "12px", boxSizing: "border-box" });
      const b = document.createElement("div");
      b.textContent = n;
      Object.assign(b.style, { position: "absolute", width: "34px", height: "34px", borderRadius: "50%", background: "#E5484D", color: "#fff",
        font: "800 20px/34px Arial, sans-serif", textAlign: "center", border: "3px solid #fff", boxShadow: "0 2px 6px rgba(0,0,0,.35)" });
      if (side === "right") { b.style.right = "-18px"; b.style.top = "-18px"; } else { b.style.left = "-18px"; b.style.top = "-18px"; }
      f.appendChild(b);
      document.body.appendChild(f);
    });
  }, items);
}
const unmark = page => page.evaluate(() => document.querySelectorAll(".zz-mark").forEach(n => n.remove()));
const box = async (page, sel) => page.locator(sel).first().boundingBox();
const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, name), clip });

async function load(page, file) {
  await page.getByText("Файл", { exact: true }).click();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByText("Load from your computer").click()]);
  await chooser.setFiles(file);
  await page.waitForTimeout(3500);
  await page.mouse.click(700, 700);   // close any menu
  await page.waitForTimeout(300);
}
const wsText = (page, t) => page.locator("svg.blocklySvg .blocklyBlockCanvas .blocklyText", { hasText: t }).first();

(async () => {
  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "uk-UA" });
  await ctx.addCookies([{ name: "scratchlanguage", value: "uk", domain: ".scratch.mit.edu", path: "/" }]);
  const page = await ctx.newPage();
  page.on("dialog", d => d.accept());
  page.on("console", m => { if (m.text().startsWith("missing")) console.log(m.text()); });
  await page.goto("https://scratch.mit.edu/projects/editor/", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".blocklyFlyout", { timeout: 60000 });
  await page.waitForTimeout(1500);

  // 0. the fresh editor with the cat (what the teacher sees first)
  // (fresh editor not needed)

  // 1. file menu
  await page.getByText("Файл", { exact: true }).click();
  await page.waitForTimeout(400);
  const items = page.locator("[class*=menu_menu-item]");
  await mark(page, [[await items.nth(1).boundingBox().then(b => [b.x, b.y, b.width, b.height]), 1, 2, "right"],
                    [await items.nth(2).boundingBox().then(b => [b.x, b.y, b.width, b.height]), 2, 2, "right"]]);
  await shot(page, "01-file-menu.png", { x: 0, y: 0, width: 720, height: 300 });
  await unmark(page);
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 700);

  // 2. language
  await page.getByText("Налаштування").click();
  await page.waitForTimeout(300);
  await page.locator("[class*=menu_menu-item]").first().hover();
  await page.waitForTimeout(500);
  await page.locator("[class*=menu_menu-item]", { hasText: /^Українська$/ }).first().scrollIntoViewIfNeeded();
  const uk = await page.locator("[class*=menu_menu-item]", { hasText: /^Українська$/ }).first().boundingBox();
  const lang = await page.locator("[class*=menu_menu-item]").first().boundingBox();
  await mark(page, [[[lang.x, lang.y, lang.width, lang.height], 1, 2], [[uk.x, uk.y, uk.width, uk.height], 2, 2, "right"]]);
  await shot(page, "02-language.png", { x: 0, y: 0, width: 720, height: 900 });
  await unmark(page);
  await page.mouse.click(700, 700);
  await page.waitForTimeout(300);

  // 3. overview with the starter project
  await load(page, path.join(ASSETS, "bit-start.sb3"));
  await mark(page, [
    ["[class*=gui_tab-list]", 1, 2, "right"],
    [".blocklyToolboxCategoryGroup", 2, 2],
    [".blocklyFlyout", 3, 0, "right"],
    [[322, 100, 600, 785], 4, 0, "right"],
    ["[class*=controls_controls-container]", 5, 6, "right"],
    ["[class*=stage_stage_]", 6, 2],
    ["[class*=sprite-info_sprite-info]", 7, 2],
    ["[class*=sprite-selector_items-wrapper]", 8, 2],
    ["[class*=target-pane_stage-selector-wrapper]", 9, 2, "right"],
  ]);
  await shot(page, "03-overview.png");
  await unmark(page);

  // 4. events category
  await page.locator(".blocklyToolboxCategory", { hasText: "Події" }).click();
  await page.waitForTimeout(900);
  const flag = page.locator(".blocklyFlyout .blocklyText", { hasText: /^коли$/ }).first();
  const fb = await flag.boundingBox();
  await mark(page, [[await page.locator(".blocklyToolboxCategory", { hasText: "Події" }).boundingBox().then(b => [b.x, b.y, b.width, b.height]), 1, 2], [[fb.x - 12, fb.y - 26, 190, 66], 2, 4, "right"]]);
  await shot(page, "04-events.png", { x: 0, y: 40, width: 520, height: 560 });
  await unmark(page);

  // 5. step 1: hello script, flag clicked
  await load(page, path.join(STEPS, "step-1.sb3"));
  await page.locator("img[class*=green-flag_green-flag]").click();
  await page.waitForTimeout(700);
  await mark(page, [[await wsText(page, /^коли$/).boundingBox().then(b => [b.x - 12, b.y - 24, 260, 120]), 1, 6], ["img[class*=green-flag_green-flag]", 2, 6, "right"]]);
  await shot(page, "05-step1.png", { x: 300, y: 40, width: 1140, height: 440 });
  await unmark(page);

  // 6. step 2: key dropdown open
  await load(page, path.join(STEPS, "step-2.sb3"));
  await wsText(page, /^стрілка\sправоруч$/).click();
  await page.waitForTimeout(600);
  await shot(page, "06-key-menu.png", { x: 300, y: 90, width: 640, height: 560 });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await shot(page, "07-step2.png", { x: 300, y: 90, width: 640, height: 420 });

  // 7. duplicate via right click on the hat
  const hb = await wsText(page, /^коли\sклавішу$/).boundingBox();
  await page.mouse.click(hb.x + 10, hb.y + 5, { button: "right" });
  await page.waitForTimeout(500);
  await shot(page, "08-duplicate.png", { x: 300, y: 200, width: 640, height: 360 });
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 800);

  // 8. step 3: all four arrows
  await load(page, path.join(STEPS, "step-3.sb3"));
  await shot(page, "09-step3.png", { x: 300, y: 90, width: 640, height: 810 });

  // 9. costumes tab
  await page.getByText("Образи", { exact: true }).click();
  await page.waitForTimeout(900);
  await mark(page, [["[class*=selector_list-area]", 1, 2]]);
  await shot(page, "10-costumes.png", { x: 0, y: 40, width: 940, height: 560 });
  await unmark(page);
  await page.getByText("Код", { exact: true }).click();
  await page.waitForTimeout(500);

  // 10. ready project: click Bit on the stage
  await load(page, path.join(ASSETS, "bit-ready.sb3"));
  await page.locator("img[class*=green-flag_green-flag]").click();
  await page.waitForTimeout(2600);
  const st = await page.locator("[class*=stage_stage_]").first().boundingBox();
  await page.mouse.click(st.x + st.width / 2, st.y + st.height / 2 + 5);
  await page.waitForTimeout(400);
  await shot(page, "11-ready.png");

  // 11. choose-sprite menu (hover)
  await page.locator("[class*=sprite-selector_add-button] button").first().hover();
  await page.waitForTimeout(700);
  const up = page.locator("[class*=sprite-selector_add-button] [class*=action-menu_more-button]").first();
  const ub = await up.boundingBox();
  await page.mouse.move(ub.x + ub.width / 2, ub.y + 20);
  await page.waitForTimeout(700);
  await mark(page, [[[ub.x, ub.y, ub.width, 40], 1, 2, "right"]]);
  await page.waitForTimeout(900);
  console.log("SPRITE MENU", JSON.stringify(await page.$$eval("[class*=sprite-selector_add-button] [data-for], [class*=action-menu_more-button]", els => els.map(e => e.getAttribute("aria-label") || e.dataset.for || ""))));
  console.log("TOOLTIPS", JSON.stringify(await page.$$eval("[class*=action-menu_tooltip]", els => els.map(e => e.textContent.trim()))));
  await shot(page, "12-sprite-menu.png", { x: 940, y: 460, width: 500, height: 440 });

  console.log("FILE ITEMS", JSON.stringify(await page.evaluate(() => 1)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
