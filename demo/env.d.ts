declare module "*?raw" { const text: string; export default text; }
declare module "*.css";
declare module "react-dom/client" { export function createRoot(element: Element): { render(node: import("react").ReactNode): void }; }
