/* web-deck copy (2026-12-11), patched (mobile-safe, 11-Dec): with window.DECK_LITE (phones, touch) the WebGL context is created when the
   cover comes on screen and released when it leaves (WEBGL_lose_context + a fresh canvas), so it never sits alive behind the other scenes. Desktop: no change.
   Earlier patch: data-snet-from="0.3" starts the scroll build part-way (nodes and perimeters already lit on load, so the cover reads as the network); scroll then builds the rest. No other change.
  Storm Network — pinned, scroll-driven WebGL scene for network.html.
   Europe as a dense land point cloud (hand-traced outline, Lambert azimuthal equal-area),
   four beats: nodes light · sovereignty perimeters · links (fiber / satellite / radio) growing as arcs with a travelling front · growth.
   House HUD: read-outs in cobalt corner brackets, hex perimeters and markers, short horizontal leaders.
   Raw WebGL (GLSL ES 1.00, runs on WebGL2 or WebGL1) + a 2D overlay for lines, rings and labels.
   No libraries, no data files. */
(function(){
'use strict';
var root=document.querySelector('[data-snet]');if(!root)return;
var D=document,W=window;
var cvGL=root.querySelector('.snet-gl'),cvOV=root.querySelector('.snet-ov'),stage=root.querySelector('.snet-stage');
var BL=[].slice.call(root.querySelectorAll('[data-snet-b]'));
var elN=root.querySelector('[data-c=n]'),elL=root.querySelector('[data-c=l]'),elM=root.querySelector('[data-c=m]');
var elI=root.querySelector('[data-snet-i]'),elBar=root.querySelector('[data-snet-bar]'),elXY=root.querySelector('[data-snet-xy]');
var DBG=W.snetDebug={lock:null};
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches,LITE=!!W.DECK_LITE;
var MOB=W.innerWidth<768;

/* ---------- tokens ---------- */
function tok(n,f){var v=getComputedStyle(D.documentElement).getPropertyValue(n).trim();return v||f}
function hex(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c}).join('');var n=parseInt(h,16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
var C_BG=hex(tok('--bg-0','#070e16')),C_INK=hex(tok('--ink','#eaf1f7')),C_SIG=hex(tok('--signal-b','#4a90ec'));
function rgba(c,a){return'rgba('+Math.round(c[0]*255)+','+Math.round(c[1]*255)+','+Math.round(c[2]*255)+','+a.toFixed(3)+')'}
var FONT_SIG=tok('--sig','"Share Tech Mono",monospace');

/* ---------- utils ---------- */
function cl(x,a,b){return x<a?a:x>b?b:x}
function ss(a,b,x){var t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function lerp(a,b,t){return a+(b-a)*t}
function fr(x){return x-Math.floor(x)}
function h1(n){return fr(Math.sin(n*127.1+311.7)*43758.5453)}
function h2(a,b){return fr(Math.sin(a*127.1+b*269.5)*43758.5453)}
function rng(seed){var s=seed>>>0;return function(){s=(s+0x6D2B79F5)>>>0;var t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
var R=rng(20261113);

/* ---------- geography: hand-traced land outlines, [lon,lat,...] ---------- */
var EU_MAIN=[
-5.6,36.0,-6.3,36.5,-7.0,37.2,-7.4,37.2,-8.0,37.0,-8.9,37.0,-8.8,37.9,-9.2,38.4,-9.5,38.7,-9.3,39.4,-8.9,40.2,-8.7,41.2,-8.9,42.1,-9.3,42.9,-8.9,43.3,-8.0,43.7,-7.0,43.55,-5.8,43.6,-4.5,43.4,-3.8,43.45,-3.0,43.35,-1.8,43.4,
-1.5,43.6,-1.25,44.6,-1.2,45.6,-1.4,46.2,-2.1,46.8,-2.5,47.3,-3.5,47.7,-4.4,47.9,-4.75,48.35,-4.5,48.65,-3.5,48.8,-2.7,48.55,-1.9,48.65,-1.6,48.7,-1.6,49.65,-1.2,49.4,-0.2,49.3,0.2,49.5,1.1,49.9,1.6,50.4,1.6,50.95,2.5,51.1,
3.3,51.35,3.6,51.45,4.2,51.95,4.6,52.45,4.75,52.95,5.4,53.2,6.2,53.4,7.0,53.35,8.0,53.6,8.6,53.9,8.85,54.4,8.6,55.0,8.15,55.5,8.1,56.5,8.6,57.1,10.6,57.75,10.5,57.2,10.3,56.6,10.9,56.4,10.2,56.0,9.8,55.6,9.6,55.1,10.0,54.7,10.9,54.4,11.0,54.0,12.1,54.2,13.4,54.6,14.2,53.9,
15.5,54.2,16.9,54.6,18.5,54.8,18.7,54.4,19.6,54.45,20.6,54.95,21.2,55.3,21.0,56.1,21.0,56.8,21.6,57.4,22.6,57.75,23.5,57.0,24.1,57.0,24.3,57.8,23.6,58.4,23.4,59.0,24.7,59.45,26.0,59.6,28.0,59.5,29.5,59.9,
28.8,60.4,27.5,60.5,26.0,60.4,24.9,60.15,23.0,59.85,22.3,60.4,21.4,61.0,21.5,61.7,21.3,62.6,21.6,63.2,22.8,63.9,24.4,64.8,25.4,65.0,25.3,65.6,24.2,65.8,
22.2,65.6,21.0,64.6,20.3,63.8,18.9,63.2,17.7,62.5,17.2,61.6,17.2,60.7,18.5,60.2,19.0,59.8,18.3,59.3,17.0,58.7,16.7,57.9,16.5,57.0,16.0,56.2,14.8,56.15,14.2,55.4,12.9,55.4,12.6,56.1,12.9,56.6,12.0,57.4,11.9,57.7,11.2,58.4,11.1,59.0,
10.6,59.3,10.5,59.9,10.0,59.0,9.6,59.0,8.4,58.2,7.0,58.0,6.0,58.3,5.6,59.0,5.2,59.5,5.2,60.4,5.0,61.0,5.1,61.9,6.0,62.4,7.0,62.8,8.0,63.2,9.0,63.6,10.4,64.2,11.0,64.8,12.2,65.5,13.0,66.3,13.6,67.0,15.0,68.0,16.0,68.5,17.5,69.2,18.9,69.7,20.5,70.1,22.0,70.3,23.7,70.7,25.8,71.1,28.0,71.0,29.0,70.6,31.0,70.3,30.0,69.8,33.0,69.4,36.0,69.1,40.0,67.8,
41.5,66.5,41.5,58.0,42.0,50.0,40.0,47.2,39.3,47.1,38.0,46.8,37.4,46.9,36.0,46.6,35.0,46.2,35.3,45.9,36.6,45.4,35.4,45.0,34.0,44.5,33.5,44.5,33.4,45.2,32.5,45.4,33.7,46.15,32.6,46.6,31.5,46.6,30.8,46.5,30.2,45.8,29.7,45.2,28.7,44.3,28.6,43.4,27.9,43.2,27.5,42.5,28.0,41.9,29.0,41.2,
28.0,41.0,27.0,40.9,26.7,40.6,26.2,40.3,26.0,40.7,25.4,40.9,24.4,40.9,23.7,40.7,23.9,40.4,23.3,39.95,22.95,40.6,22.6,40.3,22.9,39.4,23.3,39.1,22.6,38.9,23.3,38.2,24.05,37.65,23.2,38.0,23.1,37.4,23.2,36.45,22.5,36.4,22.4,36.8,21.7,36.8,21.6,37.6,21.1,38.3,21.0,38.8,20.7,39.3,20.1,39.6,19.5,40.3,19.4,41.0,19.45,41.3,19.4,41.9,18.7,42.4,18.1,42.6,17.4,43.0,16.4,43.5,15.9,43.7,15.2,44.2,14.9,44.9,14.3,45.3,13.9,44.8,13.6,45.6,12.3,45.4,12.5,44.9,12.3,44.3,13.5,43.6,14.1,42.6,15.0,42.0,16.2,41.9,15.9,41.5,16.9,41.1,18.0,40.6,18.5,40.1,18.4,39.8,17.2,40.45,16.6,40.0,17.1,39.0,16.5,38.4,16.0,37.9,15.65,38.2,15.9,38.7,16.1,39.2,15.7,40.0,15.0,40.2,14.3,40.6,13.9,41.2,12.6,41.5,12.2,41.8,11.1,42.4,10.5,43.0,10.3,43.6,9.8,44.1,8.9,44.4,8.2,43.9,7.5,43.75,6.6,43.15,5.4,43.25,4.7,43.4,3.0,42.9,3.2,42.3,2.2,41.4,1.0,41.0,0.9,40.7,-0.3,39.5,0.2,38.8,-0.5,38.3,-0.75,37.6,-1.6,37.3,-2.1,36.75,-3.0,36.75,-4.4,36.7,-5.2,36.4,-5.35,36.15];
var GB=[-5.7,50.05,-5.2,49.96,-4.2,50.35,-3.5,50.6,-2.4,50.6,-1.3,50.75,0.2,50.75,1.0,51.0,1.4,51.35,0.7,51.5,1.0,51.8,1.7,52.5,1.6,52.9,0.5,53.0,0.1,53.5,-0.1,54.1,-0.8,54.55,-1.3,54.9,-1.6,55.6,-2.0,55.8,-2.6,56.05,-3.1,56.0,-2.6,56.28,-2.5,56.6,-2.1,57.1,-1.8,57.5,-2.5,57.7,-3.5,57.65,-4.2,57.5,-3.8,57.85,-3.1,58.45,-3.0,58.65,-4.0,58.6,-5.0,58.62,-5.3,58.2,-5.5,57.8,-5.7,57.3,-5.8,56.8,-6.2,56.7,-5.5,56.4,-5.6,55.8,-5.7,55.3,-4.9,55.6,-4.6,55.4,-5.1,55.0,-5.15,54.65,-4.4,54.8,-3.6,54.9,-3.4,54.5,-3.0,54.1,-3.0,53.5,-3.4,53.35,-4.0,53.3,-4.6,53.3,-4.75,52.8,-4.1,52.4,-4.7,52.1,-5.3,51.85,-5.0,51.6,-4.2,51.55,-3.2,51.45,-2.7,51.55,-3.3,51.2,-4.2,51.2,-4.55,51.0,-5.0,50.5];
var IE=[-6.1,53.35,-6.3,54.0,-5.5,54.3,-5.7,54.75,-6.1,55.2,-7.3,55.35,-8.3,55.2,-8.5,54.6,-8.6,54.3,-10.0,54.25,-9.9,53.6,-10.2,53.4,-9.0,53.2,-9.9,52.6,-10.4,52.1,-10.2,51.6,-9.6,51.5,-8.5,51.65,-7.6,51.95,-6.4,52.15,-6.1,52.8];
var ZEA=[12.6,56.05,12.6,55.65,12.2,55.3,12.0,55.0,11.2,55.2,11.1,55.7,11.8,55.95];
var FUN=[9.75,55.5,10.5,55.5,10.8,55.3,10.6,55.0,10.0,55.1];
var GOT=[18.1,57.0,18.7,57.3,18.9,57.9,18.4,57.95,18.1,57.4];
var SIC=[12.4,37.8,13.3,38.2,14.5,38.05,15.55,38.3,15.1,37.5,15.1,36.7,14.3,37.0,12.6,37.6];
var SAR=[9.2,41.25,9.6,40.9,9.7,40.1,9.6,39.2,9.1,39.2,8.6,38.9,8.4,39.1,8.4,39.9,8.3,40.55,8.2,40.95,8.8,41.0];
var COR=[9.4,43.0,9.55,42.6,9.5,42.0,9.2,41.4,8.8,41.6,8.6,41.9,8.6,42.4,9.0,42.7];
var CRE=[23.5,35.3,24.3,35.35,25.5,35.3,26.3,35.25,26.1,35.0,24.8,34.95,23.6,35.2];
var CYP=[32.3,34.9,33.0,34.6,34.0,35.0,34.6,35.7,33.5,35.35,32.9,35.4,32.3,35.1];
var MLL=[2.35,39.6,3.0,39.9,3.45,39.7,3.1,39.3,2.6,39.5];
/* context land (dimmer): Anatolia, North Africa */
var ANA=[29.1,41.2,31.0,41.1,33.0,41.9,35.1,42.0,36.5,41.3,38.0,40.95,40.0,41.0,41.5,41.5,42.5,41.5,42.5,37.0,36.2,36.6,34.6,36.8,33.5,36.2,32.5,36.1,31.0,36.8,30.5,36.3,29.6,36.2,28.3,36.7,27.4,37.0,27.2,37.9,26.4,38.3,26.8,38.8,26.2,39.4,26.1,39.9,26.4,40.15,27.5,40.4,28.9,40.4,29.9,40.7];
var NAF=[-10.0,29.0,-9.6,31.5,-8.5,33.3,-6.8,34.0,-6.0,35.5,-5.9,35.8,-5.3,35.9,-4.0,35.2,-2.9,35.3,-1.3,35.3,-0.6,35.7,1.2,36.5,3.0,36.8,5.1,36.7,7.8,36.9,9.8,37.3,10.3,36.8,11.0,37.05,10.5,36.3,11.1,35.2,10.7,34.7,10.0,33.9,11.2,33.2,13.2,32.9,15.2,32.3,15.5,31.2,17.0,31.0,18.5,30.3,20.0,30.9,20.1,32.1,21.5,32.8,23.0,32.6,25.0,31.6,28.0,31.1,29.9,31.2,32.3,31.3,34.2,31.3,34.2,29.0];
var POLY=[[EU_MAIN,1],[GB,1],[IE,1],[ZEA,1],[FUN,1],[GOT,1],[SIC,1],[SAR,1],[COR,1],[CRE,1],[CYP,1],[MLL,1],[ANA,2],[NAF,2]];

/* raster mask (0.05°) by scanline fill — fast land lookup */
var M_LON0=-12,M_LAT0=28,M_RES=0.05,MW=Math.round(56/M_RES),MH=Math.round(46/M_RES),MASK=new Uint8Array(MW*MH);
POLY.forEach(function(pv){var P=pv[0],val=pv[1],n=P.length/2;
 for(var r=0;r<MH;r++){var lat=M_LAT0+(r+.5)*M_RES,xs=[];
  for(var i=0,j=n-1;i<n;j=i++){var yi=P[i*2+1],yj=P[j*2+1];if((yi>lat)!==(yj>lat)){xs.push(P[i*2]+(lat-yi)/(yj-yi)*(P[j*2]-P[i*2]))}}
  xs.sort(function(a,b){return a-b});
  for(var k=0;k+1<xs.length;k+=2){var c0=Math.ceil((xs[k]-M_LON0)/M_RES-.5),c1=Math.floor((xs[k+1]-M_LON0)/M_RES-.5);for(var c=Math.max(0,c0);c<=Math.min(MW-1,c1);c++){if(!MASK[r*MW+c])MASK[r*MW+c]=val}}}});
function land(lon,lat){var c=Math.floor((lon-M_LON0)/M_RES),r=Math.floor((lat-M_LAT0)/M_RES);if(c<0||r<0||c>=MW||r>=MH)return 0;return MASK[r*MW+c]}

/* Lambert azimuthal equal-area, centred 10°E 52°N (the EU's own LAEA centre) */
var DEG=Math.PI/180,L0=10*DEG,P0=52*DEG,SP0=Math.sin(P0),CP0=Math.cos(P0),S=10,RG=14;
function fwd(lon,lat){var l=lon*DEG-L0,p=lat*DEG,cp=Math.cos(p),sp=Math.sin(p),cl_=Math.cos(l);var k=Math.sqrt(2/(1+SP0*sp+CP0*cp*cl_));return[k*cp*Math.sin(l),k*(CP0*sp-SP0*cp*cl_)]}
function inv(x,y){var rho=Math.hypot(x,y);if(rho<1e-9)return[10,52];var c=2*Math.asin(Math.min(1,rho/2)),sc=Math.sin(c),cc=Math.cos(c);return[(L0+Math.atan2(x*sc,rho*CP0*cc-y*SP0*sc))/DEG,Math.asin(cc*SP0+y*sc*CP0/rho)/DEG]}
function gy(X,Z){return-(X*X+Z*Z)/(2*RG)}
function world(lon,lat){var p=fwd(lon,lat),X=p[0]*S,Z=-p[1]*S;return[X,gy(X,Z),Z]}

/* value noise for density texture */
function vn(x,y){var ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);return lerp(lerp(h2(ix,iy),h2(ix+1,iy),fx),lerp(h2(ix,iy+1),h2(ix+1,iy+1),fx),fy)}

/* land point cloud: jittered grid in the equal-area plane */
var TARGET=MOB?26000:72000;
function buildLand(){
 var x0=-.47,x1=.47,y0=-.45,y1=.42,cs=.006,cnt=0,tot=0;
 for(var y=y0;y<y1;y+=cs)for(var x=x0;x<x1;x+=cs){tot++;var g=inv(x,y);if(land(g[0],g[1]))cnt++}
 var area=cnt*cs*cs,st=Math.sqrt(area/TARGET),out=[];
 for(y=y0;y<y1;y+=st)for(x=x0;x<x1;x+=st){
  var jx=x+(R()-.5)*st*.9,jy=y+(R()-.5)*st*.9,g2=inv(jx,jy),lo=g2[0],la=g2[1],v=land(lo,la);if(!v)continue;
  var dl=.32/Math.cos(la*DEG),coast=(!land(lo+dl,la)||!land(lo-dl,la)||!land(lo,la+.24)||!land(lo,la-.24))?1:0;
  var coast2=coast?1:((!land(lo+dl*2.2,la)||!land(lo-dl*2.2,la)||!land(lo,la+.52)||!land(lo,la-.52))?.5:0);
  var n=.55+.75*vn(lo*.55,la*.7)*vn(lo*.13+7,la*.17+3);
  var a=n*(1+coast2*1.1);
  if(v===1){a*=1-ss(31,41,lo)*.72;a*=1-ss(66,71,la)*.35}else a*=.34;
  var X=jx*S,Z=-jy*S;out.push(X,gy(X,Z)+(R()-.5)*.012,Z,a,R())}
 return new Float32Array(out)}

/* ---------- nodes ---------- */
var BASE=[[-9.14,38.72],[-8.61,41.15],[-3.70,40.42,1],[-5.98,37.39],[-0.38,39.47],[2.17,41.39],[-2.93,43.26],[-0.58,44.84],[1.44,43.60],[5.37,43.30],[4.84,45.76],[2.35,48.86,1],[-0.13,51.51],[-6.26,53.35],[-3.19,55.95],[4.35,50.85],[4.90,52.37],[6.13,49.61],[8.68,50.11],[9.99,53.55],[13.40,52.52,1],[11.58,48.14],[8.54,47.37],[9.19,45.46],[12.50,41.90,1],[14.27,40.85],[13.36,38.12],[12.57,55.68],[10.75,59.91],[10.40,63.43],[18.07,59.33],[24.94,60.17],[24.11,56.95],[25.28,54.69],[21.01,52.23,1],[18.65,54.35],[19.94,50.06],[14.42,50.08],[16.37,48.21],[19.04,47.50],[15.98,45.81],[26.10,44.43],[23.32,42.70],[23.73,37.98],[22.94,40.64]];
var FOCAL=18; /* the node the camera visits for the sovereignty beat */
var NODES=[];
BASE.forEach(function(b,i){var w=world(b[0],b[1]);NODES.push({i:i,lon:b[0],lat:b[1],x:w[0],y:w[1],z:w[2],dec:!!b[2],g:0,ang:R()*Math.PI/3})});
var NB=NODES.length,NG=MOB?28:96-NB;
/* light order: seeded shuffle */
var ord=NODES.map(function(n){return n.i});for(var i=ord.length-1;i>0;i--){var j=Math.floor(R()*(i+1)),t=ord[i];ord[i]=ord[j];ord[j]=t}
ord.forEach(function(id,k){NODES[id].pk=.02+k/(NB-1)*.18});
/* growth nodes: land sampled, spaced */
(function(){var tries=0;while(NODES.length<NB+NG&&tries<20000){tries++;var lo=-9.5+R()*40,la=36+R()*30;if(land(lo,la)!==1)continue;if(lo>30&&la<50)continue;var w=world(lo,la),ok=true;
 for(var k=0;k<NODES.length;k++){var n=NODES[k];if((n.x-w[0])*(n.x-w[0])+(n.z-w[2])*(n.z-w[2])<.085){ok=false;break}}if(!ok)continue;
 var gi=NODES.length-NB;NODES.push({i:NODES.length,lon:lo,lat:la,x:w[0],y:w[1],z:w[2],dec:false,g:1,ang:R()*Math.PI/3,pk:.79+gi/(NG-1)*.16})}})();
NG=NODES.length-NB;
NODES.forEach(function(n){n.id='NODE '+String(n.i+1).padStart(2,'0')});

/* ---------- links ---------- */
function d2(a,b){var dx=a.x-b.x,dz=a.z-b.z;return dx*dx+dz*dz}
var LINKS=[],LSET={};
function addLink(a,b,type,pa){var k=a<b?a+'-'+b:b+'-'+a;if(LSET[k]||a===b)return;LSET[k]=1;LINKS.push({a:a,b:b,type:type,pa:pa})}
(function(){
 /* MST over base nodes (Prim) + second-nearest extras */
 var inT=[true],best=[],par=[],E=[];for(var i=1;i<NB;i++){inT[i]=false;best[i]=d2(NODES[0],NODES[i]);par[i]=0}
 for(var s=1;s<NB;s++){var m=-1;for(i=1;i<NB;i++)if(!inT[i]&&(m<0||best[i]<best[m]))m=i;inT[m]=true;E.push([par[m],m]);for(i=1;i<NB;i++)if(!inT[i]){var dd=d2(NODES[m],NODES[i]);if(dd<best[i]){best[i]=dd;par[i]=m}}}
 for(i=0;i<NB;i++){var ds=[];for(var k=0;k<NB;k++)if(k!==i)ds.push([d2(NODES[i],NODES[k]),k]);ds.sort(function(a,b){return a[0]-b[0]});if(ds[1][0]<1.6)E.push([i,ds[1][1]])}
 var fib=[],rad=[];
 E.forEach(function(e){var dd=Math.sqrt(d2(NODES[e[0]],NODES[e[1]]));(dd<.5&&R()<.5?rad:fib).push(e)});
 fib.sort(function(a,b){return Math.hypot(NODES[a[0]].x+NODES[a[1]].x,NODES[a[0]].z+NODES[a[1]].z)-Math.hypot(NODES[b[0]].x+NODES[b[1]].x,NODES[b[0]].z+NODES[b[1]].z)});
 fib.forEach(function(e,r){addLink(e[0],e[1],0,.47+r/Math.max(1,fib.length-1)*.12)});
 var SAT=[[13,11],[31,20],[43,24],[29,20],[0,11],[41,34],[28,11],[26,2],[2,20],[24,34]];
 var late=rad.map(function(e){return[e[0],e[1],2]}).concat(SAT.map(function(e){return[e[0],e[1],1]}));
 for(i=late.length-1;i>0;i--){var j=Math.floor(R()*(i+1)),t=late[i];late[i]=late[j];late[j]=t}
 late.forEach(function(e,r){addLink(e[0],e[1],e[2],.645+r/Math.max(1,late.length-1)*.1)});
 /* growth links */
 var decs=NODES.filter(function(n){return n.dec});
 for(i=NB;i<NODES.length;i++){var n=NODES[i],ds2=[];for(k=0;k<i;k++)ds2.push([d2(n,NODES[k]),k]);ds2.sort(function(a,b){return a[0]-b[0]});
  var nl=(i%3===0)?2:1;for(var q=0;q<nl;q++){var dd2=Math.sqrt(ds2[q][0]);addLink(i,ds2[q][1],dd2<.42&&R()<.6?2:0,n.pk+.004)}
  if(i%7===0){var bd=decs.slice().sort(function(a,b){return d2(n,a)-d2(n,b)})[0];if(Math.sqrt(d2(n,bd))>1)addLink(i,bd.i,1,n.pk+.006)}}
})();
/* orient toward decision nodes (BFS hops) */
(function(){var adj=NODES.map(function(){return[]});LINKS.forEach(function(l){adj[l.a].push(l.b);adj[l.b].push(l.a)});
 var hop=NODES.map(function(){return 1e9}),Q=[];NODES.forEach(function(n){if(n.dec){hop[n.i]=0;Q.push(n.i)}});
 while(Q.length){var u=Q.shift();adj[u].forEach(function(v){if(hop[v]>hop[u]+1){hop[v]=hop[u]+1;Q.push(v)}})}
 LINKS.forEach(function(l){if(hop[l.b]>hop[l.a]||(hop[l.b]===hop[l.a]&&R()<.5)){var t=l.a;l.a=l.b;l.b=t}});
 NODES.forEach(function(n){n.hop=hop[n.i]})})();
/* link geometry (world polylines) */
LINKS.forEach(function(l,k){var A=NODES[l.a],B=NODES[l.b],len=Math.sqrt(d2(A,B)),ns=l.type===1?36:18,pts=new Float32Array(ns*3+3),sg=h1(k)<.5?-1:1;
 var px=-(B.z-A.z)/(len||1),pz=(B.x-A.x)/(len||1);
 for(var s=0;s<=ns;s++){var u=s/ns,x=lerp(A.x,B.x,u),z=lerp(A.z,B.z,u),y;
  if(l.type===0){var bend=Math.sin(Math.PI*u)*len*.07*sg;x+=px*bend;z+=pz*bend;y=gy(x,z)+.006+Math.sin(Math.PI*u)*len*.07}
  else if(l.type===2){y=gy(x,z)+.012+Math.sin(Math.PI*u)*len*.04}
  else{y=gy(x,z)+Math.sin(Math.PI*u)*(len*.42+.55)}
  pts[s*3]=x;pts[s*3+1]=y;pts[s*3+2]=z}
 l.pts=pts;l.ns=ns;l.len=len;l.h=h1(k*7.3+1)});
function onLink(l,u,o){var f=u*l.ns,i=Math.min(l.ns-1,Math.floor(f)),t=f-i,p=l.pts;o[0]=lerp(p[i*3],p[i*3+3],t);o[1]=lerp(p[i*3+1],p[i*3+4],t);o[2]=lerp(p[i*3+2],p[i*3+5],t);return o}

/* ---------- camera ---------- */
var KEYS=[ /* p, lon, lat, dist, pitch°, yaw° */
 [0.00,11,50.5,12.6,60,-6],[0.10,11,50.5,11.4,56,-3],[0.22,10,50.6,9.6,50,2],[0.33,8.9,50.2,7.0,40,9],[0.44,9.4,50.0,7.6,42,6],
 [0.56,10.5,49.5,9.4,47,-1],[0.70,11.5,50,10.6,52,-5],[0.84,12,50.5,11.6,56,-8],[1.00,12,51,12.4,60,-11]];
KEYS.forEach(function(k){var w=world(k[1],k[2]);k.push(w[0],w[1],w[2])});
function camAt(p){var i=0;while(i<KEYS.length-2&&p>KEYS[i+1][0])i++;var a=KEYS[i],b=KEYS[i+1],t=ss(a[0],b[0],p);
 return{tx:lerp(a[6],b[6],t),ty:lerp(a[7],b[7],t),tz:lerp(a[8],b[8],t),d:lerp(a[3],b[3],t),pi:lerp(a[4],b[4],t),ya:lerp(a[5],b[5],t),lon:lerp(a[1],b[1],t),lat:lerp(a[2],b[2],t)}}
function persp(f,a,n,fa,sx,sy){var t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,-sx,-sy,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]}
function look(e,c){var zx=e[0]-c[0],zy=e[1]-c[1],zz=e[2]-c[2],zl=Math.hypot(zx,zy,zz);zx/=zl;zy/=zl;zz/=zl;var xx=zz,xy=0,xz=-zx,xl=Math.hypot(xx,xz);xx/=xl;xz/=xl;var yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
 return[xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0,-(xx*e[0]+xy*e[1]+xz*e[2]),-(yx*e[0]+yy*e[1]+yz*e[2]),-(zx*e[0]+zy*e[1]+zz*e[2]),1]}
function mul(A,B){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=A[k*4+r]*B[c*4+k];o[c*4+r]=s}return o}
var VP=new Float32Array(16),PX=1,CW=1,CH=1,DPR=1,FOV=30*DEG;
function proj(x,y,z,o){var m=VP,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<.05){o[2]=-1;return o}o[0]=(cx/w*.5+.5)*CW;o[1]=(.5-cy/w*.5)*CH;o[2]=w;return o}

/* ---------- GL ---------- */
var gl=null,isGL2=false;
function glCtx(){try{gl=cvGL.getContext('webgl2',{antialias:false,alpha:false,premultipliedAlpha:false,powerPreference:'high-performance'});if(gl)isGL2=true;else gl=cvGL.getContext('webgl',{antialias:false,alpha:false})||cvGL.getContext('experimental-webgl')}catch(e){gl=null}}
if(!LITE)glCtx();
var LANDV=buildLand();

var VS_LAND=['precision highp float;attribute vec3 aP;attribute float aA;attribute float aR;',
'uniform mat4 uVP;uniform float uPx;uniform float uSz;uniform float uT;uniform float uGlow;uniform float uLand;uniform vec4 uN[96];uniform int uNN;uniform vec3 uInk;uniform vec3 uSig;uniform float uDpr;',
'varying vec4 vC;',
'void main(){vec4 c=uVP*vec4(aP,1.0);gl_Position=c;float w=max(c.w,.1);',
' float L=0.0;for(int i=0;i<96;i++){if(i>=uNN)break;vec4 n=uN[i];vec2 d=aP.xz-n.xy;L+=n.z*exp(-dot(d,d)*n.w);}',
' float tw=.78+.22*sin(uT*(.6+aR*1.7)+aR*40.0);',
' float fog=clamp(1.45-w/14.0,.3,1.0);',
' float a=aA*uLand*tw*fog*(1.0+uGlow*.85)+min(L,1.4)*.5*min(aA,.85);',
' vec3 col=mix(uInk,uSig,clamp(L*.9+uGlow*.4,0.0,.9));',
' float sz=uSz*uPx/w*(.8+aR*.5)*(1.0+min(L,1.0)*.3);float mx=1.9*uDpr;vC=vec4(col,a*clamp(sz/mx,.6,1.0)*clamp(mx/sz,.8,1.0)*clamp(8.0/w,1.0,1.45));gl_PointSize=clamp(sz,1.0,mx);}'].join('\n');
var FS_LAND='precision mediump float;varying vec4 vC;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);if(d>.25)discard;gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(.25,.05,d));}';
var VS_SPR=['precision highp float;attribute vec3 aP;attribute float aS;attribute vec4 aC;uniform mat4 uVP;uniform float uDpr;uniform float uRef;varying vec4 vC;varying float vS;',
'void main(){vec4 c=uVP*vec4(aP,1.0);gl_Position=c;float k=clamp(uRef/max(c.w,.1),.55,1.8);gl_PointSize=aS*uDpr*k;vC=aC;vS=aS;}'].join('\n');
var FS_SPR=['precision mediump float;varying vec4 vC;varying float vS;',
'void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0)discard;float g=exp(-d*d*4.5)*(1.0-d);float c=smoothstep(.34,.08,d)*step(vS,14.0);',
'gl_FragColor=vec4(mix(vC.rgb,vec3(1.0),c*.55),vC.a*(g*.9+c));}'].join('\n');
function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
function prog(v,f){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p}
var PL,PS,UL={},US={},bLand,bSpr,SPR=new Float32Array(8*6000),NSPR=0,UN=new Float32Array(96*4);
function glBuild(){if(gl){try{
 PL=prog(VS_LAND,FS_LAND);PS=prog(VS_SPR,FS_SPR);
 ['uVP','uPx','uSz','uT','uGlow','uLand','uN','uNN','uInk','uSig','uDpr'].forEach(function(n){UL[n]=gl.getUniformLocation(PL,n)});
 ['uVP','uDpr','uRef'].forEach(function(n){US[n]=gl.getUniformLocation(PS,n)});
 bLand=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bLand);gl.bufferData(gl.ARRAY_BUFFER,LANDV,gl.STATIC_DRAW);
 bSpr=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bSpr);gl.bufferData(gl.ARRAY_BUFFER,SPR.byteLength,gl.DYNAMIC_DRAW);
}catch(e){if(W.console)console.warn('[snet] WebGL init failed',e);gl=null}}}
glBuild();
var ctx=cvOV.getContext('2d');

