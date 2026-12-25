// Paints big surfaces on the graphics card, once: the height of every layer first, then color, bumps and shine from it.
import * as T from "three";

export interface Surface { map: T.Texture; normalMap: T.Texture; /** Green: roughness. Red: how open a spot is to the sky. Blue: height. */ detail: T.Texture; /** The height at a spot, in units, for shaping the mesh. */ tall: (x: number, y: number) => number }

export const NOISE = `
uint mix3(uvec3 v){v=v*uvec3(1597334677u,3812015801u,2798796415u);uint h=(v.x^v.y^v.z)*1597334677u;h^=h>>15;h*=2246822519u;h^=h>>13;return h;}
float hash(vec2 p,float k){return float(mix3(uvec3(ivec3(floor(p.x),floor(p.y),k)+ivec3(1<<15))))/4294967295.;}
vec2 hash2(vec2 p,float k){return vec2(hash(p,k),hash(p,k+57.));}
float value(vec2 p,float k){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i,k),hash(i+vec2(1,0),k),f.x),mix(hash(i+vec2(0,1),k),hash(i+vec2(1,1),k),f.x),f.y);}
float fbm(vec2 p,int n,float k){float s=0.,a=.5,w=0.;for(int i=0;i<n;i++){s+=a*value(p,k+float(i));w+=a;a*=.5;p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;}return s/w;}
// Folded noise: thin ridges and pits.
float ridge(vec2 p,int n,float k){float s=0.,a=.5,w=0.;for(int i=0;i<n;i++){float v=1.-abs(value(p,k+float(i))*2.-1.);s+=a*v*v;w+=a;a*=.5;p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;}return s/w;}
// Nearest and second nearest scattered point, and which one it is.
vec4 cells(vec2 p,float k){vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=g+hash2(i+g,k)-f;float d=dot(c,c);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),id);}
float s01(float a,float b,float v){return smoothstep(a,b,v);}
vec3 hex(int c){vec3 v=vec3(float((c>>16)&255),float((c>>8)&255),float(c&255))/255.;return pow(v,vec3(2.2));}
`;

