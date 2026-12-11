/* web-deck copy, patched 2026-12-11 (mobile-safe): with window.DECK_LITE (phones, touch) the WebGL context is created when the section
   comes on screen and released when it leaves (WEBGL_lose_context + a fresh canvas). Desktop: no change.
   Patched 2026-12-10 so [data-ko] elements are also keep-out zones for the overlay (no other change).
   Home · the eye of the storm — the background of the home scene «Look around. The storm has returned…».
   Ported from the StormEye page scene (_eye/anim-eye.js). Raw WebGL (GLSL ES 1.00, WebGL2 or WebGL1). No libraries.
   Driven by the section's own scroll progress, anchored to its five text steps (each step's centre = one point of the story):
   1 «Look around…»            the storm: every source feeds a spiral arm, lightning between sources
   2 «…It is storage.»         still the storm, sources fading into it
   3 «…understanding it.»      the eye has opened: a calm, ordered Living World Model in the centre
   4 «Your data is yours…»     the seven engines on the eye wall light in turn and mark detections with hex markers
   5 the link                  the camera has settled straight down into the eye
   The text column is a calm zone: the storm thins out behind it, nothing of the overlay is drawn under it.
   Mount: <div class="m" data-eos data-eos-poster="…jpg"></div> inside .scene-bg of a [data-prog] section.
   Reduced motion / no WebGL: the poster image, nothing animated. */
