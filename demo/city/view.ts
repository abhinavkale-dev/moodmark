// Shows the city live. What stands still is lit slowly, once, and kept as a picture; only what moves is drawn on every frame.
import * as T from "three";
import { batch, gatherSlowly, type Batch } from "./kit";
import { city, stage } from "./plan";
import { word, type Word } from "./word";

const NOON = new T.Vector3(-0.34, 0.86, 0.6).normalize(), SUN = new T.Color("#ffe9c9").multiplyScalar(2.9), SKY = new T.Color("#c6dcff").multiplyScalar(2.3), TOP = new T.Color("#e3ecff").multiplyScalar(0.95), LOW = new T.Color("#a8a690").multiplyScalar(0.95);
const MIDDLE = new T.Vector3(0, 4, 0), REACH = 122, STEP = 1 / 30, OPEN = 1.35, FADE = 0.35;
const TONE = "vec3 tone(vec3 x){x*=.74;x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);x=mix(vec3(dot(x,vec3(.3,.59,.11))),x,.98);return mix(x*12.92,1.055*pow(max(x,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,x));}";
const SHADE = "float lit(highp sampler2D m,vec3 p,float r){float s=0.;for(int i=0;i<16;i++){float a=float(i)*2.4,d=r*sqrt((float(i)+.5)/16.);s+=step(p.z,texture2D(m,p.xy+vec2(cos(a),sin(a))*d).r);}return s/16.;}"; // compared by hand: some iPhone graphics get sampler2DShadow wrong
const FULL = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
const halton = (i: number, b: number) => { let f = 1, v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b); } return v; };

/** One lighting of everything that stands still: sunlight and skylight apart, how far away things are, and where the sun is blocked. */
interface Plate { sun: T.WebGLRenderTarget; sky: T.WebGLRenderTarget; depth: T.WebGLRenderTarget; block: T.WebGLRenderTarget; passes: number }
export interface View { resize(w: number, h: number): void; /** Starts building a word. */ build(rows: string[]): void; /** Moves everything on by dt seconds and draws it. */ frame(dt: number): void; /** Lights everything that stands still, all at once. */ settle(): void; /** Jumps to the finished word. */ skip(): void; /** Starts over from the empty park. */ replay(rows: string[]): void; /** Whether it is still lighting what stands still, which takes longer than a usual frame. */ readonly lighting: boolean; readonly length: number; readonly renderer: T.WebGLRenderer }

