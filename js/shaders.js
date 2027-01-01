/* Every GLSL shader used by the scene. */
/* ---------- shared GLSL ---------- */
const LIB = `
precision highp sampler3D;uniform sampler3D tN;
uniform float uTime,uDawn,uCave,uRefl,uBeat,uRing; uniform vec2 uRes; uniform sampler2D tSky;
uniform vec3 uFlashC,uFlashP,uWishC,uWishP;
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 h3(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);return texture(tN,(i+f*f*(3.-2.*f)+.5)/64.).r;}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
float ridge(float n,float k){return pow(1.-abs(n*2.-1.),k);}
vec2 vor(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(i,j);vec2 r=g+h3(vec3(n+g,3.)).xy-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
vec2 skyUV(vec3 d){return vec2(atan(d.x,abs(d.z)+1e-4)/3.14159265+.5,sqrt(clamp(asin(clamp(d.y,0.,1.))/1.5707963,0.,1.)));}
vec3 caveEnv(vec3 d){float a=max(-d.z,0.);return vec3(.008,.045,.06)+vec3(.03,.15,.18)*pow(a,5.)+vec3(.9,.5,.34)*pow(a,160.)*.2+vec3(.06,.2,.22)*max(d.y,0.);}
vec3 env(vec3 d){return uCave>.5?caveEnv(d):texture2D(tSky,skyUV(normalize(vec3(d.x,abs(d.y),d.z)))).rgb;}
vec3 haze(vec3 d){return env(normalize(vec3(d.x,.03,d.z)));}
const vec3 SUN=vec3(0.,.052,-.99865);
`;
const QUAD = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

const SKY = LIB + `varying vec2 vUv;
vec3 aurora(vec3 d){vec3 c=vec3(0.);if(d.y<.01)return c;
 float j=h1(vec3(gl_FragCoord.xy,1.));
 for(int i=0;i<38;i++){float k=(float(i)+j)/38.;vec2 p=d.xz/(d.y+.16)*(.75+k*.75);
  p+=vec2(ns(vec3(p*.45,uTime*.03)),ns(vec3(p*.45+9.,uTime*.03)))*2.2;
  float n=ridge(ns(vec3(p*.62,uTime*.045)),15.);n*=.35+1.1*ns(vec3(p*3.2,uTime*.12));
  vec3 h=mix(vec3(.16,1.,.62),vec3(.16,.42,.95),smoothstep(.1,.75,k));h=mix(h,vec3(.75,.22,.6),smoothstep(.7,1.,k));
  c+=h*n*smoothstep(0.,.12,k)*exp(-k*2.3);}
 return c*.067*(1.+.7*uBeat)*smoothstep(.02,.2,d.y);}
void main(){float az=(vUv.x-.5)*3.14159265,el=vUv.y*vUv.y*1.5707963;
 vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
 vec3 n=mix(vec3(.014,.066,.08),vec3(.002,.009,.017),smoothstep(0.,.5,d.y));
 if(uDawn<.99)n+=aurora(d);
 float s=max(dot(d,SUN),0.);
 vec3 a=mix(vec3(.92,.34,.19),vec3(.44,.17,.215),smoothstep(0.,.13,d.y));
 a=mix(a,vec3(.065,.12,.18),smoothstep(.07,.24,d.y));a=mix(a,vec3(.02,.07,.115),smoothstep(.22,.7,d.y));
 a*=mix(.36,.68,pow(s,5.));
 a+=vec3(1.,.38,.16)*pow(s,60.)*.1+vec3(1.,.5,.24)*pow(s,900.)*.3;
 float cl=smoothstep(.48,.78,fbm(vec3(az*3.,d.y*26.,uTime*.012)));
 a=mix(a,vec3(.95,.34,.24)*(.3+.8*pow(s,7.)),cl*.55*smoothstep(.03,.1,d.y)*smoothstep(.42,.16,d.y));
 gl_FragColor=vec4(mix(n,a,uDawn),1.);}`;