(function(){
'use strict';
var M=document.querySelector('[data-eos]');if(!M)return;
var S=M.closest('[data-prog]')||M.closest('section');if(!S)return;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches,MOB=matchMedia('(max-width: 767px)').matches,LITE=!!window.DECK_LITE;
var CSS=getComputedStyle(document.documentElement);
function tok(n,f){var v=(CSS.getPropertyValue(n)||'').trim();return v||f}
function hex(h){h=h.replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');var n=parseInt(h,16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
var C_BG=hex(tok('--bg-0','#070e16')),C_INK=hex(tok('--ink','#eaf1f7')),C_AC=hex(tok('--signal-b','#4a90ec')),
 SIG=tok('--sig','"Share Tech Mono",monospace');
function rgb(c,a){return'rgba('+Math.round(c[0]*255)+','+Math.round(c[1]*255)+','+Math.round(c[2]*255)+','+(a<0?0:a>1?1:a).toFixed(3)+')'}
function pad2(n){return(n<10?'0':'')+n}

M.classList.add('eos');M.setAttribute('aria-hidden','true');
var POSTER=M.getAttribute('data-eos-poster'),gl=null,cv=null,ov=null,HUD=null,numEl=null,vis=false,raf=0;
/* static: the poster (or a quiet dot field without one) */
function fallback(){if(M.classList.contains('eos--static'))return;vis=false;if(raf){cancelAnimationFrame(raf);raf=0}M.classList.add('eos--static');
 if(POSTER){var im=new Image();im.className='eos-poster';im.alt='';im.decoding='async';im.src=POSTER;M.appendChild(im)}else M.classList.add('eos--nogl')}
if(RM){fallback();return}

cv=document.createElement('canvas');cv.className='eos-gl';ov=document.createElement('canvas');ov.className='eos-ov';M.appendChild(cv);M.appendChild(ov);
HUD=document.createElement('div');HUD.className='eos-hud';
HUD.innerHTML='<span class="eos-hk">Eye of the storm</span><span class="eos-hr"><span>Sources</span><b>11</b></span><span class="eos-hr"><span>Detections</span><b data-eos-n>00</b></span>';
M.appendChild(HUD);numEl=HUD.querySelector('[data-eos-n]');
function ctxGL(){try{var o={antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'};
 gl=cv.getContext('webgl2',o)||cv.getContext('webgl',o)||cv.getContext('experimental-webgl',o)}catch(e){gl=null}}
if(!LITE){ctxGL();if(!gl){fallback();return}}

/* ---------- math ---------- */
function clamp(x,a,b){return x<a?a:x>b?b:x}
function sm(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function s5(t){t=clamp(t,0,1);return t*t*t*(t*(t*6-15)+10)}
function mix(a,b,t){return a+(b-a)*t}
function fr(x){return x-Math.floor(x)}
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(x,z){var h=Math.sin(x*127.1+z*311.7)*43758.5453;return h-Math.floor(h)}
function vn(x,z){var xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf),
 a=hash(xi,zi),b=hash(xi+1,zi),c=hash(xi,zi+1),d=hash(xi+1,zi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function persp(fy,as,n,f){var t=1/Math.tan(fy/2),nf=1/(n-f);return[t/as,0,0,0,0,t,0,0,0,0,(f+n)*nf,-1,0,0,2*f*n*nf,0]}
function look(e,c){var zx=e[0]-c[0],zy=e[1]-c[1],zz=e[2]-c[2],l=Math.hypot(zx,zy,zz);zx/=l;zy/=l;zz/=l;
 var xx=zz,xy=0,xz=-zx;l=Math.hypot(xx,xy,xz)||1;xx/=l;xz/=l; /* up = +Y */
 var yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
 return[xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0,-(xx*e[0]+xy*e[1]+xz*e[2]),-(yx*e[0]+yy*e[1]+yz*e[2]),-(zx*e[0]+zy*e[1]+zz*e[2]),1]}
function mul(a,b){var o=new Array(16);for(var i=0;i<4;i++)for(var j=0;j<4;j++){o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3]}return o}

/* ---------- the storm ---------- */
var RS=6.2,REYE=1.75,TAU=6.2832,NSEC=7;
var SOURCES=['SAT · SAR','SAT · OPTICAL','AIS','ADS-B','SIGINT','OSINT','CCTV','SCADA','IOT','FIELD REPORT','WEATHER'];
var TYPES=['PERSON','ORG','PLACE','ASSET','SIGNAL','EVENT'];
var DETS=['ANOMALY 22','TRACK 0417','EMITTER 41','DETECTION 07','ANOMALY 58','TRACK 1182','DETECTION 13'];
var SRC=[],ENT=[],REL=[],ROADS=[],built=false,P1=null,P2=null,P3=null,bPt=null,bLn=null,bMap=null,nPt=0,nLn=0,nMap=0;

function build(){
 var R=rng(20261121),i,j,k,s,F=[],L=[],Mp=[];
 function gs(){return Math.sqrt(-2*Math.log(R()+1e-7))*Math.cos(TAU*R())}
 function g3(){return(R()+R()+R()-1.5)/1.5}
 SRC=SOURCES.map(function(n,i){return{n:n,th:(i+.5+(R()-.5)*.45)/SOURCES.length*TAU,r:RS*(.93+R()*.12),y:.3+R()*.45}});
 var NB=MOB?22000:70000,NA=MOB?600:1700,NW=MOB?2800:8000,NP=MOB?100:240,NSB=MOB?1200:3600,NSA=MOB?30:95;
 /* aA = kind, u, a0, rnd · aB = source angle, source radius, h, source height · aTl = streak tail */
 function put(A,k,u,a0,rn,th,sr,h,sy,tl){A.push(k,u,a0,rn,th,sr,h,sy,tl)}
 for(i=0;i<NB;i++){var u=R(),a0=R()*TAU,rn=R(),h=g3();put(F,0,u,a0,rn,0,0,h,0,0);if(i<NSB){put(L,0,u,a0,rn,0,0,h,0,0);put(L,0,u,a0,rn,0,0,h,0,1)}}
 SRC.forEach(function(sc){for(j=0;j<NA;j++){var u2=R(),w=gs(),r2=R(),h2=g3();put(F,1,u2,w,r2,sc.th,sc.r,h2,sc.y,0);if(j<NSA){put(L,1,u2,w,r2,sc.th,sc.r,h2,sc.y,0);put(L,1,u2,w,r2,sc.th,sc.r,h2,sc.y,1)}}
  for(j=0;j<NP;j++)put(F,3,R(),gs(),R(),sc.th,sc.r,gs(),sc.y,0)});
 for(i=0;i<NW;i++)put(F,2,R(),R()*TAU,R(),0,0,0,0,0);
 /* the calm: a regular map ground (order against the storm), land tone + contour lines */
 var gsp=MOB?.068:.05;
 for(var z=-REYE;z<=REYE;z+=gsp)for(var x=-REYE;x<=REYE;x+=gsp){if(x*x+z*z>REYE*REYE)continue;
  var n=vn(x*1.15+3.1,z*1.15-2.3)*.7+vn(x*2.6,z*2.6)*.3,f=fr(n*8),ct=1-sm(.02,.08,Math.min(f,1-f));
  Mp.push(x,z,.13+.09*sm(.46,.54,n)+.32*ct,R())}
 /* entities: a quiet map-like spread, relations to the nearest */
 var want=MOB?20:32,md=MOB?.36:.27,tries=0;
 while(ENT.length<want&&tries++<6000){var ex=(R()*2-1)*REYE*.84,ez=(R()*2-1)*REYE*.84,er=Math.hypot(ex,ez);if(er>REYE*.84||er<.12)continue;
  var ok=true;for(k=0;k<ENT.length;k++)if(Math.hypot(ENT[k].x-ex,ENT[k].z-ez)<md){ok=false;break}if(!ok)continue;
  var an=(Math.atan2(ez,ex)+TAU)%TAU;ENT.push({x:ex,z:ez,r:er,an:an,sec:Math.floor(an/(TAU/NSEC))%NSEC,t:Math.floor(R()*6),ph:R()*TAU,det:null,lab:null})}
 var seen={};function rel(a,b,t){var key=a<b?a+'_'+b:b+'_'+a;if(a===b||seen[key])return;seen[key]=1;REL.push({a:a,b:b,t:t,h:R(),pk:R()<.4})}
 ENT.forEach(function(e,a){var ds=[];ENT.forEach(function(o,b){if(b!==a)ds.push([Math.hypot(o.x-e.x,o.z-e.z),b])});ds.sort(function(p,q){return p[0]-q[0]});
  var t0=.44+e.r/REYE*.13;rel(a,ds[0][1],t0+R()*.02);if(R()<.55)rel(a,ds[1][1],t0+.015+R()*.02);if(R()<.12&&ds.length>5)rel(a,ds[4+Math.floor(R()*2)][1],t0+.03)});
 /* detections: one per sector, away from the centre */
 var nd=MOB?5:7,di=0;
 for(k=0;k<NSEC&&di<nd;k++){var c=ENT.filter(function(e){return e.sec===k&&e.r>REYE*.3&&!e.det});if(!c.length)continue;c.sort(function(p,q){return q.r-p.r});
  c[Math.min(c.length-1,Math.floor(R()*2))].det=DETS[di++]}
 var nl=MOB?3:5;for(i=0;i<ENT.length&&nl>0;i++){var e=ENT[(i*7)%ENT.length];if(e.det||e.lab)continue;
  e.lab=TYPES[e.t]+' · '+(e.t===2?(36+R()*24).toFixed(2)+'N':e.t===4?(Math.floor(R()*16777215)).toString(16).toUpperCase():('000'+Math.floor(R()*9999)).slice(-4));nl--}
 /* a few map lines across the calm */
 for(i=0;i<3;i++){var ra=R()*Math.PI,ca=Math.cos(ra),sa=Math.sin(ra),off=(R()*2-1)*.7,amp=.08+R()*.14,fq=1.2+R()*1.6,ph=R()*TAU,pts=[];
  for(s=-REYE;s<=REYE+1e-6;s+=.06){var lx=s,lz=off+amp*Math.sin(s*fq+ph);pts.push([lx*ca-lz*sa,lx*sa+lz*ca])}ROADS.push(pts)}
 return{F:new Float32Array(F),L:new Float32Array(L),M:new Float32Array(Mp)}}

/* ---------- GL ---------- */
/* calm zone: an NDC ellipse over the text column where the storm thins out (strength, centre · radii) */
var CALM_GL='uniform vec3 uCalm;uniform vec2 uCalmR;float calm(vec4 c){vec2 n=c.xy/max(c.w,.001);return 1.-uCalm.x*(1.-smoothstep(.45,1.15,length((n-uCalm.yz)/uCalmR)));}';
var VS_STORM=[
'attribute vec4 aA;attribute vec4 aB;attribute float aTl;',
'uniform mat4 uVP;uniform float uT,uEye,uBody,uArm,uSrc,uPx,uSz,uMax,uFog,uTail,uGain,uLn;uniform vec3 uInk,uAc;',
CALM_GL,
'varying vec4 vC;',
'const float RO=5.,RI=.22;',
'void main(){float k=aA.x,u=aA.y,a0=aA.z,rn=aA.w,t=uT-aTl*uTail,E=max(uEye,RI),op=smoothstep(.15,.9,uEye);',
' vec3 p;float a;float c=0.;',
' if(k<.5){', /* storm body: differential rotation, three spiral bands turning as a pattern; it is pushed outward as the eye opens */
'  float rb=pow(u,1.12);float r=E+(RO-E)*rb;float th=a0+t*.42/(.5+rb*2.2);r*=1.+.16*(sin(th*5.+rn*6.)*sin(th*2.-t*.2+rb*9.))*rb;',
'  float H=(.11+.42*exp(-(r-E)*1.25))*(.55+.45*rn);float y=aB.z*H;r+=max(y,0.)*.45*op;',
'  float lr=log(r+.35);float sp=.65*cos(3.*(th-t*.1)-2.6*lr+rn*.9)+.35*cos(8.*(th-t*.17)-5.2*lr+rn*3.);',
'  a=(.22+.34*smoothstep(-.45,.9,sp))*(.55+.45*rn)*uBody*(1.-smoothstep(RO*.74,RO,r))*(1.+1.4*op*exp(-(r-E)*1.8));',
'  c=.18*op*exp(-(r-E)*1.4);p=vec3(cos(th)*r,y,sin(th)*r);}',
' else if(k<1.5){', /* source arm: a log spiral from the source to the eye wall; points flow along it */
'  float sv=.03+.035*rn,ph=fract(u+t*sv);float r1=E+.18;float r=mix(aB.y,r1,pow(ph,1.35));',
'  float th=aB.x+1.1*log(aB.y/r)+a0*.026*(.35+r/aB.y);',
'  float y=mix(aB.w,0.,smoothstep(0.,.85,ph))+aB.z*.05;',
'  a=(.7+.4*rn)*smoothstep(0.,.04,ph)*(1.-smoothstep(.72,1.,ph))*uArm;c=.62;p=vec3(cos(th)*r,y,sin(th)*r);if(uLn>0.&&fract(u+(uT-uTail)*sv)>fract(u+uT*sv))a=0.;}',
' else if(k<2.5){', /* eye wall: the bright rim, fastest, leaning outward with height */
'  float r=uEye*(1.+.06*rn)+u*u*.5*op;float th=a0+t*(.5+.2*rn);',
'  a=(.28+.45*(1.-u))*op;c=.35*(1.-u);p=vec3(cos(th)*r,u*.8*op,sin(th)*r);}',
' else{', /* source puff */
'  vec3 s=vec3(cos(aB.x)*aB.y,aB.w,sin(aB.x)*aB.y);vec3 o=vec3(a0,(u*2.-1.)*.45,aB.z)*.3;',
'  o+=vec3(sin(t*.4+rn*40.),sin(t*.3+rn*23.)*.5,sin(t*.35+rn*11.))*.04;p=s+o;a=(.3+.4*rn)*uSrc;c=.3;}',
' vec4 q=uVP*vec4(p,1.);gl_Position=q;float w=max(q.w,.1);float sz=uSz*uPx/w*(.75+rn*.5);gl_PointSize=clamp(sz,1.,uMax);',
' a*=min(1.,sz*sz*.8+.2)*clamp(uMax*.6/sz,.4,1.)*clamp(1.6-w/uFog,.3,1.)*calm(q);',
' if(uLn>0.)a*=(1.-aTl)*uLn;',
' vC=vec4(mix(uInk,uAc,c),a*uGain);}'].join('\n');
var FS_PT='precision mediump float;varying vec4 vC;void main(){vec2 c=gl_PointCoord-.5;float d=dot(c,c);if(d>.25)discard;gl_FragColor=vec4(vC.rgb*vC.a*(1.-smoothstep(.06,.25,d)),1.);}';
var FS_LN='precision mediump float;varying vec4 vC;void main(){gl_FragColor=vec4(vC.rgb*vC.a,1.);}';
var VS_MAP=[
'attribute vec4 aG;uniform mat4 uVP;uniform float uEye,uMap,uPx,uSz,uMax,uGain;uniform vec3 uInk,uAc,uSec;varying vec4 vC;',
CALM_GL,
'void main(){float r=length(aG.xy);float ie=1.-smoothstep(uEye*.7,uEye*.94,r);',
' float da=abs(mod(atan(aG.y,aG.x)-uSec.x+9.424778,6.283185)-3.141593);float sc=uSec.z*(1.-smoothstep(uSec.y-.05,uSec.y+.01,da))*smoothstep(0.,.3,r);',
' float a=(aG.z+sc*.55)*ie*uMap;vec4 q=uVP*vec4(aG.x,.002,aG.y,1.);gl_Position=q;float w=max(q.w,.1);float sz=uSz*uPx/w*(.9+aG.w*.3);gl_PointSize=clamp(sz,1.,uMax);',
' a*=min(1.,sz*sz*.8+.2)*clamp(uMax*.6/sz,.4,1.)*mix(1.,calm(q),.6);vC=vec4(mix(uInk,uAc,clamp(sc*1.5+.1,0.,1.)),a*uGain);}'].join('\n');

function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){throw new Error(gl.getShaderInfoLog(s))}return s}
function Prog(vs,fs){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return{p:p,U:{}}}
function U(P,n){if(!(n in P.U))P.U[n]=gl.getUniformLocation(P.p,n);return P.U[n]}
function bindAttr(P,buf,lay,stride){gl.useProgram(P.p);gl.bindBuffer(gl.ARRAY_BUFFER,buf);var on=[];
 lay.forEach(function(a){var l=gl.getAttribLocation(P.p,a[0]);if(l<0)return;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,a[1],gl.FLOAT,false,stride*4,a[2]*4);on.push(l)});return on}
function unbind(on){on.forEach(function(l){gl.disableVertexAttribArray(l)})}
var LAY=[['aA',4,0],['aB',4,4],['aTl',1,8]];
var BB=null;
function initGL(){
 var B=BB||(BB=build());
 P1=Prog(VS_STORM,FS_PT);P2=Prog(VS_STORM,FS_LN);P3=Prog(VS_MAP,FS_PT);
 function mk(F){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,F,gl.STATIC_DRAW);return b}
 bPt=mk(B.F);nPt=B.F.length/9;bLn=mk(B.L);nLn=B.L.length/9;bMap=mk(B.M);nMap=B.M.length/4;
 gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 gl.clearColor(C_BG[0],C_BG[1],C_BG[2],1);
 built=true}

/* ---------- sizing (DPR cap 2, 1.5 on phones) ---------- */
var W=0,Hh=0,DPR=1,ctx=ov.getContext('2d');
function resize(){var w=cv.clientWidth,h=cv.clientHeight;DPR=Math.min(MOB?1.5:2,window.devicePixelRatio||1);
 var bw=Math.round(w*DPR),bh=Math.round(h*DPR);if(bw===cv.width&&bh===cv.height&&w===W)return false;
 W=w;Hh=h;cv.width=ov.width=bw;cv.height=ov.height=bh;gl.viewport(0,0,bw,bh);return true}

/* ---------- the story over the section's scroll: each text step's centre is an anchor on the scene timeline ---------- */
var TXT=[].slice.call(S.querySelectorAll('.sc-b')),KOEL=[].slice.call(S.querySelectorAll('.sc-b,[data-ko]')),QA=[.12,.3,.6,.8,.95],AN=null;
function offTop(el){var y=0;while(el&&el!==S){y+=el.offsetTop;el=el.offsetParent}return y}
function anchors(){var L=S.offsetHeight-innerHeight;AN=null;if(L<=0||!TXT.length)return;var pts=[[0,0]],n=TXT.length;
 TXT.forEach(function(b,i){var q=n===QA.length?QA[i]:mix(.12,.95,n>1?i/(n-1):0),pc=(offTop(b)+b.offsetHeight/2-innerHeight/2)/L,l=pts[pts.length-1];
  if(pc>l[0]+.01&&pc<.99&&q>l[1])pts.push([pc,q])});
 pts.push([1,1]);AN=pts}
function story(p){if(!AN)return p;for(var i=1;i<AN.length;i++){var a=AN[i-1],b=AN[i];if(p<=b[0])return mix(a[1],b[1],(p-a[0])/(b[0]-a[0]))}return 1}

/* ---------- camera keyframes over the scene timeline: from the storm's flank, down into the eye ---------- */
var K=[[0,[0,4.7,10.6],[0,.15,.5]],[.3,[1.2,6.3,9.4],[0,0,0]],[.56,[.6,6.4,5.6],[0,0,.15]],[.8,[.2,6.9,2.6],[0,0,.05]],[1,[0,7.1,.35],[0,0,0]]];
function cam(p,t){var i=0;while(i<K.length-2&&p>K[i+1][0])i++;var a=K[i],b=K[i+1],u=s5((p-a[0])/(b[0]-a[0]));
 var e=[mix(a[1][0],b[1][0],u),mix(a[1][1],b[1][1],u),mix(a[1][2],b[1][2],u)],c=[mix(a[2][0],b[2][0],u),mix(a[2][1],b[2][1],u),mix(a[2][2],b[2][2],u)];
 var live=1-sm(.86,1,p);e[0]+=Math.sin(t*.07)*.35*live;e[1]+=Math.sin(t*.11)*.06*live;
 if(MOB||W/Hh<1){var k=1+clamp(1-W/Hh,0,.6)*1.05;e=[c[0]+(e[0]-c[0])*k,c[1]+(e[1]-c[1])*k,c[2]+(e[2]-c[2])*k]}
 return{e:e,c:c}}

/* ---------- frame ---------- */
var VP=null,GAIN=MOB?1.6:1.8,CALM_K=MOB?.8:.8,CALM_R=MOB?[1.5,1.6]:[.8,1.6]; /* measured: captions keep AA over the brightest pixel at the veil's lightest */
function proj(x,y,z){var m=VP,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.05)return null;
 return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*W,(1-((m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5+.5))*Hh,w]}
