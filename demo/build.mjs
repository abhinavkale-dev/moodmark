// Packs each demo page into one file in site/. Run `npm run build` first.
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { LOGOS } from "./logos.js";

const root = fileURLToPath(new URL("..", import.meta.url)), at = (path) => resolve(root, path);
const raw = { name: "raw", setup(b) { b.onResolve({ filter: /\?raw$/ }, (a) => ({ path: resolve(dirname(a.importer), a.path.slice(0, -4)), namespace: "raw" })); b.onLoad({ filter: /.*/, namespace: "raw" }, (a) => ({ contents: readFileSync(a.path, "utf8"), loader: "text" })); } };
const font = readFileSync(at("demo/inter.woff2"), "base64");
mkdirSync(at("site"), { recursive: true });
for (const picture of ["share.png", "icons-share.png", "home-share.png", "city-share.png"]) copyFileSync(at(`demo/${picture}`), at(`site/${picture}`));
cpSync(at("demo/clips"), at("site/clips"), { recursive: true });
cpSync(at("demo/places/light"), at("site/light"), { recursive: true });
cpSync(at("demo/places/frames"), at("site/frames"), { recursive: true });
// What X, Slack and others show when a page is shared. They need the picture's full address.
const share = (picture, alt) => (_, title, description) => `<title>${title}</title><meta name=description content="${description}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:image" content="https://moodmark-alpha.vercel.app/${picture}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${alt}"><meta name="twitter:card" content="summary_large_image">`;

for (const [page, entry] of [["index.html", "main.tsx"], ["components.html", "components.tsx"], ["showcase.html", "showcase.tsx"], ["maker.html", "maker.ts"], ["jobs.html", "jobs.tsx"], ["uses.html", "uses.tsx"], ["stream.html", "stream.ts"], ["buddy.html", "buddy.ts"], ["chat.html", "chat.tsx"], ["explain.html", "explain.tsx"], ["game.html", "game.tsx"], ["make.html", "make.ts"], ["icons.html", "icons-page.ts"], ["city.html", "city.ts"], ["places.html", "places.ts"]]) {
  const { outputFiles } = await build({ entryPoints: [at(`demo/${entry}`)], outdir: at("site"), bundle: true, minify: true, format: "esm", target: "es2022", jsx: "automatic", write: false, plugins: [raw], define: { "process.env.NODE_ENV": '"production"' }, alias: { moodmark: at("dist/index.js"), "moodmark/react": at("dist/react.js"), "moodmark/tab": at("dist/tab.js"), "moodmark/icons": at("dist/icons.js"), "moodmark/icons/react": at("dist/icons-react.js"), "moodmark/worlds": at("dist/worlds/index.js") }, logLevel: "error" });
  const js = outputFiles.find((f) => f.path.endsWith(".js")).text, css = outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
  const html = readFileSync(at(`demo/${page}`), "utf8")
    .replace("data:,", () => `data:image/svg+xml,${encodeURIComponent(LOGOS[0].svg)}`)
    .replace(/<title>(.*?)<\/title><meta name=description content="(.*?)">/, page === "icons.html" ? share("icons-share.png", "Ten solid 3D icons") : page === "index.html" ? share("home-share.png", "A plant shop with a solid red bag that has two plants in it") : page === "city.html" ? share("city-share.png", "A small 3D city with giant red letters in the middle that spell mood mark") : share("share.png", "Four logos as solid objects: listening, thinking, talking and done"))
    .replace("<style>", () => `<style>${css}`)
    .replace("url(inter.woff2)", () => `url(data:font/woff2;base64,${font})`)
    .replace('<script type=module src="./main.js"></script>', () => `<script type=module>${js.replaceAll("</script", "<\\/script")}</script>`);
  writeFileSync(at(`site/${page}`), html);
  // Vercel shows 404.html for any missing address, however deep, so its links start at the root.
  if (page === "game.html") writeFileSync(at("site/404.html"), html.replaceAll('href="./', 'href="/'));
  console.log(`site/${page} ${Math.round(html.length / 1024)} KB`);
}
// The worlds on the home page load when they're needed.
await build({ entryPoints: [at("demo/places/live.ts")], outfile: at("site/live.js"), bundle: true, minify: true, format: "esm", target: "es2022", alias: { "moodmark/worlds": at("dist/worlds/index.js") }, logLevel: "error" });
// The steamroller on its own, for one line on any page.
await build({ stdin: { contents: 'import { roll } from "./roll"; void roll();', resolveDir: at("demo"), loader: "ts" }, outfile: at("site/roll.js"), bundle: true, minify: true, format: "iife", target: "es2022", logLevel: "error" });
