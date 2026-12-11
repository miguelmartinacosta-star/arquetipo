/* web-deck copy, patched 2026-12-11 (mobile-safe): when window.DECK_LITE is set (phones, touch), an instance releases its WebGL
   context as soon as its slide is off (WEBGL_lose_context + a fresh canvas) and rebuilds it when the slide comes back, so the deck
   never holds more than one context. Desktop: no change.
   Scenes — live WebGL backgrounds that replace the old 3D renders. Same family as anim-stormeye.js and anim-network.js:
   ink points at low alpha, cobalt only for what is active, hex perimeters, packets. House HUD: mono read-outs in cobalt
   corner brackets (top-right, at most one small counter), hex markers with short horizontal leaders, never pin lines.
   Each preset has its own motion: lwm = graph edges that grow and retract on the rewind timeline · ownai = perimeter and
   packets · edge = the sweep · grow = accretion.
   Raw WebGL (GLSL ES 1.00, runs on WebGL2 or WebGL1), own shaders, no libraries. Points + glow sprites + lines in GL, labels in a 2D overlay.

   Mount: <div class="m" data-scene="lwm|ownai|edge|grow"
               data-scene-calm="bl|c|none"   where the text sits: bottom-left (default), centre column, or no text over it
               data-scene-gain="1.6"         brightness for dim placements
               data-scene-hud="off"          hide the mono read-out
               data-scene-box                the scene is a framed box (read-out tucked into its corner)
               data-scene-poster="…jpg"></div>  static fallback (no WebGL / reduced motion); without it, reduced motion = a still frame

   lwm   · Living World Model — entities (people, organizations, places, assets, signals, events) joined by edges that carry the
           scene; every ~9 s the timeline rewinds (edges retract, a cobalt front on each) and history replays.
   ownai · your AI inside your perimeter — a hex perimeter on a point ground; a model core with layered rings of weights;
           queries come in as packets and are answered, packets that do not belong bounce off the perimeter.
   edge  · AI dominance — a field of drifting raw points; a cobalt scan plane sweeps and orders them into tracks, clusters, patterns.
   grow  · stronger with every node — nodes keep joining, each links to its neighbours; the network brightens, counters climb.

   Only on-screen instances render (IntersectionObserver + the active reel slide + page visibility); one shared rAF loop. */