function secK(k){return .655+k*.04}

function draw(p,t,dt){
 var E=REYE*s5((p-.36)/.26),
  uBody=.5+.5*sm(.02,.3,p),uArm=1-.55*sm(.3,.62,p),uSrc=1-.75*sm(.22,.5,p),uMap=sm(.42,.6,p);
 var cm=cam(p,t),port=MOB||W/Hh<1,fov=port?54:40,fy=fov*Math.PI/180;
 var Pm=persp(fy,W/Hh,.05,60),Vm=look(cm.e,cm.c);VP=mul(Pm,Vm);var VPf=new Float32Array(VP);
 var dist=Math.hypot(cm.e[0]-cm.c[0],cm.e[1]-cm.c[1],cm.e[2]-cm.c[2]),projScale=cv.height/(2*Math.tan(fy/2));
 /* engines: which sector is reading */
 var lit=-1,str=0,ring=sm(.6,.665,p);for(var k=0;k<NSEC;k++)if(p>=secK(k))lit=k;
 if(lit>=0){str=1-.45*sm(secK(lit),secK(lit)+.035,p)}
 if(p>.93){lit=Math.floor(t/1.25)%NSEC;str=.75}
 gl.clear(gl.COLOR_BUFFER_BIT);
 var on;
 if(uMap>.005&&E>.2){on=bindAttr(P3,bMap,[['aG',4,0]],4);gl.uniformMatrix4fv(U(P3,'uVP'),false,VPf);
  gl.uniform1f(U(P3,'uEye'),E);gl.uniform1f(U(P3,'uMap'),uMap);gl.uniform1f(U(P3,'uPx'),projScale);gl.uniform1f(U(P3,'uSz'),(MOB?.011:.0075));
  gl.uniform1f(U(P3,'uMax'),2.4*DPR);gl.uniform1f(U(P3,'uGain'),1.15*GAIN);gl.uniform3fv(U(P3,'uInk'),C_INK);gl.uniform3fv(U(P3,'uAc'),C_AC);
  gl.uniform3f(U(P3,'uCalm'),CALM_K,0,0);gl.uniform2f(U(P3,'uCalmR'),CALM_R[0],CALM_R[1]);
  gl.uniform3f(U(P3,'uSec'),(lit+.5)*TAU/NSEC,Math.PI/NSEC,str*ring);gl.drawArrays(gl.POINTS,0,nMap);unbind(on)}
 [[P1,bPt,nPt,gl.POINTS,0],[P2,bLn,nLn,gl.LINES,.85]].forEach(function(d){var P=d[0];on=bindAttr(P,d[1],LAY,9);
  gl.uniformMatrix4fv(U(P,'uVP'),false,VPf);gl.uniform1f(U(P,'uT'),t);gl.uniform1f(U(P,'uEye'),E);gl.uniform1f(U(P,'uBody'),uBody);gl.uniform1f(U(P,'uArm'),uArm);
  gl.uniform1f(U(P,'uSrc'),uSrc);gl.uniform1f(U(P,'uPx'),projScale);gl.uniform1f(U(P,'uSz'),(MOB?.0115:.0082));gl.uniform1f(U(P,'uMax'),2.6*DPR);
  gl.uniform1f(U(P,'uFog'),Math.max(4,dist-.4));gl.uniform1f(U(P,'uTail'),.45);gl.uniform1f(U(P,'uGain'),GAIN);gl.uniform1f(U(P,'uLn'),d[4]);
  gl.uniform3f(U(P,'uCalm'),CALM_K,0,0);gl.uniform2f(U(P,'uCalmR'),CALM_R[0],CALM_R[1]);
  gl.uniform3fv(U(P,'uInk'),C_INK);gl.uniform3fv(U(P,'uAc'),C_AC);gl.drawArrays(d[3],0,d[2]);unbind(on)});
 overlay(p,t,dt,E,uSrc,uMap,lit,str,ring)}