/* ---------- mode ---------- */
var STATIC=RM||(!gl&&!LITE);
root.classList.add(STATIC?'is-static':'is-pin');

var KO=[],CT=root.querySelector('.snet-ct'),HU=root.querySelector('.snet-hud');
function resize(){MOB=W.innerWidth<768;DPR=Math.min(2,W.devicePixelRatio||1);CW=stage.clientWidth||W.innerWidth;CH=stage.clientHeight||W.innerHeight;
 [cvGL,cvOV].forEach(function(c){c.width=Math.round(CW*DPR);c.height=Math.round(CH*DPR)});
 if(gl)gl.viewport(0,0,cvGL.width,cvGL.height);var sb=stage.getBoundingClientRect();KO=[CT,HU].filter(Boolean).map(function(e){var r=e.getBoundingClientRect();return[r.left-sb.left-10,r.top-sb.top-10,r.right-sb.left+10,r.bottom-sb.top+10]})}

/* ---------- state ---------- */
var P=STATIC?1:0,T=0,last=0,raf=0,running=false,msgShown=0,msgIdle=0,nShown=0,lShown=0,activeB=-1,o3=[0,0,0],o3b=[0,0,0],tmp=[0,0,0],linkPick={};
var P0=parseFloat(root.getAttribute('data-snet-from'))||0;
function target(){var r=root.getBoundingClientRect(),h=W.innerHeight;return P0+(1-P0)*cl(-r.top/Math.max(1,r.height-h),0,1)}

