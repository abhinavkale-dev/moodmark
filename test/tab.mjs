// Reads the tab's icon from Chrome itself, with tabs really sent to the background. `npm run build` first.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { LOGOS } from "../demo/logos.js";

const entry = `import { tabIcon } from "./dist/tab.js"; import { moodmark } from "./dist/index.js"; import { useTabIcon } from "./dist/react.js"; import { createElement, StrictMode, useState } from "react"; import { createRoot } from "react-dom/client"; Object.assign(window, { tabIcon, moodmark, useTabIcon, createElement, StrictMode, useState, createRoot });`;
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: "iife", logLevel: "error", define: { "process.env.NODE_ENV": '"development"' } })).outputFiles[0].text;
const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4"/></svg>';
const server = createServer((request, response) => {
  const own = request.url === "/own", type = { "/app.js": "text/javascript", "/own.svg": "image/svg+xml", "/favicon.ico": "image/svg+xml" }[request.url] ?? "text/html";
  response.setHeader("content-type", type);
  response.end({ "/app.js": js, "/own.svg": icon, "/favicon.ico": icon }[request.url] ?? `<!doctype html><title>t</title>${own ? '<link rel="shortcut icon" href="/own.svg">' : ""}<script src="/app.js"></script><div id="root"></div>`);
}).listen(0);
const site = `http://127.0.0.1:${server.address().port}`, profile = mkdtempSync(join(tmpdir(), "moodmark-tab-"));
const chrome = spawn(process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--use-angle=metal", "--enable-gpu", "about:blank"]);
const port = await new Promise((done) => chrome.stderr.on("data", (d) => { const m = /127\.0\.0\.1:(\d+)/.exec(d); if (m) done(m[1]); }));
const api = (path, method = "GET") => fetch(`http://127.0.0.1:${port}/json${path}`, { method });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function open(path = "/own", setup = "") {
  const target = await (await api(`/new?${site}${path}`, "PUT")).json(), socket = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(), errors = [];
  await new Promise((done) => (socket.onopen = done));
  let id = 0;
  socket.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description); waiting.get(m.id)?.(m); };
  const send = (method, params) => new Promise((done) => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method, params })); });
  await send("Runtime.enable");
  const run = async (expression) => { const { result } = await send("Runtime.evaluate", { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description); return result.result.value; };
  for (let i = 0; i < 50 && !(await run("return !!window.tabIcon")); i++) await wait(50);
  await run(`window.svgs=${JSON.stringify(LOGOS.map((l) => l.svg))}; ${setup}`);
  return {
    run, send,
    show: () => api(`/activate/${target.id}`),
    icon: async () => (await (await api("")).json()).find((t) => t.id === target.id).faviconUrl ?? "",
    done: async () => { assert.deepEqual(errors, []); await api(`/close/${target.id}`); },
  };
}
const until = async (check, what, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(40)) if (await check()) return; assert.fail(`timed out: ${what}`); };
const drawn = (url) => url.startsWith("data:image/png"), START = "window.tab = tabIcon(svgs[0]); await tab.ready;";