(function(){
'use strict';
var D=document,W=window;
var ELS=[].slice.call(D.querySelectorAll('[data-scene]'));if(!ELS.length)return;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches,LITE=!!W.DECK_LITE;
var CS=getComputedStyle(D.documentElement);
function tok(n,f){var v=(CS.getPropertyValue(n)||'').trim();return v||f}
function hex(h){h=h.replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');var n=parseInt(h,16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
var C_BG=hex(tok('--bg-0','#070e16')),C_INK=hex(tok('--ink','#eaf1f7')),C_AC=hex(tok('--signal-b','#4a90ec')),
 SIG=tok('--sig','"Share Tech Mono",monospace'),WHITE=[1,1,1],DEG=Math.PI/180;
function rgba(c,a){return'rgba('+Math.round(c[0]*255)+','+Math.round(c[1]*255)+','+Math.round(c[2]*255)+','+(a<0?0:a>1?1:a).toFixed(3)+')'}

/* ---------- math ---------- */
function cl(x,a,b){return x<a?a:x>b?b:x}
function ss(a,b,x){var t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function s5(t){t=cl(t,0,1);return t*t*t*(t*(t*6-15)+10)}
function lerp(a,b,t){return a+(b-a)*t}
function fr(x){return x-Math.floor(x)}
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gauss(R){return Math.sqrt(-2*Math.log(R()+1e-7))*Math.cos(6.2832*R())}
function h2(a,b){return fr(Math.sin(a*127.1+b*269.5)*43758.5453)}
function vn(x,y){var ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);return lerp(lerp(h2(ix,iy),h2(ix+1,iy),fx),lerp(h2(ix,iy+1),h2(ix+1,iy+1),fx),fy)}
function persp(f,a,n,fa,sx,sy){var t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,-sx,-sy,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]}
function look(e,c){var zx=e[0]-c[0],zy=e[1]-c[1],zz=e[2]-c[2],zl=Math.hypot(zx,zy,zz);zx/=zl;zy/=zl;zz/=zl;var xx=zz,xy=0,xz=-zx,xl=Math.hypot(xx,xz)||1;xx/=xl;xz/=xl;
 var yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
 return[xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0,-(xx*e[0]+xy*e[1]+xz*e[2]),-(yx*e[0]+yy*e[1]+yz*e[2]),-(zx*e[0]+zy*e[1]+zz*e[2]),1]}
function mul(A,B){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=A[k*4+r]*B[c*4+k];o[c*4+r]=s}return o}
function pad(n,k){return String(Math.floor(n)).padStart(k,'0')}
function fmt(n){return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')}
/* the same slow drift the entity shader applies, for labels and packets that ride on entities */
function dft(r,t,amp){return[Math.sin(t*.21+r*40)*amp,Math.sin(t*.17+r*23)*.6*amp,Math.sin(t*.13+r*11)*amp]}

/* calm zones: where the page text sits, the scene thins out (NDC ellipse: strength, centre, radii) + a slight push of the image away from it */
var CALM={
 bl:{k:.62,c:[-1.05,-1.05],r:[1.3,1.0],sx:.16},
 c:{k:.38,c:[0,0],r:[.82,1.5],sx:0},
 none:{k:0,c:[0,0],r:[1,1],sx:0}};

/* ---------- shaders ---------- */
var HEAD=['precision highp float;',
'uniform mat4 uVP;uniform float uPx,uDpr,uT,uGain,uMax,uFog,uSz;uniform vec3 uCalm,uInk,uAc;uniform vec2 uCalmR;',
'varying vec4 vC;',
'float calm(vec4 c){vec2 n=c.xy/max(c.w,.001);return 1.-uCalm.x*(1.-smoothstep(.45,1.15,length((n-uCalm.yz)/uCalmR)));}',
'float calm3(vec4 c){float k=calm(c);return k*k*k;}',
'float fog(float w){return clamp(1.65-w/uFog,.26,1.);}',
'void pt(vec4 c,float sz,vec3 col,float a){gl_Position=c;gl_PointSize=clamp(sz,1.,uMax);a*=min(1.,sz*sz*.8+.2)*clamp(uMax*.6/sz,.4,1.);vC=vec4(col,a*calm(c)*uGain);}',
''].join('\n');
var FS_PT='precision mediump float;varying vec4 vC;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);if(d>.25)discard;gl_FragColor=vec4(vC.rgb*vC.a*(1.-smoothstep(.06,.25,d)),1.);}';
/* glow sprites (packets, nodes, flashes) — positions written each frame */
var VS_SPR=HEAD+'attribute vec3 aP;attribute float aS;attribute vec4 aC;uniform float uRef;varying float vS;\n'+
'void main(){vec4 c=uVP*vec4(aP,1.);gl_Position=c;float k=clamp(uRef/max(c.w,.1),.55,1.8);gl_PointSize=aS*uDpr*k;vS=aS;vC=vec4(aC.rgb,aC.a*calm3(c)*uGain);}';
var FS_SPR='precision mediump float;varying vec4 vC;varying float vS;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float g=exp(-d*d*4.5)*(1.-d);float c=smoothstep(.34,.08,d)*step(vS,14.);float a=vC.a*(g*.9+c);gl_FragColor=vec4(mix(vC.rgb,vec3(1.),c*.55)*a,1.);}';
/* links: born at aE.y on the uHist timeline, drawn in from A to B over uDraw, faded in over uWin */
var VS_LN=HEAD+['attribute vec3 aA,aB;attribute vec4 aE;attribute vec2 aR;uniform float uHist,uDraw,uWin,uLine,uDrift,uFront;',
'vec3 dft(float r){return vec3(sin(uT*.21+r*40.),sin(uT*.17+r*23.)*.6,sin(uT*.13+r*11.))*uDrift;}',
'void main(){float g=clamp((uHist-aE.y)/uDraw,0.,1.);vec3 A=aA+dft(aR.x),B=aB+dft(aR.y);vec3 p=mix(A,mix(A,B,g),aE.x);vec4 c=uVP*vec4(p,1.);gl_Position=c;',
' float ex=smoothstep(aE.y,aE.y+uWin,uHist);float tip=aE.x*uFront*step(.0001,g)*(1.-step(.9999,g));',
' vC=vec4(mix(mix(uInk,uAc,aE.w),uAc,min(1.,tip*1.4)),(aE.z*ex*uLine+tip*.85)*fog(max(c.w,.1))*calm(c)*uGain);}'].join('\n');
var FS_LN='precision mediump float;varying vec4 vC;void main(){gl_FragColor=vec4(vC.rgb*vC.a,1.);}';
/* point ground with contour hatching (the terrain language of the StormEye scene) */
var VS_GROUND=HEAD+['attribute vec3 aP;attribute vec2 aQ;uniform float uGround,uRad;uniform vec2 uIn;',
'void main(){vec4 c=uVP*vec4(aP,1.);float w=max(c.w,.1);float r=length(aP.xz);float tw=.8+.2*sin(uT*(.5+aQ.y*1.5)+aQ.y*40.);',
' float a=aQ.x*uGround*tw*(1.-smoothstep(uRad*.5,uRad,r))*(1.+uIn.y*(1.-smoothstep(uIn.x*.9,uIn.x,r)));',
' pt(c,uSz*uPx/w*(.8+aQ.y*.5),uInk,a*fog(w));}'].join('\n');
/* lwm entities: aE = type, birth, rnd, size */
var VS_LWM=HEAD+['attribute vec3 aP;attribute vec4 aE;uniform float uHist,uFlash;',
'void main(){float r=aE.z,t=aE.x;vec3 p=aP+vec3(sin(uT*.21+r*40.),sin(uT*.17+r*23.)*.6,sin(uT*.13+r*11.))*.035;',
' vec4 c=uVP*vec4(p,1.);float w=max(c.w,.1);',
' float ex=smoothstep(aE.y,aE.y+.025,uHist);float fl=(1.-smoothstep(0.,.06,uHist-aE.y))*ex*uFlash;',
' float tw=abs(t-4.)<.5?.55+.45*sin(uT*2.6+r*60.):1.;',
' float a=(.3+.28*r)*ex*tw+fl*.9;',
' pt(c,uSz*aE.w*uPx/w*(1.+fl*.9),mix(uInk,uAc,clamp(fl*1.4,0.,1.)),a*fog(w));}'].join('\n');
/* ownai: aE = kind (0 wall · 1 core · 2 ring), rnd, layer */
var VS_OWN=HEAD+['attribute vec3 aP;attribute vec4 aE;uniform vec4 uL;uniform float uCore;uniform vec3 uC;',
'vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}',
'void main(){float k=aE.x,r=aE.y;vec3 p;float a;vec3 col=uInk;float s=1.;',
' if(k<.5){p=aP;float hh=aP.y/.42;a=(1.05*(1.-hh)*(1.-hh)+.08)*(.8+.2*sin(uT*1.1+r*30.));col=mix(uInk,uAc,.6);s=1.;}',
' else if(k<1.5){p=uC+aP*(1.+uCore*.16)+vec3(sin(uT*.7+r*40.),sin(uT*.6+r*23.),sin(uT*.5+r*11.))*.012;a=.46+.32*r+uCore*.6;col=mix(uInk,uAc,uCore*.6);s=1.05;}',
' else{float L=aE.z;float lp=L<.5?uL.x:(L<1.5?uL.y:(L<2.5?uL.z:uL.w));float dr=mod(L,2.)<.5?1.:-1.;float an=aP.z+uT*(.12+.035*L)*dr;',
'  p=uC+rx(vec3(cos(an)*aP.x,aP.y,sin(an)*aP.x),(L-1.5)*.16);a=.3+.16*r+lp*.85;col=mix(uInk,uAc,clamp(lp*1.4,0.,1.));s=.8+lp*.5;}',
' vec4 c=uVP*vec4(p,1.);float w=max(c.w,.1);pt(c,uSz*s*uPx/w,col,a*fog(w));}'].join('\n');
/* edge: aP chaos base, aT ordered target, aE = kind (0 noise · 1 track · 2 cluster · 3 pattern), rnd, u along track, speed|anomaly */
var VS_EDGE=HEAD+['attribute vec3 aP,aT;attribute vec4 aE;uniform float uScan,uOrd,uScanOn;',
'void main(){float k=aE.x,r=aE.y;',
' vec3 ch=aP+vec3(sin(uT*.23+r*40.)*.3+sin(uT*.061+r*9.)*.45,sin(uT*.19+r*23.)*.2,sin(uT*.15+r*11.)*.28);',
' float o=k>.5?smoothstep(0.,1.2,uScan-aT.x)*uOrd:0.;float e=o*o*o*(o*(o*6.-15.)+10.);',
' vec3 p=mix(ch,aT+vec3(sin(uT*.9+r*30.),sin(uT*.7+r*17.),sin(uT*.8+r*5.))*.008,e);',
' vec4 c=uVP*vec4(p,1.);float w=max(c.w,.1);',
' float bx=p.x-uScan;float band=exp(-bx*bx*3.2)*uScanOn*calm3(c)*calm3(c);',
' float a=mix(.44+.18*r,.74+.26*r,e);',
' if(k>.5&&k<1.5){float q=fract(aE.z*2.-uT*aE.w);a+=e*.85*pow(1.-q,5.);}',
' if(k<.5)a*=1.-.5*smoothstep(0.,1.5,uScan-p.x)*uOrd;',
' float an=(k>1.5&&k<2.5)?aE.w*e:0.;',
' a+=band*.95;',
' pt(c,uSz*uPx/w*(1.+band*.6-e*.12),mix(uInk,uAc,clamp(band*1.3+an*.9,0.,1.)),a*fog(w));}'].join('\n');

/* ---------- GL program wrapper ---------- */
function shd(gl,t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
function Prog(gl,vs,fs){var p=gl.createProgram();gl.attachShader(p,shd(gl,gl.VERTEX_SHADER,vs));gl.attachShader(p,shd(gl,gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));this.gl=gl;this.p=p;this.A={};this.U={};this.on=[]}
Prog.prototype.u=function(n){var U=this.U;if(!(n in U))U[n]=this.gl.getUniformLocation(this.p,n);return U[n]};
Prog.prototype.f=function(n,a,b,c,d){var l=this.u(n),gl=this.gl;if(!l)return this;if(d!=null)gl.uniform4f(l,a,b,c,d);else if(c!=null)gl.uniform3f(l,a,b,c);else if(b!=null)gl.uniform2f(l,a,b);else gl.uniform1f(l,a);return this};
Prog.prototype.bind=function(buf,lay,stride){var gl=this.gl,A=this.A,self=this;gl.useProgram(this.p);gl.bindBuffer(gl.ARRAY_BUFFER,buf);this.on=[];
 lay.forEach(function(l){if(!(l[0] in A))A[l[0]]=gl.getAttribLocation(self.p,l[0]);var loc=A[l[0]];if(loc<0)return;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,l[1],gl.FLOAT,false,stride*4,l[2]*4);self.on.push(loc)});return this};
Prog.prototype.draw=function(mode,n){var gl=this.gl;if(n>0)gl.drawArrays(mode,0,n);this.on.forEach(function(l){gl.disableVertexAttribArray(l)});this.on=[]};
var L_GROUND=[['aP',3,0],['aQ',2,3]],L_LINE=[['aA',3,0],['aB',3,3],['aE',4,6],['aR',2,10]];

/* ---------- shared builders ---------- */
/* jittered-grid disk of ground points, alpha from soft noise + contour hatching */
function buildGround(R,n,rad,y){var st=rad*Math.sqrt(Math.PI/n),out=[];
 for(var z=-rad;z<rad;z+=st)for(var x=-rad;x<rad;x+=st){var jx=x+(R()-.5)*st*.9,jz=z+(R()-.5)*st*.9;if(jx*jx+jz*jz>rad*rad)continue;
  var h=vn(jx*.55+3,jz*.55+1)*.7+vn(jx*1.6,jz*1.6)*.3,f=fr(h*7),ct=1-ss(.03,.09,Math.min(f,1-f));
  var a=(.35+.55*vn(jx*1.3+7,jz*1.3-3))*(1+ct*1.25);out.push(jx,y+(R()-.5)*.01,jz,a,R())}
 return new Float32Array(out)}
/* line segment list → GL line vertices (2 per segment) */
function lineBuf(segs){var F=new Float32Array(segs.length*24),q=0;
 segs.forEach(function(s){for(var v=0;v<2;v++){F[q++]=s[0];F[q++]=s[1];F[q++]=s[2];F[q++]=s[3];F[q++]=s[4];F[q++]=s[5];F[q++]=v;F[q++]=s[6];F[q++]=s[7];F[q++]=s[8]||0;F[q++]=s[9]||0;F[q++]=s[10]||0}});return F}

/* ============ preset · lwm — Living World Model ============ */
var LW_TYPES=['PERSON','ORG','PLACE','ASSET','SIGNAL','EVENT'],LW_P=9.4,LW_H0=.44,LW_GY=-1.25,LW_SPAN=72*3600;
function lwmTL(T){var c=T%LW_P,h=1,m=0,fl=0;
 if(c<4.9){fl=c<.7?1-c/.7:0}
 else if(c<6.4){h=1-(1-LW_H0)*s5((c-4.9)/1.5);m=1}
 else if(c<6.8){h=LW_H0;m=1}
 else{h=LW_H0+(1-LW_H0)*ss(0,1,(c-6.8)/2.6);m=2;fl=1}
 return{h:h,m:m,fl:fl}}
function lwmId(t,R){switch(t){
 case 0:return'P-'+pad(R()*9999,4);case 1:return'O-'+pad(R()*9999,4);
 case 2:return(36+R()*24).toFixed(2)+'N '+pad(R()*30,2)+'.'+pad(R()*99,2)+'E';case 3:return'TRK-'+pad(R()*999,3);
 case 4:return(Math.floor(R()*16777215)).toString(16).toUpperCase().padStart(6,'0');default:return pad(R()*24,2)+':'+pad(R()*60,2)+'Z'}}
function dataLWM(mob){
 var R=rng(20261120),N=mob?1500:3600,K=mob?7:10,i,j,k;
 var TW=[.36,.1,.14,.16,.14,.1],TS=[1,1.75,1.3,1.2,.85,1.5];
 function pick(){var u=R(),s=0;for(var t=0;t<6;t++){s+=TW[t];if(u<s)return t}return 0}
 var CL=[];for(k=0;k<K;k++)CL.push({x:(R()*2-1)*3.1,y:(R()*2-1)*.55+.2,z:(R()*2-1)*2,s:.22+R()*.24,m:[]});
 var E=[];
 for(i=0;i<N;i++){k=i<K?i:Math.floor(R()*K);var c=CL[k],t=i<K?1:pick(),hub=i<K;
  var e={x:hub?c.x:c.x+gauss(R)*c.s*1.25,y:hub?c.y:c.y+gauss(R)*c.s*.6,z:hub?c.z:c.z+gauss(R)*c.s*1.1,t:t,b:hub?R()*.12:R(),r:R(),k:k,s:TS[t]*(hub?1.5:(.85+R()*.3))};
  e.y=Math.max(e.y,LW_GY+.25);c.m.push(i);E.push(e)}
 var segs=[],seen={},nLinks=0;
 function add(a,b,al){if(a===b)return;var key=a<b?a+'_'+b:b+'_'+a;if(seen[key])return;seen[key]=1;var A=E[a],B=E[b];
  segs.push([A.x,A.y,A.z,B.x,B.y,B.z,Math.min(1,Math.max(A.b,B.b)+R()*.02),al,0,A.r,B.r]);nLinks++}
 CL.forEach(function(c,k){c.m.forEach(function(i){var A=E[i],b0=1e9,b1=1e9,i0=-1,i1=-1;
  c.m.forEach(function(j){if(j===i)return;var B=E[j],d=(A.x-B.x)*(A.x-B.x)+(A.y-B.y)*(A.y-B.y)+(A.z-B.z)*(A.z-B.z);if(d<b0){b1=b0;i1=i0;b0=d;i0=j}else if(d<b1){b1=d;i1=j}});
  if(i0>=0&&R()<.7)add(i,i0,.09);if(i1>=0&&R()<.25)add(i,i1,.07);if(R()<.035)add(i,k,.12)})});
 for(k=0;k<K;k++){var ds=[];for(j=0;j<K;j++)if(j!==k)ds.push([Math.hypot(CL[k].x-CL[j].x,CL[k].z-CL[j].z),j]);ds.sort(function(a,b){return a[0]-b[0]});add(k,ds[0][1],.22);add(k,ds[1][1],.18)}
 for(i=0;i<(mob?14:36);i++){var a=Math.floor(R()*N),b=Math.floor(R()*N);if(E[a].k!==E[b].k)add(a,b,.05)}
 var EP=new Float32Array(N*7);E.forEach(function(e,i){EP[i*7]=e.x;EP[i*7+1]=e.y;EP[i*7+2]=e.z;EP[i*7+3]=e.t;EP[i*7+4]=e.b;EP[i*7+5]=e.r;EP[i*7+6]=e.s});
 /* labelled entities — every type, mostly long-lived ones, two young ones that vanish on rewind */
 var lab=[],want=mob?6:12,per={};
 for(i=K;i<N&&lab.length<want-2;i++){var e2=E[i];if(e2.b>.55||(per[e2.t]|0)>=2||R()<.6)continue;per[e2.t]=(per[e2.t]|0)+1;lab.push(i)}
 for(i=K;i<N&&lab.length<want;i++)if(E[i].b>.8&&R()<.3)lab.push(i);
 lab.forEach(function(q){E[q].id=lwmId(E[q].t,R)});
 return{E:E,EP:EP,N:N,K:K,LN:lineBuf(segs),nL:segs.length*2,links:segs.slice(0,nLinks),G:buildGround(R,mob?3800:9500,4.8,LW_GY),lab:lab}}

var LWM={stillT:2,hud:'<span class="scn-k" data-k>Live</span><b data-ts></b><span class="scn-bar"><i data-bar></i></span><span class="scn-sub" data-off>T−00:00:00</span>',hudCls:'scn-hud--tr',
 init:function(I){var d=I.data('lwm',dataLWM);return{d:d,bG:I.buf(d.G),nG:d.G.length/5,bL:I.buf(d.LN),bE:I.buf(d.EP),pk:[],hits:[],acc:0,base:Date.now(),
  k:I.q('[data-k]'),ts:I.q('[data-ts]'),bar:I.q('[data-bar]'),off:I.q('[data-off]'),last:{}}},
 draw:function(I,dt){var S=I.S,d=S.d,T=I.T,gl=I.gl,tl=lwmTL(T),R=I.R;
  I.cam({t:[0,-.15,0],d:7.1,pi:.4,ya:.55+T*.03,fov:36*DEG,ref:1.6});
  var pg=I.prog('ground',VS_GROUND,FS_PT).bind(S.bG,L_GROUND,5);I.common(pg,.011);pg.f('uGround',.48).f('uRad',4.8).f('uIn',1,0);pg.draw(gl.POINTS,S.nG);
  var pl=I.prog('line',VS_LN,FS_LN).bind(S.bL,L_LINE,12);I.common(pl);pl.f('uHist',tl.h).f('uDraw',.09).f('uWin',.03).f('uLine',1.75).f('uDrift',.035).f('uFront',1);pl.draw(gl.LINES,d.nL);
  var pe=I.prog('lwm',VS_LWM,FS_PT).bind(S.bE,[['aP',3,0],['aE',4,3]],7);I.common(pe,.0135);pe.f('uHist',tl.h).f('uFlash',tl.fl);pe.draw(gl.POINTS,d.N);
  /* pulses along existing links */
  var L;function spawn(mid){for(var tr=0;tr<6;tr++){var Lk=d.links[Math.floor(R()*d.links.length)];if(Lk[6]<tl.h-.02){var du=1.1+R()*1.3;S.pk.push({l:Lk,t0:T-(mid?R()*du:0),du:du,dir:R()<.5});return}}}
  if(!S.seeded){S.seeded=1;for(var s0=0;s0<(I.mob?8:20);s0++)spawn(true)}
  S.acc+=dt*(I.mob?6:15)*(tl.m===1?.3:1);while(S.acc>=1){S.acc--;spawn(false)}
  for(var i=S.pk.length-1;i>=0;i--){var p=S.pk[i],u=(T-p.t0)/p.du;L=p.l;if(u>=1||L[6]>tl.h){if(u>=1)S.hits.push({l:L,dir:p.dir,t:T});S.pk.splice(i,1);continue}
   var ea=ss(0,.08,u)*(1-ss(.92,1,u));
   for(var k=0;k<4;k++){var uu=u-k*.035;if(uu<0)break;var w=p.dir?1-uu:uu,A=dft(L[9],T,.035),B=dft(L[10],T,.035);
    var x=lerp(L[0]+A[0],L[3]+B[0],w),y=lerp(L[1]+A[1],L[4]+B[1],w),z=lerp(L[2]+A[2],L[5]+B[2],w);
    if(k===0){I.spr(x,y,z,8,C_AC,ea*.9);I.spr(x,y,z,2.8,WHITE,ea*.8)}else I.spr(x,y,z,6-k,C_AC,ea*.45/k)}}
  for(i=S.hits.length-1;i>=0;i--){var hh=S.hits[i],age=T-hh.t;if(age>.6){S.hits.splice(i,1);continue}L=hh.l;var e=hh.dir?0:3,rr=hh.dir?L[9]:L[10],o=dft(rr,T,.035);
   I.spr(L[e]+o[0],L[e+1]+o[1],L[e+2]+o[2],16,C_AC,.42*(1-age/.6))}
  /* hubs: a quiet ink halo */
  for(i=0;i<d.K;i++){var hb=d.E[i],ho=dft(hb.r,T,.035),hx=ss(hb.b,hb.b+.025,tl.h);I.spr(hb.x+ho[0],hb.y+ho[1],hb.z+ho[2],15,C_INK,.13*hx)}
  I.flush();
  /* labels */
  var g=I.ctx;d.lab.forEach(function(ix,n){var en=d.E[ix],ex=ss(en.b,en.b+.025,tl.h);if(ex<.02)return;var o=dft(en.r,T,.035),s=I.proj(en.x+o[0],en.y+o[1],en.z+o[2]);if(!s)return;
   var dp=cl(1.75-s[2]/(I.dist*1.05),.25,1);I.label(s,LW_TYPES[en.t],' · '+en.id,ex*dp,(I.mob?20:24)+(n%3)*14)});
  /* read-out: live clock, or the rewind offset */
  if(S.ts){var off=(1-tl.h)/(1-LW_H0)*LW_SPAN,ms=S.base+T*1000-off*1000,k2=tl.m===1?'Rewind':tl.m===2?'Replay':'Live';
   I.txt(S.k,k2);I.txt(S.ts,new Date(ms).toISOString().slice(0,19).replace('T',' ')+'Z');
   I.txt(S.off,'T−'+pad(off/3600,2)+':'+pad(off/60%60,2)+':'+pad(off%60,2));if(S.bar)S.bar.style.transform='scaleX('+((tl.h-LW_H0)/(1-LW_H0)*.82+.18).toFixed(3)+')'}
 }};

/* ============ preset · ownai — your AI inside your perimeter ============ */
var OW_RH=1.55,OW_CY=.42,OW_RIN=4.3,OW_V=1.5;
function rhex(a){var s=Math.PI/3,m=((a%s)+s)%s;return OW_RH*Math.cos(Math.PI/6)/Math.cos(m-Math.PI/6)}
function dataOWN(mob){var R=rng(20261121),F=[],i,L;
 for(var e=0;e<6;e++){var a0=e*Math.PI/3,a1=a0+Math.PI/3,n=mob?260:700;for(i=0;i<n;i++){var u=R(),x=lerp(Math.cos(a0),Math.cos(a1),u)*OW_RH,z=lerp(Math.sin(a0),Math.sin(a1),u)*OW_RH;F.push(x,Math.pow(R(),2)*.42,z,0,R(),0,0)}}
 for(i=0;i<(mob?180:400);i++){var ba=R()*6.2832,br=.3+gauss(R)*.01;F.push(Math.cos(ba)*br,0,Math.sin(ba)*br,0,R(),0,0)}
 for(i=0;i<(mob?1600:4200);i++){var v=[gauss(R),gauss(R),gauss(R)],l=Math.hypot(v[0],v[1],v[2])||1,rr=.24*Math.pow(R(),.55);F.push(v[0]/l*rr,v[1]/l*rr*.9,v[2]/l*rr,1,R(),0,0)}
 var RL=[.36,.52,.68,.85],YL=[-.02,.05,-.04,.03],NL=mob?[260,330,400,470]:[700,900,1100,1300];
 for(L=0;L<4;L++)for(i=0;i<NL[L];i++)F.push(RL[L]+gauss(R)*.012,YL[L]+gauss(R)*.012,R()*6.2832,2,R(),L,0);
 var lanes=[];for(i=0;i<(mob?5:7);i++)lanes.push((i+R()*.6)/(mob?5:7)*6.2832);
 return{F:new Float32Array(F),n:F.length/7,G:buildGround(R,mob?9000:26000,4.6,0),lanes:lanes}}
var OWNAI={stillT:3.2,calmK:{bl:1.2},calmR:{bl:[1.35,1.45]},hud:'<span class="scn-k">Inside your perimeter</span><span class="scn-row">Answered <b data-a>0</b></span><span class="scn-row">Perimeter <b>Sealed</b></span>',hudCls:'scn-hud--tr',
 init:function(I){var d=I.data('own',dataOWN);return{d:d,bG:I.buf(d.G),nG:d.G.length/5,bF:I.buf(d.F),pk:[],hits:[],gates:[],blk:[],acc:0,na:18204,nb:2117,ea:I.q('[data-a]'),eb:I.q('[data-b]'),deny:0}},
 draw:function(I,dt){var S=I.S,d=S.d,T=I.T,gl=I.gl,R=I.R,i;
  I.cam({t:[0,.3,0],d:5.5,pi:.6,ya:.6+T*.045,fov:34*DEG,ref:1.5,sxk:2.1});
  /* packets */
  var tUp=.85,tW=.35;
  /* queries arrive in streams along a few lanes; foreign packets come from anywhere */
  function mk(t0){var f=R()<.3,a=f?R()*6.2832:d.lanes[Math.floor(R()*d.lanes.length)]+gauss(R)*.035;return{f:f,a:a,t0:t0,s:{}}}
  var IV=I.mob?.26:.13;S.acc+=dt/IV;
  if(!S.seeded){S.seeded=1;/* start mid-flow: a full history of traffic already on screen */
   for(i=0;i<Math.round(5.2/IV);i++){var q=mk(T-R()*5.2),e0=T-q.t0,ti=(OW_RIN-rhex(q.a))/OW_V;if(e0>ti){q.s.gate=q.s.hit=1}if(e0>ti+tUp)q.s.core=1;if(e0>ti+tUp*2+tW)q.s.out=1;S.pk.push(q)}
   S.hits.push(T-.05,T-.5);S.blk.push({a:R()*6.2832,t:T-.08,lab:true},{a:R()*6.2832,t:T-.35,lab:false})}
  while(S.acc>=1){S.acc--;S.pk.push(mk(T))}
  var cy=OW_CY;
  for(i=S.pk.length-1;i>=0;i--){var p=S.pk[i],e=T-p.t0,rh=rhex(p.a),tIn=(OW_RIN-rh)/OW_V,ca=Math.cos(p.a),sa=Math.sin(p.a),x,y,z,al=1,kind=p.f?2:0,r;
   if(e<tIn){r=OW_RIN-OW_V*e;x=ca*r;y=.03;z=sa*r;al=ss(0,.35,e)}
   else if(p.f){/* does not belong — bounces off the perimeter */
    if(!p.s.hit){p.s.hit=1;S.blk.push({a:p.a,t:T,lab:(S.deny++%3===0)});S.nb++}
    var eb=e-tIn;if(eb>1){S.pk.splice(i,1);continue}r=rh+eb*1.05;x=ca*r;y=.03+Math.sin(Math.min(1,eb*2.4)*Math.PI)*.05;z=sa*r;al=1-ss(.1,1,eb)}
   else{if(!p.s.gate){p.s.gate=1;S.gates.push({a:p.a,t:T})}
    var e2=e-tIn;
    if(e2<tUp){var u=e2/tUp;r=rh*(1-u);x=ca*r;y=lerp(.03,cy,Math.pow(u,1.7));z=sa*r}
    else if(e2<tUp+tW){if(!p.s.core){p.s.core=1;S.hits.push(T)}continue}
    else if(e2<tUp*2+tW){var u2=1-(e2-tUp-tW)/tUp;r=rh*(1-u2);x=ca*r;y=lerp(.03,cy,Math.pow(u2,1.7));z=sa*r;kind=1}
    else{var eo=e2-tUp*2-tW;if(!p.s.out){p.s.out=1;S.gates.push({a:p.a,t:T});S.na++}if(eo>tIn+.3){S.pk.splice(i,1);continue}r=rh+eo*OW_V;x=ca*r;y=.03;z=sa*r;kind=1;al=1-ss(tIn-.6,tIn+.3,eo)}}
   if(kind===0){I.spr(x,y,z,14,C_AC,al);I.spr(x,y,z,3.8,WHITE,al);if(e<tIn)for(var t=1;t<6;t++){var rt=Math.min(OW_RIN,r+t*.06);I.spr(ca*rt,y,sa*rt,8-t,C_AC,al*.55/t)}}
   else if(kind===1){I.spr(x,y,z,16,C_AC,al*.85);I.spr(x,y,z,4.2,WHITE,al);if(r>rh-.01)for(var t2=1;t2<6;t2++){var rt2=Math.max(rh,r-t2*.06);I.spr(ca*rt2,y,sa*rt2,8-t2,C_AC,al*.5/t2)}}
   else{I.spr(x,y,z,12,C_INK,al*.42);I.spr(x,y,z,3.2,C_INK,al*.95)}}
  var core=0,lp=[0,0,0,0];S.hits=S.hits.filter(function(t){return T-t<2.5});
  S.hits.forEach(function(th){var q=(T-th)/.14;core=Math.max(core,Math.exp(-q*q));for(var L=0;L<4;L++){var q2=(T-th-.1-L*.13)/.1;lp[L]=Math.max(lp[L],Math.exp(-q2*q2))}});
  S.gates=S.gates.filter(function(g){var age=T-g.t;if(age>.45)return false;var rh=rhex(g.a);I.spr(Math.cos(g.a)*rh,.1,Math.sin(g.a)*rh,26,C_AC,.8*(1-age/.45));return true});
  /* bounce flashes: a burst where the foreign packet hit the wall */
  S.blk.forEach(function(b){var age=T-b.t;if(age<0||age>.6)return;var rh=rhex(b.a),q=1-age/.6;I.spr(Math.cos(b.a)*rh,.12,Math.sin(b.a)*rh,34*(1-q*.4),C_INK,.55*q*q);I.spr(Math.cos(b.a)*rh,.12,Math.sin(b.a)*rh,5,WHITE,.9*q)});
  /* GL */
  var pg=I.prog('ground',VS_GROUND,FS_PT).bind(S.bG,L_GROUND,5);I.common(pg,.0105);pg.f('uGround',.62).f('uRad',4.6).f('uIn',OW_RH*.95,1.7);pg.draw(gl.POINTS,S.nG);
  var po=I.prog('own',VS_OWN,FS_PT).bind(S.bF,[['aP',3,0],['aE',4,3]],7);I.common(po,.0105);po.f('uL',lp[0],lp[1],lp[2],lp[3]).f('uCore',core).f('uC',0,cy,0);po.draw(gl.POINTS,d.n);
  I.flush();
  /* overlay: hex perimeter, stem, blocked edges, labels */
  var g=I.ctx,V=[],V2=[],ok=true;
  for(i=0;i<6;i++){var s=I.proj(Math.cos(i*Math.PI/3)*OW_RH,.004,Math.sin(i*Math.PI/3)*OW_RH),s2=I.proj(Math.cos(i*Math.PI/3)*OW_RH*1.14,.004,Math.sin(i*Math.PI/3)*OW_RH*1.14);if(!s||!s2){ok=false;break}V.push(s);V2.push(s2)}
  if(ok){var fa=I.fade,ctr=I.proj(0,0,0)||V[0];
   g.globalCompositeOperation='lighter';
   /* traffic lanes from outside to the perimeter */
   d.lanes.forEach(function(a){var p0=I.proj(Math.cos(a)*OW_RIN,.01,Math.sin(a)*OW_RIN),rh=rhex(a),p1=I.proj(Math.cos(a)*rh,.01,Math.sin(a)*rh);if(!p0||!p1)return;
    var gr=g.createLinearGradient(p0[0],p0[1],p1[0],p1[1]);gr.addColorStop(0,rgba(C_AC,0));gr.addColorStop(1,rgba(C_AC,.2*fa*I.calmAt(p1)));g.strokeStyle=gr;g.lineWidth=1;g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.stroke()});
   g.beginPath();V.forEach(function(v,k){g[k?'lineTo':'moveTo'](v[0],v[1])});g.closePath();g.fillStyle=rgba(C_AC,.07*fa*I.calmAt(ctr));g.fill();
   for(var k=0;k<6;k++){var A=V[k],B=V[(k+1)%6],cf=fa*I.calmAt([(A[0]+B[0])/2,(A[1]+B[1])/2]);
    g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.strokeStyle=rgba(C_AC,.14*cf);g.lineWidth=6;g.stroke();g.strokeStyle=rgba(C_AC,.95*cf);g.lineWidth=1.5;g.stroke();
    var A2=V2[k],B2=V2[(k+1)%6];g.beginPath();g.moveTo(A2[0],A2[1]);g.lineTo(B2[0],B2[1]);g.setLineDash([2,4]);g.strokeStyle=rgba(C_AC,.38*cf);g.lineWidth=1;g.stroke();g.setLineDash([])}
   var b0=I.proj(0,0,0),b1=I.proj(0,cy-.24,0);if(b0&&b1){g.beginPath();g.moveTo(b0[0],b0[1]);g.lineTo(b1[0],b1[1]);g.strokeStyle=rgba(C_INK,.14*fa);g.stroke()}
   S.blk=S.blk.filter(function(b){var age=T-b.t;if(age<0||age>.7)return false;var s3=Math.PI/3,ei=Math.floor((((b.a%(2*Math.PI))+2*Math.PI)%(2*Math.PI))/s3)%6,q=1-age/.7,A=V[ei],B=V[(ei+1)%6];
    var cf=fa*I.calmAt([(A[0]+B[0])/2,(A[1]+B[1])/2]),mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2,sc=1+.25*(1-q);
    g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.strokeStyle=rgba(C_INK,.95*q*cf);g.lineWidth=2.2;g.stroke();
    g.beginPath();g.moveTo(mx+(A[0]-mx)*sc,my+(A[1]-my)*sc);g.lineTo(mx+(B[0]-mx)*sc,my+(B[1]-my)*sc);g.strokeStyle=rgba(C_INK,.4*q*cf);g.lineWidth=1;g.stroke();
    if(b.lab&&!I.mob){var rh=rhex(b.a),sp=I.proj(Math.cos(b.a)*rh,.04,Math.sin(b.a)*rh);if(sp)I.label(sp,'DENIED','',q,22,true)}return true});
   g.globalCompositeOperation='source-over';
   var vi=0,bx=-1;V.forEach(function(v,k){if(v[0]>bx&&v[1]>I.h*.2){bx=v[0];vi=k}});
   I.label(V[vi],'PERIMETER',' · SEALED',.95,I.mob?18:24);
   var mc=I.proj(0,cy+.24,0);if(mc)I.label(mc,'MODEL',' · YOURS',.95,I.mob?20:28)}
  I.txt(S.ea,fmt(S.na));I.txt(S.eb,fmt(S.nb));
 }};

/* ============ preset · edge — AI dominance ============ */
var ED_P=13.5,ED_X0=-6.4,ED_X1=6.4;
function edgeTL(T){var c=T%ED_P,sc,ord=1,on=0;
 if(c<9){sc=lerp(-7.2,7.2,c/9);on=ss(0,.6,c)*(1-ss(8.4,9,c))}
 else if(c<11.2)sc=7.2;
 else if(c<13.2){sc=7.2;ord=1-s5((c-11.2)/2)}
 else{sc=-7.2;ord=0}
 return{sc:sc,ord:ord,on:on}}
function dataEDGE(mob){var R=rng(20261122),N=mob?22000:64000,i,k;
 var TR=[],CLs=[],GR=[];
 for(k=0;k<(mob?9:15);k++){var len=1.8+R()*3.6,x0=cl(-5.8+R()*8.5,-5.8,6-len);TR.push({x0:x0,len:len,y0:(R()*2-1)*1.15,z0:-2.6+R()*3.6,sy:(R()*2-1)*.18,sz:(R()*2-1)*.25,amp:.05+R()*.18,f:2+R()*4,ph:R()*6.28,spd:.18+R()*.3,id:pad(100+R()*9800,4),kn:Math.floor(180+R()*420)})}
 for(k=0;k<(mob?6:10);k++)CLs.push({x:-5.6+R()*11.2,y:(R()*2-1)*1.1,z:-2.6+R()*3.6,s:.08+R()*.14,an:k===3?1:0,id:pad(k+1,2),em:Math.floor(8+R()*60)});
 for(k=0;k<(mob?3:5);k++){var w=.9+R()*1.1;GR.push({x:-5+R()*9,y:(R()*2-1)*1.0,z:-2.4+R()*3.2,w:w,rows:3+Math.floor(R()*4),cols:Math.floor(w/.06),ev:[30,45,60,90,120][Math.floor(R()*5)]})}
 function trk(t,u){return[t.x0+t.len*u,t.y0+t.sy*u*t.len+t.amp*Math.sin(u*t.f+t.ph),t.z0+t.sz*u*t.len+t.amp*.7*Math.cos(u*t.f*.7+t.ph)]}
 var F=new Float32Array(N*10);
 for(i=0;i<N;i++){var q=R(),kind=q<.16?0:q<.58?1:q<.84?2:3,T=null,u=0,fl=0,r=R();
  var U=[lerp(ED_X0,ED_X1,R()),(R()*2-1)*1.8,-3.2+R()*5];
  if(kind===1){var t=TR[Math.floor(R()*TR.length)];u=R();T=trk(t,u);T[1]+=gauss(R)*.01;T[2]+=gauss(R)*.01;fl=t.spd}
  else if(kind===2){var c=CLs[Math.floor(R()*CLs.length)];T=[c.x+gauss(R)*c.s,c.y+gauss(R)*c.s*.7,c.z+gauss(R)*c.s];fl=c.an}
  else if(kind===3){var gg=GR[Math.floor(R()*GR.length)],cc=Math.floor(R()*gg.cols),ro=Math.floor(R()*gg.rows);T=[gg.x+cc*.06,gg.y+ro*.1,gg.z+ro*.04]}
  var C=U;if(T){var lo=[T[0]+gauss(R)*1.1,T[1]+gauss(R)*.7,T[2]+gauss(R)*.9];C=[lerp(U[0],lo[0],.6),lerp(U[1],lo[1],.6),lerp(U[2],lo[2],.6)]}else T=U;
  F.set([C[0],C[1],C[2],T[0],T[1],T[2],kind,r,u,fl],i*10)}
 var lab=[];
 TR.forEach(function(t){var a=trk(t,.9);lab.push({p:a,ax:a[0],t1:'TRACK '+t.id,t2:' · '+t.kn+' KN'})});
 CLs.forEach(function(c){lab.push({p:[c.x,c.y+c.s,c.z],ax:c.x,t1:c.an?'ANOMALY 22':'CLUSTER '+c.id,t2:c.an?' · NEW BAND':' · '+c.em+' EMITTERS',ac:!!c.an})});
 GR.forEach(function(gg){lab.push({p:[gg.x,gg.y+gg.rows*.1,gg.z+gg.rows*.04],ax:gg.x,t1:'PATTERN',t2:' · EVERY '+gg.ev+' S'})});
 lab.sort(function(a,b){return(b.ac?1:0)-(a.ac?1:0)});
 return{F:F,N:N,lab:lab}}
var EDGE={stillT:7.6,startT:4.4,calmK:{c:2.35},calmR:{c:[.62,1.5]},hud:'<span class="scn-k">AI dominance</span><span class="scn-row">Events understood <b data-n>0</b></span>',hudCls:'scn-hud--tr',
 init:function(I){var d=I.data('edge',dataEDGE);return{d:d,bF:I.buf(d.F),cnt:18204931,el:I.q('[data-n]')}},
 draw:function(I,dt){var S=I.S,d=S.d,T=I.T,gl=I.gl,tl=edgeTL(T);
  I.cam({t:[0,-.05,-.5],d:8.4,pi:.2,ya:-.32+Math.sin(T*.05)*.07,fov:40*DEG,ref:1.1});
  var pe=I.prog('edge',VS_EDGE,FS_PT).bind(S.bF,[['aP',3,0],['aT',3,3],['aE',4,6]],10);I.common(pe,.0125);pe.f('uScan',tl.sc).f('uOrd',tl.ord).f('uScanOn',tl.on);pe.draw(gl.POINTS,d.N);
  /* scan plane */
  var g=I.ctx;if(tl.on>.01){var Q=[[tl.sc,-1.9,-3.4],[tl.sc,1.9,-3.4],[tl.sc,1.9,2],[tl.sc,-1.9,2]].map(function(p){return I.proj(p[0],p[1],p[2])});
   if(Q.every(Boolean)){var fa=tl.on*I.fade,fc=Math.pow(I.calmAt([(Q[0][0]+Q[2][0])/2,(Q[0][1]+Q[2][1])/2]),2);g.globalCompositeOperation='lighter';
    /* the plane, and a fading wake behind it */
    var W2=[[tl.sc-.9,-1.9,-3.4],[tl.sc-.9,1.9,-3.4],[tl.sc-.9,1.9,2],[tl.sc-.9,-1.9,2]].map(function(p){return I.proj(p[0],p[1],p[2])});
    if(W2.every(Boolean)){var gw=g.createLinearGradient(W2[3][0],W2[3][1],Q[3][0],Q[3][1]);gw.addColorStop(0,rgba(C_AC,0));gw.addColorStop(1,rgba(C_AC,.05*fa*fc));
     g.beginPath();[W2[0],W2[3],Q[3],Q[2],Q[1],Q[0]].forEach(function(v,k){g[k?'lineTo':'moveTo'](v[0],v[1])});g.closePath();g.fillStyle=gw;g.fill()}
    g.beginPath();Q.forEach(function(v,k){g[k?'lineTo':'moveTo'](v[0],v[1])});g.closePath();g.fillStyle=rgba(C_AC,.06*fa*fc);g.fill();
    function seg(A,B,al,lw,glow){for(var j=0;j<16;j++){var u0=j/16,u1=(j+1)/16,x0=lerp(A[0],B[0],u0),y0=lerp(A[1],B[1],u0),x1=lerp(A[0],B[0],u1),y1=lerp(A[1],B[1],u1),c3=Math.pow(I.calmAt([(x0+x1)/2,(y0+y1)/2]),3);
     g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);if(glow){g.strokeStyle=rgba(C_AC,.18*fa*c3);g.lineWidth=7;g.stroke()}g.strokeStyle=rgba(C_AC,al*fa*c3);g.lineWidth=lw;g.stroke()}}
    seg(Q[2],Q[3],.9,1.5,true);seg(Q[1],Q[2],.45,1);seg(Q[0],Q[3],.45,1);seg(Q[0],Q[1],.28,1);g.lineWidth=1;
    g.globalCompositeOperation='source-over';
    if(Q[2][1]>I.h*.1&&Q[2][0]<I.w-60){g.fillStyle=rgba(C_AC,.85*fa*Math.pow(I.calmAt(Q[2]),3));g.fillText('SCAN',Q[2][0]+6,Q[2][1]+12)}}}
  /* labels of what the scan has understood */
  var n=0,max=I.mob?5:11;d.lab.forEach(function(l,k){if(n>=max)return;var o=ss(0,1.2,tl.sc-l.ax)*tl.ord,al=ss(.8,1,o);if(al<.02)return;var s=I.proj(l.p[0],l.p[1],l.p[2]);if(!s)return;
   if(I.label(s,l.t1,l.t2,al*cl(1.7-s[2]/(I.dist*1.1),.3,1),(I.mob?18:22)+(k%3)*13,l.ac))n++});
  var of=cl((tl.sc-ED_X0)/(ED_X1-ED_X0),0,1)*tl.ord;S.cnt+=dt*(60+of*d.N*.9);I.txt(S.el,fmt(S.cnt));
 }};

/* ============ preset · grow — stronger with every node ============ */
function dataGROW(mob){var R=rng(20261123),NM=mob?70:150,RAD=4.1,MD=mob?.46:.33,P=[],tries=0,i,j;
 while(P.length<NM&&tries++<30000){var x=(R()*2-1)*RAD,z=(R()*2-1)*RAD*.82;if((x*x)/(RAD*RAD)+(z*z)/(RAD*RAD*.67)>1)continue;var ok=true;
  for(j=0;j<P.length;j++)if((P[j].x-x)*(P[j].x-x)+(P[j].z-z)*(P[j].z-z)<MD*MD){ok=false;break}if(ok)P.push({x:x,z:z})}
 P.sort(function(a,b){return(a.x*a.x+a.z*a.z)-(b.x*b.x+b.z*b.z)});
 var ord=P.slice(0,6),rest=P.slice(6);
 while(rest.length){var best=-1,bv=1e9;for(i=0;i<rest.length;i++){var nd=1e9;for(j=0;j<ord.length;j++){var dd=(rest[i].x-ord[j].x)*(rest[i].x-ord[j].x)+(rest[i].z-ord[j].z)*(rest[i].z-ord[j].z);if(dd<nd)nd=dd}var v=Math.sqrt(nd)*(.55+R()*.9);if(v<bv){bv=v;best=i}}ord.push(rest.splice(best,1)[0])}
 var t=0;ord.forEach(function(n,k){if(k<6){n.b=k*.35}else{t=Math.max(t,6*.35);t+=lerp(1.05,.3,Math.pow(k/(ord.length-1),.6));n.b=t}n.i=k;n.id=pad(k+1,3)});
 var links=[],segs=[];
 for(i=1;i<ord.length;i++){var n=ord[i],ds=[];for(j=0;j<i;j++)ds.push([Math.hypot(n.x-ord[j].x,n.z-ord[j].z),j]);ds.sort(function(a,b){return a[0]-b[0]});
  var nl=i<6?1:(R()<.45?3:2);for(var q=0;q<nl&&q<ds.length;q++){if(q>0&&ds[q][0]>2.2)break;links.push({a:i,b:ds[q][1],t:n.b+q*.08,len:ds[q][0]})}
  if(i%11===0){var far=ds.filter(function(e){return e[0]>1.6});if(far.length)links.push({a:i,b:far[Math.floor(R()*far.length)][1],t:n.b+.3,len:far[0][0]})}}
 links.forEach(function(l){var A=ord[l.a],B=ord[l.b];segs.push([A.x,.006,A.z,B.x,.006,B.z,l.t,.32,.25,0,0])});
 return{N:ord,L:links,LN:lineBuf(segs),nL:segs.length*2,G:buildGround(R,mob?4000:10000,4.9,0),TF:t+1}}
var GROW={stillT:60,hud:'<span class="scn-k">Stronger with every node</span><span class="scn-row">Nodes <b data-n>000</b></span>',hudCls:'scn-hud--tr',
 init:function(I){var d=I.data('grow',dataGROW);return{d:d,bG:I.buf(d.G),nG:d.G.length/5,bL:I.buf(d.LN),pk:[],acc:0,nS:0,lS:0,en:I.q('[data-n]'),el:I.q('[data-l]'),deg:new Float32Array(d.N.length)}},
 draw:function(I,dt){var S=I.S,d=S.d,T=I.T,gl=I.gl,R=I.R,i,P=d.TF+8+2.4,c=T%P,G=Math.min(c,d.TF+8),fade=c>d.TF+8?1-s5((c-d.TF-8)/2.2):ss(0,.8,c);
  if(c<S.lc)S.pk=[];S.lc=c;
  I.cam({t:[0,0,0],d:8,pi:.78,ya:.35+T*.022,fov:34*DEG,ref:1.6});
  var nN=0,nL=0;for(i=0;i<d.N.length;i++){S.deg[i]=0;if(d.N[i].b<=G)nN++}
  d.L.forEach(function(l){if(l.t+.5<=G){nL++;S.deg[l.a]++;S.deg[l.b]++}});
  var net=nN/d.N.length,gf=I.fade;I.fade=gf*fade;
  var pg=I.prog('ground',VS_GROUND,FS_PT).bind(S.bG,L_GROUND,5);I.common(pg,.0105);pg.f('uGround',.3+.2*net).f('uRad',4.9).f('uIn',1,0);pg.draw(gl.POINTS,S.nG);
  var pl=I.prog('line',VS_LN,FS_LN).bind(S.bL,L_LINE,12);I.common(pl);pl.f('uHist',G).f('uDraw',.5).f('uWin',.25).f('uLine',.6+.7*net).f('uDrift',0);pl.draw(gl.LINES,d.nL);
  /* packets on links */
  S.acc+=dt*Math.min(16,nL*.07);while(S.acc>=1){S.acc--;if(S.pk.length>70)continue;for(var tr=0;tr<5;tr++){var L=d.L[Math.floor(R()*d.L.length)];if(L.t+.6<G){S.pk.push({l:L,t0:T,du:L.len/1.1+.3,dir:R()<.5});break}}}
  for(i=S.pk.length-1;i>=0;i--){var p=S.pk[i],u=(T-p.t0)/p.du;if(u>=1){S.pk.splice(i,1);continue}var A=d.N[p.l.a],B=d.N[p.l.b],ea=ss(0,.08,u)*(1-ss(.92,1,u));
   for(var k=0;k<3;k++){var uu=u-k*.04;if(uu<0)break;var w=p.dir?1-uu:uu,x=lerp(A.x,B.x,w),z=lerp(A.z,B.z,w);if(k===0){I.spr(x,.012,z,7,C_AC,ea*.85);I.spr(x,.012,z,2.6,WHITE,ea*.8)}else I.spr(x,.012,z,5-k,C_AC,ea*.4/k)}}
  /* nodes: brighter with degree */
  var newest=-1;for(i=0;i<d.N.length;i++){var n=d.N[i];if(n.b>G)continue;var age=G-n.b,lit=ss(0,.4,age),dg=Math.min(S.deg[i],7);if(age<1.8)newest=i;
   I.spr(n.x,.01,n.z,(I.mob?.8:1)*(12+5*Math.sqrt(dg)),C_AC,(.2+.06*dg)*lit*(.8+.5*net));
   I.spr(n.x,.01,n.z,3.6+.55*dg,C_INK,.9*lit);
   if(age<1)I.spr(n.x,.01,n.z,46*(1-age)+8,C_AC,.45*(1-age))}
  I.flush();
  /* hex perimeters + join ring + the newest node's label */
  var g=I.ctx;g.globalCompositeOperation='lighter';
  for(i=0;i<d.N.length;i++){n=d.N[i];if(n.b>G)continue;age=G-n.b;lit=ss(0,.4,age);dg=Math.min(S.deg[i],7);
   hexRing(I,g,n.x,n.z,.09+.012*dg,rgba(C_AC,.24*lit*(.6+.6*net)*I.fade),1);
   if(age<1.1)hexRing(I,g,n.x,n.z,.1+.4*s5(age/1.1),rgba(C_AC,.6*(1-age/1.1)*I.fade),1)}
  g.globalCompositeOperation='source-over';
  if(newest>=0){n=d.N[newest];var s=I.proj(n.x,.01,n.z);if(s)I.label(s,'NODE '+n.id,' · JOINED',(1-ss(1.2,1.8,G-n.b))*ss(0,.25,G-n.b),I.mob?22:30,true)}
  I.fade=gf;
  var kk=dt>0?1-Math.exp(-dt*8):1;S.nS+=(nN-S.nS)*kk;S.lS+=(nL-S.lS)*kk;I.txt(S.en,pad(Math.round(S.nS),3));I.txt(S.el,pad(Math.round(S.lS),3));
 }};
function hexRing(I,g,x,z,r,col,lw){var pts=[];for(var v=0;v<6;v++){var a=v*Math.PI/3+.3,s=I.proj(x+Math.cos(a)*r,.008,z+Math.sin(a)*r);if(!s)return;pts.push(s)}
 g.beginPath();pts.forEach(function(p,k){g[k?'lineTo':'moveTo'](p[0],p[1])});g.closePath();g.strokeStyle=col;g.lineWidth=lw;g.stroke()}

var PRE={lwm:LWM,ownai:OWNAI,edge:EDGE,grow:GROW};

/* ============ instance ============ */
var DATA={},INST=[],ACT=[],raf=0,last=0,SPRMAX=3000;
function Inst(el,idx){
 var self=this;this.el=el;this.kind=el.getAttribute('data-scene');this.pre=PRE[this.kind];if(!this.pre)return;
 this.mob=W.innerWidth<768;this.gain=parseFloat(el.getAttribute('data-scene-gain'))||1;
 var ck=el.getAttribute('data-scene-calm')||'bl',cb=CALM[ck]||CALM.bl,pr=this.pre;this.calm={k:Math.min(.9,cb.k*((pr.calmK&&pr.calmK[ck])||1)),c:cb.c,r:(pr.calmR&&pr.calmR[ck])||cb.r,sx:cb.sx};
 this.poster=el.getAttribute('data-scene-poster');this.R=rng(9001+idx*7919);
 el.classList.add('scn');if(el.hasAttribute('data-scene-box'))el.classList.add('scn--box');el.setAttribute('aria-hidden','true');
 this.T=this.pre.startT||1.2;this.age=0;this.fade=1;this.vis=false;this.on=true;this.ok=false;this.dead=false;this.w=0;this.h=0;this.DPR=1;
 if(RM){if(this.poster){this.still();return}this.T=this.pre.stillT}
 this.cv=D.createElement('canvas');this.cv.className='scn-gl';this.ov=D.createElement('canvas');this.ov.className='scn-ov';el.appendChild(this.cv);el.appendChild(this.ov);
 if(this.pre.hud&&el.getAttribute('data-scene-hud')!=='off'){this.hud=D.createElement('div');this.hud.className='scn-hud '+this.pre.hudCls;this.hud.innerHTML=this.pre.hud;el.appendChild(this.hud)}
 this.slide=el.closest('[data-slide]');
 if(this.slide){this.on=this.slide.classList.contains('on');new MutationObserver(function(){var o=self.slide.classList.contains('on');if(o!==self.on){self.on=o;self.update()}}).observe(this.slide,{attributes:true,attributeFilter:['class']})}
 if('IntersectionObserver' in W)new IntersectionObserver(function(es){es.forEach(function(e){self.vis=e.isIntersecting});self.update()},{rootMargin:'120px 0px'}).observe(el);
 else{this.vis=true;this.update()}
}
Inst.prototype.q=function(s){return this.hud?this.hud.querySelector(s):null};
Inst.prototype.txt=function(e,s){if(e&&e._t!==s){e._t=s;e.textContent=s}};
Inst.prototype.data=function(k,fn){var key=k+(this.mob?'m':'d');return DATA[key]||(DATA[key]=fn(this.mob))};
Inst.prototype.buf=function(F){var gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,F,gl.STATIC_DRAW);return b};
Inst.prototype.prog=function(k,vs,fs){var P=this.PG;return P[k]||(P[k]=new Prog(this.gl,vs,fs))};
Inst.prototype.still=function(){var el=this.el;this.dead=true;el.classList.add('scn--static');[].slice.call(el.querySelectorAll('.scn-gl,.scn-ov,.scn-hud')).forEach(function(n){n.remove()});
 if(this.poster){var im=D.createElement('img');im.className='scn-poster';im.alt='';im.loading='lazy';im.src=this.poster;el.appendChild(im)}else el.classList.add('scn--nogl')};
