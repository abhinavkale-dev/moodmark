// An old wall: cut stone, plaster that has come off in places, two coats of paint, and whatever SVG was sprayed on it.
import * as T from "three";
import { painted, sprayed } from "./paint";
import type { Art } from "./types";

const LAYERS = `
// Rows of cut stones of different lengths. x: distance to the nearest joint, yz: which stone.
vec3 stones(vec2 p){float R=.36,row=floor(p.y/R),y=fract(p.y/R)*R,x=p.x+hash(vec2(row,3.),1.)*3.,W=.78,i=floor(x/W),a=(i+(hash(vec2(i,row),2.)-.5)*.62)*W,b=(i+1.+(hash(vec2(i+1.,row),2.)-.5)*.62)*W;if(x<a){b=a;i-=1.;a=(i+(hash(vec2(i,row),2.)-.5)*.62)*W;}else if(x>b){a=b;i+=1.;b=(i+1.+(hash(vec2(i+1.,row),2.)-.5)*.62)*W;}return vec3(min(min(x-a,b-x),min(y,R-y)),i,row);}
vec4 layers(vec2 p){
vec2 warp=vec2(fbm(p*1.3,4,11.),fbm(p*1.3+9.,4,12.))-.5;float low=p.y/size.y;
vec3 s=stones(p+warp*.06+(vec2(fbm(p*9.,3,13.),fbm(p*9.+4.,3,14.))-.5)*.035);float id=hash(s.yz,5.),face=s01(.004,.045,s.x+(fbm(p*22.,3,15.)-.5)*.03);
float stone=face*(.03+.018*id)+(fbm(p*5.+s.yz*3.1,5,16.)-.5)*.026-.012*s01(.62,.8,fbm(p*16.,4,17.))+(fbm(p*48.,3,18.)-.5)*.006;
// Plaster breaks off in angular pieces: every little cell goes or stays as a whole.
vec4 big=cells((p+warp*.35)*3.1,20.),bit=cells((p+warp*.1)*15.,21.);vec2 q=mix((big.zw+hash2(big.zw,20.))/3.1,p,.55);q=mix((bit.zw+hash2(bit.zw,21.))/15.,q,.72);
float gone=fbm(q*.62+3.7,4,22.)+.16*(fbm(q*2.6,3,23.)-.5)+.17*s01(.24,0.,low)+.10*s01(.09,0.,min(p.x,size.x-p.x)/size.x)-.02;float plaster=1.-s01(.640,.648,gone);
// Long thin cracks.
vec4 cr=cells((p+warp*.9)*.72,24.);float crack=(1.-s01(0.,.011,(cr.y-cr.x)+(fbm(p*14.,3,25.)-.5)*.02))*s01(.42,.6,fbm(p*.8,3,26.));
float skin=.062+(fbm(p*1.1,4,27.)-.5)*.03+(fbm(p*7.,4,28.)-.5)*.0075+(fbm(p*42.,3,29.)-.5)*.0026;
// Paint chips: small angular flakes that gather around damage.
vec4 f1=cells((p+warp*.07)*24.,30.),f2=cells(p*61.+warp*4.,31.);vec2 c=mix((f1.zw+hash2(f1.zw,30.))/24.,p,.4);c=mix((f2.zw+hash2(f2.zw,31.))/61.,c,.75);
float hurt=s01(.52,.64,gone),flake=fbm(c*1.7+5.,5,32.)+.22*(fbm(c*7.,4,33.)-.5)+.17*hurt+.10*s01(.35,.05,low)+crack*.2;
float coat=1.-s01(.690,.702,flake),prime=1.-s01(.745,.757,flake+.05*(fbm(c*11.,3,34.)-.5));
float hi=mix(stone,skin-crack*.02+prime*.0022+coat*.0030,plaster);return vec4(hi,plaster,prime,coat);}`;

