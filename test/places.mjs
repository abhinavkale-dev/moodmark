// Opens the built worlds page with its saved light, and builds small worlds from dist. Run `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const at = (path) => new URL(`../${path}`, import.meta.url), CODE = ["desert", "island", "cabin", "shore"];
for (const id of CODE) assert.ok(readFileSync(at(`demo/places/${id}.ts`), "utf8").trim().split("\n").length <= 62, `${id} is about 60 lines or fewer`);
// It loads on a server, and the icons never pull it in.
const { world } = await import("../dist/worlds/index.js"); assert.equal(typeof world, "function");
for (const entry of ["index", "icons", "react", "tab", "icons-react"]) { const { outputFiles } = await build({ entryPoints: [at(`dist/${entry}.js`).pathname], bundle: true, write: false, format: "esm", external: ["react"], logLevel: "error" }); assert.ok(!/WebGLRenderer|bvhIntersect/.test(outputFiles[0].text), `${entry} has no worlds in it`); }
console.log("ok loads on a server, and the icons stay small");

const kit = (await build({ stdin: { contents: 'export * from "./dist/worlds/index.js";', resolveDir: at(".").pathname }, bundle: true, write: false, format: "iife", globalName: "W", logLevel: "error" })).outputFiles[0].text;
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const serve = (page) => page.route("http://worlds.localhost/**", (r) => { const path = `site${new URL(r.request().url()).pathname}`; return existsSync(at(path)) ? r.fulfill({ contentType: path.endsWith("html") ? "text/html" : "application/octet-stream", body: readFileSync(at(path)) }) : r.fulfill({ status: 404, body: "" }); });
const listen = (page) => { const said = []; page.on("pageerror", (e) => said.push(e.message)); page.on("console", (m) => /error|warning/.test(m.type()) && !m.text().includes("GPU stall") && said.push(m.text())); return said; };
try {
  await Promise.all([
    (async () => {
      const context = await browser.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] }), page = await context.newPage(), said = listen(page); await serve(page); await page.goto("http://worlds.localhost/places.html");
      const shot = () => page.locator("#stage").screenshot(), ready = (id) => page.waitForFunction((n) => document.body.dataset.ready === n, id);
      for (const id of CODE) {
        if (id !== "desert") await page.click(`[data-id=${id}]`); await ready(id); const seen = [];
        for (const v of [0, 50, 100]) { await page.locator("#number").fill(String(v)); await page.waitForTimeout(250); seen.push(await shot()); }
        // Opening at another number gives the same world, with the same saved light.
        if (id === "island" || id === "shore") { const end = await page.evaluate(async (n) => { const c = document.createElement("canvas"); c.style.cssText = "position:fixed;inset:0;width:1000px;height:700px"; document.body.append(c); window.other = await window.make(n, c, { value: 1, saved: `./light/${n}.light` }); return 1; }, id); assert.equal(end, 1); await page.waitForTimeout(300); const there = await page.locator("body > canvas").screenshot(); await page.evaluate(() => { window.other.destroy(); document.querySelector("body > canvas").remove(); }); const apart = await page.evaluate(async ([a, b]) => { const px = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(500, 350).getContext("2d"); c.drawImage(i, 0, 0, 500, 350); return c.getImageData(0, 0, 500, 160).data; }, [p, q] = [await px(a), await px(b)]; let d = 0; for (let i = 0; i < p.length; i++) d += Math.abs(p[i] - q[i]); return d / p.length; }, [seen[2].toString("base64"), there.toString("base64")]); assert.ok(apart < 0.1, `${id} is the same world from any starting number (${apart.toFixed(2)})`); }
        assert.ok(!seen[0].equals(seen[1]) && !seen[1].equals(seen[2]), `${id} follows its number`); await page.waitForTimeout(200); assert.ok(seen[2].equals(await shot()), `${id} holds still for less motion`);
      }
      await page.click("#show"); await page.click("#copy"); const code = await page.evaluate(() => navigator.clipboard.readText()); assert.match(code, /from "moodmark\/worlds"/); assert.doesNotMatch(code, /from "\.|from "\.\./, "copied code stands alone"); await page.click("[data-id=island]"); await ready("island"); await page.click("#show"); await page.click("#copy"); const isle = await page.evaluate(() => navigator.clipboard.readText()); assert.doesNotMatch(isle + code, /from "\.|undefined/); for (const n of ["FERN", "MISO", "PIP", "BALL", "HEAD"]) assert.match(isle, new RegExp(`const ${n} = `));
      assert.deepEqual(said, [], "saved light fits every world"); await context.close(); console.log("ok four worlds with saved light, their numbers and their code");
    })(),
    (async () => {
      const page = await browser.newPage({ viewport: { width: 600, height: 400 } }), said = listen(page); await page.setContent("<canvas style='width:600px;height:400px'></canvas>"); await page.addScriptTag({ content: kit });
      const tried = (code) => page.evaluate(async (c) => { try { await new Function("W", "canvas", `return (async()=>{${c}})()`)(W, document.querySelector("canvas")); return ""; } catch (e) { return e.message; } }, code);
      assert.match(await tried('await W.world(canvas,{ground:"mars"})'), /no ground called "mars"/); assert.match(await tried('await W.world(canvas,{light:"noonish"})'), /no light called/); assert.match(await tried('await W.world(canvas,{value:"x"})'), /between 0 and 1/); assert.match(await tried('await W.world(canvas,{place:[W.tree]})'), /isn't a part/); assert.match(await tried('await W.world(canvas,{place:[W.icon("nope")]})'), /no icon called "nope"/);
      // The same canvas can be used again, which React does in development.
      assert.equal(await tried('const o={detail:"light",place:[W.boulder([0,0,1])]};const a=await W.world(canvas,o);a.destroy();const b=await W.world(canvas,o);window.file=await b.save();b.set(1);if(b.value!==1)throw Error("value");b.destroy();const c=await W.world(canvas,{...o,saved:file});window.c=c;'), "");
      assert.deepEqual(said, []); const picture = await page.locator("canvas").screenshot(); assert.ok(picture.length > 20000, "something is drawn");
      await tried('c.destroy();const o=(x)=>({detail:"light",place:[W.block([1,1,1],{at:[x,0]})]});const e=await W.world(canvas,o(0));const f=await e.save();e.destroy();const g=await W.world(canvas,{...o(2),saved:f});g.destroy()'); assert.match(said.splice(0).join(), /saved light wasn't used/, "a moved thing needs new light");
      await tried('const d=await W.world(canvas,{detail:"light",place:[W.boulder([0,0,1]),W.lamp()],saved:file});d.destroy()'); assert.match(said.join(), /saved light wasn't used/); await page.close(); console.log("ok clear errors, the same canvas twice, and light saved for another world");
    })(),
    // Little people: they move, answer the mouse and a tap, and say what is wrong.
    (async () => {
      const page = await browser.newPage({ viewport: { width: 600, height: 400 } }), said = listen(page); await page.setContent("<body style='margin:0'><canvas style='width:600px;height:400px;display:block'></canvas>"); await page.addScriptTag({ content: kit });
      const FACE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#35b56a"/><circle cx="17" cy="22" r="3" fill="#16181d"/><circle cx="31" cy="22" r="3" fill="#16181d"/></svg>';
      const make = (part) => page.evaluate(async ([face, p]) => { try { window.w?.destroy(); window.w = await new Function("W", "FACE", "canvas", `return W.world(canvas,{detail:"light",land:()=>0,place:[${p}]})`)(W, face, document.querySelector("canvas")); await window.w.finished; return ""; } catch (e) { return e.message; } }, [FACE, part]);
      assert.match(await make('W.folk(FACE,{does:"fly"})'), /nobody can "fly"/); assert.match(await make('W.folk(FACE,{does:"walk"})'), /needs a `path`/);
      assert.equal(await make('W.folk(FACE,{tall:3,does:"stand"})'), ""); const shot = () => page.locator("canvas").screenshot(), a = await shot(); await page.waitForTimeout(300); assert.ok(!a.equals(await shot()), "nobody stands frozen");
      const found = await page.evaluate(() => { const c = document.querySelector("canvas"); for (let y = 0; y < 400; y += 8) for (let x = 0; x < 600; x += 8) { c.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerType: "mouse" })); if (c.style.cursor === "pointer") return [x, y]; } }); assert.ok(found, "the mouse finds them"); await page.mouse.move(2, 2); assert.equal(await page.evaluate(() => document.querySelector("canvas").style.cursor), "");
      assert.deepEqual(said, []); await page.close(); console.log("ok little people move, answer the mouse, and say what is wrong");
    })(),
  ]);
} finally { await browser.close(); }
