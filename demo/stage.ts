import { UNIT, spread } from "../src/edge";
import { N, type Shape } from "../src/shape";
import { measured } from "./measure";

export type V3 = [number, number, number];
/** One solid piece of a world, in meters. `at` is the middle of its foot, or its center with `hub`. */
export interface Piece {
  at: V3; color?: string;
  /** What it is: an outline pushed back (or spun around its middle), a ball, or a rounded box. */
  svg?: string; spin?: boolean; ball?: boolean; box?: V3;
  tall?: number; wide?: number; thick?: number; sx?: number; sy?: number; yaw?: number; tip?: number; roll?: number; hub?: boolean;
  /** Bumps on a ball. */ lump?: number; /** Rows of roof tiles. */ rows?: number; /** Its own light, or -1 for an even color. */ glow?: number; seed?: number;
  /** Depth on its own, for balls and spun outlines. */ sz?: number; /** Drawn with an ink line around it, on a real page. */ inked?: boolean; /** Roundness of its edges in meters, so parts of one thing match. */ edge?: number;
  /** How far the wind moves it. */ sway?: number; phase?: number;
}
export interface Shot { eye: V3; look: V3; /** Up and down, in degrees. */ fov: number; focus: V3; blur: number; roll?: number }
/** A camera lined up with a web page that lies on the ground. */
export interface Over { V: M4; P: M4; eye: V3; near: number; far: number }
export interface World { /** Draws only the pieces and their shadows, to sit on top of a real page. */ over?: Over; time: number; /** Shadows fall this far around the focus. */ reach: number; sky: [string, string]; ground: string; sun: V3; warm: string; fog: number; /** Never changes, so it is packed once. */ fixed: Piece[]; pieces: Piece[]; shot: Shot }

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
export type M4 = Float32Array<ArrayBuffer>;
const mul = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!; return o; };
export const invert = (m: M4): M4 => DOMMatrix.fromFloat32Array(m).inverse().toFloat32Array();
export const view = (eye: V3, look: V3, roll = 0): M4 => { const f = unit(sub(look, eye)), s0 = unit(cross(f, [0, 1, 0])), u0 = cross(s0, f), c = Math.cos(roll), n = Math.sin(roll), s = s0.map((v, i) => v * c + u0[i]! * n) as V3, u = u0.map((v, i) => v * c - s0[i]! * n) as V3; return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1]); };
export const NEAR = 0.15, FAR = 160; const DEEP = 120;
export const lens = (fov: number, ratio: number): M4 => { const f = 1 / Math.tan((fov * Math.PI) / 360); return new Float32Array([f / ratio, 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0]); };
const flat = (half: number): M4 => new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / DEEP, 0, 0, 0, -1, 1]);
const inks = new Map<string, V3>(), rgb = (c: string): V3 => { let v = inks.get(c); if (!v) inks.set(c, (v = [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2) as V3)); return v; };