const WV = `varying vec3 vW,vN,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vL=position;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const DOME = LIB + `varying vec3 vW,vN,vL;void main(){vec3 d=normalize(vW-cameraPosition);vec3 c=env(d);
 vec3 g=d*190.,i=floor(g);vec3 r=h3(i);float st=smoothstep(.13,0.,length(fract(g)-.2-.6*r))*step(.965,r.x)*(.6+.4*sin(uTime*(1.+3.*r.y)+r.z*40.));
 c+=st*vec3(.8,.95,1.)*1.6*(1.-uDawn)*(1.-uCave)*smoothstep(.02,.2,d.y);
 float q=uTime/4.5,f=fract(q);vec3 h=h3(vec3(floor(q),2.,3.));vec2 e=vec2(atan(d.x,-d.z),asin(d.y)),w=normalize(vec2(h.z>.5?.9:-.9,-.3));vec2 o=e-vec2((h.x-.5)*.7,.24+.1*h.y)-w*f*1.3;
 float al=-dot(o,w),pr=abs(o.x*w.y-o.y*w.x);c+=vec3(.8,1.,1.)*3.*(1.-uCave)*(1.-uDawn)*step(f,.3)*sin(min(f/.3,1.)*3.14)*step(0.,al)*exp(-al*26.)*smoothstep(.0016,0.,pr);
 float s=dot(d,SUN);c+=uDawn*vec3(1.5,.85,.42)*smoothstep(.99945,.99962,s);
 gl_FragColor=vec4(c,1.);}`;
const PEAK = LIB + `varying vec3 vW,vN,vL;void main(){vec3 N=normalize(vN);N=normalize(N+(vec3(ns(vW*.35),ns(vW*.35+5.),ns(vW*.35+9.))-.5)*.9+(vec3(ns(vW*1.3),ns(vW*1.3+5.),ns(vW*1.3+9.))-.5)*.35);
 vec3 d=vW-cameraPosition;float z=length(d);d/=z;
 float sn=smoothstep(.42,.62,N.y+.2*(ns(vW*.2)-.5));
 vec3 alb=mix(vec3(.05,.075,.09),vec3(.72,.85,.9),sn);
 vec3 nl=vec3(.014,.05,.065)+vec3(.04,.17,.16)*max(dot(N,normalize(vec3(-.5,.6,.5))),0.);
 vec3 dl=vec3(.10,.145,.215)+vec3(.95,.38,.28)*pow(max(dot(N,normalize(vec3(0.,.35,-.8)))*.6+.4,0.),3.)*.5;
 vec3 c=alb*(mix(nl,dl,uDawn)+uFlashC*.02);
 c=mix(c,haze(d),1.-exp(-z*mix(.0042,.0062,uDawn)));
 gl_FragColor=vec4(c,1.);}`;
const LAKE = LIB + `uniform sampler2D tRefl;varying vec3 vW,vN,vL;
vec3 rangoli(vec2 q){float r=length(q);vec3 c=vec3(0.);if(r>10.)return c;float a=atan(q.y,q.x);
 for(int i=0;i<5;i++){float f=float(i),n=8.+f*4.,R=1.+f*1.6,b=a+uTime*.05*(mod(f,2.)<.5?1.:-1.);
  float g=r-R-.75*abs(cos(b*n*.5)),g2=r-R-.45*abs(cos(b*n*.5))+.1,wd=fwidth(r)*1.3+.022;
  float l=(1.-smoothstep(0.,wd,abs(g)))+.5*(1.-smoothstep(0.,wd,abs(g2)));
  vec2 k=vec2(r-R-1.05,(fract(b*n/6.2831853)-.5)*6.2831853/n*r);l+=1.-smoothstep(.05,.13,length(k));
  vec3 h=i==0?vec3(1.,.72,.25):i==1?vec3(1.,.28,.3):i==2?vec3(.25,1.,.7):i==3?vec3(1.,.42,.12):vec3(.95,.3,.6);
  float on=uDawn>.5?1.:smoothstep(f,f+.6,uRing);
  c+=h*l*on*(.55+1.5*uBeat*(1.-f*.12));}
 return c;}void main(){vec3 d=vW-cameraPosition;float z=length(d);d/=z;
 vec2 p=vW.xz;float far=exp(-z*.022);
 vec2 n=vec2(ns(vec3(p*.9,2.)),ns(vec3(p*.9,8.)))-.5;n+=(vec2(ns(vec3(p*5.,2.)),ns(vec3(p*5.,8.)))-.5)*.35*far;
 vec2 s=gl_FragCoord.xy/uRes;s.y=1.-s.y;s+=n*vec2(.022,.05);
 vec3 r=vec3(0.);for(int i=-2;i<3;i++)r+=texture2D(tRefl,s+vec2(0.,float(i)*.007)).rgb;r/=5.;
 float f=.16+.84*pow(1.-max(-d.y,0.),4.);
 vec2 w=p+2.*vec2(ns(vec3(p*.5,1.)),ns(vec3(p*.5,4.)));
 vec2 v=vor(w*.16);float cr=smoothstep(.035,0.,v.y-v.x);v=vor(w*.55+3.);cr+=.45*smoothstep(.03,0.,v.y-v.x);
 vec3 deep=mix(vec3(.008,.05,.06),vec3(.035,.075,.1),uDawn)*(.3+.75*fbm(vec3(p*.3,1.)));
 vec3 amb=mix(vec3(.028,.10,.115),vec3(.33,.24,.25),uDawn);
 deep+=cr*far*amb*.7;
 vec3 c=mix(deep,r,f)+uFlashC*.012;
 float sn=smoothstep(.5,.68,fbm(vec3(p*vec2(.07,.13),6.))+.1*ns(vec3(p*1.6,0.))+.12*smoothstep(20.,60.,abs(p.x)));
 vec2 gp=p*13.;vec3 gr=h3(vec3(floor(gp),5.));float gl=step(.965,gr.z)*(1.-smoothstep(.04,.16,length(fract(gp)-.2-.6*gr.xy)))*far*(.35+.65*pow(.5+.5*sin(uTime*(.8+2.*gr.x)+gr.y*40.),3.));
 vec3 sc=amb*(.75+.5*ns(vec3(p*.8,3.)))+uDawn*vec3(.4,.16,.09)*pow(max(dot(normalize(d),SUN),0.),14.)+uFlashC*.05+gl*amb*3.;
 c=mix(c,sc,sn*.85);
 c+=rangoli(p-vec2(0.,6.))*mix(.5,.42,uDawn);
 c=mix(c,haze(d),1.-exp(-z*.0045));
 gl_FragColor=vec4(c,1.);}`;

const ICEV = `varying vec3 vW,vN,vL;varying float vZ;void main(){vec4 p=vec4(position,1.);vec3 n=normal;vL=position;
#ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vL+=float(gl_InstanceID)*2.7;
#endif
 vec4 w=modelMatrix*p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`;
const BACK = `varying vec3 vW,vN,vL;varying float vZ;void main(){gl_FragColor=vec4(normalize(vN),vZ);}`;
const ICE = LIB + `uniform sampler2D tScene,tBack;varying vec3 vW,vN,vL;varying float vZ;
void main(){vec2 s=gl_FragCoord.xy/uRes;vec3 V=normalize(cameraPosition-vW),N=normalize(vN),G=N;vec3 q=vL;
 vec3 b=vec3(ns(q*1.5),ns(q*1.5+11.),ns(q*1.5+23.))-.5;vec3 b2=vec3(ns(q*6.5),ns(q*6.5+11.),ns(q*6.5+23.))-.5;
 N=normalize(N+b*.55+b2*.13);
 float nv=max(dot(N,V),0.),fr=.04+.96*pow(1.-nv,5.);
 vec4 bk=texture2D(tBack,s);float th=uRefl>.5?1.6:clamp(bk.a-vZ,.1,5.);
 float ro=smoothstep(.35,.75,fbm(q*1.1+3.));
 vec3 c;
 if(uRefl>.5)c=env(refract(-V,N,.76));
 else{vec2 o=-(viewMatrix*vec4(N,0.)).xy*.1+(viewMatrix*vec4(bk.xyz,0.)).xy*.045;o*=clamp(9./vZ,.35,1.);
  float L=mix(.6,4.2,ro);
  float jt=h1(vec3(gl_FragCoord.xy,uTime));c=vec3(0.);vec3 ws=vec3(0.);
  for(int i=0;i<7;i++){float k=(float(i)+jt)/7.;vec3 w=max(vec3(1.-abs(k-.12)*2.4,1.-abs(k-.5)*2.4,1.-abs(k-.88)*2.4),0.);c+=w*textureLod(tScene,s+o*(.82+.38*k),L*.8).rgb;ws+=w;}c/=ws;}
 vec3 R=reflect(-V,N),T=refract(-V,N,.76);
 c*=exp(-th*vec3(.34,.085,.06));
 float ve=0.,bu=0.;
 for(int i=0;i<4;i++){vec3 p=q+T*(float(i)*.3+.06);float k=1.-float(i)*.2;
  ve+=k*ridge(ns(p*1.25+b*1.2),34.)*smoothstep(.35,.7,ns(p*2.1+4.));
  vec3 g=p*4.5,id=floor(g),r=h3(id);bu+=k*(1.-smoothstep(.01,.025+.11*r.y*r.y,length(fract(g)-.25-.5*r)))*step(.72,r.z);}
 vec3 up=uCave>.5?vec3(.05,.2,.23):mix(vec3(.045,.17,.18),vec3(.5,.3,.27),uDawn);
 float li=.35+.65*max(G.y,0.)+.3*max(dot(N,normalize(vec3(-.4,.5,.7))),0.);
 vec3 fl=normalize(uFlashP-vW);float fd=pow(max(dot(N,fl)*.5+.5,0.),2.)+.6*pow(max(dot(-V,fl),0.),4.);
 vec3 wl=uCave*uWishC*.2/(1.+dot(uWishP-vW,uWishP-vW)*.35);
 vec3 lit=up*li+uFlashC*fd*.16+wl;
 c+=lit*(.16+.9*ve+.55*bu+.1*ro);
 c+=(1.-uCave)*vec3(.03,.17,.16)*exp(-max(vW.y,0.)*.55)*(1.-uDawn);
 c+=env(R)*fr*1.25+lit*pow(1.-nv,3.)*.75;
 vec3 H=normalize(normalize(vec3(-.45,.75,.5))+V);c+=(up*2.5+wl)*pow(max(dot(N,H),0.),140.)*2.;
 H=normalize(fl+V);c+=uFlashC*pow(max(dot(N,H),0.),60.)*.5;
 float sn=(1.-uCave)*smoothstep(.55,.85,G.y+(fbm(q*3.)-.45)*.7);
 c=mix(c,up*1.7+uFlashC*.14,sn*.85);
 gl_FragColor=vec4(c,1.);}`;

const CAVE = LIB + `varying vec3 vW,vN,vL;void main(){vec3 d=vW-cameraPosition;float z=length(d);d/=z;
 vec3 F=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(F,d)>0.)F=-F;vec3 S=normalize(vN);if(dot(S,d)>0.)S=-S;
 vec3 q=vW*.5;vec3 N=normalize(mix(S,F,.35)+(vec3(ns(q*1.7),ns(q*1.7+9.),ns(q*1.7+17.))-.5)*.8);
 float fr=pow(1.-max(dot(N,-d),0.),4.);
 float dep=fbm(q*.7);vec3 c=mix(vec3(.006,.05,.065),vec3(.04,.25,.29),smoothstep(.3,.75,dep));
 vec3 T=refract(d,N,.76);float ve=0.;for(int i=0;i<3;i++){vec3 p=q+T*float(i)*.35;ve+=(1.-float(i)*.25)*ridge(ns(p*.9+ns(p*2.)*.7),26.);}
 c+=ve*vec3(.08,.32,.35)*.3;
 c*=.35+.65*max(dot(N,normalize(vec3(-.2,.7,-.6))),0.);
 c+=fr*caveEnv(reflect(d,N))*.9;
 vec3 l=uWishP-vW;float a=1./(1.+dot(l,l)*.06);c+=uWishC*a*(.05+.3*max(dot(N,normalize(l)),0.))*(.35+.9*dep+ve);
 c=mix(c,caveEnv(d)*.9,1.-exp(-z*z*.00028));
 gl_FragColor=vec4(c,1.);}`;
const CORE = LIB + `uniform vec3 uCol;uniform float uPulse;varying vec3 vW,vN,vL;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);
 float f=pow(1.-max(dot(N,V),0.),2.);float l=.5+.5*dot(N,normalize(vec3(-.5,.8,.6)));
 float n=fbm(vL*3.+vec3(0.,-uTime*.25,0.));
 vec3 c=uCol*(.12+.95*l*l)*(.6+.8*n)+uCol*f*.9+vec3(1.,.95,.88)*pow(l,10.)*.5;gl_FragColor=vec4(c*(1.+uPulse*.9),1.);}`;
const HALO = LIB + `uniform vec3 uCol;uniform float uPulse;varying vec3 vW,vN,vL;varying vec2 vU;void main(){float r=length(vU-.5)*2.;float a=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(uCol*a*(.5+uPulse*.9),1.);}`;
const HALOV = `varying vec3 vW,vN,vL;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;vL=position;gl_Position=projectionMatrix*viewMatrix*w;}`;

const DOT = `varying vec4 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,r);a*=a;gl_FragColor=vec4(vC.rgb*vC.a*a,1.);}`;
const SNOWV = LIB + `attribute vec4 aR;varying vec4 vC;void main(){vec3 B=vec3(34.,20.,34.);vec3 p=position*B;
 p.y-=uTime*mix(.55+.7*aR.x,-.12,uCave);p.x+=sin(uTime*.35+aR.y*6.3)*1.2+uTime*.25*(1.-uCave);p.z+=cos(uTime*.3+aR.z*6.3);
 vec3 o=cameraPosition-B*.5+vec3(0.,0.,-13.);p=mod(p-o,B)+o;
 vec4 v=viewMatrix*vec4(p,1.);float z=-v.z;gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(uRes.y*(.035+.05*aR.w*aR.w)/max(z,.5),1.,uRes.y*.03);
 vC=vec4(mix(mix(vec3(.5,.8,.8),vec3(1.,.66,.5),uDawn),vec3(.45,.85,.9),uCave),(.14+.4*aR.w)*smoothstep(.6,3.,z)*smoothstep(28.,15.,z)*(uCave>.5||p.y>.05?1.:0.));}`;
const FIREV = LIB + `uniform float uT;uniform vec3 uC,uA,uB;attribute vec3 aK;varying vec4 vC;void main(){
 float t=uT-aK.x*.45*aK.x-aK.x*.05;vec3 p=uC;float a;
 if(t<0.){p+=vec3(position.x*.014,-15.*pow(-t,1.25),position.z*.014);a=step(aK.y,.05)*(1.-aK.x)*.5*smoothstep(-1.1,-.9,t);}
 else{p+=position*(1.-exp(-2.3*t))-vec3(0.,.95*t*t,0.);a=(1.-aK.x)*smoothstep(2.9,1.1,uT)*(.55+.45*sin(uTime*26.+aK.y*90.)*smoothstep(.9,1.8,uT));}
 vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=max(uRes.y*(.34-.2*aK.x)/max(-v.z,1.),1.3);
 vC=vec4(mix(mix(vec3(1.6,1.4,1.2),uA,smoothstep(0.,.35,uT)),uB,smoothstep(.7,2.,uT)*aK.z),a*1.5);}`;
const SPARKV = LIB + `uniform float uMorph,uGather,uSz;uniform vec3 uPtr;attribute vec3 aFrom;attribute vec4 aR;varying vec4 vC;void main(){
 float m=clamp(uMorph*1.7-aR.x*.7,0.,1.);m=m*m*(3.-2.*m);vec3 p=mix(aFrom,position,m);float b=sin(m*3.14159);
 vec3 w=vec3(ns(p*.35+aR.y*3.),ns(p*.35+20.+aR.z*3.),ns(p*.35+40.))-.5;p+=w*b*9.;
 float g=clamp(uGather*1.5-aR.y*.5,0.,1.);g=1.-pow(1.-g,3.);
 vec3 sc=vec3((aR.x-.5)*46.,aR.z*15.+.3,(aR.w-.6)*30.);sc+=vec3(sin(uTime*.2+aR.y*9.),sin(uTime*.27+aR.x*9.),0.)*.8;
 float an=(1.-g)*2.2;p.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*p.xz;p=mix(sc,p,g);
 p+=.035*vec3(sin(uTime*1.3+aR.x*40.),cos(uTime*1.1+aR.y*40.),sin(uTime+aR.z*40.));
 vec2 d=p.xy-uPtr.xy;float e=exp(-dot(d,d)*.9)*uPtr.z*g;p.xy+=normalize(d+1e-4)*e*1.1;p.z+=e*2.5*(aR.w-.3);
 vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=max(uRes.y*uSz*(.5+aR.w)/max(-v.z,1.),1.2);
 float tw=.7+.3*sin(uTime*2.5+aR.z*60.);
 vC=vec4(mix(vec3(1.,.93,.82),vec3(1.,.7,.45),aR.y*aR.y*.8+e),(.6+1.1*g)*tw*(.6+.6*aR.w)*smoothstep(0.,.08,uGather));}`;

const LANV = LIB + `attribute vec4 aR;varying vec3 vW,vN,vL;varying vec4 vR;void main(){vec3 p=position;vL=position;vN=normal;vR=vec4(.5,.5,.5,.5);
#ifdef USE_INSTANCING
 vR=aR;float y=mod(aR.y*36.+uTime*(.3+.45*aR.w),36.);p*=(.55+.6*aR.w)*smoothstep(0.,2.,y)*smoothstep(36.,30.,y)*smoothstep(5.+aR.x*1.6,6.4+aR.x*1.6,uRing);p.x+=p.y*sin(uTime*.7+aR.z*9.)*.14;
 p+=vec3((aR.x-.5)*100.+sin(uTime*.17+aR.z*6.3)*2.,y+.7,-9.-aR.z*52.);
#endif
 vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const LANF = LIB + `varying vec3 vW,vN,vL;varying vec4 vR;void main(){float y=vL.y+.5;vec3 hot=vec3(2.9,1.35,.36),rim=mix(vec3(.95,.2,.05),vec3(.95,.14,.25),step(.72,vR.x));
 vec3 c=mix(hot,rim,smoothstep(-.05,1.,y+.12*ns(vL*4.)));c*=.72+.28*abs(cos(atan(vL.x,vL.z)*5.));
 c*=.8+.2*sin(uTime*(5.+4.*vR.y)+vR.z*30.)*ns(vec3(uTime*2.,vR.xy*9.))+.55*uBeat;c*=mix(vec3(1.),vec3(.62,.42,.34),uDawn);
 vec3 d=vW-cameraPosition;c=mix(c,haze(normalize(d)),.55*(1.-exp(-length(d)*.006)));gl_FragColor=vec4(c,1.);}`;
const PETV = LIB + `attribute vec4 aR;varying vec3 vP;varying vec3 vK;void main(){vec3 B=vec3(30.,18.,26.);vec3 p=position*B;
 p.y-=uTime*(.7+.5*aR.x);p.x+=sin(uTime*.6+aR.y*6.3)*1.1+uTime*.3;p.z+=cos(uTime*.5+aR.z*6.3);vec3 o=cameraPosition-B*.5+vec3(0.,0.,-12.);p=mod(p-o,B)+o;
 vec4 v=viewMatrix*vec4(p,1.);float z=-v.z;gl_Position=projectionMatrix*v;gl_PointSize=min(uRes.y*(.3+.25*aR.w)/max(z,.1),uRes.y*.05)*step(2.,z)*step(.05,p.y);
 vP=vec3(aR.y*6.3+uTime*(aR.x-.5)*2.4,cos(uTime*(1.+aR.z*1.6)+aR.w*9.),aR.z);vK=mix(vec3(1.,.2,.02),mix(vec3(1.,.36,.03),vec3(.8,.06,.14),step(.8,aR.x)),step(.45,aR.y));}`;
const PETF = `varying vec3 vP;varying vec3 vK;void main(){vec2 p=gl_PointCoord-.5;float c=cos(vP.x),s=sin(vP.x);p=mat2(c,-s,s,c)*p;p.x/=max(abs(vP.y),.22);
 float w=.3*sqrt(max(0.,1.-p.y*p.y*4.4))*(.8+p.y*.9);if(abs(p.x)>w)discard;vec3 k=vK*(.45+.55*abs(vP.y))*(.75+.5*(p.y+.5))*(1.-.3*smoothstep(.05,.0,abs(p.x)));gl_FragColor=vec4(k*.95,1.);}`;
const RAY = `uniform sampler2D tA;uniform vec2 uS;varying vec2 vUv;void main(){vec2 d=(uS-vUv)*.9/36.,u=vUv+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);vec3 c=vec3(0.);float w=1.;
 for(int i=0;i<36;i++){c+=texture2D(tA,u).rgb*w;w*=.955;u+=d;}gl_FragColor=vec4(c/36.,1.);}`;
const TRAIL = `uniform sampler2D tPrev;uniform vec2 uP,uV;uniform float uAsp;varying vec2 vUv;void main(){vec3 o=texture2D(tPrev,vUv-texture2D(tPrev,vUv).xy*.012).rgb*.945;
 vec2 d=(vUv-uP)*vec2(uAsp,1.);float g=exp(-dot(d,d)*190.);o.xy+=uV*g;o.z=min(o.z+length(uV)*g*1.3,1.);gl_FragColor=vec4(clamp(o,-1.,1.),1.);}`;
const DOWN = `uniform sampler2D tA;uniform vec2 uPx;uniform float uFirst;varying vec2 vUv;void main(){vec3 c=vec3(0.);
 for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec3 s=texture2D(tA,vUv+(vec2(i,j)*2.-1.)*uPx).rgb;if(uFirst>.5){float l=max(s.r,max(s.g,s.b));s=min(s,vec3(9.))*smoothstep(.6,1.5,l);s/=1.+l*.12;}c+=s;}
 gl_FragColor=vec4(c*.25,1.);}`;
const UP = `uniform sampler2D tA;uniform vec2 uPx;varying vec2 vUv;void main(){vec3 c=texture2D(tA,vUv).rgb*4.;
 for(int i=-1;i<2;i+=2){c+=2.*(texture2D(tA,vUv+vec2(i,0)*uPx).rgb+texture2D(tA,vUv+vec2(0,i)*uPx).rgb);c+=texture2D(tA,vUv+vec2(i,i)*uPx).rgb+texture2D(tA,vUv+vec2(i,-i)*uPx).rgb;}
 gl_FragColor=vec4(c/16.*.85,1.);}`;
const FINAL = LIB + `uniform sampler2D tMain,tBloom,tTrail,tRay;uniform float uFrost,uAsp,uRay;uniform vec3 uFrostC;varying vec2 vUv;
void main(){vec2 uv=vUv,c=uv-.5;vec3 tr=texture2D(tTrail,uv).rgb;
 float cov=0.;vec3 ice=vec3(0.);
 if(uFrost>.002){vec2 p=vec2(c.x*uAsp,c.y);vec2 w=p+.09*(vec2(ns(vec3(p*7.,1.)),ns(vec3(p*7.,5.)))-.5);
  vec2 v1=vor(w*5.),v2=vor(w*16.+4.);float e=exp(-(v1.y-v1.x)*26.),e2=exp(-(v2.y-v2.x)*15.);
  float fe=ridge(ns(vec3(w*vec2(26.,9.)+e*4.,2.)),5.);
  float val=clamp(length(p)*.78+.12*e+.1*e2+.2*fe,0.,1.);
  cov=smoothstep(1.-uFrost*1.35,1.3-uFrost*1.35,val);
  ice=uFrostC*(.5+.22*e+.3*e2+.9*fe+.4*(v1.x-.3));uv+=(vec2(e,e2)-.4)*.05*cov;}
 uv-=tr.xy*.05;float ab=.0011+length(c)*length(c)*.005+tr.z*.006;vec2 k=c*ab*2.;
 vec3 o=vec3(texture2D(tMain,uv+k).r,texture2D(tMain,uv).g,texture2D(tMain,uv-k).b);
 o+=texture2D(tBloom,uv).rgb*(mix(.42,.24,uDawn)+.1*uBeat)+texture2D(tRay,uv).rgb*uRay;o+=tr.z*vec3(.012,.03,.032);
 o=mix(o,ice,cov*.96);
 o*=1.-.75*pow(length(c*vec2(.95,1.05)),2.4);
 o*=1.25;float pv=mix(.34,.30,uCave);o=pv*pow(max(o,0.)/pv,vec3(mix(1.38,1.3,uDawn)));o=(o*(2.51*o+.03))/(o*(2.43*o+.59)+.14);o=pow(clamp(o,0.,1.),vec3(1./2.2));
 o+=(h1(vec3(gl_FragCoord.xy,fract(uTime)*91.))-.5)*.028;
 gl_FragColor=vec4(o,1.);}`;