/* ---------- overlay: house HUD language ---------- */
var KO=[],CLIP=[],BOX=[],BOLTS=[],bAcc=0,BR=rng(77),found=-1,hudOff=false;
function hit(a,b){return a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]}
/* keep-out: the text steps on screen (and the HUD); the HUD steps aside while a text step crosses it */
function keepOut(){var b=cv.getBoundingClientRect();KO=[];CLIP=[];
 KOEL.forEach(function(el){var t=el.hasAttribute('data-ko')?el:(el.firstElementChild||el),r=t.getBoundingClientRect();if(!r.width||r.bottom<b.top-40||r.top>b.bottom+40)return;
  var k=[r.left-b.left-36,r.top-b.top-20,r.right-b.left+36,r.bottom-b.top+20];KO.push(k);CLIP.push(k)});
 var h=HUD.getBoundingClientRect(),hk=[h.left-b.left-10,h.top-b.top-10,h.right-b.left+10,h.bottom-b.top+10],off=KO.some(function(k){return hit(k,hk)});
 if(off!==hudOff){hudOff=off;HUD.classList.toggle('eos-hud--off',off)}
 if(!off){KO.push(hk);CLIP.push(hk)}}
function hexM(x,y,r,col,a,lw){if(a<.01)return;ctx.beginPath();for(var i=0;i<6;i++){var an=i*Math.PI/3+Math.PI/6,px=x+Math.cos(an)*r,py=y+Math.sin(an)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}
 ctx.closePath();ctx.strokeStyle=rgb(col,a);ctx.lineWidth=lw||1;ctx.stroke()}