/** `small` is for phones: fewer light passes and smaller shadows. */
export async function view(canvas: HTMLCanvasElement, small: boolean): Promise<View> {
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }), PASSES = small ? 20 : 32, MAP = small ? 2048 : 4096; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.BasicShadowMap; /* the passes soften it, see SHADE */ r.autoClear = false;
  const el = (33 * Math.PI) / 180, cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 700); cam.position.set(Math.SQRT1_2 * Math.cos(el), Math.sin(el), Math.SQRT1_2 * Math.cos(el)).multiplyScalar(300).add(MIDDLE); cam.lookAt(MIDDLE);
  const eye = new T.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 500); eye.position.copy(NOON).multiplyScalar(220).add(MIDDLE); eye.lookAt(MIDDLE); eye.updateMatrixWorld(); const toSun = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);

  const still = new T.Scene(), live = new T.Scene(), casts = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false });
  // One lamp, used first as the sun and then as a bit of sky.
  const lamp = new T.DirectionalLight(), hemi = new T.HemisphereLight(TOP, LOW, 1); lamp.castShadow = true; lamp.shadow.mapSize.set(MAP, MAP); Object.assign(lamp.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 500 }); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.05; lamp.target.position.copy(MIDDLE); still.add(lamp, lamp.target, hemi);
  const blocked = (size: number) => { const t = new T.WebGLRenderTarget(size, size, { depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType) }), d = t.depthTexture!; d.minFilter = d.magFilter = T.NearestFilter; return t; };
  const plate = (): Plate => ({ sun: new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false }), sky: new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false }), depth: new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) }), block: blocked(MAP), passes: 0 });
  const plates = [plate(), plate()], one = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), moves = blocked(MAP); let on = plates[0]!;

  // ---- materials ---------------------------------------------------------------
  const solids = new Map<string, T.Material>(), kept = (key: string, make: () => T.Material) => { let m = solids.get(key); if (!m) solids.set(key, (m = make())); return m; };
  const slow = (rough: number, glow: boolean) => kept(`s${rough}${glow}`, () => (glow ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({ roughness: rough, side: T.DoubleSide, shadowSide: T.DoubleSide })));
  const shared = { still: { value: on.block.depthTexture }, moves: { value: moves.depthTexture }, toSun: { value: toSun }, toSunDir: { value: NOON }, SUN: { value: SUN }, SKY: { value: SKY }, TOP: { value: TOP }, LOW: { value: LOW }, eye: { value: cam.position.clone().sub(MIDDLE).normalize() } }, ghost = { value: 1 };
  // The same light as `slow`, worked out on the spot.
  const fast = (rough: number, glow: boolean, fades: boolean) => kept(`f${rough}${glow}${fades}`, () => new T.ShaderMaterial({ side: T.DoubleSide, transparent: fades, uniforms: { ...shared, ghost: fades ? ghost : { value: 1 }, rough: { value: rough } }, polygonOffset: fades, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: "uniform mat4 toSun;varying vec3 vN,vC,vS;void main(){mat3 im=mat3(instanceMatrix);vec3 q=normal/max(vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])),vec3(1e-9));vN=im*q;vC=instanceColor.rgb;vec4 w=instanceMatrix*vec4(position,1.);vS=(toSun*(w+vec4(normalize(vN+vec3(0.,1e-9,0.))*.06,0.))).xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `uniform highp sampler2D still,moves;uniform vec3 toSunDir,SUN,SKY,TOP,LOW,eye;uniform float rough,ghost;varying vec3 vN,vC,vS;${TONE}${SHADE}
void main(){${glow ? "gl_FragColor=vec4(tone(vC),ghost);" : `vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float l=max(dot(n,toSunDir),0.),s=0.;vec3 p=vec3(vS.xy,vS.z-.0009);if(l>0.)s=lit(still,p,.0011)*lit(moves,p,.0011);
float up=n.y>0.?mix(.13,.62,n.y):.13*(1.+n.y);vec3 c=vC/3.14159*(SUN*l*s+SKY*up+mix(LOW,TOP,.5*n.y+.5));
c+=.0088*(SKY*up*1.5+SUN*l*s);vec3 h=normalize(toSunDir+eye);float a=rough*rough,nh=max(dot(n,h),0.),g=nh*nh*(a*a-1.)+1.;c+=SUN*l*s*.04*a*a/(3.14159*g*g)*.25/mix(1.,.5,a);gl_FragColor=vec4(tone(c),ghost);`}}` }));
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), pass = (fragmentShader: string, uniforms: Record<string, T.IUniform>, extra: T.ShaderMaterialParameters = {}) => { const s = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: FULL, fragmentShader: "varying vec2 vUv;" + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra })); m.frustumCulled = false; s.add(m); return s; };
  const share = { value: 1 }, blend = pass("uniform sampler2D t;uniform float share;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,share);}", { t: { value: one.texture }, share }, { transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const back = { sunny: { value: on.sun.texture }, shady: { value: on.sky.texture }, far: { value: on.depth.depthTexture }, moves: shared.moves, toSun: { value: new T.Matrix4() } };
  const ground = pass(`uniform sampler2D sunny,shady;uniform highp sampler2D far,moves;uniform mat4 toSun;${TONE}${SHADE}void main(){float d=texture2D(far,vUv).r;vec3 p=(toSun*vec4(vec3(vUv,d)*2.-1.,1.)).xyz;p.z-=.0009;gl_FragDepth=d;gl_FragColor=vec4(tone(texture2D(shady,vUv).rgb+texture2D(sunny,vUv).rgb*lit(moves,p,.0011)),1.);}`, back, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth });

  // ---- the city ----------------------------------------------------------------
  let roads!: Awaited<ReturnType<typeof city>>, now = 0, owed = 0, width = 1, height = 1; const base = batch(await gatherSlowly(async () => { roads = await city(); }), (rough, glow, moving) => (moving ? fast(rough, glow, false) : slow(rough, glow))); still.add(base.still); live.add(base.live);
  /** The word that is up or going up. `at` is its own clock. */
  let up: { plan: Word; solid: Batch; at: number; baked: boolean; shown: number } | undefined, next: string[] | undefined, going = Infinity;
  const show = (p: Plate) => { on = p; back.sunny.value = p.sun.texture; back.shady.value = p.sky.texture; back.far.value = p.depth.depthTexture; shared.still.value = p.block.depthTexture; };
  const cast = (scene: T.Scene, target: T.WebGLRenderTarget, from: T.Camera) => { scene.overrideMaterial = casts; r.setRenderTarget(target); r.clear(); r.render(scene, from); scene.overrideMaterial = null; };
  /** Lends the finished word to the still scene while `fn` runs. */
  const withWord = (fn: () => void) => { const g = up!.solid.live, all = g.children as T.InstancedMesh[], was = all.map((m) => m.material); all.forEach((m) => { m.material = slow(m.userData.rough, m.userData.glow); }); still.add(g); fn(); live.add(g); all.forEach((m, i) => { m.material = was[i]!; }); };
  /** Adds one more pass of light to a plate. The more passes, the softer its shadows and edges. */
  function light(p: Plate) {
    const i = ++p.passes, c = halton(i, 5) - 0.5, d = halton(i, 7) - 0.5, turn = halton(i, 2) * Math.PI * 2, high = Math.sqrt(1 - halton(i, 3) * 0.96), out = Math.sqrt(1 - high * high);
    if (i === 1) { cast(still, p.depth, cam); cast(still, p.block, eye); }
    const sun = new T.Vector3(-0.34 + c * 0.035, 0.86, 0.6 + d * 0.035).normalize(), sky = new T.Vector3(Math.cos(turn) * out, high, Math.sin(turn) * out); cam.setViewOffset(width, height, c, d, width, height); share.value = 1 / i;
    for (const [from, color, target, around] of [[sun, SUN, p.sun, 0], [sky, SKY, p.sky, 1]] as const) { lamp.position.copy(from).multiplyScalar(220).add(MIDDLE); lamp.color.copy(color); hemi.intensity = around; r.setRenderTarget(one); r.clear(); r.render(still, cam); r.setRenderTarget(target); r.render(blend, flat); }
    cam.clearViewOffset();
  }
  const relight = () => { for (const p of plates) p.passes = 0; if (up) up.baked = false; ghost.value = 1; show(plates[0]!); };
  const start = (rows: string[]) => {
    const first = !up; up?.solid.live.removeFromParent(); up?.solid.drop(); const plan = word(rows, first), solid = batch(() => plan.build(), (rough, glow) => fast(rough, glow, true)); live.add(solid.live);
    up = { plan, solid, at: first ? 0 : OPEN, baked: false, shown: 1 }; next = undefined; going = Infinity; ghost.value = 1; plates[1]!.passes = 0; stage.done = now + plan.ends - up.at - 1.7; solid.pose(up.at);
  };
  const unlit = () => (plates[0]!.passes < PASSES ? plates[0]! : up && up.at > up.plan.ends && !next && plates[1]!.passes < PASSES ? plates[1]! : undefined);
  const bake = () => { const p = unlit(); if (!p) return false; if (p === plates[1]) withWord(() => light(p)); else light(p); return true; };

  const api: View = {
    renderer: r, get lighting() { return !!unlit(); }, get length() { return up ? up.plan.ends : 0; },
    resize(w, h) {
      width = w; height = h; r.setSize(w, h, false); for (const p of plates) { p.sun.setSize(w, h); p.sky.setSize(w, h); p.depth.setSize(w, h); } one.setSize(w, h);
      // Wide enough for the word's block, and never past the edge of the city.
      const wide = Math.min(190, Math.max(102, Math.min(148, (150 * w) / h))); cam.left = -wide / 2; cam.right = wide / 2; cam.top = (wide * h) / w / 2; cam.bottom = -cam.top; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); back.toSun.value.copy(toSun).multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse); relight();
    },
    build(rows) { if (!up) start(rows); else next = rows; },
    replay(rows) { relight(); up?.solid.live.removeFromParent(); up?.solid.drop(); up = undefined; start(rows); },
    skip() { if (next) start(next); if (up) { up.at = up.plan.ends + 1; up.solid.pose(up.at); stage.done = now - 60; } },
    settle() { while (bake()); if (up && plates[1]!.passes >= PASSES) { up.baked = true; ghost.value = 0; show(plates[1]!); } },
    frame(dt) {
      now += dt; owed += dt; while (owed >= STEP) { roads.step(); owed -= STEP; } roads.mix(owed / STEP); base.pose(now);
      bake();
      if (up) {
        const was = up.at; up.at += dt;
        if (next) { // Bring the old word back to life, let it fall, then start the new one.
          if (up.baked) { ghost.value = Math.min(1, ghost.value + dt / 0.2); if (ghost.value < 1) up.at = was; else { up.baked = false; show(plates[0]!); up.plan.leave(up.at); going = up.at; } }
          else if (going === Infinity) { up.plan.leave(up.at); going = up.at; }
          up.solid.pose(up.at); if (up.at - going > 1.1 && !up.baked) start(next);
        } else if (up.at < up.plan.ends + 0.1) up.solid.pose(up.at);
        else if (!up.baked && plates[1]!.passes >= PASSES) { up.baked = true; show(plates[1]!); }
        else if (up.baked && ghost.value > 0) ghost.value = Math.max(0, ghost.value - dt / FADE);
        up.solid.live.visible = ghost.value > 0;
      }
      // Once it is lit in, the word's shadow is already in the picture.
      const seen = up?.solid.live.visible; if (up?.baked) up.solid.live.visible = false; cast(live, moves, eye); if (up) up.solid.live.visible = !!seen;
      r.setRenderTarget(null); r.clear(); r.render(ground, flat); r.render(live, cam);
    },
  };
  return api;
}