Inst.prototype.fail=function(){this.ok=false;var k=ACT.indexOf(this);if(k>=0)ACT.splice(k,1);this.still()};
Inst.prototype.init=function(){if(this.ok)return true;if(this.dead)return false;
 var o={antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'},gl=null,self=this;
 try{gl=this.cv.getContext('webgl2',o)||this.cv.getContext('webgl',o)||this.cv.getContext('experimental-webgl',o)}catch(e){gl=null}
 if(!gl){this.fail();return false}
 this.gl=gl;this.PG={};
 try{this.ctx=this.ov.getContext('2d');this.SPR=new Float32Array(8*SPRMAX);this.NS=0;this.bSpr=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bSpr);gl.bufferData(gl.ARRAY_BUFFER,this.SPR.byteLength,gl.DYNAMIC_DRAW);
  this.S=this.pre.init(this);
 }catch(e){if(W.console)console.error('[scenes]',e);this.fail();return false}
 gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(C_BG[0],C_BG[1],C_BG[2],1);
 this.cv.addEventListener('webglcontextlost',function(e){e.preventDefault();if(e.target===self.cv)self.fail()});
 this.ok=true;return true};
Inst.prototype.resize=function(){var w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return false;var dpr=Math.min(2,W.devicePixelRatio||1),bw=Math.round(w*dpr),bh=Math.round(h*dpr);
 if(bw===this.cv.width&&bh===this.cv.height&&w===this.w&&h===this.h)return true;this.w=w;this.h=h;this.DPR=dpr;this.cv.width=this.ov.width=bw;this.cv.height=this.ov.height=bh;this.gl.viewport(0,0,bw,bh);return true};
