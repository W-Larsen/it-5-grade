// Takes the screenshots of lesson-07-game/scratch-guide/ in the real Scratch editor (Ukrainian UI) and checks the ready game.
// Needs Chrome and playwright-core (npm install playwright-core in any scratch folder, not in this repo).
// 1) python tools/scratch/make-sb3.py <steps-dir>   2) node tools/scratch/guide-shots-07.js lesson-07-game/scratch-guide lesson-07-game/assets <steps-dir>
const { chromium } = require("playwright-core");
const path = require("path");
const [OUT, ASSETS, STEPS] = process.argv.slice(2);

async function mark(page, items) {
  await page.evaluate(items => {
    document.querySelectorAll(".zz-mark").forEach(n => n.remove());
    items.forEach(([r, n, side]) => {
      const pad = 4, f = document.createElement("div");
      f.className = "zz-mark";
      Object.assign(f.style, { position: "fixed", zIndex: 99999, pointerEvents: "none", left: (r.x - pad) + "px", top: (r.y - pad) + "px",
        width: (r.width + pad * 2) + "px", height: (r.height + pad * 2) + "px", border: "4px solid #E5484D", borderRadius: "12px", boxSizing: "border-box" });
      const b = document.createElement("div");
      b.textContent = n;
      Object.assign(b.style, { position: "absolute", width: "34px", height: "34px", borderRadius: "50%", background: "#E5484D", color: "#fff",
        font: "800 20px/34px Arial, sans-serif", textAlign: "center", border: "3px solid #fff", boxShadow: "0 2px 6px rgba(0,0,0,.35)", top: "-18px" });
      if (side === "right") b.style.right = "-18px"; else b.style.left = "-18px";
      f.appendChild(b);
      document.body.appendChild(f);
    });
  }, items);
}
const unmark = page => page.evaluate(() => document.querySelectorAll(".zz-mark").forEach(n => n.remove()));
const bb = (page, loc) => (typeof loc === "string" ? page.locator(loc) : loc).first().boundingBox();
const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, name), clip });
const CODE = { x: 312, y: 92, width: 628, height: 808 };

async function load(page, file) {
  await page.getByText("Файл", { exact: true }).click();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByText("Load from your computer").click()]);
  await chooser.setFiles(file);
  await page.waitForTimeout(3500);
  await page.mouse.click(700, 700);
  await page.waitForTimeout(300);
}
const spriteTile = (page, name) => page.locator("[class*=sprite-selector-item_sprite-name]", { hasText: name }).first();
async function pick(page, name) { await spriteTile(page, name).click(); await page.waitForTimeout(700); }
const category = (page, name) => page.locator(".blocklyToolboxCategory", { hasText: name }).first();
const flyText = (page, re) => page.locator(".blocklyFlyout .blocklyText", { hasText: re }).first();
const grow = (r, dx, dy, w, h) => ({ x: r.x + dx, y: r.y + dy, width: w, height: h });
/* The editor's VM, found through React internals (only for checks, not for screenshots). */
const findVM = page => page.evaluate(() => {
  const root = document.querySelector("#app") || document.body;
  const key = Object.keys(root).find(k => k.startsWith("__reactContainer") || k.startsWith("_reactRootContainer"));
  const stack = [key.startsWith("_reactRoot") ? root[key]._internalRoot.current : root[key]];
  while (stack.length) {
    const f = stack.pop(); if (!f) continue;
    if (f.memoizedProps && f.memoizedProps.vm) { window.__vm = f.memoizedProps.vm; return true; }
    if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling);
  }
  return false;
});

