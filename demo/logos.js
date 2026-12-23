// Three made-up marks, picked to be hard in different ways.
const petals = [...Array(6)].map((_, i) => { const a = i * Math.PI / 3; return `<circle cx="${(50 + 25 * Math.sin(a)).toFixed(2)}" cy="${(50 - 25 * Math.cos(a)).toFixed(2)}" r="17.5"/>`; }).join("");
export const LOGOS = [
  { name: "Pollen", note: "One bold shape", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><mask id="m"><rect width="100" height="100" fill="#fff"/><circle cx="50" cy="50" r="12" fill="#000"/></mask><g fill="#ff5630" mask="url(#m)">${petals}<circle cx="50" cy="50" r="24"/></g></svg>` },
  { name: "Harbor", note: "Four flat colors", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#1553d6" d="M8 8h40v40a40 40 0 0 1-40-40z"/><path fill="#ffb81f" d="M52 48a40 40 0 0 1 40-40v40z"/><circle cx="28" cy="72" r="20" fill="#12a178"/><path fill="#ef5da8" d="M52 52h40v20a20 20 0 0 1-40 0z"/></svg>` },
  { name: "Loopline", note: "Thin lines", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="#5b3df5" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 68c0-30 18-52 38-52s38 22 38 52"/><path d="M28 78c0-24 10-40 22-40s22 16 22 40"/><circle cx="50" cy="74" r="4.5" fill="#5b3df5" stroke="none"/><circle cx="50" cy="74" r="2"/></svg>` },
];