Inst.prototype.update=function(){if(this.dead)return;var act=this.vis&&this.on&&!D.hidden,k=ACT.indexOf(this);
 if(!act){if(k>=0)ACT.splice(k,1);if(LITE)this.release();return}
 if(!this.init())return;
 if(RM){this.render(0);return}  /* reduced motion: one still frame */
 if(k<0){ACT.push(this);kick()}};
/* LITE: give the context back while the slide is off; init() builds a new one on a fresh canvas when it returns */
Inst.prototype.release=function(){if(!this.ok)return;var gl=this.gl,x=gl.getExtension('WEBGL_lose_context'),old=this.cv,nc=D.createElement('canvas');
 this.ok=false;this.gl=null;this.S=null;this.PG=null;this.w=this.h=0;nc.className='scn-gl';old.parentNode.replaceChild(nc,old);this.cv=nc;
 if(x)x.loseContext();old.width=old.height=1};
Inst.prototype.render=function(dt){if(!this.resize())return;var gl=this.gl,g=this.ctx;
 this.T+=dt;this.age+=dt;this.fade=RM?1:.6+.4*ss(0,.7,this.age);
 gl.clear(gl.COLOR_BUFFER_BIT);this.NS=0;this.boxes=[];
 if(this.hud){var hb=this.hud.getBoundingClientRect(),eb=this.el.getBoundingClientRect();this.boxes.push([hb.left-eb.left-24,hb.top-eb.top-24,hb.right-eb.left+8,hb.bottom-eb.top+16])}
 g.setTransform(this.DPR,0,0,this.DPR,0,0);g.clearRect(0,0,this.w,this.h);g.font=(this.mob?9.5:10.5)+'px '+SIG;g.textBaseline='alphabetic';if('letterSpacing' in g)g.letterSpacing='1.2px';
 this.pre.draw(this,dt)};