(async () => {
  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "uk-UA" });
  await ctx.addCookies([{ name: "scratchlanguage", value: "uk", domain: ".scratch.mit.edu", path: "/" }]);
  const page = await ctx.newPage();
  page.on("dialog", d => d.accept());
  await page.goto("https://scratch.mit.edu/projects/editor/", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".blocklyFlyout", { timeout: 60000 });
  await page.waitForTimeout(1500);

  // 1. starter project: three sprites, no scripts
  await load(page, path.join(ASSETS, "pong-start.sb3"));
  await mark(page, [[await bb(page, spriteTile(page, "Біт").locator("xpath=../..")), 1], [await bb(page, spriteTile(page, "М'ячик").locator("xpath=../..")), 2],
                    [await bb(page, spriteTile(page, "Лава").locator("xpath=../..")), 3, "right"], [CODE, 4, "right"]]);
  await shot(page, "01-start.png");
  await unmark(page);

  // 2. step 1: Bit's three scripts
  await load(page, path.join(STEPS, "pong-1.sb3"));
  await shot(page, "02-bit.png", { x: 312, y: 92, width: 520, height: 420 });

  // 3. choose the ball sprite
  await pick(page, "М'ячик");
  await mark(page, [[await bb(page, spriteTile(page, "М'ячик").locator("xpath=../..")), 1]]);
  await shot(page, "03-ball-select.png", { x: 940, y: 460, width: 500, height: 260 });
  await unmark(page);

  // 4. Control category with «завжди» and «якщо … то»
  await category(page, "Керування").click();
  await page.waitForTimeout(900);
  const fe = await bb(page, flyText(page, /^завжди$/)), fi = await bb(page, flyText(page, /^якщо$/));
  await mark(page, [[await bb(page, category(page, "Керування")), 1], [grow(fe, -12, -14, 130, 90), 2, "right"], [grow(fi, -12, -14, 150, 90), 3, "right"]]);
  await shot(page, "04-control.png", { x: 0, y: 40, width: 520, height: 600 });
  await unmark(page);

  // 5. step 2: the ball flies and bounces off the edges
  await load(page, path.join(STEPS, "pong-2.sb3"));
  await pick(page, "М'ячик");
  await shot(page, "05-ball-fly.png", { x: 312, y: 92, width: 520, height: 420 });

  // 6. Sensing: «торкається …?» with its menu open
  await category(page, "Датчики").click();
  await page.waitForTimeout(900);
  const tl = page.locator(".blocklyFlyout .blocklyText", { hasText: /^торкається$/ });   // the topmost one: «торкається [вказівник] ?»
  const ft = (await Promise.all([...Array(await tl.count()).keys()].map(i => tl.nth(i).boundingBox()))).sort((a, b) => a.y - b.y)[0];
  await mark(page, [[await bb(page, category(page, "Датчики")), 1], [grow(ft, -16, -12, 200, 44), 2, "right"]]);
  await shot(page, "06-sensing.png", { x: 0, y: 40, width: 520, height: 360 });
  await unmark(page);
  await page.mouse.click(ft.x + ft.width + 45, ft.y + ft.height / 2);   // its menu lists the other sprites: Біт, Лава
  await page.waitForTimeout(600);
  await shot(page, "07-touch-menu.png", { x: 0, y: 40, width: 520, height: 420 });
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 800);

  // 7. Operators: «випадкове від … до …»
  await category(page, "Оператори").click();
  await page.waitForTimeout(900);
  const fr = await bb(page, flyText(page, /^випадкове\sвід$/));
  await mark(page, [[await bb(page, category(page, "Оператори")), 1], [grow(fr, -16, -12, 230, 44), 2, "right"]]);
  await shot(page, "08-random.png", { x: 0, y: 40, width: 520, height: 420 });
  await unmark(page);

  // 8. step 3: bounce off Bit
  await load(page, path.join(STEPS, "pong-3.sb3"));
  await pick(page, "М'ячик");
  await shot(page, "09-ball-bounce.png", { x: 312, y: 92, width: 560, height: 560 });

  // 9. Variables: «Створити змінну» dialog
  await category(page, "Змінні").click();
  await page.waitForTimeout(900);
  await mark(page, [[await bb(page, category(page, "Змінні")), 1], [await bb(page, page.locator(".blocklyFlyoutButton").first()), 2, "right"]]);
  await shot(page, "10-variables.png", { x: 0, y: 40, width: 520, height: 460 });
  await unmark(page);
  await page.locator(".blocklyFlyoutButton").first().click();
  await page.waitForTimeout(700);
  await page.keyboard.type("очки");
  await page.waitForTimeout(300);
  const modal = await bb(page, "[class*=prompt_body], [class*=modal_modal-content]");
  await shot(page, "11-new-var.png", modal ? { x: modal.x - 10, y: modal.y - 10, width: modal.width + 20, height: modal.height + 20 } : undefined);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  // 10. step 4: score
  await load(page, path.join(STEPS, "pong-4.sb3"));
  await pick(page, "М'ячик");
  await shot(page, "12-score.png", { x: 312, y: 92, width: 560, height: 620 });

  // 11. ready game: full ball script, then play it until the ball falls into the lava
  await load(page, path.join(ASSETS, "pong-ready.sb3"));
  await pick(page, "М'ячик");
  await shot(page, "13-ready.png", { x: 312, y: 92, width: 600, height: 760 });
  console.log("VM", await findVM(page));
  await page.locator("img[class*=green-flag_green-flag]").click();
  const fell = await page.evaluate(() => new Promise(res => {
    const rt = __vm.runtime, ball = rt.getSpriteTargetByName("М'ячик");
    const t0 = Date.now(), iv = setInterval(() => { if (ball.y < -145 || Date.now() - t0 > 15000) { clearInterval(iv); res(Math.round(ball.y)); } }, 20);
  }));
  await page.waitForTimeout(500);
  const stage = await bb(page, "[class*=stage_stage_]");
  await shot(page, "14-game-over.png", { x: stage.x - 4, y: stage.y - 40, width: stage.width + 8, height: stage.height + 44 });
  console.log("ball fell at y", fell);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