function brk(x0,y0,x1,y1,col,a){var k=4;ctx.strokeStyle=rgb(col,a);ctx.lineWidth=1;ctx.beginPath();
 ctx.moveTo(x0,y0+k);ctx.lineTo(x0,y0);ctx.lineTo(x0+k,y0);ctx.moveTo(x1-k,y0);ctx.lineTo(x1,y0);ctx.lineTo(x1,y0+k);
 ctx.moveTo(x1,y1-k);ctx.lineTo(x1,y1);ctx.lineTo(x1-k,y1);ctx.moveTo(x0+k,y1);ctx.lineTo(x0,y1);ctx.lineTo(x0,y1-k);ctx.stroke()}
/* a read-out tag: short horizontal leader from the marker, text in corner brackets; never over the page text or another tag */
function tag(x,y,r,t1,t2,al,acc,dir){if(al<.02)return false;
 var L=MOB?9:14,w1=ctx.measureText(t1).width,w2=t2?ctx.measureText(t2).width:0,pd=6,xa=x+dir*(r+3),xb=xa+dir*L,
  bx0=dir>0?xb:xb-w1-w2-pd*2,bx1=bx0+w1+w2+pd*2,by0=Math.round(y)-9,by1=Math.round(y)+7;
 if(bx0<8||bx1>W-8||by0<(MOB?70:60)||by1>Hh-8)return false;
 for(var i=0;i<BOX.length;i++){var B=BOX[i];if(bx0<B[2]&&bx1>B[0]&&by0<B[3]&&by1>B[1])return false}
 BOX.push([bx0-3,by0-4,bx1+3,by1+4]);
 ctx.strokeStyle=rgb(C_INK,.5*al);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(xa,Math.round(y)+.5);ctx.lineTo(xb,Math.round(y)+.5);ctx.stroke();
 brk(bx0+.5,by0+.5,bx1-.5,by1-.5,acc?C_AC:C_INK,(acc?.9:.45)*al);
 ctx.fillStyle=rgb(acc?C_AC:C_INK,(acc?1:.9)*al);ctx.fillText(t1,bx0+pd,Math.round(y)+3.5);
 if(t2){ctx.fillStyle=rgb(C_INK,.6*al);ctx.fillText(t2,bx0+pd+w1,Math.round(y)+3.5)}return true}