const COLOR = `
uniform vec3 paintA,paintB;
vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){
float plaster=l.g,prime=l.b,coat=l.a,low=p.y,top=size.y-p.y;vec2 warp=vec2(fbm(p*1.3,4,11.),fbm(p*1.3+9.,4,12.))-.5;
float cloud=fbm(p*.55+warp*1.2,5,40.),cloud2=fbm(p*1.5+warp*2.+8.,6,41.),mott=fbm(p*6.+warp*3.,5,42.),fine=fbm(p*38.,4,43.),speck=fbm(p*110.,2,44.);
// Stone and mortar.
vec3 rock=mix(hex(0xa8937a),hex(0x7d6b58),s01(.3,.7,cloud2));rock=mix(rock,hex(0xb9a893),s01(.45,.7,mott)*.6);rock=mix(rock,hex(0x5c4a3c),s01(.045,.005,l.r+.01*(fine-.5))*.75);rock*=.72+.56*fine;
vec3 lime=mix(hex(0xc9bba6),hex(0xa89984),s01(.35,.65,mott));lime*=.80+.4*fine;
// The old coat, and the newer one over it, bleached in soft clouds by the sun.
vec3 old=mix(paintB,paintB*1.35+.03,s01(.4,.65,cloud2));old*=.84+.32*mott;
float bleach=s01(.38,.68,cloud+.35*(cloud2-.5));vec3 pale=mix(paintA,vec3(dot(paintA,vec3(.3,.6,.1)))*1.35+.06,.42);vec3 fresh=mix(paintA*.78,pale,bleach);fresh=mix(fresh,fresh*vec3(.72,.74,.84),s01(.52,.72,cloud2)*.5);
// Worn thin: the old coat shines through in tiny scuffs.
float scuff=s01(.56,.70,mott*.55+fine*.45+.12*(cloud2-.5));fresh=mix(fresh,mix(old,lime,.35),scuff*.42);fresh*=.90+.2*speck;
// Whatever was sprayed on. It sits on the paint, so it is gone wherever the paint is.
vec2 u=p/size;vec4 art=texture(mural,u+(vec2(fine,speck)-.5)*.004);float halo=0.;for(int i=0;i<16;i++){float a=float(i)*2.4,r=.05*sqrt((float(i)+.5)/16.);halo+=texture(mural,(p+vec2(cos(a),sin(a))*r)/size).a;}halo/=16.;
float grit=hash(floor(p*330.),50.),body=art.a*(.82+.18*s01(.35,.6,mott))*(1.-.62*s01(.60,.74,mott*.6+fine*.4+.10*(cloud-.5)));vec3 ink=pow(max(texture(mural,u).rgb,vec3(0.)),vec3(2.2));
vec3 near=ink;if(art.a<.5){float w=0.;near=vec3(0.);for(int i=0;i<16;i++){float a=float(i)*2.4,r=.06*sqrt((float(i)+.5)/16.);vec4 t=texture(mural,(p+vec2(cos(a),sin(a))*r)/size);near+=pow(t.rgb,vec3(2.2))*t.a;w+=t.a;}near/=max(w,.01);}
vec3 painted_=mix(fresh,near,max(body*.93,(1.-art.a)*step(grit,halo*halo*.55)*.8));painted_*=mix(1.,.93+.14*fine,art.a);
vec3 c=mix(lime,old,prime);c=mix(c,painted_,coat);
// A bright worn lip where paint and plaster end.
float lip=clamp((tall(p)-tall(p+vec2(0.,-.012)))*90.+(tall(p)-tall(p+vec2(.012,0.)))*60.,0.,1.);c=mix(c,lime*1.12,lip*plaster*.35);c=mix(rock,c,plaster);
// Rain runs down from the top, damp climbs from the ground, and dirt stays in every hollow.
float run=fbm(vec2(p.x*7.+warp.x*.8,p.y*.33),5,60.),run2=fbm(vec2(p.x*24.+warp.x,p.y*.5),4,61.),reach=.5+2.6*fbm(vec2(p.x*1.4,2.),3,62.);float rain=s01(.46,.72,run*.7+run2*.3)*s01(reach,0.,top)+.5*s01(.30,0.,top+.25*(mott-.5));
c*=mix(vec3(1.),hex(0x7a6a62)*1.15,clamp(rain,0.,1.)*.62);float damp=s01(1.25,.1,low+1.5*(cloud2-.5)+.4*(mott-.5));c*=mix(vec3(1.),vec3(.50,.50,.47),damp*.75);c=mix(c,hex(0x5d6b3a)*(.6+.8*fine),s01(.55,.05,low+.9*(cloud2-.5)+.35*(mott-.5))*.6);
c=mix(c,c*vec3(.36,.31,.29),s01(.93,.55,open)*.8);float salt=s01(.60,.72,fbm(p*3.+20.,5,63.))*s01(2.2,.7,low)*s01(.3,.9,low);c=mix(c,vec3(.62,.58,.52),salt*.3);
rough=mix(.95,mix(.9,.62+.25*mott,coat),plaster);rough=mix(rough,.7,damp*.4);return c;}`;

/** Paints a wall of w × h units. `paint` is the newest coat and the one under it. */
export async function wall(r: T.WebGLRenderer, w: number, h: number, o: { paint: [string, string]; art?: Art[]; px?: number }) {
  const px = o.px ?? 300, rgb = (c: string) => { const k = new T.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; }, mural = { value: await sprayed(w, h, px, o.art ?? []) };
  const out = painted(r, w, h, px, { layers: LAYERS, color: COLOR.replace("uniform vec3 paintA,paintB;", `const vec3 paintA=${rgb(o.paint[0])},paintB=${rgb(o.paint[1])};`) }, { mural }); mural.value.dispose(); return out;
}