function pushSpr(x,y,z,s,c,a){if(NSPR>=6000||a<.004)return;var o=NSPR*8;SPR[o]=x;SPR[o+1]=y;SPR[o+2]=z;SPR[o+3]=s;SPR[o+4]=c[0];SPR[o+5]=c[1];SPR[o+6]=c[2];SPR[o+7]=a;NSPR++}
var WHITE=[1,1,1];

function frame(now){
 raf=0;if(!running)return;
 var dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
 if(!STATIC){var tp=DBG.lock!=null?DBG.lock:target();P+=(tp-P)*(1-Math.exp(-dt*5.5));if(Math.abs(tp-P)<1e-5)P=tp;T+=dt}
 render(dt);
 if(!STATIC)raf=requestAnimationFrame(frame)}

function render(dt){
 var cam=camAt(P),ya=(cam.ya+(STATIC?0:Math.sin(T*.07)*1.6))*DEG,pi=(cam.pi+(STATIC?0:Math.sin(T*.05+1)*.9))*DEG,cd=cam.d*cl(Math.pow(1.55/(CW/CH),.52),1,2.2);
 var eye=[cam.tx+cd*Math.cos(pi)*Math.sin(ya),cam.ty+cd*Math.sin(pi),cam.tz+cd*Math.cos(pi)*Math.cos(ya)];
 var asp=CW/CH,sx=MOB?0:.2,sy=MOB?.07:.04;
 var Pm=persp(FOV,asp,.1,80,sx,sy);VP=mul(Pm,look(eye,[cam.tx,cam.ty,cam.tz]));PX=cvGL.height*Pm[5]/2;
 var REF=cd;

 /* beat envelopes */
 var bSov=ss(.215,.27,P)*(1-ss(.47,.56,P)*.85),bFlow=ss(.5,.56,P),bLate=ss(.64,.7,P),bGrow=ss(.78,.98,P),bGlow=ss(.8,1,P);
 var nLit=0;
 /* node light uniforms + sprites */
 NSPR=0;var nn=0;
 for(var i=0;i<NODES.length;i++){var n=NODES[i],lit=ss(n.pk,n.pk+.012,P);n.lit=lit;n.pulse=0;if(lit>.5)nLit++;
  if(nn<96&&lit>0){var o=nn*4;UN[o]=n.x;UN[o+1]=n.z;UN[o+2]=lit*(n.g?.45:.75)*(1+bGlow*.5);UN[o+3]=n.g?60:34;nn++}}

 /* sovereignty packets */
 if(bSov>.01&&!STATIC){
  for(i=0;i<NB;i++){var N=NODES[i];if(N.lit<.5)continue;var M=i===FOCAL?14:(Math.sqrt(d2(N,NODES[FOCAL]))<1.4?8:4),Rr=N.dec?.2:.16;
   for(var m=0;m<M;m++){var rate=.32+h2(i,m)*.12,cyc=T*rate+h2(m,i),k=Math.floor(cyc),ph=cyc-k,blk=h2(i*13+m,k)<.42,ang=h2(i+m*7,k*3+1)*Math.PI*2,dir=[Math.cos(ang),Math.sin(ang)];
    var maxd=Rr*2.5,dd=ph*maxd,a=1,hit=Rr/maxd;
    if(blk){if(ph>hit){dd=Rr*.98;a=1-ss(hit,hit+.22,ph);var fl=1-ss(hit,hit+.14,ph);if(fl>N.pulse){N.pulse=fl;N.hitA=ang}}}
    else a=1-ss(.62,1,ph);
    a*=ss(0,.06,ph)*bSov;
    var px=N.x+dir[0]*dd,pz=N.z+dir[1]*dd,py=gy(px,pz)+.01;
    pushSpr(px,py,pz,9,C_SIG,a);pushSpr(px,py,pz,3.2,WHITE,a*.9);
    for(var tr=1;tr<5;tr++){var td=Math.max(0,dd-tr*.014);pushSpr(N.x+dir[0]*td,py,N.z+dir[1]*td,6-tr,C_SIG,a*.55/tr)}
    if(blk&&ph>hit)pushSpr(px,py,pz,22,C_SIG,(1-ss(hit,hit+.1,ph))*.5*bSov)}}}

 /* link packets */
 var nLinks=0;
 for(i=0;i<LINKS.length;i++){var L=LINKS[i],f=ss(L.pa,L.pa+(L.type===1?.06:.04),P);L.f=f;if(f>.5)nLinks++;
  /* the travelling front of a growing arc */
  if(f>.005&&f<.995){var fe=ss(0,.04,f)*(1-ss(.96,1,f));onLink(L,f,o3);pushSpr(o3[0],o3[1]+.004,o3[2],L.type===1?18:15,C_SIG,.85*fe);pushSpr(o3[0],o3[1]+.004,o3[2],4.2,WHITE,.95*fe)}
  if(f<.02)continue;var fl2=L.pa<.6?bFlow:(L.pa<.76?bLate:1);if(fl2<.01)continue;
  var cnt=(L.type===0?2:1)+(P>.82?1:0)+(L.type===0&&P>.9?1:0),spd=L.type===1?.75:.55,per=L.len/spd+.6;
  for(var c=0;c<cnt;c++){var u=STATIC?fr(L.h+c/cnt):fr(T/per+L.h+c/cnt);if(u>f)continue;var ea=ss(0,.06,u)*(1-ss(.94,1,u))*fl2;
   onLink(L,u,o3);pushSpr(o3[0],o3[1]+.004,o3[2],L.type===1?9:8,C_SIG,ea);pushSpr(o3[0],o3[1]+.004,o3[2],3,WHITE,ea*.85);
   for(tr=1;tr<4;tr++){var uu=u-tr*(.022/Math.max(.3,L.len));if(uu<0)break;onLink(L,uu,o3b);pushSpr(o3b[0],o3b[1]+.004,o3b[2],6-tr,C_SIG,ea*.5/tr)}}}

 /* node sprites */
 for(i=0;i<NODES.length;i++){n=NODES[i];if(n.lit<.01)continue;var burst=(1-ss(n.pk,n.pk+.035,P))*n.lit,dec=n.dec?ss(.48,.54,P):0;
  var beat=STATIC?0:.5+.5*Math.sin(T*2.2+i);
  var hs=(n.g?16:26)+dec*(22+beat*8)+burst*46+n.pulse*18;
  pushSpr(n.x,n.y+.01,n.z,hs,C_SIG,n.lit*(.42+dec*.25+burst*.5+n.pulse*.35));
  pushSpr(n.x,n.y+.01,n.z,(n.g?4.5:6.5)+dec*3.5,C_INK,n.lit*(.95));}

 /* ---- GL draw ---- */
 if(gl){
  gl.clearColor(C_BG[0],C_BG[1],C_BG[2],1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  gl.useProgram(PL);gl.bindBuffer(gl.ARRAY_BUFFER,bLand);
  var aP=gl.getAttribLocation(PL,'aP'),aA=gl.getAttribLocation(PL,'aA'),aR=gl.getAttribLocation(PL,'aR');
  gl.enableVertexAttribArray(aP);gl.vertexAttribPointer(aP,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(aA);gl.vertexAttribPointer(aA,1,gl.FLOAT,false,20,12);gl.enableVertexAttribArray(aR);gl.vertexAttribPointer(aR,1,gl.FLOAT,false,20,16);
  gl.uniformMatrix4fv(UL.uVP,false,VP);gl.uniform1f(UL.uPx,PX);gl.uniform1f(UL.uSz,MOB?.018:.0125);gl.uniform1f(UL.uT,T);gl.uniform1f(UL.uGlow,bGlow);gl.uniform1f(UL.uLand,MOB?.72:.44);
  gl.uniform4fv(UL.uN,UN);gl.uniform1i(UL.uNN,nn);gl.uniform3fv(UL.uInk,C_INK);gl.uniform1f(UL.uDpr,DPR);gl.uniform3fv(UL.uSig,C_SIG);
  gl.drawArrays(gl.POINTS,0,LANDV.length/5);
  gl.disableVertexAttribArray(aA);gl.disableVertexAttribArray(aR);
  if(NSPR){gl.useProgram(PS);gl.bindBuffer(gl.ARRAY_BUFFER,bSpr);gl.bufferSubData(gl.ARRAY_BUFFER,0,SPR.subarray(0,NSPR*8));
   var sP=gl.getAttribLocation(PS,'aP'),sS=gl.getAttribLocation(PS,'aS'),sC=gl.getAttribLocation(PS,'aC');
   gl.enableVertexAttribArray(sP);gl.vertexAttribPointer(sP,3,gl.FLOAT,false,32,0);gl.enableVertexAttribArray(sS);gl.vertexAttribPointer(sS,1,gl.FLOAT,false,32,12);gl.enableVertexAttribArray(sC);gl.vertexAttribPointer(sC,4,gl.FLOAT,false,32,16);
   gl.uniformMatrix4fv(US.uVP,false,VP);gl.uniform1f(US.uDpr,DPR);gl.uniform1f(US.uRef,REF);
   gl.drawArrays(gl.POINTS,0,NSPR);gl.disableVertexAttribArray(sS);gl.disableVertexAttribArray(sC)}
 }

 /* ---- overlay ---- */
 var g=ctx;g.setTransform(DPR,0,0,DPR,0,0);g.clearRect(0,0,CW,CH);
 if(!gl)drawLand2D(g,bGlow);
 g.globalCompositeOperation='lighter';
 /* perimeter rings */
 var ringA=(1-ss(.5,.62,P)*.6)*(1-bGrow*.25);
 for(i=0;i<NODES.length;i++){n=NODES[i];if(n.lit<.01)continue;var rr=(n.g?.1:(n.dec?.2:.16))*ss(n.pk,n.pk+.03,P),ok=true,pts=[];
  for(var v=0;v<6;v++){var an=n.ang+v*Math.PI/3,x=n.x+Math.cos(an)*rr,z=n.z+Math.sin(an)*rr;proj(x,gy(x,z)+.008,z,tmp);if(tmp[2]<0){ok=false;break}pts.push(tmp[0],tmp[1])}
  if(!ok)continue;var pa=n.lit*ringA*(n.g?.55:1);
  g.beginPath();for(v=0;v<6;v++)g[v?'lineTo':'moveTo'](pts[v*2],pts[v*2+1]);g.closePath();
  g.fillStyle=rgba(C_SIG,.035*pa+n.pulse*.05);g.fill();
  g.strokeStyle=rgba(C_SIG,(.32+n.pulse*.55)*pa);g.lineWidth=1+n.pulse*.8;g.stroke();
  if(n.pulse>.01){var ea2=Math.round(((n.hitA-n.ang)/(Math.PI/3))%6+6)%6,v0=ea2,v1=(ea2+1)%6;
   /* highlight the blocking edge */
   var hx0=pts[v0*2],hy0=pts[v0*2+1],hx1=pts[v1*2],hy1=pts[v1*2+1];g.beginPath();g.moveTo(hx0,hy0);g.lineTo(hx1,hy1);g.strokeStyle=rgba(C_INK,.75*n.pulse*pa);g.lineWidth=1.6;g.stroke();
   var gr=1+(1-n.pulse)*.35;g.beginPath();for(v=0;v<6;v++){var an2=n.ang+v*Math.PI/3,x2=n.x+Math.cos(an2)*rr*gr,z2=n.z+Math.sin(an2)*rr*gr;proj(x2,gy(x2,z2)+.008,z2,tmp);g[v?'lineTo':'moveTo'](tmp[0],tmp[1])}g.closePath();g.strokeStyle=rgba(C_SIG,.4*n.pulse*pa);g.lineWidth=1;g.stroke()}
  if(n.dec&&P>.47){var dr=ss(.48,.55,P);g.beginPath();for(v=0;v<6;v++){var an3=n.ang+v*Math.PI/3,x3=n.x+Math.cos(an3)*rr*1.45,z3=n.z+Math.sin(an3)*rr*1.45;proj(x3,gy(x3,z3)+.008,z3,tmp);g[v?'lineTo':'moveTo'](tmp[0],tmp[1])}g.closePath();g.strokeStyle=rgba(C_SIG,.28*dr);g.setLineDash([2,4]);g.stroke();g.setLineDash([])}}
 /* links */
 for(i=0;i<LINKS.length;i++){L=LINKS[i];if(L.f<.005)continue;var upto=Math.max(1,Math.ceil(L.f*L.ns)),la=(L.type===1?.42:.55)*(L.pa>.77?.75:1);
  g.beginPath();var started=false;for(var s=0;s<=upto;s++){var q=s/L.ns;if(q>L.f){onLink(L,L.f,o3)}else{o3[0]=L.pts[s*3];o3[1]=L.pts[s*3+1];o3[2]=L.pts[s*3+2]}proj(o3[0],o3[1],o3[2],tmp);if(tmp[2]<0){started=false;continue}if(!started){g.moveTo(tmp[0],tmp[1]);started=true}else g.lineTo(tmp[0],tmp[1]);if(q>L.f)break}
  if(L.type===2)g.setLineDash([3,4]);
  g.strokeStyle=rgba(C_SIG,la);g.lineWidth=L.type===1?.9:1;g.stroke();
  if(L.type!==2){g.strokeStyle=rgba(C_SIG,.07);g.lineWidth=4;g.stroke()}
  g.setLineDash([]);
  if(L.f<.995){var t0=Math.max(0,L.f-.22);g.beginPath();var st2=false;for(var q3=0;q3<=10;q3++){onLink(L,t0+(L.f-t0)*q3/10,o3);proj(o3[0],o3[1],o3[2],tmp);if(tmp[2]<0){st2=false;continue}st2?g.lineTo(tmp[0],tmp[1]):g.moveTo(tmp[0],tmp[1]);st2=true}
   g.strokeStyle=rgba(C_SIG,.22);g.lineWidth=5;g.stroke();g.strokeStyle=rgba(C_INK,.75);g.lineWidth=1.3;g.stroke()}
  if(L.type===1&&L.f>.5){onLink(L,.5,o3);proj(o3[0],o3[1],o3[2],tmp);if(tmp[2]>0){g.fillStyle=rgba(C_INK,.7*ss(.5,1,L.f));g.save();g.translate(tmp[0],tmp[1]);g.rotate(Math.PI/4);g.fillRect(-2.2,-2.2,4.4,4.4);g.restore()}}}
 g.globalCompositeOperation='source-over';

 /* labels */
 g.font='400 '+(MOB?9.5:10.5)+'px '+FONT_SIG;g.textBaseline='alphabetic';
 var LB=[];
 for(i=0;i<NODES.length;i++){n=NODES[i];if(n.lit<.01)continue;var age=P-n.pk,la2=0,txt=n.id,tag='';
  if(!n.g&&age>=0&&age<.05)la2=1-ss(.028,.05,age);
  if(n.g&&age>=0&&age<.025&&(i%3===0))la2=1-ss(.012,.025,age);
  if(i===FOCAL){var fa=ss(.25,.29,P)*(1-ss(.45,.49,P));if(fa>la2){la2=fa;tag='PERIMETER'}}
  if(n.dec){var da=ss(.49,.54,P);if(da>la2){la2=da;tag='DECISION'}}
  if(STATIC&&n.dec){la2=1;tag='DECISION'}
  if(la2>.01)LB.push([n.x,n.y,n.z,txt,tag,la2,(i%3),tag==='DECISION'?1:(tag?2:0)])}
 if(bLate>.01&&P<.86){var want={0:'FIBER',1:'SATELLITE',2:'RADIO'};for(var ty=0;ty<3;ty++){var pk=linkPick[ty];
   if(pk==null||!visLink(LINKS[pk])){pk=null;for(i=0;i<LINKS.length;i++){L=LINKS[i];if(L.type===ty&&L.f>.95&&L.pa<.77&&visLink(L)&&L.len>(ty===2?.25:.6)){pk=i;break}}linkPick[ty]=pk}
   if(pk!=null){L=LINKS[pk];onLink(L,.5,o3);LB.push([o3[0],o3[1],o3[2],'LINK',want[ty],bLate*(1-ss(.8,.86,P)),ty===1?2:1,3])}}}
 LB.sort(function(a,b){return(b[7]||0)-(a[7]||0)});var BOX=KO.slice();
 for(i=0;i<LB.length;i++){var b=LB[i];proj(b[0],b[1],b[2],tmp);if(tmp[2]<0)continue;var X=tmp[0],Y=tmp[1],hgt=(MOB?26:34)+b[6]*16,al=b[5];
  Y=Math.round(Y);if(X<8||Y<CH*.12||Y>CH-8)continue;if(MOB?(Y>CH*.58):(X<CW*.44&&Y>CH*.5))continue;
  var isL=b[7]===3,dir=X>CW*.62?-1:1,rr=isL?4.5:(MOB?6:8),xa=X+dir*(rr+3),xb=xa+dir*(MOB?9:14),t1=b[3],t2=b[4]?' · '+b[4]:'',w1=mw(g,t1,1.4),w2=t2?mw(g,t2,1.4):0,
   bx0=dir>0?xb:xb-w1-w2-12,bx1=bx0+w1+w2+12,by0=Y-9,by1=Y+7,clash=false;if(bx0<6||bx1>CW-6)continue;
  for(var q2=0;q2<BOX.length;q2++){var B2=BOX[q2];if(bx0<B2[2]&&bx1>B2[0]&&by0<B2[3]&&by1>B2[1]){clash=true;break}}if(clash)continue;BOX.push([bx0-3,by0-4,bx1+3,by1+4]);
  if(isL)hexMk(g,X,Y,4.5,rgba(C_SIG,.95*al));
  g.strokeStyle=rgba(C_INK,.48*al);g.lineWidth=1;g.beginPath();g.moveTo(xa,Y+.5);g.lineTo(xb,Y+.5);g.stroke();
  brk(g,bx0+.5,by0+.5,bx1-.5,by1-.5,rgba(b[4]?C_SIG:C_INK,(b[4]?.85:.42)*al));
  g.fillStyle=rgba(C_INK,.92*al);spaced(g,t1,bx0+6,Y+3.5,1.4);
  if(t2){g.fillStyle=rgba(C_SIG,al);spaced(g,t2,bx0+6+w1,Y+3.5,1.4)}}

 /* counters + panel + HUD */
 var msgT=Math.round(1.284e9*Math.pow(ss(.46,1,P),2.1)+ss(.02,.46,P)*48210);
 if(!STATIC)msgIdle+=dt*(nLinks*nLinks*.9+nLit*3)*(P>.03?1:0);
 var mt=msgT+msgIdle;msgShown=STATIC?mt:msgShown+(mt-msgShown)*(1-Math.exp(-dt*7));
 nShown=STATIC?nLit:nShown+(nLit-nShown)*(1-Math.exp(-dt*10));lShown=STATIC?nLinks:lShown+(nLinks-lShown)*(1-Math.exp(-dt*10));
 if(elN)elN.textContent=String(Math.round(nShown)).padStart(2,'0');
 if(elL)elL.textContent=String(Math.round(lShown)).padStart(2,'0');
 if(elM)elM.textContent=Math.floor(msgShown).toLocaleString('en-US');
 var bi=P<.235?0:P<.455?1:P<.635?2:3;
 if(!STATIC&&bi!==activeB){activeB=bi;BL.forEach(function(e,k){e.classList.toggle('on',k===bi)})}
 if(elI)elI.textContent='0'+(bi+1);if(elBar)elBar.style.transform='scaleX('+P.toFixed(4)+')';
 if(elXY)elXY.textContent=Math.abs(cam.lat).toFixed(2)+'°N · '+String(Math.abs(cam.lon).toFixed(2)).padStart(5,'0')+'°E'}

function hexMk(g,x,y,r,col){g.beginPath();for(var i=0;i<6;i++){var an=i*Math.PI/3+Math.PI/6;g[i?'lineTo':'moveTo'](x+Math.cos(an)*r,y+Math.sin(an)*r)}g.closePath();g.strokeStyle=col;g.lineWidth=1.2;g.stroke()}
function brk(g,x0,y0,x1,y1,col){var k=4;g.strokeStyle=col;g.lineWidth=1;g.beginPath();
 g.moveTo(x0,y0+k);g.lineTo(x0,y0);g.lineTo(x0+k,y0);g.moveTo(x1-k,y0);g.lineTo(x1,y0);g.lineTo(x1,y0+k);
 g.moveTo(x1,y1-k);g.lineTo(x1,y1);g.lineTo(x1-k,y1);g.moveTo(x0+k,y1);g.lineTo(x0,y1);g.lineTo(x0,y1-k);g.stroke()}
function visLink(L){if(!L)return false;onLink(L,.5,o3);proj(o3[0],o3[1],o3[2],tmp);return tmp[2]>0&&tmp[0]>CW*(MOB?.12:.4)&&tmp[0]<CW*.86&&tmp[1]>CH*.2&&tmp[1]<CH*(MOB?.55:.68)}
function mw(g,s,sp){return g.measureText(s).width+s.length*sp}
function spaced(g,s,x,y,sp){for(var i=0;i<s.length;i++){g.fillText(s[i],x,y);x+=g.measureText(s[i]).width+sp}}
function drawLand2D(g,glow){var n=LANDV.length/5;for(var i=0;i<n;i++){var o=i*5;proj(LANDV[o],LANDV[o+1],LANDV[o+2],tmp);if(tmp[2]<0)continue;var a=Math.min(1,LANDV[o+3]*(.38+glow*.3));g.fillStyle=rgba(C_INK,a);g.fillRect(tmp[0],tmp[1],1.2,1.2)}}

/* ---------- lifecycle ---------- */
resize();
function start(){if(running)return;if(LITE&&!gl){glCtx();glBuild();if(gl)gl.viewport(0,0,cvGL.width,cvGL.height)}running=true;last=0;if(!raf)raf=requestAnimationFrame(frame)}
function stop(){running=false;if(raf){cancelAnimationFrame(raf);raf=0}if(LITE&&gl&&!STATIC)release()}
/* LITE: hand the context back; a fresh canvas takes the old one's place and start() builds on it */
function release(){var x=gl.getExtension('WEBGL_lose_context'),old=cvGL,nc=old.cloneNode(false);nc.width=old.width;nc.height=old.height;old.parentNode.replaceChild(nc,old);cvGL=nc;gl=null;if(x)x.loseContext();old.width=old.height=1}
if(STATIC){
 /* one still frame at the end state */
 var drawStill=function(){running=true;last=0;T=12;render(.016);running=false};
 if(D.fonts&&D.fonts.ready)D.fonts.ready.then(drawStill);drawStill();
 W.addEventListener('resize',function(){resize();drawStill()});
 return}
BL.forEach(function(e,k){e.classList.toggle('on',k===0)});activeB=0;setTimeout(function(){root.classList.add('ready')},60);
var vis=false;
if('IntersectionObserver' in W){new IntersectionObserver(function(es){vis=es[0].isIntersecting;vis&&!D.hidden?start():stop()},{rootMargin:'100px 0px'}).observe(root)}else{vis=true;start()}
D.addEventListener('visibilitychange',function(){D.hidden?stop():(vis&&start())});
var rt=0;W.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){resize();if(!running&&vis)start()},80)});
DBG.nodes=NODES.length;DBG.links=LINKS.length;DBG.land=LANDV.length/5;DBG.gl2=isGL2;DBG.getP=function(){return P};DBG.step=function(p,t){P=p;if(t!=null)T=t;render(.016)};
})();
