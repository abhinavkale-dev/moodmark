import { UNIT, trace } from "./edge.js";
import { N } from "./shape.js";

export type V3 = readonly [x: number, y: number, z: number];
/** Where a group of parts is. Turns are in radians, `s` is its size. Anything left out is at rest. */
export interface Pose { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; /** Its own light. */ glow?: number }
/** One solid part. Sizes are in meters: an icon is about 2 tall and stands around 0. */
export interface Part {
  group?: string; color: string; at?: V3; turn?: V3;
  /** An outline drawn in a 100 by 100 box, pushed back by `deep` or spun around its middle. */
  push?: string; spin?: string; deep?: number;
  /** How far its faces swell. */ puff?: number;
  box?: V3; ball?: number; /** Radius, then half its length. */ disc?: readonly [number, number]; /** Radius, then thickness. */ ring?: readonly [number, number]; /** A handle: radius, thickness and how long its legs are. */ arch?: readonly [number, number, number]; /** Radius, then half its length, lying along x. */ rod?: readonly [number, number];
  /** How round its edges are. */ round?: number; matte?: boolean; glow?: number;
}
export interface Drawing { parts: readonly Part[]; /** What each group turns around. */ pivots?: Record<string, V3>; /** Colors by name. `main` is the one people change. */ colors: Record<string, string>; /** How big it is drawn, so its move stays in the picture. */ size?: number; /** How far it floats off the ground. */ lift?: number; seconds: number; /** Poses by group; `all` is the whole icon. */ move(t: number): Record<string, Pose> }

