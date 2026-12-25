// The painted ground, and small samples of rock, bark and wood that everything else is covered with.
import * as T from "three";
import { painted } from "./paint";
import type { Ground } from "./types";

/** Paints ground of size × size units. `high` is how high the land is, and `level` is where water stands. */
export function ground(r: T.WebGLRenderer, kind: Ground, size: number, high: (x: number, z: number) => number, level: number, px = 230) {
  const n = 256, d = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = T.DataUtils.toHalfFloat(high(((i + 0.5) / n - 0.5) * size, ((j + 0.5) / n - 0.5) * size) - level); const land = new T.DataTexture(d, n, n, T.RedFormat, T.HalfFloatType); land.minFilter = land.magFilter = T.LinearFilter; land.needsUpdate = true;
  const [layers, color] = GROUND[kind], out = painted(r, size, size, px, { layers, color }, { land: { value: land } }); land.dispose(); return out;
}
/** Its average color, for the light it throws on its neighbors. */
export const TINT: Record<Ground, [number, number, number]> = { mud: [0.36, 0.28, 0.17], sand: [0.58, 0.44, 0.25], snow: [0.66, 0.74, 0.86], red: [0.44, 0.15, 0.06] };
/** For each ground: its height and masks, then its color. */
const GROUND: Record<Ground, [layers: string, color: string]> = {
  mud: [`vec4 layers(vec2 p){float y=texture(land,p/size).r;vec2 warp=vec2(fbm(p*1.1,4,101.),fbm(p*1.1+7.,4,102.))-.5;
// Where moss has taken over, and where the mud lies bare.
float moss=fbm(p*.42+warp*.9+3.3,5,103.)+.20*(fbm(p*2.3+warp,5,104.)-.5);moss=s01(.455,.60,moss)*s01(.10,.55,y+warp.x*.6);
vec4 c1=cells((p+warp*.8)*1.15,105.),c2=cells((p+warp*.35)*3.4,106.);float dry=(1.-moss)*s01(.05,.6,y)*s01(.40,.56,fbm(p*.7+11.,4,107.));
float crack=(1.-s01(.0,.035,c1.y-c1.x+(fbm(p*11.,3,108.)-.5)*.05))*dry+.6*(1.-s01(.0,.05,c2.y-c2.x+(fbm(p*17.,3,109.)-.5)*.09))*dry*s01(.45,.6,fbm(p*1.9,3,110.));
// Pebbles of three sizes, most of them half buried.
float peb=0.;for(int i=0;i<3;i++){float f=i==0?4.5:i==1?9.:19.;vec2 q=p*f+warp*2.;vec4 c=cells(q,120.+float(i));float s=hash(c.zw,123.+float(i)),r=(s-.60-.30*s01(.42,.6,fbm(p*.55+20.,3,126.)))*1.1;if(r>0.)peb=max(peb,sqrt(max(0.,r*r-c.x*c.x*(1.+.5*sin(s*90.+atan(q.y-c.w,q.x-c.z)*3.))))/f*.6);}peb*=1.-moss*.85;
float tufts=ridge(p*7.+warp*4.,5,130.)*.016+ridge(p*31.+warp*6.,3,134.)*.016+fbm(p*70.,3,131.)*.022+fbm(p*2.6,3,135.)*.05;float mud=(fbm(p*3.1+warp,5,132.)-.5)*.05+(fbm(p*21.,4,133.)-.5)*.012;
return vec4(mud+moss*(tufts+.014)-min(crack,1.)*.032+peb,moss,min(crack,1.),peb*14.);}`,
  `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float y=texture(land,p/size).r,moss=l.g,crack=l.b,peb=clamp(l.a,0.,1.);vec2 warp=vec2(fbm(p*1.1,4,101.),fbm(p*1.1+7.,4,102.))-.5;
float a=fbm(p*.8+warp*1.4,5,140.),b=fbm(p*2.7+warp*2.,5,141.),c=fbm(p*9.,5,142.),f=fbm(p*46.,3,143.),g=.35*ridge(p*7.+warp*4.,5,130.)+.3*ridge(p*31.+warp*6.,3,134.)+.55*fbm(p*70.,3,131.);
vec3 mud=mix(hex(0xd8cab2),hex(0xb7a386),s01(.35,.66,b));mud=mix(mud,hex(0xe8ddc9),s01(.52,.68,a)*.7);mud=mix(mud,hex(0x94795a),s01(.55,.72,b*.5+c*.5)*.55);mud*=.80+.42*f;mud*=.88+.24*c;
vec3 green=mix(hex(0x918c55),hex(0x676f3e),s01(.4,.62,b));green=mix(green,hex(0xb08a3a),s01(.50,.66,a+.3*(c-.5))*.42);green=mix(green,hex(0xa65f2c),s01(.60,.72,b*.6+c*.4)*.22);green*=.30+1.35*g;green*=.8+.4*f;
float speck=s01(.985,1.,hash(floor(p*52.),150.));green=mix(green,hex(0xcfae62),speck*.5);mud=mix(mud,mix(hex(0xb9a07c),hex(0x8c8064),hash(floor(p*30.),151.)),s01(.955,1.,hash(floor(p*64.),152.))*.6);
vec3 v=mix(mud,green,clamp(moss*1.05,0.,1.));v=mix(v,mix(hex(0xa89c8a),hex(0x7c7064),hash(floor(p*4.),153.))*(.8+.4*f),s01(.05,.3,peb)*.85);v=mix(v,hex(0x4a3828),crack*.75);
// The strip that waves have wetted, and the weed below it.
float shore=y+(b-.5)*.35+(c-.5)*.12,wet=1.-s01(.02,.34,shore);v*=mix(vec3(1.),vec3(.50,.46,.42),wet*.85);vec3 bed=mix(hex(0xd0c6a4),hex(0xaaa57e),s01(.4,.62,b))*(.75+.5*f);float weed=.42*s01(.50,.64,a*.6+c*.4)*s01(-.1,-.6,y);bed=mix(bed,mix(hex(0x4f7a35),hex(0x2f5a30),c)*(.6+.8*g),weed*.85);v=mix(v,bed*mix(1.,.8,peb),s01(.05,-.45,shore));
v=mix(v,v*vec3(.42,.36,.32),s01(.96,.6,open)*.85);rough=mix(mix(.95,.98,moss),.32+.25*c,wet*s01(-.5,.0,y));return v;}`],
  // Fine sand with ripples, shells and dune grass, and pale shallows.
  sand: [`vec4 layers(vec2 p){float y=texture(land,p/size).r;vec2 warp=vec2(fbm(p*.9,4,301.),fbm(p*.9+7.,4,302.))-.5;float green=fbm(p*.5+warp+2.,5,303.)+.22*(fbm(p*2.6,4,304.)-.5);green=s01(.47,.60,green)*s01(.45,.95,y+warp.x*.8);
float lines=fbm(p*.6+3.,3,305.)*9.+p.x*1.6+p.y*4.4+warp.x*9.,rip=pow(.5+.5*sin(lines*3.1),1.6)*s01(.35,.6,fbm(p*.45+9.,3,306.));float shells=0.;for(int i=0;i<2;i++){float f=i==0?7.:17.;vec4 c=cells(p*f+warp*2.,310.+float(i));float k=hash(c.zw,312.+float(i)),r=(k-.80)*1.5;if(r>0.)shells=max(shells,sqrt(max(0.,r*r-c.x*c.x))/f*.8);}
float tufts=ridge(p*8.+warp*4.,4,307.)*.03+fbm(p*60.,3,308.)*.03;return vec4(rip*.022*(1.-green)+(fbm(p*2.2+warp,5,309.)-.5)*.07+(fbm(p*34.,3,313.)-.5)*.006+green*(tufts+.02)+shells*(1.-green),green,rip,shells*16.);}`,
    `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float y=texture(land,p/size).r,green=l.g,a=fbm(p*.7,5,320.),b=fbm(p*2.9+4.,5,321.),c=fbm(p*11.,4,322.),f=fbm(p*70.,2,323.),g=.4*ridge(p*8.,4,307.)+.6*fbm(p*60.,3,308.);
vec3 v=mix(hex(0xf0dcb4),hex(0xd9b985),s01(.35,.66,b));v=mix(v,hex(0xfaeccd),s01(.5,.68,a)*.6);v*=.86+.28*f;v*=mix(.90,1.04,l.b);v=mix(v,hex(0x8a6b48),step(.984,hash(floor(p*80.),324.))*.5);v=mix(v,mix(hex(0xfff3e4),hex(0xe39a7c),hash(floor(p*7.),325.)),s01(.05,.3,l.a)*.8);
vec3 leaf=mix(hex(0x7f9440),hex(0x56762f),s01(.38,.62,b));leaf=mix(leaf,hex(0xc0ab58),s01(.54,.68,c*.5+a*.5)*.6);leaf*=.32+1.3*g;v=mix(v,leaf,green);
float shore=y+(b-.5)*.22+(c-.5)*.06,wet=1.-s01(.02,.26,shore);v*=mix(vec3(1.),vec3(.62,.56,.50),wet*.8);vec3 bed=mix(hex(0xefe3c2),hex(0xd3c194),s01(.4,.62,b))*(.85+.3*f);bed=mix(bed,hex(0x5f8a5a)*(.6+.8*c),.55*s01(.56,.68,a*.6+c*.4)*s01(-.25,-.8,y));v=mix(v,bed,s01(.02,-.3,shore));v=mix(v,v*vec3(.55,.44,.36),s01(.96,.6,open)*.7);rough=mix(.95,.38+.2*c,wet*s01(-.4,0.,y));return v;}`],
  // Wind-packed snow: long soft drifts, a glitter crust, and a little frozen earth where it is thin.
  snow: [`vec4 layers(vec2 p){float y=texture(land,p/size).r;vec2 warp=vec2(fbm(p*.6,4,341.),fbm(p*.6+7.,4,342.))-.5;vec2 q=vec2(p.x*.8+p.y*.5,p.y*1.5-p.x*.7)+warp*1.4;float drift=fbm(q*.9,5,343.),lip=ridge(q*vec2(.8,1.6),4,344.),bare=s01(.68,.76,fbm(p*.8+5.,5,345.)+.3*(fbm(p*4.,4,346.)-.5));
float lump=fbm(p*6.,4,347.);return vec4((drift-.5)*.20+lip*.05*(1.-bare)+(lump-.5)*.022+(fbm(p*42.,3,348.)-.5)*.006-bare*.05,bare,lip,lump);}`,
    `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float a=fbm(p*.8,4,350.),b=fbm(p*5.,4,351.),f=fbm(p*60.,2,352.);vec3 v=mix(hex(0xeef4fb),hex(0xd3e0f0),s01(.35,.65,a));v=mix(v,hex(0xc3d3ea),s01(.55,.25,l.b)*.35);v*=.95+.1*f;v+=step(.9965,hash(floor(p*150.),353.))*.5;vec3 earth=mix(hex(0x6d5a48),hex(0x8a7a5a),b)*(.7+.6*f);v=mix(v,earth,l.g*.75);v=mix(v,v*vec3(.62,.72,.92),s01(.97,.7,open)*.6);rough=mix(.62,.95,l.g);return v;}`],
  // Dry red desert: hard plates, blown dust and broken chips.
  red: [`vec4 layers(vec2 p){float y=texture(land,p/size).r;vec2 warp=vec2(fbm(p*1.0,4,361.),fbm(p*1.0+7.,4,362.))-.5;float dust=s01(.42,.60,fbm(p*.42+warp,5,363.)+.15*(fbm(p*3.,4,364.)-.5));vec4 c1=cells((p+warp*.7)*1.5,365.),c2=cells((p+warp*.3)*4.6,366.);float hard=1.-dust,crack=(1.-s01(0.,.045,c1.y-c1.x+(fbm(p*12.,3,367.)-.5)*.05))*hard+.5*(1.-s01(0.,.06,c2.y-c2.x+(fbm(p*18.,3,368.)-.5)*.08))*hard;
float step_=hash(c1.zw,369.)*.035*hard,lines=p.x*2.2-p.y*5.+warp.y*9.,rip=pow(.5+.5*sin(lines*3.4),1.5)*dust;float chips=0.;for(int i=0;i<3;i++){float f=i==0?4.:i==1?9.:20.;vec4 c=cells(p*f+warp*2.,370.+float(i));float k=hash(c.zw,373.+float(i)),r=(k-.72)*1.25;if(r>0.)chips=max(chips,min(r*.7,sqrt(max(0.,r*r-c.x*c.x)))/f*.75);}
return vec4(step_-min(crack,1.)*.035+rip*.016+(fbm(p*3.+warp,5,376.)-.5)*.06+(fbm(p*26.,4,377.)-.5)*.014+chips,dust,min(crack,1.),chips*12.);}`,
    `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float a=fbm(p*.7,5,380.),b=fbm(p*2.8+4.,5,381.),c=fbm(p*10.,4,382.),f=fbm(p*55.,3,383.);vec3 v=mix(hex(0xd98552),hex(0xb65f3a),s01(.35,.66,b));v=mix(v,hex(0xeeb07c),s01(.5,.68,a)*.6);v=mix(v,mix(hex(0xefb482),hex(0xdf9a66),b),l.g*.7);v*=.74+.52*f;v*=.88+.24*c;v=mix(v,hex(0x4f2015),l.b*.7);v=mix(v,mix(hex(0x7c4632),hex(0xb98a6c),hash(floor(p*4.),384.))*(.8+.4*f),s01(.05,.3,l.a)*.8);v=mix(v,v*vec3(.46,.34,.32),s01(.96,.6,open)*.8);rough=.95;return v;}`],
};
const plain = (r: T.WebGLRenderer, w: number, h: number, px: number, layers: string, color: string) => painted(r, w, h, px, { layers, color }, {}, true);
export const rock = (r: T.WebGLRenderer, px = 300) => plain(r, 4, 4, px, `vec4 layers(vec2 p){float a=fbm(p*1.6,6,201.),v=ridge(p*2.1+a,5,202.),pit=s01(.62,.8,fbm(p*15.,4,203.));return vec4((a-.5)*.07+v*.03+(fbm(p*26.,4,204.)-.5)*.018-pit*.016,a,v,pit);}`,
  `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float c=fbm(p*5.,5,205.),f=fbm(p*44.,3,206.),q=fbm(p*1.1+4.,5,207.);vec3 v=mix(hex(0xb5a68e),hex(0x857664),s01(.36,.64,l.g));v=mix(v,hex(0xcbbda4),s01(.5,.68,c)*.6);v*=.74+.52*f;float lichen=s01(.60,.65,fbm(p*4.6+9.,5,208.));v=mix(v,mix(hex(0xb9b48c),hex(0xb98a3e),s01(.45,.6,q))*(.8+.4*f),lichen*.55);v*=mix(1.,.45,l.a*.7);v=mix(v,v*vec3(.42,.38,.36),s01(.95,.6,open)*.8);rough=.93;return v;}`);