function free(x,y,r){for(var i=0;i<KO.length;i++){var k=KO[i];if(x>k[0]-r&&x<k[2]+r&&y>k[1]-r&&y<k[3]+r)return false}return true}
function sideOf(x){return x>W*.5?1:-1}

/* lightning between sources: midpoint-displaced, branched, a few return strokes, then gone */
function srcP(s){return[Math.cos(s.th)*s.r,s.y,Math.sin(s.th)*s.r]}
function zig(A,B,amp,lv,out){if(lv===0){out.push(B);return}
 var Mm=[(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2],dx=B[0]-A[0],dz=B[2]-A[2],l=Math.hypot(dx,dz)||1,o=(BR()*2-1)*amp;
 Mm[0]+=-dz/l*o;Mm[2]+=dx/l*o;Mm[1]+=(BR()*2-1)*amp*.9;zig(A,Mm,amp*.55,lv-1,out);zig(Mm,B,amp*.55,lv-1,out)}
function onScr(q){var s=proj(q[0],q[1],q[2]);return s&&s[0]>20&&s[0]<W-20&&s[1]>40&&s[1]<Hh-20}
function bolt(t,E){var n=SRC.length,vs=[],i,B,j;for(i=0;i<n;i++)if(onScr(srcP(SRC[i])))vs.push(i);if(!vs.length)return;
 i=vs[Math.floor(BR()*vs.length)];var A=srcP(SRC[i]);j=(i+(BR()<.5?1:n-1))%n;
 if(BR()<.35||!onScr(srcP(SRC[j]))){var s=SRC[i],rr=Math.max(E,.4)+.35,th=s.th+1.1*Math.log(s.r/rr);B=[Math.cos(th)*rr,.15,Math.sin(th)*rr]}
 else B=srcP(SRC[j]);
 var len=Math.hypot(B[0]-A[0],B[2]-A[2]),main=[A];zig(A,B,len*.13,6,main);
 var br=[];for(var q=0;q<1+Math.floor(BR()*2);q++){var vi=4+Math.floor(BR()*(main.length-8)),V=main[vi],tx=-V[0],tz=-V[2],tl=Math.hypot(tx,tz)||1,bl=len*(.18+BR()*.14),
  rot=(BR()*2-1)*.9,cx=Math.cos(rot),sx=Math.sin(rot),dxx=(tx*cx-tz*sx)/tl,dzz=(tx*sx+tz*cx)/tl,C=[V[0]+dxx*bl,V[1]-.08,V[2]+dzz*bl],bp=[V];zig(V,C,bl*.2,3,bp);br.push(bp)}
 BOLTS.push({m:main,b:br,t0:t,life:.55+BR()*.25,st:[0,.07+BR()*.05,.19+BR()*.08]})}
function strokeW(pts,col,a,lw){var s0=null;ctx.beginPath();for(var i=0;i<pts.length;i++){var s=proj(pts[i][0],pts[i][1],pts[i][2]);if(!s){s0=null;continue}s0?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]);s0=s}
 ctx.strokeStyle=rgb(col,a);ctx.lineWidth=lw;ctx.stroke()}

