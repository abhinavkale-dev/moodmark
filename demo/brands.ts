// Made-up brands for the showcase. Every mark is original.
const mark = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${body}</svg>`;

export const BRANDS = {
  tea: { name: "Assam Lane", svg: mark('<path fill="#1f7a4d" d="M23 44C8 40 3 27 6 10c13 1 20 11 17 34z"/><path fill="#8cc63f" d="M26 44c-1-17 5-27 17-29 3 15-3 26-17 29z"/>') },
  vet: { name: "Fernway Vets", svg: mark('<g fill="#ffc83d"><path d="M24 23c7 0 14 8 14 14 0 5-4 7-8 6-4-1-8-1-12 0s-8-1-8-6c0-6 7-14 14-14z"/><ellipse cx="8" cy="20" rx="4.6" ry="6" transform="rotate(-24 8 20)"/><ellipse cx="18" cy="11" rx="5" ry="7" transform="rotate(-7 18 11)"/><ellipse cx="30" cy="11" rx="5" ry="7" transform="rotate(7 30 11)"/><ellipse cx="40" cy="20" rx="4.6" ry="6" transform="rotate(24 40 20)"/></g>') },
  stream: { name: "ghostlight", svg: mark('<path fill="#fff" fill-rule="evenodd" d="M24 3c10 0 17 7 17 17v22c0 3-3 4-5 2l-3-3c-1-1-2-1-3 0l-4 3c-1 1-3 1-4 0l-4-3c-1-1-2-1-3 0l-3 3c-2 2-5 1-5-2V20C7 10 14 3 24 3zm-7 13a4 5 0 1 0 0 10 4 5 0 0 0 0-10zm14 0a4 5 0 1 0 0 10 4 5 0 0 0 0-10z"/>') },
  tape: { name: "Spoolhouse", svg: mark('<path fill="#e2482d" d="M7 8h34a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5h-4l-3-6H14l-3 6H7a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z"/><rect x="8" y="13" width="32" height="16" rx="8" fill="#fff3dc"/><circle cx="16" cy="21" r="4.500" fill="#3a1a10"/><circle cx="32" cy="21" r="4.500" fill="#3a1a10"/>') },
  plant: { name: "Potted", svg: mark('<path fill="#e2653b" d="M9 27h30l-3 15a4 4 0 0 1-4 3H16a4 4 0 0 1-4-3z"/><path fill="#2f9e5b" d="M22 27C22 15 15 8 4 8c0 12 7 19 18 19z"/><path fill="#6cc04a" d="M26 27C25 13 32 4 44 3c1 14-6 23-18 24z"/>') },
  cafe: { name: "Brightside Cafe", svg: mark(`<g fill="#ff9d1c"><circle cx="24" cy="24" r="10.500"/>${Array.from({ length: 8 }, (_, i) => `<rect x="21" y="2" width="6" height="9" rx="3" transform="rotate(${i * 45} 24 24)"/>`).join("")}</g>`) },
  gym: { name: "Northline Gym", svg: mark('<path fill="#e5202e" d="M29 2 7 27h13l-3 19 24-27H27z"/>') },
  books: { name: "Harbour Books", svg: mark('<path fill="#1f4fd8" d="M22 10C16 5 9 5 3 7v32c6-2 13-2 19 3z"/><path fill="#5fa8ff" d="M26 10c6-5 13-5 19-3v32c-6-2-13-2-19 3z"/>') },
};
export type Brand = (typeof BRANDS)[keyof typeof BRANDS];
