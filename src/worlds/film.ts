// Draws a finished scene: saved soft light, one hard live sun, and water that bends what lies in it.
import * as T from "three";
import type { Surface } from "./paint";
import { SKY } from "./light";
import type { Piece } from "./shapes";
import { texture } from "./noise";
import type { Shot } from "./types";

export type Look = { kind: "painted" | "stone"; surface: Surface; scale?: number; tint?: string } | { kind: "leaf"; from: string; to: string; /** How far the wind moves all of it, not only the tips. */ sway?: number } | { kind: "toy"; map: T.Texture; wear: Surface; /** Cloth in the wind, held at its left. */ sway?: number; /** Straight from the box: woven, without dust and scratches. */ fresh?: boolean | "glossy" } | { kind: "plain"; color: string; rough?: number; metal?: number; wear?: Surface; /** A clean cut, which water never touches. */ cut?: boolean } | { kind: "glow"; /** Falls like snow, over and over, from this high. */ falls?: number; color: string; /** How bright it is now. */ power: { value: number } } | { kind: "floor" };
/** Waits until the graphics card has drawn everything so far. */
export async function caughtUp(r: T.WebGLRenderer) { const gl = r.getContext() as WebGL2RenderingContext, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!sync) return; do await new Promise((f) => setTimeout(f)); while (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED); gl.deleteSync(sync); }
const stand = (lens: T.PerspectiveCamera, { from, to, fov = 30 }: Shot, aspect: number) => { lens.fov = fov; lens.aspect = aspect; lens.near = 0.2; lens.position.set(...from); lens.lookAt(...to); lens.updateProjectionMatrix(); lens.updateMatrixWorld(); };
/** A light that shines on what is near it. */
export interface Lamp { at: T.Vector3; color: string; power: { value: number } }
const LAMPS = 8, FOV = 15, /** How far from the camera's subject shadows reach in a big world. */ SHADE = 17;
export interface Thing { piece: Piece; look: Look; /** Where it stands. It may move. */ at: T.Matrix4 }
const TONE = `vec3 tone(vec3 x){x*=.82;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);x=clamp(x,0.,1.);x=mix(vec3(dot(x,vec3(.3,.59,.11))),x,.95);return pow(clamp(x,0.,1.),vec3(1./2.2));}
uniform vec3 backIn,backOut;uniform vec2 screen;vec3 backdrop(vec2 at){vec2 q=(at/screen-vec2(.5,.60))*vec2(screen.x/screen.y,1.);return mix(backIn,backOut,smoothstep(0.,.95,length(q)));}`;
const FRAG = `precision highp float;varying vec3 vP,vN,vUv,vL,vW,vO,vON;uniform sampler2D map,normalMap,detail,wear2,wave;uniform highp sampler2D sunMap;uniform mat4 toSun;uniform float level,clip,time,scale,rough0,metal,sunny;uniform vec3 tint,tintB,thick,body,lampAt[LAMPS],lampInk[LAMPS];uniform float snow,grain;uniform mat3 turn;
${SKY}${TONE}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
void main(){if(clip>.5&&vP.y<level)discard;
vec3 e=normalize(cameraPosition-vP),n0=normalize(vN);
#if KIND!=2
if(gl_FrontFacing==(clip>.5))n0=-n0;
#endif
vec3 n=n0,c=tint;float R=rough0,open=1.;
#if KIND==0
{vec4 d=texture2D(detail,vUv.xy);c=lin(texture2D(map,vUv.xy).rgb)*tint;R=d.g;open=d.r;vec3 t=texture2D(normalMap,vUv.xy).xyz*2.-1.;vec3 q1=dFdx(vP),q2=dFdy(vP);vec2 s1=dFdx(vUv.xy),s2=dFdy(vUv.xy);vec3 tx=normalize(q1*s2.y-q2*s1.y),ty=normalize(-q1*s2.x+q2*s1.x);float det=s1.x*s2.y-s2.x*s1.y;tx*=sign(det);ty*=sign(det);n=normalize(tx*t.x+ty*t.y+n0*max(t.z,.05));}
#elif KIND==1
// Three pictures, one from each side, blended by the way the surface faces.
{vec3 w=pow(abs(vON),vec3(5.));w/=w.x+w.y+w.z;vec3 q=vO*scale+vec3(.37,.21,.53);vec2 a=q.zy,b=q.xz,d=q.xy;c=lin(texture2D(map,a).rgb)*w.x+lin(texture2D(map,b).rgb)*w.y+lin(texture2D(map,d).rgb)*w.z;c*=tint;vec4 k=texture2D(detail,a)*w.x+texture2D(detail,b)*w.y+texture2D(detail,d)*w.z;R=k.g;open=k.r;vec3 x=texture2D(normalMap,a).xyz*2.-1.,y=texture2D(normalMap,b).xyz*2.-1.,z=texture2D(normalMap,d).xyz*2.-1.;n=normalize(n0+turn*(vec3(0.,x.y,x.x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z.x,z.y,0.)*w.z)*1.1);}
#elif KIND==2
c=mix(tint,tintB,vUv.y);c*=mix(.72,1.18,vUv.x)*(vUv.z>.5?mix(.55,1.15,vUv.x):1.);c=mix(c,c*vec3(1.7,1.25,.55),step(.93,vUv.y)*.8);R=.42;
#elif KIND==3
{vec3 s=lin(texture2D(map,vUv.xy).rgb),bod=lin(texture2D(map,vec2(.01)).rgb);c=mix(bod,s,smoothstep(.5,.9,vUv.z));float dark=1.-smoothstep(.02,.10,dot(c,vec3(.33)));vec3 w=pow(abs(vON),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vO*.55;vec4 k=texture2D(detail,q.zy)*w.x+texture2D(detail,q.xz)*w.y+texture2D(detail,q.xy)*w.z;vec4 g=texture2D(wave,q.zy*.7+.3)*w.x+texture2D(wave,q.xz*.7+.6)*w.y+texture2D(wave,q.xy*.7)*w.z,h=texture2D(wave,q.zy*2.1+.3)*w.x+texture2D(wave,q.xz*2.1+.6)*w.y+texture2D(wave,q.xy*2.1)*w.z;
#if FRESH>0
{vec2 f=vO.xy*95.;f.x+=step(1.,mod(f.y,2.))*.5;vec2 t=fract(f)-.5;float pale=smoothstep(.45,.75,dot(c,vec3(.33))),far=smoothstep(.9,.25,max(fwidth(f.x),fwidth(f.y))),knot=FRESH==2?0.:(1.-dark)*(1.-pale)*far*smoothstep(.3,.8,abs(vON.z));c*=1.-.22*knot*smoothstep(.12,.30,dot(t,t));c*=.96+.08*g.g;R=FRESH==2?.27:mix(mix(.62,.42,pale),.12,dark);n=normalize(n0+turn*(vec3(t*.55*knot,0.)+(h.rgb-.5)*.03));}
#else
// Handled vinyl: rubbed thin on top, dusty below, scratched everywhere.
float scuff=smoothstep(.555,.63,g.r*.6+h.g*.45)*(1.-dark);c=mix(c,c*1.25+vec3(.07),scuff*.5);c*=.90+.2*h.g;float dust=smoothstep(.62,.05,vO.y+(g.r-.5)*.6);c=mix(c,vec3(.36,.29,.21),dust*.42*(1.-dark));R=mix(.36+.22*g.g+.25*dust+.12*scuff,.08,dark);n=normalize(n0+turn*((h.rgb-.5)*.05*(1.-dark)));
#endif
}
#elif KIND==4
{vec4 g=texture2D(wave,vO.xy*.31+vO.z*.17),h=texture2D(wave,vO.zy*1.1+vO.x*.5);c*=.93+.14*g.r;R=clamp(rough0+(h.g-.5)*.25,.08,1.);}
#endif
#if KIND!=5&&KIND!=6&&KIND!=3&&CUT==0
// Snow lies on whatever faces up.
if(snow>0.){float lie=n0.y+(texture2D(wave,vP.xz*.23+vP.y*.11).r-.5)*.9+(texture2D(wave,vP.zx*1.3).g-.5)*.35,k=snow*smoothstep(.42,.62,lie);
#if KIND==2
k=snow*smoothstep(.45,.75,abs(n0.y)*.55+vUv.y*.5)*.9;
#endif
c=mix(c,vec3(.74,.80,.88),k);R=mix(R,.72,k);n=normalize(mix(n,n0,k*.75));open=mix(open,1.,k*.8);}
#endif
#if KIND==6
gl_FragColor=vec4(tint*rough0*(.55+.75*pow(max(dot(n0,e),0.),1.5)),1.);return;
#endif
float ndl=dot(n0,sunDir),s=0.;
#if KIND==2
float face=abs(dot(n,sunDir));ndl=1.;
#endif
float spin=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+grain)*6.2832;
if(ndl>0.){vec3 q=(toSun*vec4(vP+n0*.018,1.)).xyz;for(int i=0;i<16;i++){float a=float(i)*2.4+spin,r=sqrt((float(i)+.5)/16.)*.00165;s+=step(q.z-.0007-.0006*min(sqrt(max(0.,1.-ndl*ndl))/max(ndl,.05),4.)*.5,texture2D(sunMap,q.xy+vec2(cos(a),sin(a))*r).r);}s/=16.;if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.))))s=1.;}
#if KIND==5
{float o=clamp(dot(vL,vec3(.3,.59,.11))/sunny,0.,1.);vec3 b=backdrop(gl_FragCoord.xy);vec2 far=vP.xz;float fade=smoothstep(30.,12.,length(far));gl_FragColor=vec4(b*mix(1.,mix(.30,1.,o*o)*mix(.50,1.,s),fade),1.);return;}
#endif
float under=CUT==1?0.:max(0.,level-vP.y);vec3 sun=SUN;
if(under>0.){vec2 o=vP.xz+sunDir.xz*under;float a=texture2D(wave,o*.16+time*vec2(.011,.007)).a,b=texture2D(wave,o*.13+.37-time*vec2(.008,.012)).a;float net=min(a,b)+.3*a*b;sun*=exp(-thick*under*1.1)*mix(1.,.72+1.35*net,smoothstep(0.,.5,under));c*=mix(1.,.8,smoothstep(0.,.1,under));}
vec3 soft=vL*(1.+clamp(dot(vW,n-n0)*1.7,-.7,1.))*mix(1.,open,.85);if(under>0.)soft*=exp(-thick*under*.6);
float R2=max(R*R,.012),nl=max(dot(n,sunDir),0.);vec3 h=normalize(sunDir+e);float nh=max(dot(n,h),0.),ne=max(dot(n,e),.02),g=nh*nh*(R2*R2-1.)+1.,D=R2*R2/(3.14159*g*g),k=R2*.5,G=1./((nl*(1.-k)+k)*(ne*(1.-k)+k)*4.);vec3 f0=mix(vec3(.04),c,metal),F=f0+(1.-f0)*pow(1.-max(dot(h,e),0.),5.);
vec3 gloss=F*min(D,60.)*G*nl*s*sun,Fe=f0+(max(vec3(1.-R),f0)-f0)*pow(1.-ne,5.);float seen=clamp(dot(vL,vec3(.33))*1.15,0.,1.)*open;vec3 look=reflect(-e,n),mirror=mix(sky(look)+skyTop*5.*smoothstep(.80,.9,dot(look,normalize(vec3(-.25,.8,.75)))),vL,min(1.,R*1.6))*seen;
#if KIND==2
float back=max(-dot(n,sunDir),0.);vec3 o=c*(soft*1.05+sun/3.14159*s*(max(dot(n,sunDir),0.)*.85+.18))+c*vec3(1.25,1.5,.35)*sun/3.14159*s*back*.75+Fe*mirror*.35+gloss*.5;
#else
vec3 o=c*(1.-metal)*(sun/3.14159*nl*s+soft)+gloss+Fe*mirror;
#endif
for(int i=0;i<LAMPS;i++){vec3 l=lampAt[i]-vP;float d=dot(l,l);o+=c*lampInk[i]*(max(dot(n,l)/sqrt(d),0.)*.85+.15)*mix(.5,1.,open)/(d+.12);}
gl_FragColor=vec4(o,1.);}`;
const KIND = { painted: 0, stone: 1, leaf: 2, toy: 3, plain: 4, floor: 5, glow: 6 } as const;
const geometry = (p: Piece) => { const g = new T.BufferGeometry(), n = p.pos.length / 3; g.setAttribute("position", new T.Float32BufferAttribute(p.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(p.nor, 3)); g.setAttribute("uv3", new T.Float32BufferAttribute(p.uv, 3)); g.setAttribute("light", new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("way", new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(p.ix); return g; };

export interface Setting { sun: { from: [number, number, number]; color: string; power: number }; sky: { top: string; low: string; power: number }; back: [string, string]; /** Half the width of the block, and how low it reaches. */ half: number; base: number; /** What the water swallows on the way through it, and its own color. */ water?: { thick: [number, number, number]; body: [number, number, number] }; /** How much snow lies on things, from 0 to 1. */ snow?: number; /** Sharper shadows, for strong computers. */ fine: boolean; eye: { turn: number; up: number; /** 1 shows the whole world. */ zoom: number } }
export class Film {
  readonly u; level = 0; /** Set this when something has moved. */ moved = true; private scene = new T.Scene(); private casts = new T.Scene(); private lens = new T.PerspectiveCamera(20, 1, 5, 120); private sunCam; private sunMap; private meshes: T.Mesh[] = []; private a?: T.WebGLRenderTarget; private b?: T.WebGLRenderTarget; private quad; private top; private sheets = new T.Scene(); private water?: T.ShaderMaterial; private trash: { dispose(): void }[] = [];
  constructor(readonly r: T.WebGLRenderer, readonly set: Setting, readonly things: Thing[], readonly lamps: Lamp[] = []) {
    if (lamps.length > LAMPS) throw new Error(`moodmark: a world can have ${LAMPS} lights, and this one has ${lamps.length}.`);
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.autoClear = false; const rgb = (c: string, k = 1) => { const q = new T.Color(c).multiplyScalar(k); return { value: new T.Vector3(q.r, q.g, q.b) }; }, dir = new T.Vector3(...set.sun.from).normalize(), R = Math.min(set.half * 1.62, SHADE), c = (this.sunCam = new T.OrthographicCamera(-R, R, R, -R, 1, 60)); c.position.copy(dir).multiplyScalar(30); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    const S = set.fine ? 4096 : 2048, m = (this.sunMap = new T.WebGLRenderTarget(S, S, { format: T.RedFormat, depthTexture: new T.DepthTexture(S, S, T.FloatType) })); m.depthTexture!.minFilter = m.depthTexture!.magFilter = T.NearestFilter;
    this.u = { skyTop: rgb(set.sky.top, set.sky.power), skyLow: rgb(set.sky.low, set.sky.power), sunDir: { value: dir }, SUN: rgb(set.sun.color, set.sun.power), sunMap: { value: m.depthTexture }, toSun: { value: new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse) }, level: { value: 0 }, clip: { value: 0 }, time: { value: 0 }, wave: { value: texture() }, snow: { value: set.snow ?? 0 }, grain: { value: 0 }, lampAt: { value: Array.from({ length: LAMPS }, (_, i) => lamps[i]?.at ?? new T.Vector3(0, -99, 0)) }, lampInk: { value: Array.from({ length: LAMPS }, () => new T.Vector3()) }, thick: { value: new T.Vector3(...(set.water?.thick ?? [0, 0, 0])) }, body: { value: new T.Vector3(...(set.water?.body ?? [0, 0, 0])) }, backIn: rgb(set.back[0]), backOut: rgb(set.back[1]), screen: { value: new T.Vector2() }, sunny: { value: 1 } };
    const cast = new T.ShaderMaterial({ side: T.DoubleSide, colorWrite: false, vertexShader: "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "void main(){gl_FragColor=vec4(1.);}" });
    for (const t of things) { const l = t.look, s = "surface" in l ? l.surface : "wear" in l ? l.wear : undefined, own = { map: { value: l.kind === "toy" ? l.map : s?.map ?? null }, normalMap: { value: s?.normalMap ?? null }, detail: { value: s?.detail ?? null }, scale: { value: ("scale" in l && l.scale) || 0.25 }, tint: rgb(l.kind === "leaf" ? l.from : l.kind === "plain" || l.kind === "glow" ? l.color : ("tint" in l && l.tint) || "#ffffff"), tintB: rgb(l.kind === "leaf" ? l.to : "#ffffff"), rough0: l.kind === "glow" ? l.power : { value: (l.kind === "plain" && l.rough) || 0.6 }, metal: { value: (l.kind === "plain" && l.metal) || 0 }, turn: { value: new T.Matrix3() }, sway: { value: ("sway" in l && l.sway) || ("falls" in l && l.falls) || 0 } };
      const mat = new T.ShaderMaterial({ side: T.DoubleSide, defines: { LAMPS, KIND: KIND[l.kind], CUT: l.kind === "plain" && l.cut ? 1 : 0, FRESH: l.kind === "toy" && l.fresh ? (l.fresh === "glossy" ? 2 : 1) : 0, WIND: l.kind === "leaf" ? 1 : l.kind === "toy" && l.sway ? 2 : l.kind === "glow" && l.falls ? 3 : 0 }, uniforms: { ...this.u, ...own }, vertexShader: "attribute vec3 uv3,light,way;varying vec3 vP,vN,vUv,vL,vW,vO,vON;uniform mat3 turn;uniform float time,sway;void main(){vec3 p=position,m=normal;\n#if WIND==2\nfloat hold=min(p.x*1.6,1.),a=p.x*6.5-time*6.5+p.y*1.4;p.z+=(sin(a)*.085+sin(a*1.7+1.)*.03)*hold*sway;m=normalize(m+vec3(-cos(a)*.55*hold*sway,0.,0.));\n#elif WIND==3\nfloat a=time*(.4+uv3.y*.35);p.y-=mod(a+uv3.x*sway,sway);p.xz+=vec2(sin(a*1.6+uv3.x*40.),cos(a*1.3+uv3.x*70.))*.16;\n#endif\nvec4 w=modelMatrix*vec4(p,1.);\n#if WIND==1\nfloat gust=.55+.45*sin(time*.55+w.x*.35+w.z*.2);w.xz+=vec2(sin(time*1.7+w.x*.8+w.z*.5),sin(time*1.3+w.z*.9)*.5)*gust*(sway+uv3.y*.03);\n#endif\nvP=w.xyz;vO=position;vON=normal;vN=turn*m;vUv=uv3;vL=light;vW=way;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: FRAG }), g = geometry(t.piece), mesh = new T.Mesh(g, mat), shade = new T.Mesh(g, cast);
      for (const q of [mesh, shade]) { q.matrixAutoUpdate = false; q.frustumCulled = false; q.matrix = t.at; } mesh.onBeforeRender = () => { own.turn.value.getNormalMatrix(mesh.matrix); mat.uniformsNeedUpdate = true; }; this.scene.add(mesh); if (l.kind !== "floor" && l.kind !== "glow") this.casts.add(shade); this.meshes.push(mesh); this.trash.push(g, mat); if (s) this.trash.push(s.map, s.normalMap, s.detail); if (l.kind === "toy") this.trash.push(l.map); } this.trash.push(cast, m, m.depthTexture!);
    const flat = new T.PlaneGeometry(2, 2); this.quad = new T.Mesh(flat, new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...this.u, seen: { value: null }, final: { value: 0 }, haze: { value: lamps.length ? 1 : 0 } }, vertexShader: "varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: `varying vec2 at;uniform sampler2D seen;uniform float final,haze;${TONE}void main(){if(final<.5){gl_FragColor=vec4(backdrop(gl_FragCoord.xy),1.);return;}vec3 c=texture2D(seen,at).rgb;if(haze>.5){vec3 b=vec3(0.);for(int i=0;i<24;i++){float a=float(i)*2.4,r=.055*pow((float(i)+.5)/24.,.8);b+=max(textureLod(seen,at+vec2(cos(a)*screen.y/screen.x,sin(a))*r,4.).rgb-1.,0.);}c+=min(b/24.,vec3(3.))*.55;}c=tone(c);c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.067,.0058))))-.5)/255.;gl_FragColor=vec4(c,1.);}` })); this.quad.frustumCulled = false; this.top = new T.Scene().add(this.quad);
    this.trash.push(flat, this.quad.material as T.Material); if (!set.water) return;
    // Water: its surface, and the two faces where the block is cut.
    const H = set.half - 0.004, g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-H, 1, -H, -H, 1, H, H, 1, H, -H, 1, -H, H, 1, H, H, 1, -H, H, 0, -H, H, 1, -H, H, 1, H, H, 0, -H, H, 1, H, H, 0, H, -H, 0, H, H, 0, H, H, 1, H, -H, 0, H, H, 1, H, -H, 1, H], 3)); g.setAttribute("face", new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2], 1));
    this.water = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...this.u, seen: { value: null }, deep: { value: null }, mirror: { value: null }, back: { value: new T.Matrix4() }, VP: { value: new T.Matrix4() } }, vertexShader: `attribute float face;uniform float level;varying float vF;varying vec3 vP;void main(){vF=face;vP=vec3(position.x,mix(${(set.base - 0.9).toFixed(2)},level,position.y),position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      defines: { HALF: H.toFixed(3) }, fragmentShader: `precision highp float;varying float vF;varying vec3 vP;uniform sampler2D seen,mirror,wave;uniform highp sampler2D deep,sunMap;uniform mat4 back,VP,toSun;uniform float level,time;uniform vec3 thick,body;${SKY}${TONE}
vec3 spot(vec2 at){vec4 q=back*vec4(at*2.-1.,texture2D(deep,at).r*2.-1.,1.);return q.xyz/q.w;}
float swell(vec2 p){return texture2D(wave,p*.10+time*vec2(.010,.006)).r*.6+texture2D(wave,p*.21-time*vec2(.008,.013)).r*.32+texture2D(wave,p*.47+time*vec2(.018,-.01)).g*.10;}
void main(){vec2 at=gl_FragCoord.xy/screen;vec3 e=normalize(cameraPosition-vP),here=spot(at);float straight=dot(vP-here,e);if(straight<(vF<.5?0.:.03))discard;
vec3 n=vF<.5?vec3(0.,1.,0.):vF<1.5?vec3(1.,0.,0.):vec3(0.,0.,1.);if(vF<.5){float d=.05,w=swell(vP.xz);n=normalize(vec3((w-swell(vP.xz+vec2(d,0.)))/d*.05,1.,(w-swell(vP.xz+vec2(0.,d)))/d*.05));}
// Waves bend what is below. Only a little of the lift, because the picture holds nothing behind the shore.
vec3 bent=refract(-e,n,1./1.33);vec3 calm=refract(-e,vec3(0.,1.,0.),1./1.33),off=(vF<.5?bent-calm+(calm+e)*.12:bent+e)*min(straight,2.5);vec4 q=VP*vec4(vP-e*min(straight,2.5)+off,1.);vec2 to=clamp(q.xy/q.w*.5+.5,vec2(.001),vec2(.999));vec3 there=spot(to);float path=dot(vP-there,e);if(path<0.||there.y>level+.02){to=at;path=straight;}
vec3 gap=vec3(vP.x+HALF,vP.y-(${set.base.toFixed(2)}),vP.z+HALF)/max(e,vec3(1e-3));path=min(path,min(gap.x,min(gap.y,gap.z)));vec3 behind=texture2D(seen,to).rgb;if(there.x<-HALF-.05||there.z<-HALF-.05||there.y<${(set.base + 0.05).toFixed(2)})behind=backdrop(gl_FragCoord.xy);
vec3 left=exp(-thick*path),o=behind*left;vec4 sq=toSun*vec4(vP,1.);float s=step(sq.z-.002,texture2D(sunMap,sq.xy).r);o+=body*(SUN*.17*(.35+.65*s)+skyTop*.5)*(1.-exp(-path*.55));
float ne=max(dot(n,e),0.),f=.02+.98*pow(1.-ne,5.);vec3 r=reflect(-e,n);
if(vF<.5){vec4 m=vec4(0.);for(int i=0;i<8;i++){float a=float(i)*2.4,q=.0055*sqrt((float(i)+.5)/8.);m+=texture2D(mirror,at+n.xz*.09+vec2(cos(a),sin(a)*1.6)*q);}m/=8.;o=mix(o,mix(sky(r),mix(m.rgb,sky(r),.3),m.a),clamp(f*.8,0.,1.));float h=max(dot(n,normalize(sunDir+e)),0.);o+=SUN*s*pow(h,900.)*3.;
// Thin foam and a bright line where it touches land.
float edge=smoothstep(.16,.0,straight*max(e.y,.15)*2.);o+=(skyTop*.25+SUN*s*.05)*edge*.35*smoothstep(.45,.6,texture2D(wave,vP.xz*.5+time*.01).g);float rim=1.-smoothstep(0.,.03,min(${H.toFixed(3)}-vP.x,${H.toFixed(3)}-vP.z));o+=(skyTop+SUN*.1)*rim*.16;}
else{o+=(sky(r)*f+(skyTop*.35)*smoothstep(.05,.0,level-vP.y)*.5);}
gl_FragColor=vec4(tone(o),vF<.5?smoothstep(0.,.05,straight*max(e.y,.15)):1.);}` }); const mesh = new T.Mesh(g, this.water); mesh.frustumCulled = false; this.sheets.add(mesh); this.trash.push(g, this.water);
  }
  /** Gives every shape its soft light. */
  shine(light: { light: Float32Array; way: Float32Array }[]) { this.meshes.forEach((m, i) => { const { light: a, way } = light[i]!, g = m.geometry; for (const [name, d] of [["light", a], ["way", way]] as const) { const q = g.getAttribute(name) as T.BufferAttribute; (q.array as Float32Array).set(d); q.needsUpdate = true; } if (this.things[i]!.look.kind === "floor") { let best = 0; for (let k = 0; k < a.length; k += 3) best = Math.max(best, a[k]! * 0.3 + a[k + 1]! * 0.59 + a[k + 2]! * 0.11); (m.material as T.ShaderMaterial).uniforms.sunny = { value: best * 0.94 }; } }); }
  /** Everything that has to fit in the picture. */
  readonly bounds: T.Vector3[] = []; private aim = new T.Vector3(); private far = 50;
  /** Finds the distance and height from which the whole world just fits. */
  private frame(aspect: number) {
    const { turn, up } = this.set.eye, way = new T.Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up)), x = new T.Vector3(Math.cos(turn), 0, -Math.sin(turn)), y = way.clone().cross(x), tan = Math.tan((FOV * Math.PI) / 360), v = new T.Vector3(); this.aim.set(0, 0, 0); this.far = 45;
    for (let i = 0; i < 12; i++) { let l = 9, r = -9, b = 9, t = -9; for (const p of this.bounds) { v.subVectors(p, this.aim); const k = 1 / ((this.far - v.dot(way)) * tan), X = (v.dot(x) * k) / aspect, Y = v.dot(y) * k; l = Math.min(l, X); r = Math.max(r, X); b = Math.min(b, Y); t = Math.max(t, Y); } this.aim.addScaledVector(x, ((l + r) / 2) * this.far * tan * aspect).addScaledVector(y, ((b + t) / 2) * this.far * tan); this.far *= Math.max((r - l) / 1.74, (t - b) / 1.80); }
  }
  /** Where a point of the picture looks. Both go from -1 to 1. */
  ray(x: number, y: number) { const from = this.lens.position.clone(); return new T.Ray(from, new T.Vector3(x, y, 0.5).unproject(this.lens).sub(from).normalize()); }
  draw(w: number, h: number, time: number, turn = 0, shot?: Shot) {
    const { r, set, lens } = this, size = r.getSize(new T.Vector2()); if (size.x !== w || size.y !== h) r.setSize(w, h, false); const fresh = this.room(w, h);
    if (shot) { stand(lens, shot, w / h); this.follow(shot); } else { if (fresh) this.frame(w / h); const { zoom, turn: ry, up } = set.eye; lens.fov = FOV; lens.aspect = w / h; lens.updateProjectionMatrix(); lens.position.set(Math.sin(ry + turn) * Math.cos(up), Math.sin(up), Math.cos(ry + turn) * Math.cos(up)).multiplyScalar(this.far / zoom).add(this.aim); lens.lookAt(this.aim); lens.updateMatrixWorld(); }
    this.expose(w, h, time, lens); this.finish();
    if (!this.water) return; const v = this.water.uniforms as any; v.seen.value = this.a!.texture; v.deep.value = this.a!.depthTexture; v.mirror.value = this.b!.texture; v.VP.value.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse); v.back.value.copy(v.VP.value).invert(); r.render(this.sheets, lens);
  }
  private spot = new T.Vector3();
  /** In a world too big for one shadow map, shadows go where the camera looks. */
  private follow(shot: Shot) { const { set, sunCam, u } = this; if (set.half * 1.62 <= SHADE) return; const from = new T.Vector3(...shot.from); this.spot.set(...shot.to).sub(from).setLength(SHADE * 0.7).add(from); sunCam.position.copy(u.sunDir.value).multiplyScalar(30).add(this.spot); sunCam.lookAt(this.spot); sunCam.updateMatrixWorld(); u.toSun.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse); this.moved = true; }
  /** Makes room for a picture this big. True if there was none yet. */
  private room(w: number, h: number) { if (this.a?.width === w && this.a.height === h) return false; this.a?.depthTexture?.dispose(); this.a?.dispose(); this.b?.dispose(); this.a = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType), generateMipmaps: !!this.lamps.length, minFilter: this.lamps.length ? T.LinearMipmapLinearFilter : T.LinearFilter }); if (this.water) this.b = new T.WebGLRenderTarget(w >> 1, h >> 1, { type: T.HalfFloatType, samples: 2 }); return true; }
  /** The scene as it is, in real brightness. */
  private expose(w: number, h: number, time: number, lens: T.PerspectiveCamera) {
    const { r, u } = this; u.time.value = time; u.level.value = this.water ? this.level : -99; this.lamps.forEach((l, i) => { const c = new T.Color(l.color); u.lampInk.value[i]!.set(c.r, c.g, c.b).multiplyScalar(l.power.value); }); u.screen.value.set(w, h);
    if (this.moved) { r.setRenderTarget(this.sunMap); r.clear(); r.render(this.casts, this.sunCam); this.moved = false; }
    // What the water mirrors: the scene from below its surface.
    if (this.water) { const flip = lens.clone(); flip.matrixAutoUpdate = false; flip.matrixWorldAutoUpdate = false; flip.matrixWorld.copy(new T.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * this.level, 0, 0, 1, 0, 0, 0, 0, 1)).multiply(lens.matrixWorld); flip.matrixWorldInverse.copy(flip.matrixWorld).invert(); u.clip.value = 1; this.meshes.forEach((m, i) => { if (this.things[i]!.look.kind === "floor") m.visible = false; }); r.setRenderTarget(this.b!); r.setClearColor(0, 0); r.clear(); r.render(this.scene, flip); u.clip.value = 0; this.meshes.forEach((m) => (m.visible = true)); }
    r.setRenderTarget(this.a!); r.clear(); (this.quad.material as T.ShaderMaterial).uniforms.final!.value = 0; r.render(this.top, lens); r.render(this.scene, lens);
  }
  /** Turns real brightness into the colors of a screen. */
  private finish() { const { r } = this, v = (this.quad.material as T.ShaderMaterial).uniforms; r.setRenderTarget(null); r.clear(); v.final!.value = 1; v.seen!.value = this.a!.texture; r.render(this.top, this.lens); }
  /** One finished picture of a film: many quick ones, each from another spot of the lens, corner of the sun and moment of the shutter. */
  async take(w: number, h: number, time: number, o: { shot: (time: number) => Shot; pose: (time: number) => void; samples: number; /** How long it stays open, in seconds. */ shutter: number }) {
    if (this.water) throw new Error("moodmark: a film can't have water in it yet.");
    const { r, u, sunCam } = this, n = o.samples, seen = { value: null as T.Texture | null }, gain = { value: 1 / n }, sum = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false }), add = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { seen, gain }, vertexShader: "varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 at;uniform sampler2D seen;uniform float gain;void main(){vec3 c=texture2D(seen,at).rgb;gl_FragColor=vec4((c.r+c.g+c.b<1e6?min(c,vec3(60.)):vec3(0.))*gain,1.);}" }), sheet = new T.Mesh(this.quad.geometry, add), flat = new T.Scene().add(sheet); sheet.frustumCulled = false; r.setSize(w, h, false); this.room(w, h); r.setRenderTarget(sum); r.setClearColor(0, 0); r.clear();
    const home = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), cam = this.lens.clone(), half = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), disc = (a: number, b: number) => [Math.cos(b * 6.2832) * Math.sqrt(a), Math.sin(b * 6.2832) * Math.sqrt(a)] as const, shine = (x: number, y: number) => { sunCam.position.copy(home).addScaledVector(X.setFromMatrixColumn(sunCam.matrixWorld, 0), x).addScaledVector(Y.setFromMatrixColumn(sunCam.matrixWorld, 1), y); sunCam.lookAt(this.spot); sunCam.updateMatrixWorld(); u.toSun.value.copy(half).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse); this.moved = true; };
    for (let i = 0; i < n; i++) {
      const t = time + ((i + 0.5) / n) * o.shutter, q = (k: number) => (0.5 + i * k) % 1; o.pose(t); const shot = o.shot(t), [lx, ly] = disc(q(0.7548776662), q(0.569840291)), [sx, sy] = disc(q(0.8191725134), q(0.6710436067)), open = shot.open ?? 0.06;
      // The sun is a disc, so shadows get softer the further they fall.
      this.follow(shot); home.copy(u.sunDir.value).multiplyScalar(30).add(this.spot); shine(sx * 0.36, sy * 0.36); u.grain.value = q(0.6180339887);
      // The lens moves, but whatever is in focus stays where it is.
      stand(cam, shot, w / h); const P = cam.projectionMatrix.elements; cam.matrixWorld.extractBasis(X, Y, Z); const far = -new T.Vector3(...(shot.focus ?? shot.to)).sub(cam.position).dot(Z); cam.position.addScaledVector(X, lx * open).addScaledVector(Y, ly * open); cam.updateMatrixWorld(); P[8]! -= (lx * open * P[0]!) / far + (q(0.4142135624) * 2 - 1) / w; P[9]! -= (ly * open * P[5]!) / far + (q(0.7320508076) * 2 - 1) / h;
      this.expose(w, h, t, cam); seen.value = this.a!.texture; r.setRenderTarget(sum); r.render(flat, cam); if (i % 16 === 15) await caughtUp(r);
    }
    shine(0, 0); u.grain.value = 0; seen.value = sum.texture; gain.value = 1; r.setRenderTarget(this.a!); r.setClearColor(0, 0); r.clear(); r.render(flat, cam); this.finish(); sum.dispose(); add.dispose();
  }
  dispose() { for (const t of this.trash) t.dispose(); this.a?.depthTexture?.dispose(); this.a?.dispose(); this.b?.dispose(); }
}