function overlay(p,t,dt,E,uSrc,uMap,lit,str,ring){
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,Hh);keepOut();BOX=KO.slice();
 /* nothing of the overlay under the text or the HUD */
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,Hh);CLIP.forEach(function(k){ctx.rect(k[0],k[1],k[2]-k[0],k[3]-k[1])});ctx.clip('evenodd');
 var fs=MOB?9:10;ctx.font=fs+'px '+SIG;ctx.textBaseline='alphabetic';if('letterSpacing' in ctx)ctx.letterSpacing='1.2px';
 ctx.globalCompositeOperation='lighter';
 /* lightning */
 var rate=1.4*(1-sm(.48,.6,p));bAcc+=dt*rate;while(bAcc>=1){bAcc-=1;if(BOLTS.length<4)bolt(t,E)}
 BOLTS=BOLTS.filter(function(b){var age=t-b.t0;if(age>b.life||age<0)return false;var I=0;
  b.st.forEach(function(s){if(age>=s)I=Math.max(I,Math.exp(-(age-s)/.06))});I*=1-sm(b.life*.6,b.life,age);
  strokeW(b.m,C_AC,.24*I,3.4);strokeW(b.m,C_INK,.9*I,1.1);b.b.forEach(function(q){strokeW(q,C_AC,.16*I,2.4);strokeW(q,C_INK,.55*I,.8)});return true});
 /* the calm: map lines, relations, entities */
 if(uMap>.01&&E>.25){
  ROADS.forEach(function(rd){var s0=null;ctx.beginPath();rd.forEach(function(q){var r=Math.hypot(q[0],q[1]),s=r<E*.9?proj(q[0],.003,q[1]):null;if(!s){s0=null;return}s0?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]);s0=s});ctx.strokeStyle=rgb(C_INK,.09*uMap);ctx.lineWidth=1;ctx.stroke()});
  var EV=ENT.map(function(e){var v=sm(e.r*1.12+.08,e.r*1.12+.32,E)*uMap,s=v>.01?proj(e.x,.005,e.z):null;return{v:v,s:s}});
  REL.forEach(function(rl){var A=EV[rl.a],B=EV[rl.b];if(!A.s||!B.s)return;var g=sm(rl.t,rl.t+.05,p),va=Math.min(A.v,B.v)*g;if(va<.01)return;
   var xb=mix(A.s[0],B.s[0],g),yb=mix(A.s[1],B.s[1],g);ctx.beginPath();ctx.moveTo(A.s[0],A.s[1]);ctx.lineTo(xb,yb);ctx.strokeStyle=rgb(C_INK,.24*va);ctx.lineWidth=1;ctx.stroke();
   if(g<1&&g>0){ctx.fillStyle=rgb(C_AC,.9*va);ctx.fillRect(xb-1.5,yb-1.5,3,3)}
   if(rl.pk&&g>=1){var u=fr(t*.28+rl.h),x=mix(A.s[0],B.s[0],u),y=mix(A.s[1],B.s[1],u);ctx.fillStyle=rgb(C_AC,.85*va*sm(0,.1,u)*(1-sm(.9,1,u)));ctx.fillRect(x-1,y-1,2.2,2.2)}});
  ctx.globalCompositeOperation='source-over';
  ENT.forEach(function(e,i){var o=EV[i];if(!o.s||o.v<.01)return;ctx.fillStyle=rgb(C_INK,.8*o.v);ctx.fillRect(o.s[0]-1.2,o.s[1]-1.2,2.4,2.4)});
  /* engines on the eye wall: seven segments, the reading one in cobalt and its sector washed */
  if(ring>.01){var rr=E*.97,gap=.085;
   if(lit>=0&&str>.01){ctx.beginPath();var c0=proj(0,.004,0);if(c0){ctx.moveTo(c0[0],c0[1]);for(var q=0;q<=14;q++){var an=(lit+q/14)*TAU/NSEC,s=proj(Math.cos(an)*rr,.004,Math.sin(an)*rr);if(s)ctx.lineTo(s[0],s[1])}ctx.closePath();ctx.fillStyle=rgb(C_AC,.07*str*ring);ctx.fill()}}
   for(var k=0;k<NSEC;k++){var isOn=p>=secK(k),cur=k===lit;ctx.beginPath();var st=null;
    for(var q2=0;q2<=12;q2++){var an2=(k+gap+(1-2*gap)*q2/12)*TAU/NSEC,s2=proj(Math.cos(an2)*rr,.006,Math.sin(an2)*rr);if(!s2)continue;st?ctx.lineTo(s2[0],s2[1]):ctx.moveTo(s2[0],s2[1]);st=s2}
    ctx.strokeStyle=cur?rgb(C_AC,.95*ring):isOn?rgb(C_AC,.42*ring):rgb(C_INK,.16*ring);ctx.lineWidth=cur?2.2:1.4;ctx.stroke()}}
  /* labels: a few entities while the eye opens; detections once their engine has read the sector */
  var nf=0;
  ENT.forEach(function(e,i){if(!e.det)return;var o=EV[i];if(!o.s)return;var kk=secK(e.sec),f=sm(kk,kk+.018,p);if(f<.01)return;nf++;
   var x=o.s[0],y=o.s[1],burst=1-sm(kk,kk+.05,p),pu=.5+.5*Math.sin(t*2.4+e.ph),r=MOB?5:6;
   if(!free(x,y,r+4))return;
   hexM(x,y,r,C_AC,.95*f,1.3);hexM(x,y,r+3+pu*2+burst*14,C_AC,(.28+.2*pu)*f*(1-burst*.5),1);ctx.fillStyle=rgb(C_AC,f);ctx.fillRect(x-1.5,y-1.5,3,3);
   tag(x,y,r+1,e.det,' · '+TYPES[e.t],f,true,sideOf(x))});
  var la=uMap*(1-sm(.6,.66,p));
  if(la>.02)ENT.forEach(function(e,i){if(!e.lab)return;var o=EV[i];if(!o.s||o.v<.05||!free(o.s[0],o.s[1],6))return;hexM(o.s[0],o.s[1],4,C_INK,.6*o.v*la);tag(o.s[0],o.s[1],4,e.lab.split(' · ')[0],' · '+e.lab.split(' · ')[1],o.v*la,false,sideOf(o.s[0]))});
  if(nf!==found){found=nf;numEl.textContent=pad2(nf)}
 }else if(found!==0){found=0;numEl.textContent='00'}
 ctx.globalCompositeOperation='source-over';
 /* sources: hex marker + tag at each, while they feed the storm */
 if(uSrc>.02){var sa=uSrc;SRC.forEach(function(s){var q=srcP(s),sp=proj(q[0],q[1],q[2]);if(!sp)return;var d=clamp(1.75-sp[2]/(Math.hypot(4.7,10.6)*1.05),.25,1),a=sa*d;
  if(!free(sp[0],sp[1],8))return;hexM(sp[0],sp[1],5.5,C_AC,.85*a,1.2);ctx.fillStyle=rgb(C_INK,.9*a);ctx.fillRect(sp[0]-1,sp[1]-1,2,2);tag(sp[0],sp[1],5,s.n,'',a,false,sideOf(sp[0]))})}
 ctx.restore()}

