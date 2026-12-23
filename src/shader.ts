export const VERTEX: string = "#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID%2*4-1,gl_VertexID/2*4-1,0,1);}";

// Ray-traces the logo as a rounded slab from its distance field (F) and colors (C). Morphing to the tick swells midway, so thin logos never break apart.
export const FRAGMENT: string = `#version 300 es
precision highp float;uniform sampler2D F,C;uniform vec2 R,sun;uniform vec4 rot,body,morph,fx;uniform float T,depth;uniform vec2 S;uniform vec4 form;uniform vec3 ink;out vec4 O;
// rot: yaw pitch roll twist | body: x y sx sy | morph: melt check ripple fade | fx: phase floor view finish (0 plastic, 1 ceramic, 2 metal, 3 chrome, 4 glass) | sun: where the light stands
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float slab(float d,float z,float h,float r){vec2 w=vec2(d+r,abs(z)-h+r);return min(max(w.x,w.y),0.)+length(max(w,0.))-r;}
vec3 local(vec3 p){p.xy-=body.xy;p.y+=.8;p.xy/=body.zw;p.z/=sqrt(body.z);p.y-=.8;p.xy=r2(rot.z)*p.xy;p.xz=r2(rot.x)*p.xz;p.yz=r2(rot.y)*p.yz;p.xz=r2(rot.w*p.y)*p.xz;return p;}
// Polished finishes swell in the middle, so there is something for reflections to run over.
float puff(){return fx.w<.5?0.:fx.w<1.5?.07:.15;}
float map(vec3 p){vec3 q=local(p);vec2 c=clamp(q.xy,-1.2,1.2);float d2=texture(F,c/2.5+.5).r+length(q.xy-c),d=1e3,y=morph.y>.999?1.:morph.y;
 if(morph.x<.999&&y<1.){float u=clamp(-d2/.34,0.,1.),h=depth+puff()*u*(2.-u);d=slab(d2,q.z,h,mix(form.w,depth*.8,step(.5,fx.w)));}
 if(morph.x>.001){vec3 w=q*3.1+vec3(0,T*1.3,T*.7);float b=(length(q/form.xyz)-1.)*form.y-.09*form.y*(sin(w.x)+sin(w.y+w.x*.6)+sin(w.z+w.y*.5));d=mix(d,b,morph.x>.999?1.:morph.x);}
 // The tick starts soft, so its center line never creases the logo it grows out of.
 if(morph.y>.001){float a=seg(q.xy,vec2(-.52,.02),vec2(-.16,-.38)),b=seg(q.xy,vec2(-.16,-.38),vec2(.56,.44)),soft=.6*(1.-y)+.001,w=max(soft-abs(a-b),0.)/soft,k=min(a,b)-w*w*soft*.25;k=sqrt(k*k+soft*soft*.25)-soft*.5-.16;d=mix(d,slab(k,q.z,.17,.12),y)-.42*y*(1.-y);}
 d-=morph.z*sin(length(q.xy)*7.-fx.x);
 return d*min(body.z,body.w);}
vec3 nrm(vec3 p,float e){vec2 k=vec2(e,-e);return normalize(k.xyy*map(p+k.xyy)+k.yyx*map(p+k.yyx)+k.yxy*map(p+k.yxy)+k.xxx*map(p+k.xxx));}
float box(vec3 d,vec3 c,vec3 u,vec2 s,float b){vec3 w=normalize(c),v=normalize(cross(w,u));u=cross(v,w);float k=dot(d,w);if(k<0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/k)-s;return smoothstep(b,-b,q.x)*smoothstep(b,-b,q.y);}
// A photo studio: dark floor, bright horizon, a big soft light at the sun and two strips. b blurs it.
vec3 studio(vec3 e,float b){vec3 c=mix(vec3(.13,.14,.18),vec3(.92,.96,1.05),smoothstep(-.3-b,.02+b,e.y));c=mix(c,vec3(.24,.28,.38),smoothstep(.1-b*.5,.7+b,e.y));
 return c+box(e,vec3(sun-vec2(.15,-.05),.75),vec3(1,.2,0),vec2(.55,.26),.08+b)*3.6+(box(e,vec3(1.,.2,.25),vec3(0,1,0),vec2(.9,.13),.08+b)+box(e,vec3(-1.,-.1,.5),vec3(0,1,0),vec2(.8,.09),.08+b)*.7)*vec3(.86,.93,1.)*2.;}
bool edge=false;
vec4 shot(vec2 u,float px){
 vec3 o=vec3(0,.55,7.),f=normalize(vec3(0,-.078,-1)),x=vec3(1,0,0),y=cross(x,f),d=normalize(f*5.4+x*u.x+y*u.y);
 float t=4.8,near=1e3,was=1e3,slow=(fx.w>.5?.62:.8)/(1.+abs(rot.w)*.55+morph.x*.25+morph.z*7.);bool hit=false;
 for(int i=0;i<110;i++){float h=map(o+d*t);near=min(near,h);if(h>was&&was<px*1.3)edge=true;was=h;if(h<.0012){hit=true;break;}t+=h*slow;if(t>9.2)break;}
 if(!hit&&near<px*1.3)edge=true;
 if(!hit){float c=clamp(1.-near/px,0.,1.);if(c<=.01)return vec4(0);t=max(t,4.8);float tt=4.8,b=1e3;for(int i=0;i<60;i++){float h=map(o+d*tt);if(h<b){b=h;t=tt;}tt+=max(h*slow,.004);if(tt>9.)break;}}
 vec3 p=o+d*t,n=nrm(p,fx.w>.5?.022:.011),q=local(p),v=-d,L=normalize(vec3(sun,.9));if(dot(n,v)<.3)edge=true;
 vec3 al=pow(texture(C,clamp(q.xy,-1.2,1.2)/2.5+.5).rgb,vec3(2.2));al=mix(al,pow(ink,vec3(2.2)),smoothstep(0.,.45,morph.y));al=mix(al,vec3(dot(al,vec3(.3,.6,.1)))*.75+.05,morph.w);
 float sh=1.,k=.05;for(int i=0;i<14;i++){float h=map(p+n*.02+L*k);sh=min(sh,9.*h/k+.15);k+=clamp(h,.035,.18);if(k>1.7)break;}sh=clamp(sh,0.,1.);
 float ao=1.,w=.55;for(int i=1;i<5;i++){float h=.055*float(i);ao-=w*max(0.,h-map(p+n*h))*2.2;w*=.75;}ao=clamp(ao,.25,1.);
 float dif=clamp(dot(n,L)*.72+.28,0.,1.);
 vec3 sky=mix(vec3(.62,.60,.62),vec3(1.02,1.05,1.12),n.y*.5+.5);
 vec3 c=al*(vec3(1.04,1.,.95)*dif*mix(.34,1.,sh)*.82+sky*.36*ao)+al*al*.10*(1.-dif);
 // Plastic reflects as if gently domed, so a turning face catches a sweep of light, not one flash.
 vec3 e=reflect(d,fx.w<.5?normalize(n+.3*(p-vec3(body.xy,0))):n);float fr=.045+.75*pow(1.-max(dot(n,v),0.),5.);
 float key=box(e,vec3(sun-vec2(.15,-.05),.75),vec3(1,.2,0),vec2(.5,.22),.09)*(1.-.9*smoothstep(0.,.2,morph.y)*smoothstep(1.,.75,morph.y)),rim=box(e,vec3(1.,.2,.25),vec3(0,1,0),vec2(.9,.13),.08);
 c+=(vec3(1.)*key*5.5+vec3(.86,.93,1.)*rim*3.2+sky*.55*ao)*fr*mix(.5,1.,sh);
 float see=1.;
 if(fx.w>.5&&fx.w<1.5)c=al*(vec3(1.04,1.,.95)*dif*mix(.45,1.,sh)*.72+sky*.42*ao)+studio(e,.02)*(.05+.7*pow(1.-max(dot(n,v),0.),4.))*mix(.5,1.,sh);
 else if(fx.w>1.5&&fx.w<2.5)c=mix(al,vec3(1),.09)*(studio(e,.34)*1.05+.12)*mix(.55,1.,ao)*mix(.7,1.,sh);
 else if(fx.w>2.5&&fx.w<3.5)c=mix(mix(vec3(.93,.95,1.),al/max(max(al.r,max(al.g,al.b)),.08),.42),vec3(1),fr)*studio(e,0.)*mix(.6,1.,ao);
 else if(fx.w>3.5){vec3 g=refract(d,n,.7);float k=.03;for(int i=0;i<26;i++){float h=-map(p+g*k);if(h<.002)break;k+=max(h*.7,.012);}
  vec3 m=-nrm(p+g*k,.022),r=refract(g,m,1.4);if(dot(r,r)<.1)r=reflect(g,m);
  float rim=pow(1.-max(dot(n,v),0.),2.5);vec3 tint=pow(clamp(al+.05,0.,1.),vec3(.55+k*.9));c=tint*(studio(r,.05)*.6+.55)+studio(e,0.)*(.07+.6*rim);see=clamp(.26+k*.3+rim*.6+max(dot(c,vec3(.33))-.75,0.)*.9,0.,.96);}
 c=pow(max(c,0.),vec3(1./2.2));c=c/(1.+max(vec3(0),c-.92)*.8);
 float a=hit?1.:clamp(1.-near/px,0.,1.);a*=see;return vec4(c*a,a);}
// The logo's soft shadow. Once per pixel is enough, and only where it shows.
vec4 ground(vec2 u){vec3 o=vec3(0,.55,7.),f=normalize(vec3(0,-.078,-1)),y=cross(vec3(1,0,0),f),d=normalize(f*5.4+vec3(1,0,0)*u.x+y*u.y);if(d.y>=0.)return vec4(0);
 vec3 p=o+d*((-1.02-o.y)/d.y);float s=0.,k=.03;for(int i=0;i<14;i++){float h=map(p+vec3(-.25,1.,.12)*k);if(h>1.95-k*1.1)break;s+=clamp(1.-h/(k*.42+.03),0.,1.)*exp(-k*1.5)*.2;k+=.09;}s=min(s,1.);return vec4(vec3(.05,.055,.08)*.34*s,.34*s);}
vec4 grid(float s){vec4 c=vec4(0);int n=int(s);for(int i=0;i<n*n;i++){vec2 j=(vec2(i%n,i/n)+.5)/s-.5;c+=shot((gl_FragCoord.xy+j-.5*R)*fx.z/R.y,fx.z/R.y/s);}return c/(s*s);}
// S: rays across a pixel, then across a pixel where the outline passes.
void main(){O=grid(S.x);if(edge&&S.y>S.x)O=grid(S.y);if(fx.y>.5&&O.a<.999)O+=ground((gl_FragCoord.xy-.5*R)*fx.z/R.y)*(1.-O.a);}`;
