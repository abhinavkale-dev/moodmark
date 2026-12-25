// Draws each world at every 5% for the home page, which would be slow to open with the real ones. Run it after save.mjs: npm run site && node demo/places/frames.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const read = (path) => readFileSync(new URL(path, import.meta.url)), html = read("../../site/places.html"), browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
mkdirSync(new URL("frames/", import.meta.url), { recursive: true });
try {
  await Promise.all(["desert", "island", "cabin"].map(async (id) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 720 }, reducedMotion: "reduce" }); let size = 0;
    await page.route("http://worlds.localhost/**", (r) => { const { pathname } = new URL(r.request().url()); return pathname === "/places.html" ? r.fulfill({ contentType: "text/html", body: html }) : pathname.startsWith("/light/") ? r.fulfill({ body: read(`.${pathname}`) }) : r.fulfill({ status: 404, body: "" }); });
    await page.goto(`http://worlds.localhost/places.html?world=${id}`); await page.waitForFunction((n) => document.body.dataset.ready === n, id); await page.addStyleTag({ content: "body>:not(#stage){visibility:hidden}" });
    for (let n = 0; n <= 100; n += 5) {
      await page.evaluate((v) => window.world().set(v), n / 100); await page.waitForTimeout(400);
      const png = (await page.screenshot()).toString("base64"), webp = Buffer.from(await page.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/webp", 0.8).split(",")[1]; }, png), "base64");
      writeFileSync(new URL(`frames/${id}-${n}.webp`, import.meta.url), webp); size += webp.length;
    }
    console.log(`${id}: 21 pictures, ${Math.round(size / 1024)} KB`); await page.close();
  }));
} finally { await browser.close(); }