/* ---------- loop: renders only while the section is on screen ---------- */
var P=0,T=0,last=0;
function target(){var r=S.getBoundingClientRect(),L=S.offsetHeight-innerHeight;return L>0?clamp(-r.top/L,0,1):0}
function frame(now){raf=0;if(!vis)return;var gap=last?(now-last)/1000:.016;if(gap<0)gap=1;var dt=Math.min(.05,gap);last=now;T+=dt;
 var tg=target();P=gap>.25?tg:P+(tg-P)*(1-Math.exp(-dt*4.2));if(Math.abs(tg-P)<1e-4)P=tg;
 draw(story(P),T,dt);raf=requestAnimationFrame(frame)}
function start(){if(LITE&&!gl){ctxGL();if(!gl){fallback();return}built=false}if(!built){try{initGL();anchors()}catch(e){console.error('[eye-anim]',e);fallback();return}}resize();
 if(!raf){last=0;P=target();raf=requestAnimationFrame(frame)}}

function onLost(e){e.preventDefault();if(e.target===cv)fallback()}
cv.addEventListener('webglcontextlost',onLost);
/* LITE: hand the context back while the section is off screen; start() rebuilds on the fresh canvas */
function release(){if(!gl||M.classList.contains('eos--static'))return;if(raf){cancelAnimationFrame(raf);raf=0}var x=gl.getExtension('WEBGL_lose_context'),old=cv,nc=document.createElement('canvas');
 nc.className='eos-gl';nc.addEventListener('webglcontextlost',onLost);old.parentNode.replaceChild(nc,old);cv=nc;gl=null;built=false;W=0;if(x)x.loseContext();old.width=old.height=1}
var rt=0;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(!built||M.classList.contains('eos--static'))return;anchors();if(resize()&&!vis)draw(story(P),T,0)},120)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(built)anchors()});
if('IntersectionObserver' in window){
 new IntersectionObserver(function(es){es.forEach(function(e){vis=e.isIntersecting;if(vis)start();else if(LITE)release()})},{rootMargin:'120px 0px'}).observe(S)
}else{vis=true;start()}
})();