/** Paints a surface of `w` × `h` units. `layers` returns height (in units) and up to three masks; `color` turns them into a color and a roughness. */
export function painted(r: T.WebGLRenderer, w: number, h: number, px: number, glsl: { layers: string; color: string }, extra: Record<string, T.IUniform> = {}, repeats = false): Surface {
  const W = Math.round(w * px), H = Math.round(h * px), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), scene = new T.Scene().add(quad), cam = new T.Camera(), was = r.getRenderTarget(), target = (type: T.TextureDataType, n: number, mip: boolean) => { const t = new T.WebGLRenderTarget(W, H, { type, count: n, depthBuffer: false, generateMipmaps: mip, minFilter: mip ? T.LinearMipmapLinearFilter : T.NearestFilter, magFilter: mip ? T.LinearFilter : T.NearestFilter }); for (const x of t.textures) { x.anisotropy = 16; x.wrapS = x.wrapT = repeats ? T.MirroredRepeatWrapping : T.ClampToEdgeWrapping; } return t; };
  const run = (to: T.WebGLRenderTarget, fragmentShader: string, uniforms: Record<string, T.IUniform>) => { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms, depthTest: false, depthWrite: false, vertexShader: "in vec3 position;in vec2 uv;out vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "precision highp float;precision highp int;precision highp sampler2D;in vec2 at;uniform vec2 size;" + NOISE + fragmentShader }); quad.material = m; r.setRenderTarget(to); r.render(scene, cam); m.dispose(); };
  const size = { value: new T.Vector2(w, h) }, one = target(T.FloatType, 1, false), two = target(T.UnsignedByteType, 3, true);
  run(one, `${Object.keys(extra).map((k) => `uniform sampler2D ${k};`).join("")}layout(location=0) out vec4 o;${glsl.layers}void main(){o=layers(at*size);}`, { size, ...extra });
  const few = Math.min(1, 640 / Math.max(W, H)), a = Math.round(W * few), b = Math.round(H * few), low = new T.WebGLRenderTarget(a, b, { type: T.FloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), data = new Float32Array(a * b * 4); run(low, `${Object.keys(extra).map((k) => `uniform sampler2D ${k};`).join("")}layout(location=0) out vec4 o;${glsl.layers}void main(){o=layers(at*size);}`, { size, ...extra }); r.readRenderTargetPixels(low, 0, 0, a, b, data); low.dispose();
  const tall = (x: number, y: number) => { const u = Math.min(a - 1.001, Math.max(0, (x / w) * a - 0.5)), v = Math.min(b - 1.001, Math.max(0, (y / h) * b - 0.5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, at = (p: number, q: number) => data[(q * a + p) * 4]!; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; };
  run(two, `uniform sampler2D under;${Object.keys(extra).map((k) => `uniform sampler2D ${k};`).join("")}layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
float tall(vec2 p){return texture(under,p/size).r;}
${glsl.color}
void main(){vec2 p=at*size;float d=size.x/float(textureSize(under,0).x);vec4 l=texture(under,at);
vec3 n=normalize(vec3(tall(p-vec2(d,0.))-tall(p+vec2(d,0.)),tall(p-vec2(0.,d))-tall(p+vec2(0.,d)),2.*d));
// How much of the sky a spot can see past the bumps around it.
float shut=0.;for(int i=0;i<12;i++){float a=float(i)*.5236,best=0.;for(int j=1;j<7;j++){float r=d*pow(1.9,float(j));best=max(best,(tall(p+vec2(cos(a),sin(a))*r)-l.r)/r);}shut+=best/sqrt(1.+best*best);}float open=1.-shut/12.;
float rough=.9;vec3 c=color(p,l,n,open,rough);o0=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);o1=vec4(n*.5+.5,1.);o2=vec4(open,rough,clamp(l.r*8.+.5,0.,1.),1.);}`, { size, under: { value: one.texture }, ...extra });
  r.setRenderTarget(was); one.dispose(); quad.geometry.dispose(); const [map, normalMap, detail] = two.textures as [T.Texture, T.Texture, T.Texture]; return { map, normalMap, detail, tall };
}

/** An SVG as spray paint: solid color with drips below it. `box` is where it goes on a surface of w × h units, from the bottom left. */
export async function sprayed(w: number, h: number, px: number, art: { svg: string; box: [x: number, y: number, w: number, h: number]; drips?: number }[]) {
  const c = document.createElement("canvas"); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext("2d", { willReadFrequently: true })!; let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const { svg, box: [x, y, bw, bh], drips = 0 } of art) {
    const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await img.decode(); const X = Math.round(x * px), Y = Math.round((h - y - bh) * px), W = Math.round(bw * px), H = Math.round(bh * px); g.drawImage(img, X, Y, W, H);
    // Drips start where paint ends and there is bare wall below.
    const d = g.getImageData(X, Y, W, H).data, a = (i: number, j: number) => d[(j * W + i) * 4 + 3]!; for (let n = 0, tries = 0; n < drips && tries < 4000; tries++) { const i = Math.floor(rnd() * W), j = Math.floor(rnd() * (H - 9)); if (a(i, j) < 200 || a(i, j + 8) > 20) continue; n++; const k = (j * W + i) * 4, long = (0.15 + rnd() ** 2 * 0.95) * px, wide = (0.014 + rnd() * 0.02) * px; g.strokeStyle = `rgb(${d[k]},${d[k + 1]},${d[k + 2]})`; g.lineCap = "round"; g.lineWidth = wide; g.beginPath(); g.moveTo(X + i, Y + j - 3); g.lineTo(X + i + (rnd() - 0.5) * 2, Y + j + long); g.stroke(); g.lineWidth = wide * 1.5; g.beginPath(); g.moveTo(X + i, Y + j + long); g.lineTo(X + i, Y + j + long + 1); g.stroke(); }
  }
  const t = new T.CanvasTexture(c); t.premultiplyAlpha = false; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.colorSpace = T.NoColorSpace; return t;
}