Inst.prototype.common=function(pr,sz){var gl=this.gl,c=this.calm;gl.uniformMatrix4fv(pr.u('uVP'),false,this.VP);
 pr.f('uPx',this.PX).f('uDpr',this.DPR).f('uT',this.T).f('uGain',this.gain*this.fade).f('uMax',2.6*this.DPR).f('uFog',this.dist*1.05)
  .f('uCalm',c.k,c.c[0],c.c[1]).f('uCalmR',c.r[0],c.r[1]).f('uInk',C_INK[0],C_INK[1],C_INK[2]).f('uAc',C_AC[0],C_AC[1],C_AC[2]);if(sz!=null)pr.f('uSz',sz*(this.mob?1.25:1));return pr};
Inst.prototype.cam=function(o){var asp=this.w/this.h,d=o.d*cl(Math.pow((o.ref||1.5)/asp,.5),1,1.9),cp=Math.cos(o.pi);
 var eye=[o.t[0]+d*cp*Math.sin(o.ya),o.t[1]+d*Math.sin(o.pi),o.t[2]+d*cp*Math.cos(o.ya)],Pm=persp(o.fov,asp,.1,80,this.calm.sx*(o.sxk||1)*(asp<1?.3:1),0);
 this.VP=mul(Pm,look(eye,o.t));this.PX=this.cv.height*Pm[5]/2;this.dist=d};
