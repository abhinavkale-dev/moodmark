declare module "*?raw" { const text: string; export default text; }
declare module "*.css";
declare module "react-dom/client" { export function createRoot(element: Element): { render(node: import("react").ReactNode): void }; }
declare module "gifenc" {
  type Palette = number[][];
  export function quantize(rgba: Uint8Array, colors: number): Palette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette): Uint8Array;
  export function GIFEncoder(): { writeFrame(index: Uint8Array, width: number, height: number, options: { palette?: Palette; delay: number; transparent?: boolean; transparentIndex?: number; dispose?: number }): void; finish(): void; bytes(): Uint8Array<ArrayBuffer> };
}
