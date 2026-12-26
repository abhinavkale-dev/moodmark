// Follows light around a world on the graphics card. Only loaded when there is no saved light.
import * as T from "three";
import { caughtUp } from "./film";
import { FloatVertexAttributeTexture, MeshBVH, MeshBVHUniformStruct, SAH, shaderIntersectFunction, shaderStructs } from "three-mesh-bvh";
import { SKY, Spots, spots, type Lit } from "./light";

export class Tracer {
  done = 0; readonly spots: Spots[]; private n: number; private size; private quad = new T.Mesh(new T.PlaneGeometry(2, 2)); private scene = new T.Scene(); private cam = new T.Camera(); private a; private b; private m; private trash: { dispose(): void }[] = [];
  constructor(private r: T.WebGLRenderer, things: Lit[], sky: Record<string, T.IUniform>) {
    const made = things.map((t) => spots(t.piece, t.cell, t.thin)); this.spots = made.map((s) => s.spots); const n = (this.n = made.reduce((s, m) => s + m.from.length / 6, 0)), W = (this.size = Math.ceil(Math.sqrt(n))), P = new Float32Array(W * W * 4), N = new Float32Array(W * W * 4), v = new T.Vector3(), nm = new T.Matrix3(); let o = 0;
    made.forEach(({ from }, k) => { const t = things[k]!; nm.getNormalMatrix(t.at); for (let i = 0; i < from.length; i += 6, o += 4) { v.fromArray(from, i).applyMatrix4(t.at); P.set([v.x, v.y, v.z, 1], o); v.fromArray(from, i + 3).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z, t.thin ? 1 : 0], o); } });
    const solid = things.filter((t) => t.blocks), points = solid.reduce((s, t) => s + t.piece.pos.length, 0), pos = new Float32Array(points), tint = new Float32Array((points / 3) * 4), ix = new Uint32Array(solid.reduce((s, t) => s + t.piece.ix.length, 0)); let p = 0, q = 0;
    for (const t of solid) { const first = p / 3; for (const i of t.piece.ix) ix[q++] = i + first; for (let i = 0; i < t.piece.pos.length; i += 3, p += 3) { v.fromArray(t.piece.pos, i).applyMatrix4(t.at).toArray(pos, p); tint.set([...t.tint, t.thin ? 1 : 0], (p / 3) * 4); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); const bvh = new MeshBVHUniformStruct(); bvh.updateFrom(new MeshBVH(g, { strategy: SAH, maxLeafSize: 4 } as object)); const colors = new FloatVertexAttributeTexture(); colors.updateFrom(new T.BufferAttribute(tint, 4) as never);
    const tex = (d: Float32Array) => { const t = new T.DataTexture(d as Float32Array<ArrayBuffer>, W, W, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; }, target = () => new T.WebGLRenderTarget(W, W, { count: 2, type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), at = tex(P), facing = tex(N); this.a = target(); this.b = target();
    this.m = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...sky, bvh: { value: bvh }, colors: { value: colors }, P: { value: at }, N: { value: facing }, was0: { value: null }, was1: { value: null }, turn: { value: 0 } }, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `precision highp isampler2D;precision highp usampler2D;${shaderStructs}${shaderIntersectFunction}uniform BVH bvh;uniform sampler2D colors,P,N,was0,was1;uniform float turn;${SKY}layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uint state;float rnd(){state=state*747796405u+2891336453u;uint w=((state>>((state>>28u)+4u))^state)*277803737u;return float((w>>22u)^w)/4294967295.;}
vec3 around(vec3 n){float z=rnd()*2.-1.,a=rnd()*6.2832,r=sqrt(max(0.,1.-z*z));return normalize(n*1.0001+vec3(r*cos(a),r*sin(a),z));}
void main(){ivec2 at=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(P,at,0),n=texelFetch(N,at,0);o0=texelFetch(was0,at,0);o1=texelFetch(was1,at,0);if(p.w<.5)return;
for(int go=0;go<4;go++){state=uint(at.x)*1973u+uint(at.y)*9277u+(uint(turn)*4u+uint(go))*26699u+1u;rnd();
vec3 N0=normalize(n.xyz);if(n.w>.5&&rnd()<.4)N0=-N0;vec3 d=around(N0),first=d,ro=p.xyz+N0*.014,through=vec3(1.),sum=vec3(0.);
for(int i=0;i<4;i++){uvec4 f=uvec4(0u);vec3 fn=vec3(0.),bary=vec3(0.);float side=1.,dist=0.;if(!bvhIntersectFirstHit(bvh,ro,d,f,fn,bary,side,dist)){sum+=through*sky(d);break;}
vec4 c=textureSampleBarycoord(colors,bary,f.xyz);if(side<0.&&c.w<.5)break;vec3 hit=ro+d*dist,m=dot(fn,d)<0.?fn:-fn;if(c.w>.5&&rnd()<.4)m=-m;ro=hit+m*.012;float k=dot(m,sunDir);if(k>0.){uvec4 g;vec3 gn,gb;float gs,gd;if(!bvhIntersectFirstHit(bvh,ro,sunDir,g,gn,gb,gs,gd))sum+=through*c.rgb*SUN*k/3.14159;}through*=c.rgb;d=around(m);}
sum=min(sum,vec3(12.));o0+=vec4(sum,1.);o1+=vec4(first*dot(sum,vec3(.3,.59,.11)),1.);}}` });
    this.quad.material = this.m; this.quad.frustumCulled = false; this.scene.add(this.quad); this.trash = [bvh as unknown as { dispose(): void }, colors, at, facing, this.a, this.b, this.m, this.quad.geometry];
  }
  /** Follows four more paths from every spot. */
  async step() {
    const u = this.m.uniforms as Record<string, T.IUniform>, { r, size: W, b } = this, rows = Math.ceil(2 ** 18 / W); u.was0!.value = this.a.textures[0]; u.was1!.value = this.a.textures[1]; u.turn!.value = ++this.done; b.scissorTest = true;
    // Strip by strip: a graphics card stops anything that takes it too long.
    for (let y = 0; y < W; y += rows) { const was = r.getRenderTarget(); b.scissor.set(0, y, W, Math.min(rows, W - y)); r.setRenderTarget(b); r.render(this.scene, this.cam); r.setRenderTarget(was); await caughtUp(r); if (this.gone) return; }
    [this.a, this.b] = [b, this.a];
  }
  /** Waits for the graphics card, then fills every spot with the light so far. */
  async read() {
    const W = this.size, c = new Float32Array(W * W * 4), d = new Float32Array(W * W * 4); await this.r.readRenderTargetPixelsAsync(this.a, 0, 0, W, W, c, undefined, 0); await this.r.readRenderTargetPixelsAsync(this.a, 0, 0, W, W, d, undefined, 1); let o = 0;
    for (const s of this.spots) { for (let i = 0; i < s.box.length; i++, o += 4) { const k = 1 / Math.max(1, c[o + 3]!), l = Math.max(1e-4, (c[o]! * 0.3 + c[o + 1]! * 0.59 + c[o + 2]! * 0.11) * k); for (let j = 0; j < 3; j++) { s.rgb[i * 3 + j] = c[o + j]! * k; s.way[i * 3 + j] = (d[o + j]! * k) / l; } } s.soften(); }
    return this.spots;
  }
  get count() { return this.n; }
  private gone = false;
  dispose() { this.gone = true; for (const t of this.trash) t.dispose(); }
}

// ---- saved light --------------------------------------------------------------------------