// Outlines. Things people pick go through moodmark's own shaping; letters and scenery only need an edge, which is far quicker.
interface Cut { distance: Float32Array; image: HTMLImageElement | HTMLCanvasElement; box: [x0: number, y0: number, x1: number, y1: number]; /** Where its ink is, in pixels. */ trim?: Bounds; bevel: number; ink: V3; /** Paint, in pixels. */ side: number; /** Color runs past the edge, so sides never pick up the background. */ bleed?: boolean }
type Bounds = readonly [x0: number, y0: number, x1: number, y1: number];
const cuts = new Map<string, Cut>(), asked = new Map<string, Promise<void>>();
/** Lets a page lend shapes it has already made, before an outline is traced here. */
export const lent: { shaped(svg: string): Shape | undefined; shaping(svg: string): boolean } = { shaped: () => undefined, shaping: () => false };
/** Drops outlines nobody shows any more. */
export const forget = (svgs: string[]) => { for (const svg of svgs) { cuts.delete(svg); asked.delete(svg); } };
const bounds = (data: Float32Array | Uint8ClampedArray, w: number, step: number, inside: (v: number) => boolean): Bounds => { let x0 = w, x1 = 0, y0 = 1e9, y1 = 0; for (let i = 0; i * step < data.length; i++) if (inside(data[i * step + step - 1]!)) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1 + 1, y1 + 1] as const; };
const sheetOf = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true })!;
const inked = (image: HTMLImageElement | HTMLCanvasElement) => { let g = image instanceof HTMLCanvasElement ? image.getContext("2d") : null; if (!g) { g = sheetOf(image.width, image.height); g.drawImage(image, 0, 0); } return bounds(g.getImageData(0, 0, image.width, image.height).data, image.width, 4, (a) => a > 30); };
/** Distance to the true edge between pixels, so long shallow curves have no steps. Soft edges are fine: only where they are half see-through counts. */
function exact(data: Uint8ClampedArray) {
  const a = (x: number, y: number) => data[(Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))) * 4 + 3]! / 255, field = new Float64Array(N * N).fill(1e9), nearest = new Int32Array(N * N), edge = new Float32Array(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const v = a(x, y) - 0.5; if (![a(x - 1, y), a(x + 1, y), a(x, y - 1), a(x, y + 1)].some((o) => (o >= 0.5) !== (v >= 0))) continue;
    const gx = (2 * (a(x + 1, y) - a(x - 1, y)) + a(x + 1, y - 1) - a(x - 1, y - 1) + a(x + 1, y + 1) - a(x - 1, y + 1)) / 8, gy = (2 * (a(x, y + 1) - a(x, y - 1)) + a(x - 1, y + 1) - a(x - 1, y - 1) + a(x + 1, y + 1) - a(x + 1, y - 1)) / 8, steep = Math.hypot(gx, gy) || 1, off = Math.min(1, Math.max(-1, -v / steep));
    edge.set([x + (gx / steep) * off, y + (gy / steep) * off, gx / steep, gy / steep], i * 4); field[i] = 0; nearest[i] = i;
  }
  spread(field, nearest);
  return Float32Array.from(field, (_, i) => { const e = nearest[i]! * 4, x = (i % N) - edge[e]!, y = ((i / N) | 0) - edge[e + 1]!, far = Math.hypot(x, y); return (far < 3 ? -(x * edge[e + 2]! + y * edge[e + 3]!) : data[i * 4 + 3]! < 127.5 ? far : -far) * UNIT; });
}
/** Reads the edge of a letter or a piece of scenery, once. Pages that block inline images need it already `drawn`. Big things seen up close need it `smooth`. */
export function outline(svg: string, drawn?: HTMLCanvasElement, smooth = 0): Promise<void> {
  let job = asked.get(svg);
  if (!job) asked.set(svg, (job = (async () => {
    const image = drawn ?? new Image(); if (image instanceof HTMLImageElement) { image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace(/viewBox="0 0 ([\d.]+) ([\d.]+)"/, (all, w, h) => { const k = 512 / Math.max(+w, +h); return `width="${Math.round(+w * k)}" height="${Math.round(+h * k)}" ${all}`; }))}`;
    await image.decode(); }
    let distance: Float32Array, trim: Bounds;
    if (smooth) { trim = inked(image); const [x0, y0, x1, y1] = trim, w = x1 - x0, h = y1 - y0, fit = (N * 0.86) / Math.max(w, h), g = sheetOf(N, N); g.imageSmoothingQuality = "high"; g.drawImage(image, x0, y0, w, h, (N - w * fit) / 2, (N - h * fit) / 2, w * fit, h * fit); distance = exact(g.getImageData(0, 0, N, N).data); }
    else { const made = await measured(image, N); trim = made.trim; distance = made.distance; for (let i = 0; i < distance.length; i++) distance[i]! *= UNIT; }
    const w = trim[2] - trim[0], h = trim[3] - trim[1], fit = (N * 0.86) / Math.max(w, h);
    for (let turn = 0; turn < smooth; turn++) for (const step of [1, N]) { const was = distance.slice(); for (let i = 2 * step; i < N * N - 2 * step; i++) distance[i] = (was[i - 2 * step]! + was[i + 2 * step]! + 4 * (was[i - step]! + was[i + step]!) + 6 * was[i]!) / 16; }
    const bw = (w * fit * UNIT) / 2, bh = (h * fit * UNIT) / 2;
    cuts.set(svg, { distance, image, box: [-bw, -bh, bw, bh], bevel: Math.min(0.075, Math.max(0.018, -Math.min(...sample(distance)) * 0.9)) * 0.75, ink: [1, 1, 1], trim, side: drawn ? Math.min(1024, Math.max(512, w, h)) : 512, bleed: smooth > 0 });
  })()));
  return job;
}
const sample = (d: Float32Array) => { const out: number[] = []; for (let i = 0; i < d.length; i += 7) out.push(d[i]!); return out; };
function cut(svg: string): Cut | undefined {
  let known = cuts.get(svg);
  const shape = known ? undefined : lent.shaped(svg);
  if (shape) { const [x0, y0, x1, y1] = bounds(shape.distance, N, 1, (d) => d < 0); cuts.set(svg, (known = { distance: shape.distance, image: shape.image, box: [x0 * UNIT - 1.25, 1.25 - y1 * UNIT, x1 * UNIT - 1.25, 1.25 - y0 * UNIT], bevel: shape.form[3] * 0.75, ink: shape.ink, side: 1024 })); }
  else if (!known && !lent.shaping(svg)) void outline(svg);
  return known;
}
/** Waits for the edges of all of these. */
export async function outlined(pieces: Piece[]) { for (const svg of new Set(pieces.flatMap((p) => p.svg ?? []))) if (!lent.shaping(svg)) await outline(svg); }
/** Width over height of an outline, or 1 until it is ready. */
export const aspect = (svg: string) => { const c = cut(svg); return c ? (c.box[2] - c.box[0]) / (c.box[3] - c.box[1]) : 1; };

export const SOFT = (fine: boolean) => `
uniform highp sampler2D shade;uniform mat4 sunM;uniform vec3 sun,warm,skyHi,skyLo,bounce,eye;uniform float fog,span;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float lit(vec3 p,vec3 n){vec4 q=sunM*vec4(p+n*.05,1);vec3 s=q.xyz*.5+.5;if(any(greaterThan(abs(s-.5),vec3(.499))))return 1.;
 float a0=hash(gl_FragCoord.xy)*6.283,z=s.z-.0006,block=0.,count=0.;
 for(int i=0;i<${fine ? 14 : 6};i++){float a=a0+float(i)*2.39996,r=sqrt((float(i)+.5)/${fine ? "14." : "6."})*.012/span;float d=texture(shade,s.xy+vec2(cos(a),sin(a))*r).r;if(d<z){block+=d;count++;}}
 if(count<1.)return 1.;float w=clamp((z-block/count)*.32,.0005,.011)/span,sum=0.;
 for(int i=0;i<${fine ? 28 : 12};i++){float a=a0+float(i)*2.39996,r=sqrt((float(i)+.5)/${fine ? "28." : "12."})*w;sum+=step(z,texture(shade,s.xy+vec2(cos(a),sin(a))*r).r);}vec2 m=abs(s.xy-.5);return mix(sum/${fine ? "28." : "12."},1.,smoothstep(.36,.48,max(m.x,m.y)));}
vec3 paint(vec3 al,vec3 p,vec3 n,float gloss){vec3 v=normalize(eye-p),h=normalize(v+sun);float s=lit(p,n),d=max(dot(n,sun),0.)*s;
 vec3 amb=mix(bounce*.62,mix(skyLo,skyHi,.5)*.72,n.y*.5+.5);
 vec3 c=al*(warm*d*2.1+amb*.78);float f=pow(1.-max(dot(n,v),0.),5.);
 c+=warm*pow(max(dot(n,h),0.),70.)*.55*s*gloss+skyHi*f*.28*gloss;return c;}
vec3 haze(vec3 c,vec3 p){float d=length(p-eye);return mix(c,skyLo,1.-exp(-d*d*fog*fog));}`;
const FLAT = (way: string) => `flat ${way} vec4 r0,r1,r2,mi,ha,ti,ki;flat ${way} vec3 lo_;flat ${way} float glow,line;${way} vec3 lp;`;
const BODY_V = `#version 300 es
layout(location=0)in vec3 corner;layout(location=1)in vec4 a0;layout(location=2)in vec4 a1;layout(location=3)in vec4 a2;layout(location=4)in vec4 a3;layout(location=5)in vec4 a4;layout(location=6)in vec4 a5;layout(location=7)in vec4 a6;layout(location=8)in vec4 a7;
uniform mat4 VP;uniform vec3 from,along;uniform float ortho,time;${FLAT("out")}
void main(){r0=a0;r1=a1;r2=a2;mi=a3;ha=a4;ti=a5;ki=a6;glow=a7.x;line=a7.w;r0.w+=a7.y*sin(time*2.1+a7.z);lp=mi.xyz+corner*ha.xyz;vec4 q=vec4(lp,1);
 mat3 I=inverse(transpose(mat3(r0.xyz,r1.xyz,r2.xyz)));lo_=ortho>.5?normalize(I*along):I*(from-vec3(r0.w,r1.w,r2.w));gl_Position=VP*vec4(dot(r0,q),dot(r1,q),dot(r2,q),1);}`;
const BODY_F = (fine: boolean, casts: boolean, over = false) => `#version 300 es
precision highp float;uniform sampler2D F,C;uniform mat4 VP;uniform float ortho;${FLAT("in")}layout(location=0)out vec4 O;${SOFT(fine)}
#define kind ki.x
#define lump ki.y
#define seed ki.z
#define rows ki.w
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define H(k) fract(sin(dot(i,vec3(1,57,113))+k)*43758.5453)
 return mix(mix(mix(H(0.),H(1.),f.x),mix(H(57.),H(58.),f.x),f.y),mix(mix(H(113.),H(114.),f.x),mix(H(170.),H(171.),f.x),f.y),f.z);}
float map(vec3 p){if(kind>.5&&kind<1.5){float b=lump>0.?lump*(sin(p.x*4.6+seed)*sin(p.y*5.1+seed*1.7)*sin(p.z*4.9+seed*.6)*1.3+.55*sin(p.x*10.+seed)*sin(p.y*9.+seed)*sin(p.z*11.+seed)):0.;return(length(p)-1.+b)*(lump>0.?.7:1.);}
 if(kind>1.5&&kind<2.5){vec3 q=abs(p-mi.xyz)-ha.xyz+.005+ha.w;return min(max(q.x,max(q.y,q.z)),0.)+length(max(q,0.))-ha.w;}
 if(kind>2.5)p=vec3(mi.x+length(vec2(p.x-mi.x,p.z)),p.y,0);
 vec2 c=clamp(p.xy,-1.22,1.22);float d=texture(F,c/2.5+.5).r+length(p.xy-c);if(kind>2.5)return d;vec2 q=vec2(d+ha.w,abs(p.z)-mi.w+ha.w);return min(max(q.x,q.y),0.)+length(max(q,0.))-ha.w;}
void main(){vec3 d=ortho>.5?lo_:normalize(lp-lo_),o=ortho>.5?lp-d*2.5*length(ha.xyz):lo_;
 vec3 a=(mi.xyz-ha.xyz-o)/d,b=(mi.xyz+ha.xyz-o)/d,lo=min(a,b),hi=max(a,b);float t=max(max(lo.x,max(lo.y,lo.z)),0.),e=min(hi.x,min(hi.y,hi.z));bool hit=false;
 for(int i=0;i<${casts ? 48 : fine ? 90 : 56};i++){float h=map(o+d*t);if(h<${casts ? ".004" : ".0014"}){hit=true;break;}t+=max(h*.9,${casts ? ".004" : ".0012"});if(t>e)break;}
 if(!hit)discard;vec3 q=o+d*t;vec4 q1=vec4(q,1);vec3 p=vec3(dot(r0,q1),dot(r1,q1),dot(r2,q1));vec4 c=VP*vec4(p,1);gl_FragDepth=c.z/c.w*.5+.5;
 ${casts ? "O=vec4(1);}" : `vec2 s=vec2(.006,-.006);vec3 n=normalize(s.xyy*map(q+s.xyy)+s.yyx*map(q+s.yyx)+s.yxy*map(q+s.yxy)+s.xxx*map(q+s.xxx));
 mat3 A=mat3(r0.xyz,r1.xyz,r2.xyz);vec3 wn=normalize(inverse(A)*n);vec3 al=ti.rgb;if(kind>2.5)q=vec3(mi.x+length(vec2(q.x-mi.x,q.z)),q.y,0);
 if(ti.w<.5){vec2 g=vec2(texture(F,(q.xy+vec2(.01,0))/2.5+.5).r-texture(F,(q.xy-vec2(.01,0))/2.5+.5).r,texture(F,(q.xy+vec2(0,.01))/2.5+.5).r-texture(F,(q.xy-vec2(0,.01))/2.5+.5).r);float in_=max(texture(F,q.xy/2.5+.5).r+.028,0.);q.xy-=normalize(g+1e-5)*in_;vec2 wide=2.*(ha.xy-.02);al=pow(textureLod(C,(q.xy-mi.xy)/wide+.5,clamp(log2(length(fwidth(q.xy))/wide.x*float(textureSize(C,0).x))-1.,0.,5.)).rgb,vec3(2.2));}
 if(lump>0.&&glow>=0.)al*=.62+.7*n3(q*9.+seed)*(.6+.6*n3(q*23.));${over ? "" : "else al*=.9+.2*n3(p*2.3+seed);"}
 if(rows>0.){float y=q.x*rows,k=floor(y),z=q.z*rows*.8+mod(k,2.)*.5;al*=(.72+.34*smoothstep(0.,.35,fract(y))*smoothstep(0.,.12,fract(z)))*(.82+.36*fract(sin(dot(vec2(k,floor(z)),vec2(12.9,78.2)))*4375.5));}
 O=vec4(haze(paint(al,p,wn,lump>0.?.12:.55)+al*max(glow,0.),p),${over ? "1.+line" : "1"});}`}`;
// On a real page the ground is the page itself, so only its shadows are drawn.
const PAGE_F = `#version 300 es
precision highp float;in vec2 uv;uniform mat4 VP,VI;layout(location=0)out vec4 O;${SOFT(false)}
void main(){vec4 a=VI*vec4(uv,-1,1),b=VI*vec4(uv,1,1);vec3 r=normalize(b.xyz/b.w-a.xyz/a.w);O=vec4(0);gl_FragDepth=1.;if(r.y>-.004)return;
 vec3 p=eye-r*eye.y/r.y;vec4 k=VP*vec4(p,1);gl_FragDepth=min(k.z/k.w*.5+.5,1.);O=vec4(0,0,0,(1.-lit(p,vec3(0,1,0)))*.34);}`;
export const QUAD_V = `#version 300 es
out vec2 uv;void main(){uv=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);gl_Position=vec4(uv,0,1);}`;
// Dark corners where things touch.
const AO_F = (fine: boolean, over = false) => `#version 300 es
precision highp float;in vec2 uv;uniform highp sampler2D D;uniform sampler2D C;uniform mat4 PI_,P;out vec4 O;
vec3 at(vec2 s){float z=texture(D,s).r;vec4 q=PI_*vec4(s*2.-1.,z*2.-1.,1);return q.xyz/q.w;}
void main(){vec2 s=uv*.5+.5;vec4 c4=texture(C,s);vec3 c=c4.rgb;if(texture(D,s).r>=1.${over ? "&&c4.a<=0." : ""}){O=${over ? "c4" : "vec4(c,1)"};return;}vec2 e=1./vec2(textureSize(D,0));${over ? "\n if(c4.a<.004){float near=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;near=max(near,texture(C,s+vec2(cos(a),sin(a))*e*(i%2==0?5.:14.)).a);}if(near<.9){O=c4;return;}}" : ""}vec3 p=at(s);
 vec3 r=at(s+vec2(e.x,0))-p,l=p-at(s-vec2(e.x,0)),u=at(s+vec2(0,e.y))-p,b=p-at(s-vec2(0,e.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
 float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;
 for(int j=0;j<2;j++){float R=j==0?.22:.9;for(int i=0;i<${fine ? 12 : 6};i++){float a=a0+float(i)*2.39996,k=(float(i)+.5)/${fine ? "12." : "6."};vec2 q=s+vec2(cos(a),sin(a))*sqrt(k)*R*vec2(P[0][0],P[1][1])/-p.z*.5;vec3 v=at(q)-p;float d=length(v)+1e-5;o+=max(dot(v/d,n)-.08,0.)*smoothstep(R*1.6,R*.3,d);}}
 float dark=clamp(o/${fine ? "24." : "12."}*1.7,0.,.85);
 ${over ? `if(c4.a<1.)O=vec4(0,0,0,c4.a+(1.-c4.a)*dark*.42);else O=vec4(c*mix(vec3(1),vec3(.16,.13,.2),dark),1);
 float W=max(1.,float(textureSize(D,0).x)/1700.),iz=1./-p.z,mx=0.,drawn=c4.a;for(int i=0;i<4;i++){float a=float(i)*.7854;vec2 q=vec2(cos(a),sin(a))*e*W;mx=max(mx,abs(1./-at(s+q).z+1./-at(s-q).z-2.*iz)/iz);drawn=max(drawn,max(texture(C,s+q).a,texture(C,s-q).a));}
 float ink=drawn>1.5?smoothstep(.0014,.003,mx)*.9:0.;O=mix(O,vec4(.012,.02,.06,1),ink);` : "O=vec4(c*mix(vec3(1),vec3(.16,.13,.2),dark),1);"}}`;
// A real lens: what's nearer or farther than the subject goes soft.
const CLEAR_F = `#version 300 es
precision highp float;in vec2 uv;uniform sampler2D C;out vec4 O;
vec4 T(vec2 s){vec4 q=texture(C,s);vec3 c=q.rgb*.62;float l=dot(c,vec3(.25,.65,.1)),m=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14);c=mix((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),min(c*m/max(l,1e-4),1.),.8);return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),clamp(q.a,0.,1.));}
float L(vec4 c){return dot(c,vec4(.3,.59,.11,.7));}
void main(){vec2 s=uv*.5+.5,e=1./vec2(textureSize(C,0));vec4 m=T(s);float a=L(T(s-e)),b=L(T(s+vec2(e.x,-e.y))),c=L(T(s+vec2(-e.x,e.y))),d=L(T(s+e)),k=L(m),lo=min(k,min(min(a,b),min(c,d))),hi=max(k,max(max(a,b),max(c,d)));
 if(hi-lo<.05){O=m;return;}vec2 g=vec2(c+d-a-b,a+c-b-d);g*=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008));g=clamp(g,-8.,8.)*e;
 vec4 u=.5*(T(s-g/6.)+T(s+g/6.)),v=u*.5+.25*(T(s-g*.5)+T(s+g*.5));float w=L(v);O=w<lo||w>hi?u:v;}`;

const SIZE = 32; // floats for one piece
/** Writes one piece as the numbers the graphics chip needs: where it is, its shape, its color. */
function pack(p: Piece, c: Cut | undefined, to: Float32Array, at: number) {
  const b = c?.box ?? [-1, -1, 1, 1], h = p.box?.map((v) => v / 2) as V3 | undefined;
  const s = h ? 1 : p.ball ? p.tall! / 2 : p.tall ? p.tall / (b[3] - b[1]) : p.wide! / (b[2] - b[0]), kx = s * (p.sx ?? 1), ky = s * (p.sy ?? 1);
  const cx = h ? 0 : (b[0] + b[2]) / 2, foot = h ? (p.hub ? h[1] : 0) : p.hub ? (b[1] + b[3]) / 2 : b[1], deep = h ? 0 : p.ball ? 1 : (p.thick ?? 0.35) / 2 / s;
  const cy = Math.cos(p.yaw ?? 0), sy = Math.sin(p.yaw ?? 0), ct = Math.cos(p.tip ?? 0), st = Math.sin(p.tip ?? 0), cr = Math.cos(p.roll ?? 0), sr = Math.sin(p.roll ?? 0);
  const m = [cy * cr + sy * st * sr, -cy * sr + sy * st * cr, sy * ct, ct * sr, ct * cr, -st, -sy * cr + cy * st * sr, sy * sr + cy * st * cr, cy * ct];
  for (let r = 0; r < 3; r++) { const x = m[r * 3]! * kx, y = m[r * 3 + 1]! * ky; to[at + r * 4] = x; to[at + r * 4 + 1] = y; to[at + r * 4 + 2] = m[r * 3 + 2]! * s * (p.sz ?? 1); to[at + r * 4 + 3] = p.at[r]! - x * cx - y * foot; }
  const wide = (b[2] - b[0]) / 2 + 0.02, tint = p.color ? rgb(p.color) : ([1, 1, 1] as V3), lump = p.ball ? 1.02 + (p.lump ?? 0) * 1.5 : 0;
  to[at + 12] = p.ball ? 0 : cx; to[at + 13] = h ? h[1] : p.ball ? 0 : (b[1] + b[3]) / 2; to[at + 14] = 0; to[at + 15] = deep;
  to[at + 16] = h ? h[0] + 0.005 : lump || wide; to[at + 17] = h ? h[1] + 0.005 : lump || (b[3] - b[1]) / 2 + 0.02; to[at + 18] = h ? h[2] + 0.005 : lump || (p.spin ? wide : deep + 0.005); to[at + 19] = h ? Math.min(Math.min(...h) * 0.3, p.inked ? 0.07 : 1) : Math.min(deep * 0.7, p.edge ? p.edge / s : (c?.bevel ?? 1));
  to[at + 20] = tint[0]; to[at + 21] = tint[1]; to[at + 22] = tint[2]; to[at + 23] = p.color || !p.svg ? 1 : 0;
  to[at + 24] = h ? 2 : p.ball ? 1 : p.spin ? 3 : 0; to[at + 25] = p.lump ?? 0; to[at + 26] = p.seed ?? 0; to[at + 27] = p.rows ?? 0;
  to[at + 28] = p.glow ?? 0; to[at + 29] = p.sway ?? 0; to[at + 30] = p.phase ?? 0; to[at + 31] = p.inked ? 1 : 0;
}
interface Batch { svg: string; data: Float32Array; /** Middle and radius of each piece. */ balls: Float32Array; count: number }
/** Sorts pieces by outline. What isn't ready yet is left out. */
function batches(pieces: Piece[]): { list: Batch[]; whole: boolean } {
  const by = new Map<string, Piece[]>(); let whole = true;
  for (const p of pieces) { const key = p.svg ?? "", list = by.get(key); if (list) list.push(p); else by.set(key, [p]); }
  const list: Batch[] = [];
  for (const [svg, group] of by) {
    const c = svg ? cut(svg) : undefined;
    if (svg && !c) { whole = false; continue; }
    const data = new Float32Array(group.length * SIZE), balls = new Float32Array(group.length * 4);
    group.forEach((p, i) => {
      const a = i * SIZE; pack(p, c, data, a);
      for (let r = 0; r < 3; r++) balls[i * 4 + r] = data[a + r * 4]! * data[a + 12]! + data[a + r * 4 + 1]! * data[a + 13]! + data[a + r * 4 + 3]!;
      let far = 0; for (let k = 0; k < 3; k++) far += (Math.hypot(data[a + k]!, data[a + 4 + k]!, data[a + 8 + k]!) * data[a + 16 + k]!) ** 2;
      balls[i * 4 + 3] = Math.sqrt(far) + Math.abs(p.sway ?? 0);
    });
    list.push({ svg, data, balls, count: group.length });
  }
  return { list, whole };
}

type Value = number | readonly number[] | Float32Array | WebGLTexture;
interface Sheet { fb: WebGLFramebuffer; color?: WebGLTexture; depth?: WebGLTexture; w: number; h: number }
/** One picture while it is being drawn. */
export interface Scene { world: World; light: Record<string, Value>; VP: M4; P: M4; W: number; H: number; fine: boolean; look: string; shade: WebGLTexture; first: Sheet; second: Sheet }
export class Stage {
  readonly canvas = document.createElement("canvas"); lost = false;
  protected g: WebGL2RenderingContext; private programs = new Map<string, { p: WebGLProgram; spots: Map<string, WebGLUniformLocation | null> }>(); private skins = new Map<string, { F: WebGLTexture; C?: WebGLTexture; used: number }>(); private drawn = 0; private packed = new WeakMap<Piece[], ReturnType<typeof batches>>();
  private bodies: WebGLVertexArrayObject; protected none: WebGLVertexArrayObject; private many: WebGLBuffer; private room = new Float32Array(SIZE * 4096); private white: WebGLTexture;
  private shadow?: Sheet; private first?: Sheet; private second?: Sheet;
  constructor() {
    const g = this.canvas.getContext("webgl2", { antialias: false }), ok = g && (g.getExtension("EXT_color_buffer_float") ?? g.getExtension("EXT_color_buffer_half_float"));
    if (!g || !ok) throw new Error("This browser can’t draw 3D here. Try the latest Chrome, Safari or Firefox.");
    this.g = g; this.canvas.addEventListener("webglcontextlost", () => { this.lost = true; });
    const corners: number[] = []; for (const [a, b, d] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const) for (const s of [-1, 1]) for (const [u, v] of s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { const p = [0, 0, 0]; p[a] = s; p[b] = u!; p[d] = v!; corners.push(...p); }
    this.none = g.createVertexArray()!; this.bodies = g.createVertexArray()!; g.bindVertexArray(this.bodies);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(corners), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0);
    this.many = g.createBuffer()!; for (let i = 1; i <= 8; i++) { g.enableVertexAttribArray(i); g.vertexAttribDivisor(i, 1); }
    this.white = this.texture(1, 1, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4).fill(255));
  }
  protected texture(w: number, h: number, inner: number, format: number, type: number, data: ArrayBufferView | null | HTMLCanvasElement, linear = true) {
    const g = this.g, t = g.createTexture()!; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t);
    if (data instanceof HTMLCanvasElement) { g.texImage2D(g.TEXTURE_2D, 0, inner, format, type, data); g.generateMipmap(g.TEXTURE_2D); } else g.texImage2D(g.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, data instanceof HTMLCanvasElement ? g.LINEAR_MIPMAP_LINEAR : linear ? g.LINEAR : g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, linear ? g.LINEAR : g.NEAREST);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    return t;
  }
  /** A place to draw into, made again only when its size changes. */
  private sheet(old: Sheet | undefined, w: number, h: number, color: boolean, deep: boolean): Sheet {
    if (old?.w === w && old.h === h) return old;
    const g = this.g;
    if (old) { g.deleteFramebuffer(old.fb); if (old.color) g.deleteTexture(old.color); if (old.depth) g.deleteTexture(old.depth); }
    const out: Sheet = { fb: g.createFramebuffer()!, w, h, depth: deep ? this.texture(w, h, g.DEPTH_COMPONENT32F, g.DEPTH_COMPONENT, g.FLOAT, null, false) : undefined, color: color ? this.texture(w, h, g.RGBA16F, g.RGBA, g.HALF_FLOAT, null) : undefined };
    g.bindFramebuffer(g.FRAMEBUFFER, out.fb);
    if (out.depth) g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, out.depth, 0);
    if (out.color) g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, out.color, 0); else g.drawBuffers([g.NONE]);
    return out;
  }
  /** Starts a program. The graphics chip can finish it to the side, as long as nobody asks how it went. */
  private program(name: string, vertex: string, fragment: () => string) {
    const g = this.g; let made = this.programs.get(name);
    if (!made) {
      const p = g.createProgram()!; for (const [type, source] of [[g.VERTEX_SHADER, vertex], [g.FRAGMENT_SHADER, fragment()]] as const) { const x = g.createShader(type)!; g.shaderSource(x, source); g.compileShader(x); g.attachShader(p, x); }
      g.linkProgram(p); this.programs.set(name, (made = { p, spots: new Map() }));
    }
    return made;
  }
  /** Gets everything for drawing over a page ready, so the first picture comes without a wait. */
  async warmUp() {
    const g = this.g, side = g.getExtension("KHR_parallel_shader_compile"), made = [this.program("casts", BODY_V, () => BODY_F(false, true)), this.program("page", QUAD_V, () => PAGE_F), this.program("body quick over", BODY_V, () => BODY_F(false, false, true)), this.program("corners quick over", QUAD_V, () => AO_F(false, true)), this.program("clear", QUAD_V, () => CLEAR_F)];
    while (side && !g.isContextLost() && !made.every(({ p }) => g.getProgramParameter(p, side.COMPLETION_STATUS_KHR))) await new Promise((next) => setTimeout(next, 16));
    for (const { p } of made) if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(`moodmark: ${g.getProgramInfoLog(p) || (g.getAttachedShaders(p) ?? []).map((x) => g.getShaderInfoLog(x)).join("\n")}`);
  }
  /** Is this outline on the graphics chip? */
  holds(svg: string, painted: boolean) { const skin = this.skins.get(svg); return !!skin && (!painted || !!skin.C); }
  /** Moves an outline to the graphics chip ahead of time. False until its edge has been measured. */
  load(svg: string, painted: boolean) { if (!cuts.has(svg)) return false; this.skin(svg, painted); return true; }
  protected use(name: string, vertex: string, fragment: () => string, values: Record<string, Value>) {
    const g = this.g, made = this.program(name, vertex, fragment);
    g.useProgram(made.p);
    let slot = 2; // 0 and 1 belong to the outline and its paint
    for (const [key, x] of Object.entries(values)) {
      let at = made.spots.get(key); if (at === undefined) made.spots.set(key, (at = g.getUniformLocation(made.p, key)));
      if (x instanceof WebGLTexture) { g.activeTexture(g.TEXTURE0 + slot); g.bindTexture(g.TEXTURE_2D, x); g.uniform1i(at, slot++); }
      else if (typeof x === "number") g.uniform1f(at, x);
      else { const a = x as Float32Array; if (a.length === 16) g.uniformMatrix4fv(at, false, a); else if (a.length === 2) g.uniform2fv(at, a); else if (a.length === 3) g.uniform3fv(at, a); else g.uniform4fv(at, a); }
    }
    return made;
  }
  private skin(svg: string, painted: boolean) {
    const g = this.g, c = cut(svg)!; let skin = this.skins.get(svg);
    if (!skin) { g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); this.skins.set(svg, (skin = { F: this.texture(N, N, g.R16F, g.RED, g.FLOAT, c.distance), used: 0 })); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); }
    skin.used = this.drawn;
    if (painted && !skin.C) {
      const [x0, y0, x1, y1] = c.trim ?? inked(c.image), w = c.box[2] - c.box[0], h = c.box[3] - c.box[1], k = c.side / Math.max(w, h), p = sheetOf(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), sx = p.canvas.width / (x1 - x0), sy = p.canvas.height / (y1 - y0);
      p.fillStyle = `rgb(${c.ink.map((v) => v * 255).join()})`; p.fillRect(0, 0, p.canvas.width, p.canvas.height); p.imageSmoothingQuality = "high";
      if (c.bleed) for (const d of [12, 24, 48]) { const t = sheetOf(d, d); t.imageSmoothingQuality = "high"; t.drawImage(c.image, x0, y0, x1 - x0, y1 - y0, 1, 1, d - 2, d - 2); for (let i = 0; i < 6; i++) p.drawImage(t.canvas, 0, 0, p.canvas.width, p.canvas.height); }
      p.drawImage(c.image, -x0 * sx, -y0 * sy, c.image.width * sx, c.image.height * sy);
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); skin.C = this.texture(0, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, p.canvas); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    }
    return skin;
  }
  /** Draws every piece the view can see, one call for each outline. */
  private all(list: Batch[], VP: M4, mx: number, my: number, least: number) {
    const g = this.g, runs: [svg: string, from: number, count: number, painted: boolean][] = []; let n = 0;
    const total = list.reduce((sum, b) => sum + b.count, 0); if (this.room.length < total * SIZE) this.room = new Float32Array(total * SIZE);
    for (const { svg, data, balls, count } of list) {
      const from = n; let painted = false, start = 0; // pieces in view that stand next to each other are copied in one go
      const copy = (end: number) => { if (end > start) { this.room.set(data.subarray(start * SIZE, end * SIZE), n * SIZE); n += end - start; } start = end + 1; };
      for (let i = 0; i < count; i++) {
        const x = balls[i * 4]!, y = balls[i * 4 + 1]!, z = balls[i * 4 + 2]!, r = balls[i * 4 + 3]!, w = VP[3]! * x + VP[7]! * y + VP[11]! * z + VP[15]!;
        if (w < -r || r < least * w || Math.abs(VP[0]! * x + VP[4]! * y + VP[8]! * z + VP[12]!) > w + r * mx || Math.abs(VP[1]! * x + VP[5]! * y + VP[9]! * z + VP[13]!) > w + r * my) { copy(i); continue; }
        if (!data[i * SIZE + 23]) painted = true;
      }
      copy(count);
      if (n > from) runs.push([svg, from, n - from, painted]);
    }
    g.bindVertexArray(this.bodies); g.enable(g.CULL_FACE); g.cullFace(g.FRONT);
    g.bindBuffer(g.ARRAY_BUFFER, this.many); g.bufferData(g.ARRAY_BUFFER, this.room.subarray(0, n * SIZE), g.STREAM_DRAW);
    for (const [svg, from, count, painted] of runs) {
      const skin = svg ? this.skin(svg, painted) : undefined;
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, skin?.F ?? this.white); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, skin?.C ?? this.white);
      for (let i = 0; i < 8; i++) g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, SIZE * 4, from * SIZE * 4 + i * 16);
      g.drawArraysInstanced(g.TRIANGLES, 0, 36, count);
    }
    g.disable(g.CULL_FACE);
    return n;
  }
  /** Gives the graphics chip its memory back. */
  free() { this.g.getExtension("WEBGL_lose_context")?.loseContext(); }
  /** What is behind the pieces when they don't lie on a page. */
  protected scenery(_: Scene): void { throw new Error("moodmark: this stage only draws over a page."); }
  /** Puts the finished picture on the canvas when they don't. */
  protected develop(_: Scene): void {}
  draw(world: World, W: number, H: number, fine: boolean) {
    const g = this.g, { shot, over, time } = world, sun = unit(world.sun), look = (fine ? "fine" : "quick") + (over ? " over" : "");
    this.drawn++; if (!over) for (const [svg, { F, C, used }] of this.skins) if (used < this.drawn - 600) { g.deleteTexture(F); if (C) g.deleteTexture(C); this.skins.delete(svg); }
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const map = fine ? 4096 : 2048, shadow = (this.shadow = this.sheet(this.shadow, map, map, false, true)), first = (this.first = this.sheet(this.first, W, H, true, true)), second = (this.second = this.sheet(this.second, W, H, true, false));
    const P = over?.P ?? lens(shot.fov, W / H), V = over?.V ?? view(shot.eye, shot.look, shot.roll), eye = over?.eye ?? shot.eye, VP = mul(P, V), half = world.reach;
    // The shadow map moves in whole steps, so edges don't crawl.
    const aim: V3 = [shot.focus[0], 0, shot.focus[2] - half * 0.2], L = view([sun[0] * 60, sun[1] * 60, sun[2] * 60], [0, 0, 0]), step = (2 * half) / map; for (const r of [0, 1]) L[12 + r] = -Math.round((L[r]! * aim[0] + L[4 + r]! * aim[1] + L[8 + r]! * aim[2]) / step) * step; L[14] = -60 - (L[2]! * aim[0] + L[10]! * aim[2]);
    const S = mul(flat(half), L);
    let fixed = this.packed.get(world.fixed); if (!fixed?.whole) this.packed.set(world.fixed, (fixed = batches(world.fixed)));
    const moving = batches(world.pieces), list = [...fixed.list, ...moving.list];
    const light = { sunM: S, sun, warm: rgb(world.warm), skyHi: rgb(world.sky[0]), skyLo: rgb(world.sky[1]), bounce: rgb(world.ground), eye, fog: world.fog, span: half / 37 };
    const body = { VP, time, F: 0, C: 1 }, bind = (made: { p: WebGLProgram }) => { g.uniform1i(g.getUniformLocation(made.p, "F"), 0); g.uniform1i(g.getUniformLocation(made.p, "C"), 1); };
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true);
    g.bindFramebuffer(g.FRAMEBUFFER, shadow.fb); g.viewport(0, 0, map, map); g.clear(g.DEPTH_BUFFER_BIT);
    const { F: _f, C: _c, ...plain } = body;
    bind(this.use("casts", BODY_V, () => BODY_F(false, true), { ...plain, VP: S, ortho: 1, along: sun.map((v) => -v) })); this.all(list, S, 1 / half, 1 / half, fine ? 0.1 : 0.2);
    g.bindFramebuffer(g.FRAMEBUFFER, first.fb); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT | g.COLOR_BUFFER_BIT);
    const scene: Scene = { world, light, VP, P, W, H, fine, look, shade: shadow.depth!, first, second };
    if (over) { this.use("page", QUAD_V, () => PAGE_F, { ...light, VP, VI: invert(VP), shade: shadow.depth! }); g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3); } else this.scenery(scene);
    bind(this.use(`body ${look}`, BODY_V, () => BODY_F(fine, false, !!over), { ...light, ...plain, ortho: 0, from: eye, shade: shadow.depth! })); this.all(list, VP, P[0]! + 1, P[5]! + 1, 1.1 / (P[5]! * H));
    g.disable(g.DEPTH_TEST); g.bindVertexArray(this.none);
    g.bindFramebuffer(g.FRAMEBUFFER, second.fb); this.use(`corners ${look}`, QUAD_V, () => AO_F(fine, !!over), { D: first.depth!, C: first.color!, P, PI_: invert(P) }); g.drawArrays(g.TRIANGLES, 0, 3);
    g.bindFramebuffer(g.FRAMEBUFFER, null); if (over) this.use("clear", QUAD_V, () => CLEAR_F, { C: second.color! }); else this.develop(scene); g.drawArrays(g.TRIANGLES, 0, 3);
    return fixed.whole && moving.whole;
  }
}
