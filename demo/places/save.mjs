// Works out each world's light and keeps it in light/. Run it after changing a world: npm run build && npm run site && node demo/places/save.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const html = readFileSync(new URL("../../site/places.html", import.meta.url)), browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
mkdirSync(new URL("light/", import.meta.url), { recursive: true });
try {
  await Promise.all(["desert", "island", "cabin", "shore"].map(async (id) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } }); await page.route("http://worlds.localhost/**", (r) => (r.request().url().includes("places.html") ? r.fulfill({ contentType: "text/html", body: html }) : r.fulfill({ status: 404, body: "" })));
    await page.goto(`http://worlds.localhost/places.html?fresh&world=${id}`); await page.waitForFunction((n) => document.body.dataset.ready === n, id);
    const file = Buffer.from(await page.evaluate(async () => { const b = new Uint8Array(await (await window.world().save()).arrayBuffer()); let s = ""; for (const c of b) s += String.fromCharCode(c); return btoa(s); }), "base64");
    writeFileSync(new URL(`light/${id}.light`, import.meta.url), file); console.log(`${id}.light ${Math.round(file.length / 1024)} KB`); await page.close();
  }));
} finally { await browser.close(); }