const tests = {
  async "idle keeps the site's icon, working replaces it, idle gives it back"() {
    const p = await open("/own", START); await until(async () => (await p.icon()).endsWith("/own.svg"), "own icon");
    await p.run("tab.set('working')"); await until(async () => drawn(await p.icon()), "drawn icon");
    const seen = new Set(); for (let i = 0; i < 25; i++) { seen.add(await p.icon()); await wait(60); } assert.ok(seen.size > 6, `only ${seen.size} frames`);
    await p.run("tab.set('idle')"); await until(async () => (await p.icon()).endsWith("/own.svg"), "own icon again");
    assert.equal(await p.run("return document.head.innerHTML.match(/<link[^>]*>/g).join()"), '<link rel="shortcut icon" href="/own.svg">'); await p.done();
  },
  async "background: keeps moving, and the tick waits until the tab is seen"() {
    const p = await open("/own", START), other = await open("/"); assert.equal(await p.run("return document.hidden"), true, "tab is not really hidden");
    await p.run("tab.set('working')"); const seen = new Set(); for (let i = 0; i < 40; i++) { seen.add(await p.icon()); await wait(100); } assert.ok(seen.size >= 3 && seen.size <= 7, `${seen.size} frames in 4 s`);
    await p.run("tab.set('done'); await new Promise((done) => setTimeout(done, 1500)); window.tick = document.querySelector('link[rel=icon]').href; tab.set('idle')"); await wait(3500); assert.equal(await p.icon(), await p.run("return tick"));
    await p.show(); assert.equal(await p.run("return document.hidden"), false); await wait(1200); assert.equal(await p.icon(), await p.run("return tick")); await until(async () => (await p.icon()).endsWith("/own.svg"), "own icon after seen"); await other.done(); await p.done();
  },
  async "error stays until the app moves on"() {
    const p = await open("/own", START); await p.run("tab.set('error')"); await wait(3200); assert.ok(drawn(await p.icon())); await p.run("tab.set('idle')"); await until(async () => (await p.icon()).endsWith("/own.svg"), "cleared"); await p.done();
  },
  async "a site without an icon shows the logo"() {
    const p = await open("/", START); await until(async () => drawn(await p.icon()), "logo"); await p.run("tab.destroy()"); assert.equal(await p.run("return document.querySelectorAll('link').length"), 0); await p.done();
  },
  async "reduced motion: one still icon"() {
    const p = await open("/own"); await p.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await p.run(`${START} tab.set('working')`); await until(async () => drawn(await p.icon()), "icon");
    const seen = new Set(); for (let i = 0; i < 15; i++) { seen.add(await p.icon()); await wait(80); } assert.equal(seen.size, 1); await p.done();
  },
  async "every state is a different picture and nothing is cut off"() {
    const p = await open("/own"); const bad = await p.run(`const bad=[]; for (const svg of svgs) { const t = tabIcon(svg); await t.ready; const urls = []; for (const s of ["working","thinking","listening","done","error"]) { t.set(s); await new Promise(r=>setTimeout(r,500)); const l=document.querySelector("link[rel=icon]"); urls.push(l.href); const i=new Image(); i.src=l.href; await i.decode(); const c=document.createElement("canvas"); c.width=c.height=32; const g=c.getContext("2d"); g.drawImage(i,0,0); const d=g.getImageData(0,0,32,32).data; let edge=0,full=0; for(let k=0;k<1024;k++){const a=d[k*4+3]>128,x=k%32,y=k>>5; full+=a; if(a&&(x<1||y<1||x>30||y>30)) edge++;} if (full<90) bad.push(s+" empty "+full); if (edge>6 && s!=="error") bad.push(s+" cut "+edge); } if(new Set(urls).size<5) bad.push("same"); t.destroy(); } return bad`); assert.deepEqual(bad, []); await p.done();
  },
  async "shares the page with a normal logo, and rejects misuse"() {
    const p = await open("/own", `const c=document.createElement("canvas"); c.style.cssText="width:99px;height:99px"; document.body.append(c); ${START} window.m=moodmark(c,svgs[0]); await m.ready; tab.set("working"); window.c=c`); await wait(300);
    assert.match(await p.run("try{tabIcon(svgs[0])}catch(e){return e.message}"), /already has a tab icon/); assert.match(await p.run("try{tab.set('busy')}catch(e){return e.message}"), /unknown state/);
    await p.run("tab.destroy(); tab.destroy(); await new Promise(r=>setTimeout(r,200)); m.set('working')"); assert.ok(await p.run("const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; return d.some((v,i)=>i%4===3&&v>200)"));
    assert.match(await p.run("const t=tabIcon('/missing<'); try{await t.ready}catch(e){return e.message} finally{t.destroy()}"), /moodmark/); await p.done();
  },
  async "React: strict mode, changes and unmount"() {
    const p = await open("/own", `function A(){const[s,set]=useState("working");window.set=set;useTabIcon(svgs[0],s);return null} window.root=createRoot(document.getElementById("root")); root.render(createElement(StrictMode,null,createElement(A)))`); await until(async () => drawn(await p.icon()), "working");
    await p.run("set('done')"); await until(async () => (await p.icon()).endsWith("/own.svg"), "rested"); await p.run("set('working')"); await until(async () => drawn(await p.icon()), "again"); await p.run("root.unmount()"); await until(async () => (await p.icon()).endsWith("/own.svg"), "own"); await p.done();
  },
};

let failed = 0;
try { for (const [name, test] of Object.entries(tests)) try { await test(); console.log(`ok    ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.slice(0, 400)}`); } }
finally { chrome.kill(); await new Promise((done) => chrome.once("exit", done)); server.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
process.exit(failed ? 1 : 0);
