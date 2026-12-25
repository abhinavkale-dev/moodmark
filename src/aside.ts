/** What every job gets: a sheet to draw on, and `pause`, which lets the page draw between slices of work when there is no worker. */
export interface Kit { sheet(w: number, h: number): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D; pause(): Promise<void> | void }

const buffers = (made: unknown): Transferable[] => Object.values(made as object).flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer as ArrayBuffer] : []));
/**
 * Runs heavy work in a worker, so the page keeps moving. `run` and `parts` travel as text: they may only use their arguments.
 * Where a page or browser doesn't allow that, the work happens on the page itself.
 */
export function aside<P extends object, A extends unknown[], R extends object>(run: (kit: Kit & P, ...args: A) => R | Promise<R>, parts: P, pause: Kit["pause"] = () => {}, most = 2) {
  const jobs = new Map<number, { args: A; done(made: R): void; fail(why: unknown): void }>(); let team: Worker[] | undefined, count = 0, home: ReturnType<typeof setTimeout> | undefined;
  const kit: Kit & P = { ...parts, pause, sheet: (width, height) => Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true })! };
  const send = () => { team?.forEach((worker) => worker.terminate()); team = undefined; }, here = async (args: A) => run(kit, ...args);
  const alone = () => { send(); team = []; for (const [id, { args, done, fail }] of jobs) { jobs.delete(id); here(args).then(done, fail); } };
  const gather = () => {
    const text = `const kit={${Object.entries(parts).map(([name, part]) => `${name}:${part}`).join()},pause(){},sheet:(w,h)=>new OffscreenCanvas(w,h).getContext("2d",{willReadFrequently:true})},run=${run},buffers=${buffers};onmessage=async({data:[id,args]})=>{try{const made=await run(kit,...args);postMessage([id,made],buffers(made))}catch{postMessage([id])}}`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    try {
      team = Array.from({ length: Math.min(most, Math.max(1, navigator.hardwareConcurrency - 2)) }, () => {
        const worker = new Worker(url); worker.onerror = (e) => { e.preventDefault(); alone(); };
        worker.onmessage = ({ data: [id, made] }: MessageEvent<[number, R?]>) => { if (!made) { alone(); return; } jobs.get(id)?.done(made); jobs.delete(id); clearTimeout(home); if (!jobs.size) home = setTimeout(send, 5000); };
        return worker;
      });
    } catch { team = []; }
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  return (...args: A): Promise<R> => {
    if (!team) gather(); if (!team!.length) return here(args);
    clearTimeout(home); const id = count++; return new Promise<R>((done, fail) => { jobs.set(id, { args, done, fail }); try { team![id % team!.length]!.postMessage([id, args]); } catch { alone(); } });
  };
}