Inst.prototype.proj=function(x,y,z){var m=this.VP,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<.05)return null;
 return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*this.w,(.5-(m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5)*this.h,w]};
/* 1 outside the calm zone, down to 1-k inside it — for overlay strokes */
Inst.prototype.calmAt=function(s){var c=this.calm;if(!c.k)return 1;var nx=s[0]/this.w*2-1,ny=1-s[1]/this.h*2,l=Math.hypot((nx-c.c[0])/c.r[0],(ny-c.c[1])/c.r[1]);return 1-c.k*(1-ss(.45,1.15,l))};
Inst.prototype.spr=function(x,y,z,s,c,a){if(this.NS>=SPRMAX||a<.004)return;var o=this.NS*8,S=this.SPR;S[o]=x;S[o+1]=y;S[o+2]=z;S[o+3]=s;S[o+4]=c[0];S[o+5]=c[1];S[o+6]=c[2];S[o+7]=a;this.NS++};
Inst.prototype.flush=function(){if(!this.NS)return;var gl=this.gl,pr=this.prog('spr',VS_SPR,FS_SPR);
 gl.bindBuffer(gl.ARRAY_BUFFER,this.bSpr);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.SPR.subarray(0,this.NS*8));
 pr.bind(this.bSpr,[['aP',3,0],['aS',1,3],['aC',4,4]],8);this.common(pr);pr.f('uRef',this.dist);pr.draw(gl.POINTS,this.NS);this.NS=0};
