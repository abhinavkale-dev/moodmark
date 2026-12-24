// Original characters and icons for the use cases.
const draw = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${body}</svg>`;
const eyes = (x: number, y: number, gap: number, r = 3) => `<g fill="#16181d"><circle cx="${x - gap}" cy="${y}" r="${r}"/><circle cx="${x + gap}" cy="${y}" r="${r}"/></g>`;

export const PIP = { name: "Pip", svg: draw(`<path fill="#ff7a59" d="M24 5c2-4 7-4 8-1-3 0-4 2-4 4 9 2 16 10 16 20 0 11-8 17-20 17S4 39 4 28C4 17 12 8 24 7z"/>${eyes(24, 25, 7.5)}<path fill="#16181d" d="M18 32h12c0 4-3 6-6 6s-6-2-6-6z"/>`) };
export const MISO = { name: "Miso", svg: draw(`<path fill="#7b5cff" d="M7 4c5 1 9 4 11 7h12c2-3 6-6 11-7 2 6 2 11 1 15 1 3 2 6 2 9 0 11-8 17-20 17S4 39 4 28c0-3 1-6 2-9-1-4-1-9 1-15z"/><ellipse cx="24" cy="34" rx="10" ry="7" fill="#e9e3ff"/>${eyes(24, 24, 8.5)}<path fill="#ff8fb0" d="M21 30h6l-3 4z"/>`) };
export const FERN = { name: "Fern", svg: draw(`<path fill="#35b56a" d="M13 5a9 9 0 0 1 8.500 6h5A9 9 0 1 1 41 20c2 3 4 7 4 11 0 9-9 14-21 14S3 40 3 31c0-4 1-8 4-11a9 9 0 0 1 6-15z"/><circle cx="13" cy="14" r="5.500" fill="#fff"/><circle cx="35" cy="14" r="5.500" fill="#fff"/>${eyes(24, 14.5, 11, 2.8)}<path fill="none" stroke="#125c33" stroke-width="3" stroke-linecap="round" d="M14 30c5 6 15 6 20 0"/>`) };

export const BROWSER = { id: "browser", name: "Browser", svg: draw(`<path fill="#2f6bff" d="M9 6h30a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z"/><path fill="#fff" d="M7 17h34v18a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z"/><g fill="#fff"><circle cx="10" cy="11.500" r="2"/><circle cx="17" cy="11.500" r="2"/></g>${eyes(24, 26, 7)}`) } as const;
export const SERVER = { id: "server", name: "Server", svg: draw(`<path fill="#ff8a3d" d="M13 3h22a5 5 0 0 1 5 5v32a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z"/><rect x="13" y="8" width="22" height="16" rx="4" fill="#fff1e3"/>${eyes(24, 16, 5.5)}<g fill="#7a3206"><rect x="13" y="29" width="22" height="4" rx="2"/><rect x="13" y="36" width="13" height="4" rx="2"/></g>`) } as const;
export const DATABASE = { id: "database", name: "Database", svg: draw(`<path fill="#1fa971" d="M24 3c11 0 18 3 18 7v28c0 4-7 7-18 7S6 42 6 38V10c0-4 7-7 18-7z"/><ellipse cx="24" cy="10.500" rx="14" ry="4" fill="#a9efcf"/><path fill="none" stroke="#0d6b45" stroke-width="3" stroke-linecap="round" d="M11 33c6 3 20 3 26 0"/>${eyes(24, 23.5, 7)}`) } as const;

export const ICONS = {
  flame: draw('<path fill="#ff6a1f" d="M25 2c2 9 15 14 15 27a16 16 0 0 1-32 0c0-7 4-11 7-15 1 4 2 6 5 7 1-7 1-12 5-19z"/><path fill="#ffd34d" d="M25 23c1 5 7 7 7 13a8 8 0 0 1-16 0c0-5 6-7 9-13z"/>'),
  bell: draw('<path fill="#ffb91f" d="M24 3a4 4 0 0 1 4 4c6 2 9 7 9 13v9l5 6v3H6v-3l5-6v-9c0-6 3-11 9-13a4 4 0 0 1 4-4z"/><path fill="#b8590a" d="M17 40h14a7 6 0 0 1-14 0z"/>'),
  cart: draw('<path fill="none" stroke="#2456e6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M4 7h6l5 23h22l5-16H13"/><path fill="#2456e6" d="M12 14h30l-5 16H15z"/><circle cx="18" cy="40" r="4.500" fill="#16181d"/><circle cx="34" cy="40" r="4.500" fill="#16181d"/>'),
  heart: draw('<path fill="#f0315c" d="M24 44C10 34 3 26 3 16A11 11 0 0 1 24 11a11 11 0 0 1 21 5c0 10-7 18-21 28z"/>'),
  rocket: draw('<path fill="#0fa37f" d="M24 3 42 22H32v14H16V22H6z"/><rect x="13" y="40" width="22" height="6" rx="3" fill="#0b5c49"/>'),
  bin: draw('<path fill="#8a94a6" d="M9 15h30l-3 27a4 4 0 0 1-4 3H16a4 4 0 0 1-4-3z"/><path fill="#4a5364" d="M6 8h11l2-4h10l2 4h11v5H6z"/><g fill="#e8ecf2"><rect x="17" y="21" width="3.500" height="17" rx="1.700"/><rect x="27.500" y="21" width="3.500" height="17" rx="1.700"/></g>'),
  medal: draw('<path fill="#d8332f" d="M12 2h9l5 16-7 3zM36 2h-9l-5 16 7 3z"/><circle cx="24" cy="31" r="15" fill="#f0a92b"/><path fill="#fff1c2" d="m24 21 3 6.500 7 .8-5.200 4.900 1.400 7L24 36.800 17.800 40.200l1.400-7L14 28.300l7-.8z"/>'),
};