const MOST = 26, LAYERS = 256;
type M = number[]; // 3 rows of 4
const mul = (a: M, b: M): M => { const o: M = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4]! * b[c]! + a[r * 4 + 1]! * b[4 + c]! + a[r * 4 + 2]! * b[8 + c]! + (c === 3 ? a[r * 4 + 3]! : 0)); return o; };
const move = (x: number, y: number, z: number): M => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const spun = ([x, y, z]: V3): M => { const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z); return mul(mul([cy, 0, sy, 0, 0, 1, 0, 0, -sy, 0, cy, 0], [1, 0, 0, 0, 0, cx, -sx, 0, 0, sx, cx, 0]), [cz, -sz, 0, 0, sz, cz, 0, 0, 0, 0, 1, 0]); };
const inverse = (m: M): M => { const [a, b, c, x, d, e, f, y, g, h, i, z] = m as [number, number, number, number, number, number, number, number, number, number, number, number], A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C, r = [A / D, (c * h - b * i) / D, (b * f - c * e) / D, B / D, (a * i - c * g) / D, (c * d - a * f) / D, C / D, (b * g - a * h) / D, (a * e - b * d) / D] as const; return [r[0], r[1], r[2], -(r[0] * x + r[1] * y + r[2] * z), r[3], r[4], r[5], -(r[3] * x + r[4] * y + r[5] * z), r[6], r[7], r[8], -(r[6] * x + r[7] * y + r[8] * z)]; };
const place = (p: Pose, [x, y, z]: V3): M => { const s = p.s ?? 1; return mul(mul(move(x + (p.x ?? 0), y + (p.y ?? 0), z + (p.z ?? 0)), spun([p.rx ?? 0, p.ry ?? 0, p.rz ?? 0])), mul([s * (p.sx ?? 1), 0, 0, 0, 0, s * (p.sy ?? 1), 0, 0, 0, 0, s * (p.sx ?? 1), 0], move(-x, -y, -z))); };
const inks = new Map<string, V3>();
const rgb = (c: string): V3 => { let v = inks.get(c); if (!v) { if (!/^#[\da-f]{6}$/i.test(c)) throw new Error(`moodmark: "${c}" isn't a color like #3b82f6.`); inks.set(c, (v = [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as V3)); } return v; };
/** `deep` and `soft` follow the main color, so one color changes the whole icon. */
export const palette = (colors: Record<string, string>, main?: string): Record<string, V3> => { const m = rgb(main ?? colors.main!), out: Record<string, V3> = { deep: m.map((v) => v * 0.5) as unknown as V3, soft: m.map((v) => 0.8 + v * 0.2 - (1 - v) * 0.16) as unknown as V3 }; for (const [k, c] of Object.entries(colors)) out[k] = rgb(c); out.main = m; return out; };

const VERTEX = "#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID%2*4-1,gl_VertexID/2*4-1,0,1);}";
const FRAGMENT = `#version 300 es
precision highp float;precision highp sampler2DArray;uniform sampler2DArray F;uniform vec2 R;uniform vec3 eye;uniform int count,rays;uniform float foot,shade;
uniform vec4 A[${MOST}],B[${MOST}],C[${MOST}],K[${MOST}],G[${MOST}],T[${MOST}],S[${MOST}];out vec4 O;
int who=0,on=0; // on: the parts worth checking from here
float slab(vec2 w,float r){w+=r;return min(max(w.x,w.y),0.)+length(max(w,0.))-r;}
vec2 cut(vec2 q,float l){vec2 c=clamp(q,-1.2,1.2);vec2 f=texture(F,vec3(c.x/2.5+.5,.5-c.y/2.5,l)).rg;return vec2(f.r+length(q-c),f.g);}
float part(int i,vec3 w){vec4 p4=vec4(w,1),k=K[i],g=G[i];vec3 p=vec3(dot(A[i],p4),dot(B[i],p4),dot(C[i],p4));float r=k.w,d;
 if(k.x<.5){vec2 f=cut(p.xy,k.y);d=slab(vec2(f.x,abs(p.z)-g.x-g.w*1.19*(sqrt(max(f.y,0.)+.03)-.173)),r);if(g.w>0.)d*=.6;}
 else if(k.x<1.5)d=cut(vec2(length(p.xz),p.y),k.y).x;
 else if(k.x<2.5){vec3 q=abs(p)-g.xyz+r;d=min(max(q.x,max(q.y,q.z)),0.)+length(max(q,0.))-r;}
 else if(k.x<3.5)d=length(p)-g.x;
 else if(k.x<4.5)d=slab(vec2(length(p.xy)-g.x,abs(p.z)-g.y),r);
 else if(k.x<5.5)d=length(vec2(length(p.xy)-g.x,p.z))-g.y;
 else if(k.x<6.5)d=p.y>0.?length(vec2(length(p.xy)-g.x,p.z))-g.y:length(vec3(abs(p.x)-g.x,min(p.y+g.z,0.),p.z))-g.y;
 else d=length(vec3(max(abs(p.x)-g.y,0.),p.yz))-g.x;
 return d*k.z;}
float map(vec3 p,float skip){float d=1e3;for(int i=0;i<count;i++){if((on>>i&1)==0)continue;float b=length(p-S[i].xyz)-S[i].w;if(b>=d)continue;if(b<skip)b=part(i,p);if(b<d){d=b;who=i;}}return d;}
void along(vec3 o,vec3 d,float wide){on=0;for(int i=0;i<count;i++){vec3 c=S[i].xyz-o;float t=max(dot(c,d),0.);if(length(c-d*t)<S[i].w+(t+S[i].w)*wide+.02)on|=1<<i;}}
void around(vec3 p,float r){on=0;for(int i=0;i<count;i++)if(length(p-S[i].xyz)<S[i].w+r)on|=1<<i;}
vec3 bend(vec3 p){vec2 s=vec2(.007,-.007);return normalize(s.xyy*map(p+s.xyy,.1)+s.yyx*map(p+s.yyx,.1)+s.yxy*map(p+s.yxy,.1)+s.xxx*map(p+s.xxx,.1));}
const vec3 L=normalize(vec3(-.55,.95,.62));
float shadow(vec3 p,float wide){along(p,L,wide);if(on==0)return 1.;float s=1.,k=.03;for(int i=0;i<22;i++){float h=map(p+L*k,max(.28,k*wide+.01));s=min(s,.5+.5*h/(k*wide+.004));if(s<=0.)break;k+=clamp(h*.8,.03,.22);if(k>3.4)break;}s=clamp(s,0.,1.);return s*s*(3.-2.*s);}
// A window behind the camera's left shoulder, a tall strip on the right, and a bright room.
float pane(vec3 e,vec3 at,vec2 size,float soft){vec3 z=normalize(at),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);float f=dot(e,z);if(f<=0.)return 0.;vec2 q=abs(vec2(dot(e,x),dot(e,y))/f)-size;float d=length(max(q,0.))+min(max(q.x,q.y),0.);return smoothstep(soft,-soft,d);}
vec3 room(vec3 e){vec3 c=mix(vec3(.12),vec3(.42,.44,.48),smoothstep(-.35,.75,e.y));return c+vec3(5.2,5.1,4.9)*pane(e,vec3(-.75,.95,.8),vec2(.42,.3),.07)+vec3(1.7,1.85,2.1)*pane(e,vec3(1.15,.3,.35),vec2(.13,.7),.09);}
vec4 ray(vec2 u){vec3 f=normalize(-eye),x=normalize(cross(f,vec3(0,1,0))),y=cross(x,f),d=normalize(f*6.6+x*u.x+y*u.y),o=eye;
 float t=length(eye)-2.1;bool hit=false;along(o,d,0.);if(on!=0)for(int i=0;i<130;i++){float h=map(o+d*t,.12);if(h<.0009){hit=true;break;}t+=h*.82;if(t>length(eye)+2.4)break;}
 if(!hit){if(d.y>=0.||shade<.5)return vec4(0);t=(foot-o.y)/d.y;vec3 p=o+d*t;if(dot(p.xz,p.xz)>6.)return vec4(0);
  float s=1.-shadow(p,.32),a=0.;around(p,.9);if(on!=0)for(int i=1;i<5;i++){float h=.11*float(i);a+=max(0.,1.-map(p+vec3(0,h,0),h)/h)*.3;}
  float e=min(s*.17+min(a,1.)*.34,.46)*smoothstep(2.3,1.2,length(p.xz))*smoothstep(1.12,.72,max(abs(u.x),abs(u.y)));return vec4(vec3(.10,.09,.16)*e,e);}
 vec3 p=o+d*t;int id=who;around(p,.12);vec3 n=bend(p),v=-d,al=T[id].rgb;float gloss=T[id].a;
 float dif=dot(n,L),sh=dif>-.2?shadow(p+n*.012,.2):0.,ao=1.,w=.62;around(p,.52);for(int i=1;i<6;i++){float h=.05*float(i);ao-=w*max(0.,h-map(p+n*h,h))*2.1;w*=.72;}ao=clamp(ao,.12,1.);
 float near=clamp((p.y-foot)*1.6,0.,1.);
 vec3 key=vec3(1.62,1.56,1.46)*max(dif*.86+.14,0.)*sh,sky=mix(vec3(.50,.47,.52),vec3(.80,.86,.98),n.y*.5+.5)*mix(.8,1.,near)*ao;
 // Light that goes in comes out more colorful, so shaded sides stay rich instead of gray.
 vec3 rich=al*mix(vec3(1),al/max(max(al.r,max(al.g,al.b)),.05),.35);
 vec3 c=al*key*.78+rich*sky*.72+rich*vec3(.16,.13,.12)*(1.-ao);
 float fr=.04+.62*pow(1.-max(dot(n,v),0.),5.);vec3 e=reflect(d,n);float clear=mix(.35,1.,smoothstep(0.,.22,map(p+e*.24+n*.02,.25)));
 c+=room(e)*fr*gloss*ao*clear;c+=vec3(1.)*pow(max(dot(n,normalize(v+L)),0.),22.)*.045*sh*gloss;
 // Bright spots keep their color and only the brightest go white, so gold never turns lime.
 float m=max(c.r,max(c.g,c.b)),top=m<.72?m:.72+.28*(1.-exp(-(m-.72)/.28));c=mix(c*top/max(m,1e-4),vec3(top),.8*smoothstep(1.,2.6,m));c=pow(max(c,0.),vec3(1./2.2));c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.1),0.);c=min(c,1.);return vec4(c,1);}
void main(){vec4 c=vec4(0);if(rays<2){c=(ray((gl_FragCoord.xy+vec2(-.25,.25)-.5*R)*2.32/R.y)+ray((gl_FragCoord.xy+vec2(.25,-.25)-.5*R)*2.32/R.y))*.5;}else for(int i=0;i<rays*rays;i++){vec2 j=(vec2(i%rays,i/rays)+.5)/float(rays)-.5;c+=ray((gl_FragCoord.xy+j-.5*R)*2.32/R.y);}vec2 m=abs(gl_FragCoord.xy/R-.5)*2.;O=c/float(rays*rays)*smoothstep(1.,.93,max(m.x,m.y));}`;

/** How high the pillow stands over each spot (the shape a stretched sheet takes when blown up), 0 to 1. */
function pillow(distance: Float32Array): Float32Array {
  const n = N / 2;
  /** Every `skip`-th spot, starting from a coarser answer when there is one: that settles in far fewer turns. */
  const blow = (skip: number, turns: number, pull: number, from?: Float32Array) => {
    const n = N / skip, u = new Float32Array(n * n), found: number[] = [];
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) if (distance[y * skip * N + x * skip]! < 0) { found.push(y * n + x); if (from) u[y * n + x] = from[(y >> 1) * (n / 2) + (x >> 1)]! * 4; }
    const inside = Int32Array.from(found), last = inside.length - 1;
    for (let turn = 0; turn < turns; turn++) for (let k = 0, back = (turn + 1) & 2; k <= last; k++) { const i = inside[back ? last - k : k]!; u[i]! += pull * ((u[i - 1]! + u[i + 1]! + u[i - n]! + u[i + n]! + 1) / 4 - u[i]!); }
    return { u, inside };
  };
  const { u, inside } = blow(2, 70, 1.9, blow(4, 130, 1.88).u);
  for (let turn = 0; turn < 3; turn++) { const was = u.slice(); for (const i of inside) u[i] = (was[i]! * 4 + 2 * (was[i - 1]! + was[i + 1]! + was[i - n]! + was[i + n]!) + was[i - n - 1]! + was[i - n + 1]! + was[i + n - 1]! + was[i + n + 1]!) / 16; }
  const top = u.reduce((a, b) => Math.max(a, b), 1e-6), at = (x: number, y: number) => u[Math.min(n - 1, y) * n + Math.min(n - 1, x)]!;
  return Float32Array.from(distance, (_, i) => { const x = (i % N) >> 1, y = ((i / N) | 0) >> 1, fx = (i % N) & 1 ? 0.5 : 0, fy = ((i / N) | 0) & 1 ? 0.5 : 0; return ((at(x, y) * (1 - fx) + at(x + 1, y) * fx) * (1 - fy) + (at(x, y + 1) * (1 - fx) + at(x + 1, y + 1) * fx) * fy) / top; });
}

/** Draws icons one at a time on a single hidden canvas, so a page full of them needs one graphics context. */
export class Studio {
  readonly canvas = document.createElement("canvas");
  private g: WebGL2RenderingContext; private spots: Record<string, WebGLUniformLocation | null> = {}; private room = 0; private sheet: WebGLTexture | null = null; private layers = new Map<string, { at: number; w: number; h: number }>(); private paper = Object.assign(document.createElement("canvas"), { width: N, height: N }).getContext("2d", { willReadFrequently: true })!;
  constructor() {
    const g = this.canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true }); if (!g) throw new Error("moodmark: this browser can't draw 3D here."); this.g = g;
    const p = g.createProgram()!; for (const [type, source] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = g.createShader(type)!; g.shaderSource(s, source); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(`moodmark: ${g.getShaderInfoLog(s)}`); g.attachShader(p, s); }
    g.linkProgram(p); g.useProgram(p); for (const name of ["R", "eye", "count", "rays", "foot", "shade", ..."ABCKGTS"]) this.spots[name] = g.getUniformLocation(p, name);
    this.grow(g.getExtension("EXT_color_buffer_float") ? 8 : 96);
  }
  /** Makes room for more outlines and moves the old ones over, so a page with one icon stays light. */
  private grow(room: number) {
    const g = this.g, old = this.sheet, kinds = g.TEXTURE_2D_ARRAY; if (room > LAYERS) throw new Error("moodmark: too many outlines."); this.sheet = g.createTexture(); g.bindTexture(kinds, this.sheet); g.texStorage3D(kinds, 1, g.RG16F, N, N, room);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(kinds, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(kinds, k, g.CLAMP_TO_EDGE);
    if (old) { const f = g.createFramebuffer(); g.bindFramebuffer(g.READ_FRAMEBUFFER, f); for (let i = 0; i < this.room; i++) { g.framebufferTextureLayer(g.READ_FRAMEBUFFER, g.COLOR_ATTACHMENT0, old, 0, i); g.copyTexSubImage3D(kinds, 0, 0, 0, i, 0, 0, N, N); } g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.deleteFramebuffer(f); g.deleteTexture(old); }
    this.room = room;
  }
  get lost() { return this.g.isContextLost(); }
  private layer(path: string, puffed: boolean) {
    const key = `${path}${puffed}`; let found = this.layers.get(key); if (found) return found;
    if (this.layers.size >= this.room) this.grow(this.room * 2);
    const d = trace(path, this.paper), h = puffed ? pillow(d) : undefined, both = new Float32Array(N * N * 2); let w = 0, t = 0;
    for (let i = 0; i < d.length; i++) { both[i * 2] = d[i]!; both[i * 2 + 1] = h?.[i] ?? 0; if (d[i]! < 0) { w = Math.max(w, Math.abs((i % N) - N / 2)); t = Math.max(t, Math.abs(((i / N) | 0) - N / 2)); } }
    this.layers.set(key, (found = { at: this.layers.size, w: w * UNIT, h: t * UNIT })); this.g.texSubImage3D(this.g.TEXTURE_2D_ARRAY, 0, 0, 0, found.at, N, N, 1, this.g.RG, this.g.FLOAT, both); return found;
  }
  /** Prepares one outline this icon still needs. True once it has them all, so a page of icons can spread the work over frames. */
  prepare(icon: Drawing) {
    const next = icon.parts.find((p) => { const cut = p.push ?? p.spin; return cut && !this.layers.has(`${cut}${!!p.puff}`); });
    if (next) this.layer((next.push ?? next.spin)!, !!next.puff); return !next;
  }
  /** Puts the last drawing, `side` pixels wide, on a 2D canvas that is `to` wide. */
  copy(paper: CanvasRenderingContext2D, side: number, to = side) { paper.drawImage(this.canvas, 0, this.canvas.height - side, side, side, 0, 0, to, to); }
  /** Draws one icon, `side` pixels across, with `rays` by `rays` rays for each pixel, or 2 when `rays` is 1. */
  draw(icon: Drawing, poses: Record<string, Pose>, colors: Record<string, V3>, side: number, rays: number, shadow: boolean) {
    const g = this.g, n = icon.parts.length, rows = [0, 1, 2].map(() => new Float32Array(MOST * 4)), K = new Float32Array(MOST * 4), G = new Float32Array(MOST * 4), T = new Float32Array(MOST * 4), S = new Float32Array(MOST * 4); if (n > MOST) throw new Error("moodmark: too many parts.");
    const foot = -1 - (icon.lift ?? 0), all = { ...poses.all, s: (poses.all?.s ?? 1) * (icon.size ?? 1) }, root = place(all, icon.pivots?.all ?? [0, -1, 0]); let count = 0;
    for (const p of icon.parts) {
      const pose = (p.group && poses[p.group]) || {}, size = (pose.s ?? 1) * all.s; if (size < 0.02) continue;
      const m = mul(mul(root, place(pose, (p.group && icon.pivots?.[p.group]) || [0, 0, 0])), mul(move(...(p.at ?? [0, 0, 0])), spun(p.turn ?? [0, 0, 0]))), i = count++ * 4, inv = inverse(m);
      for (const r of [0, 1, 2]) rows[r]!.set(inv.slice(r * 4, r * 4 + 4), i);
      const cut = p.push ?? p.spin, layer = cut ? this.layer(cut, !!p.puff) : undefined, deep = p.deep ?? 0.2, squeeze = Math.min(pose.sx ?? 1, pose.sy ?? 1) * Math.min(all.sx ?? 1, all.sy ?? 1), stretch = Math.max(pose.sx ?? 1, pose.sy ?? 1) * Math.max(all.sx ?? 1, all.sy ?? 1);
      let kind = 0, a = 0, b = 0, c = 0, reach = 0, round = p.round ?? 0.05;
      if (p.push) { a = deep; reach = Math.hypot(layer!.w, layer!.h, deep + (p.puff ?? 0)); } else if (p.spin) { kind = 1; reach = Math.hypot(layer!.w, layer!.h); }
      else if (p.box) { kind = 2; [a, b, c] = p.box; reach = Math.hypot(a, b, c); round = Math.min(round, a, b, c); } else if (p.ball) { kind = 3; a = reach = p.ball; } else if (p.disc) { kind = 4; [a, b] = p.disc; reach = Math.hypot(a, b); round = Math.min(round, a, b); }
      else if (p.ring) { kind = 5; [a, b] = p.ring; reach = a + b; } else if (p.arch) { kind = 6; [a, b, c] = p.arch; reach = Math.hypot(a, c) + b; } else if (p.rod) { kind = 7; [a, b] = p.rod; reach = a + b; }
      const ink = colors[p.color] ?? rgb(p.color), light = 1 + (p.glow ?? 0) + (pose.glow ?? 0);
      K.set([kind, layer?.at ?? 0, size * squeeze, round], i); G.set([a, b, c, p.puff ?? 0], i); T.set([ink[0] * light, ink[1] * light, ink[2] * light, p.matte ? 0.25 : 1], i); S.set([m[3]!, m[7]!, m[11]!, reach * size * stretch + 0.01], i);
    }
    if (this.canvas.height < side) this.canvas.width = this.canvas.height = side; // only grows: a new size is slow
    g.clear(g.COLOR_BUFFER_BIT); /* or the last, larger picture shows along the edge */ g.viewport(0, 0, side, side); g.uniform2f(this.spots.R!, side, side); const yaw = 0.5, pitch = 0.3, far = 8.6; g.uniform3f(this.spots.eye!, Math.sin(yaw) * Math.cos(pitch) * far, Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
    g.uniform1i(this.spots.count!, count); g.uniform1i(this.spots.rays!, rays); g.uniform1f(this.spots.foot!, foot); g.uniform1f(this.spots.shade!, shadow ? 1 : 0);
    [...rows, K, G, T, S].forEach((v, i) => g.uniform4fv(this.spots["ABCKGTS"[i]!]!, v)); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
