import { FAR, NEAR, QUAD_V, SOFT, Stage, dot, invert, lent, sub, unit, type Scene, type World as Bare } from "./stage";
import { shaped, shaping } from "./things";

export * from "./stage";
export interface Land { x: number; z: number; w: number; d: number; paint: HTMLCanvasElement; height(x: number, z: number): number; water: number }
export interface World extends Bare { land?: Land }
Object.assign(lent, { shaped, shaping });

const GROUND_F = (fine: boolean) => `#version 300 es
precision highp float;in vec2 uv;uniform mat4 VP,VI;uniform sampler2D map_;uniform highp sampler2D hill;uniform vec4 area;uniform float water,time;layout(location=0)out vec4 O;${SOFT(fine)}
vec2 at(vec2 p){return(p-area.xy)/area.zw;}float ht(vec2 p){return texture(hill,at(p)).r;}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define K(o) fract(sin(dot(i+o,vec2(127.1,311.7)))*43758.5453)
return mix(mix(K(vec2(0)),K(vec2(1,0)),f.x),mix(K(vec2(0,1)),K(vec2(1,1)),f.x),f.y);}
void main(){vec4 a=VI*vec4(uv,-1,1),b=VI*vec4(uv,1,1);vec3 r=normalize(b.xyz/b.w-a.xyz/a.w);O=vec4(mix(skyLo,skyHi,smoothstep(0.,.5,r.y)),1);gl_FragDepth=1.;if(r.y>-.004)return;
 float t=max((17.-eye.y)/r.y,0.),u=t;for(int i=0;i<90;i++){vec3 q=eye+r*t;float h=q.y-ht(q.xz);if(h<.004)break;u=t;t+=max(h*.7,.01);}
 for(int i=0;i<6;i++){float m=(u+t)*.5;vec3 q=eye+r*m;if(q.y<ht(q.xz))t=m;else u=m;}
 vec3 p=eye+r*t,c;
 if(p.y<water){t=(water-eye.y)/r.y;p=eye+r*t;float bank=water-ht(p.xz);vec2 w=p.xz*vec2(1.6,.55)+vec2(0,time*1.3);float n=vn(w*1.7)+.5*vn(w*4.1-time*.6);
  vec3 al=mix(vec3(.10,.36,.38),vec3(.012,.10,.17),smoothstep(0.,1.3,bank));al=mix(al,vec3(.75,.86,.82),smoothstep(.16,.04,bank+.12*(n-.7)));al=mix(al,vec3(.55,.74,.72),smoothstep(1.12,1.24,n)*.7);
  vec3 nn=normalize(vec3((vn(w*3.)-.5)*.35,1,(vn(w*3.+9.)-.5)*.35));c=paint(al,p,nn,1.3);c+=skyHi*.10;}
 else{vec2 e=vec2(.12,0);vec3 n=normalize(vec3(ht(p.xz-e)-ht(p.xz+e),.24,ht(p.xz-e.yx)-ht(p.xz+e.yx)));vec3 al=pow(texture(map_,at(p.xz)).rgb,vec3(2.2));al*=.80+.3*vn(p.xz*5.)*(.5+vn(p.xz*17.));al*=.88+.24*vn(p.xz*.35);
  al=mix(al,vec3(.34,.23,.13),smoothstep(-.35,-1.2,p.y));c=paint(al,p,n,0.);}
 vec4 k=VP*vec4(p,1);gl_FragDepth=min(k.z/k.w*.5+.5,1.);O=vec4(haze(c,p),1);}`;
const LENS_F = (fine: boolean) => `#version 300 es
precision highp float;in vec2 uv;uniform highp sampler2D D;uniform sampler2D C;uniform vec4 opt;uniform vec2 size;out vec4 O;
float dist(vec2 s){float z=texture(D,s).r*2.-1.;return 2.*opt.z*opt.w/(opt.w+opt.z-z*(opt.w-opt.z));}
float coc(float d){return clamp(abs(1./opt.x-1./d)*opt.x*opt.y,0.,.02);}
void main(){vec2 s=uv*.5+.5;float d0=dist(s),c0=coc(d0),a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;vec3 sum=texture(C,s).rgb;float w=1.;
 for(int i=0;i<${fine ? 72 : 26};i++){float a=a0+float(i)*2.39996,r=sqrt((float(i)+.5)/${fine ? "72." : "26."})*.02;vec2 q=s+vec2(cos(a)*size.y/size.x,sin(a))*r;float d=dist(q),c=coc(d);if(d>d0)c=min(c,c0);float k=smoothstep(r-.0004,r+.0004,c-.0006)/max(c*c*2500.,.04);sum+=texture(C,q).rgb*k;w+=k;}
 vec3 c=sum/w;c*=.80;float l=dot(c,vec3(.25,.65,.1)),m=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14);vec3 k=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=mix(k,min(c*m/max(l,1e-4),1.),.45);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.88);O=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);}`;

// Colors for a real page: nothing goes soft, and stepped edges are smoothed out.

/** The engine with land and water under the pieces, seen through a camera. */
class Outdoors extends Stage {
  private lands = new WeakMap<HTMLCanvasElement, { map: WebGLTexture; hill: WebGLTexture }>();
  protected override scenery({ world, light, VP, fine, look, shade }: Scene) {
    const { g } = this, { land: l, time } = world as World; if (!l) throw new Error("A world needs land, or a page to lie over.");
    let lt = this.lands.get(l.paint);
    if (!lt) { const w = 1280, h = 768, v = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v[j * w + i] = l.height(l.x + ((i + 0.5) / w) * l.w, l.z + ((j + 0.5) / h) * l.d); this.lands.set(l.paint, (lt = { map: this.texture(0, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, l.paint), hill: this.texture(w, h, g.R16F, g.RED, g.FLOAT, v) })); }
    this.use(`ground ${look}`, QUAD_V, () => GROUND_F(fine), { ...light, VP, VI: invert(VP), area: [l.x, l.z, l.w, l.d], water: l.water, time, map_: lt.map, hill: lt.hill, shade }); g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  protected override develop({ world: { shot }, W, H, fine, look, first, second }: Scene) { this.use(`lens ${look}`, QUAD_V, () => LENS_F(fine), { D: first.depth!, C: second.color!, opt: [dot(sub(shot.focus, shot.eye), unit(sub(shot.look, shot.eye))), shot.blur, NEAR, FAR], size: [W, H] }); }
}

let stage: Outdoors | undefined;
/** Draws a world over the whole canvas. False while parts of it are still being shaped. */
export function drawWorld(g: CanvasRenderingContext2D, world: World, fine: boolean): boolean {
  if (!stage || stage.lost) stage = new Outdoors(); // the graphics chip can drop a page; start again
  const { width, height } = g.canvas, over = fine ? (matchMedia("(pointer:coarse)").matches ? 1.25 : 1.5) : 1; // phones have less room to work in
  const whole = stage.draw(world, Math.round(width * over), Math.round(height * over), fine);
  if (stage.lost) throw new Error("The 3D view was lost. Try again.");
  g.imageSmoothingQuality = "high"; g.drawImage(stage.canvas, 0, 0, width, height);
  return whole;
}