export const bark = (r: T.WebGLRenderer, px = 420) => plain(r, 2, 4, px, `vec4 layers(vec2 p){float w=fbm(p*vec2(3.,.9),4,221.);float a=ridge(vec2(p.x*9.+w*2.4,p.y*1.5),5,222.),b=ridge(vec2(p.x*24.+w*5.,p.y*3.4),4,223.);return vec4(a*.045+b*.016+(fbm(p*30.,3,224.)-.5)*.006,a,b,w);}`,
  `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float f=fbm(p*vec2(50.,14.),3,225.),q=fbm(p*vec2(2.,.7),4,226.);vec3 v=mix(hex(0x5d4d40),hex(0xa99a88),s01(.18,.62,l.g));v=mix(v,hex(0xd0c4b2),s01(.45,.7,l.g*.6+q*.5)*.7);v=mix(v,hex(0x6b6a48),s01(.55,.7,q)*.35);v*=.72+.56*f;v=mix(v,v*.34,s01(.95,.55,open)*.85);rough=.95;return v;}`);
export const planks = (r: T.WebGLRenderer, px = 340) => plain(r, 3, 3, px, `vec4 layers(vec2 p){float knot=0.;vec4 k=cells(p*vec2(.5,1.6),241.);float d=k.x;vec2 q=p+vec2(0.,.10*exp(-d*d*9.));float g=ridge(vec2(q.x*1.1,q.y*24.+fbm(q*vec2(.8,3.),3,242.)*4.),4,243.),s=s01(.74,.9,ridge(vec2(q.x*.8,q.y*13.),3,244.));return vec4(g*.012-s*.012,g,s,exp(-d*d*70.));}`,
  `vec3 color(vec2 p,vec4 l,vec3 n,float open,out float rough){float c=fbm(p*vec2(1.5,6.),5,245.),f=fbm(p*vec2(9.,60.),3,246.);vec3 v=mix(hex(0x6e4d33),hex(0xa27e59),s01(.2,.7,l.g));v=mix(v,hex(0x9d9486),s01(.45,.65,c)*.6);v*=.72+.56*f;v=mix(v,v*.3,l.b*.7);v=mix(v,hex(0x3a281b),l.a*.7);rough=.86;return v;}`);