/* house tag: hex marker on the point, a short horizontal leader, the read-out in corner brackets;
   never inside the calm zone, never over another tag or the read-out (hgt kept for call compatibility, unused) */
function hexMark(g,x,y,r,col,a,lw){if(a<.01)return;g.beginPath();for(var i=0;i<6;i++){var an=i*Math.PI/3+Math.PI/6,px=x+Math.cos(an)*r,py=y+Math.sin(an)*r;i?g.lineTo(px,py):g.moveTo(px,py)}
 g.closePath();g.strokeStyle=rgba(col,a);g.lineWidth=lw||1;g.stroke()}
function brk(g,x0,y0,x1,y1,col,a){var k=4;g.strokeStyle=rgba(col,a);g.lineWidth=1;g.beginPath();
 g.moveTo(x0,y0+k);g.lineTo(x0,y0);g.lineTo(x0+k,y0);g.moveTo(x1-k,y0);g.lineTo(x1,y0);g.lineTo(x1,y0+k);
 g.moveTo(x1,y1-k);g.lineTo(x1,y1);g.lineTo(x1-k,y1);g.moveTo(x0+k,y1);g.lineTo(x0,y1);g.lineTo(x0,y1-k);g.stroke()}
Inst.prototype.label=function(s,t1,t2,al,hgt,acc){if(!s||al<.02)return false;var g=this.ctx,X=s[0],Y=Math.round(s[1]),c=this.calm;
 if(X<16||Y<this.h*.1||Y>this.h-24)return false;
 var dir=X>this.w*.62?-1:1,r=acc?5.5:4.5,L=this.mob?9:14,pd=6,w1=g.measureText(t1).width,w2=t2?g.measureText(t2).width:0,
  xa=X+dir*(r+3),xb=xa+dir*L,bx0=dir>0?xb:xb-w1-w2-pd*2,bx1=bx0+w1+w2+pd*2,by0=Y-9,by1=Y+7;
 if(bx0<12||bx1>this.w-12)return false;
 if(c.k&&(this.calmAt([bx0,Y])<.75||this.calmAt([bx1,Y])<.75||this.calmAt([X,Y])<.75))return false;
 for(var i=0;i<this.boxes.length;i++){var B=this.boxes[i];if(Math.min(bx0,X-r)<B[2]&&Math.max(bx1,X+r)>B[0]&&by0<B[3]&&by1>B[1])return false}
 this.boxes.push([Math.min(bx0,X-r)-3,by0-4,Math.max(bx1,X+r)+3,by1+4]);al*=this.fade;
 hexMark(g,X,Y,r,acc?C_AC:C_INK,(acc?.95:.62)*al,acc?1.3:1);
 g.strokeStyle=rgba(C_INK,.48*al);g.lineWidth=1;g.beginPath();g.moveTo(xa,Y+.5);g.lineTo(xb,Y+.5);g.stroke();
 brk(g,bx0+.5,by0+.5,bx1-.5,by1-.5,acc?C_AC:C_INK,(acc?.9:.42)*al);
 g.fillStyle=rgba(acc?C_AC:C_INK,(acc?1:.9)*al);g.fillText(t1,bx0+pd,Y+3.5);
 if(t2){g.fillStyle=rgba(C_INK,.58*al);g.fillText(t2,bx0+pd+w1,Y+3.5)}return true};
Inst.prototype.frame=function(dt){if(!this.ok)return;this.render(dt)};

function loop(now){raf=0;var dt=last?Math.min(.05,(now-last)/1000):.016;last=now;for(var i=0;i<ACT.length;i++)ACT[i].frame(dt);if(ACT.length)raf=requestAnimationFrame(loop);else last=0}
function kick(){if(!raf){last=0;raf=requestAnimationFrame(loop)}}

ELS.forEach(function(el,i){var I=new Inst(el,i);if(I.pre)INST.push(I)});
D.addEventListener('visibilitychange',function(){INST.forEach(function(I){I.update()})});
var rt=0;W.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){INST.forEach(function(I){if(I.ok&&RM&&I.vis&&I.on)I.render(0)})},120)});
if(RM&&D.fonts&&D.fonts.ready)D.fonts.ready.then(function(){INST.forEach(function(I){if(I.ok&&I.vis&&I.on)I.render(0)})});
})();
