/* Stormbringer teaser — web deck · ENGINE
   Builds the scenes from window.DECK (content.js), then runs one rAF loop that:
   - computes each scene's scroll progress p (0→1 over its pinned length) and writes it to --p,
   - fires the scene's choreography (line reveals at thresholds, scrubbed media, counters),
   - drives the chrome (progress hairline, pager, scene counter, the WORK · DOMAIN read-out).
   The house WebGL scenes (vendor/) mount on the DOM built here and read the same scroll themselves:
   map = anim-network.js · lwm, coding, base = anim-scenes.js (lwm, edge, ownai) · close = anim-eye.js.
   Keyboard / presenter clicker: ↓ → PageDown Space go to the next «build stop», ↑ ← PageUp go back,
   Home/End jump to the ends. Stops are the moments where a slide build is complete.
   ?pdf  = capture mode for tools/build-pdf.mjs: no chrome, no transitions, scene 6 laid out as a composed set.
   LITE (phones and touch screens: width ≤ 820 px or a coarse pointer) — mobile-safe, 11-Dec, after the partners teaser crashed an iPhone on
   scenes 4–5: every .jpg/.mp4 under media/ and print/assets/ is taken from the light set m/<same path> (images ≤ 1200 px, 720p video
   under 2 MB, built from the originals); a video gets its src only while its scene is on screen and gives it back (src removed) when it
   leaves; the house WebGL scenes read window.DECK_LITE and release their context off screen, so at most one is alive. Desktop: unchanged. */
(function(){
'use strict';
var D=document,W=window,K=W.DECK;if(!K)return;
/* two teasers from one source: the entry page sets window.DECK_VARIANT ('investors' | 'partners', default 'partners');
   scenes marked only:'investors' are dropped from every other variant (content.js → meta.variants) */
var VAR=(K.meta.variants&&K.meta.variants[W.DECK_VARIANT])?W.DECK_VARIANT:'partners',VL=(K.meta.variants&&K.meta.variants[VAR]||{}).label||'';
K.scenes=K.scenes.filter(function(s){return!s.only||s.only===VAR});D.documentElement.setAttribute('data-variant',VAR);
var PDF=/[?&]pdf\b/.test(location.search);
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var MOB=function(){return W.innerWidth<768};
var LITE=W.DECK_LITE=!PDF&&(W.innerWidth<=820||matchMedia('(pointer: coarse)').matches);
if(LITE)D.documentElement.classList.add('lite');
if(RM)D.documentElement.classList.add('rm');
if(PDF)D.documentElement.classList.add('pdf');
D.documentElement.lang=K.meta.lang||'en';

/* ---------- helpers ---------- */
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function cl(x,a,b){return x<a?a:x>b?b:x}
function ss(a,b,x){var t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function lines(arr,cls){return (Array.isArray(arr)?arr:[arr]).map(function(l,i){return'<span class="ln'+(cls?' '+cls:'')+'" style="--i:'+i+'"><span>'+esc(l)+'</span></span>'}).join('')}
function pad(n,k){n=String(Math.floor(n));while(n.length<k)n='0'+n;return n}
function on(el,v){if(el&&el.classList.contains('on')!==!!v)el.classList.toggle('on',!!v)}
var L=K.meta.labels||{};
/* a moving application screen: a muted, looping video (poster first); in ?pdf the poster as a still */
function mov(s,cls,once){if(PDF||!s.video)return'<img'+(cls?' class="'+cls+'"':'')+' src="'+esc(s.video?(s.pdfPoster||s.still||s.poster):s.shot)+'" alt="'+esc(s.shotAlt||'')+'" decoding="async">';
 return'<video'+(cls?' class="'+cls+'"':'')+(LITE?' data-src="':' src="')+esc(s.video)+'" poster="'+esc(s.poster)+'" muted'+(once?'':' loop')+' playsinline preload="'+(LITE?'none':'auto')+'" aria-label="'+esc(s.shotAlt||'')+'"></video>'}
/* LITE: the light media set lives at m/<same path> */
function lite(h){return LITE?h.replace(/\b(src|data-src|poster|data-eos-poster)="((?:media|print\/assets)\/[^"]+?\.(?:jpe?g|mp4))"/g,'$1="m/$2"')
 .replace(/<img([^>]*?) src="(m\/[^"]+)"/g,'<img$1 data-src="$2"'):h} /* LITE images wait in data-src: only the scene on screen and its neighbours hold them (warm) */

/* ---------- templates ---------- */
var T={
 /* 01 · the cover: the Storm Network map of Europe (anim-network.js mounts on [data-snet]); the network builds as you scroll */
 map:function(s){return''+
  '<div class="snet-pin stage"><div class="snet-stage" aria-hidden="true"><canvas class="snet-gl"></canvas><canvas class="snet-ov"></canvas><div class="snet-veil"></div>'+
   '<div class="snet-hud"><span class="snet-hud-k"></span><span class="snet-hud-i"><b data-snet-i>01</b> / 04</span><span class="snet-hud-bar"><i data-snet-bar></i></span><span class="snet-hud-c" data-snet-xy></span></div>'+
   '<div class="snet-ct"><div class="snet-ct-r"><b data-c="n">0</b></div><div class="snet-ct-r"><b data-c="l">0</b></div><div class="snet-ct-big"><b data-c="m">0</b></div></div></div>'+
  '<div class="snet-panel" aria-hidden="true"><div class="snet-b" data-snet-b></div><div class="snet-b" data-snet-b></div><div class="snet-b" data-snet-b></div><div class="snet-b" data-snet-b></div></div>'+
  '<div class="wrap cv-wrap">'+(VL?'<div class="mono cv-for fu" data-r="for">'+esc(VL)+'</div>':'')+'<h1 class="cv-name fu" data-r="name"><img src="'+esc(s.nameLogo)+'" alt="'+esc(s.name)+'"></h1>'+
   '<h2 class="h-big cv-t" data-r="t">'+lines(s.title.replace(/ (?=Operational)/,'|').split('|'))+'</h2>'+
   '<p class="lead cv-line fu" data-r="line" style="--i:3">'+esc(s.line)+'</p></div>'+
  '<div class="cue" data-cue></div></div>'},

 /* 02 · what Stormbringer is: plain words over the real tool, full width, calm */
 anchor:function(s){return''+
  '<div class="stage"><div class="an-glow"></div>'+
  '<div class="an-text"><h2 class="h-mid" data-r="t">'+lines(s.title)+'</h2><p class="lead an-body fu" data-r="body">'+esc(s.body)+'</p></div>'+
  '<div class="an-box"><figure class="app-win an-win fu" data-r="shot">'+mov({video:s.video,poster:s.poster,pdfPoster:s.pdfPoster,shot:s.image,shotAlt:s.imageAlt})+'</figure></div></div>'},

 /* 03 · the idea: Madrid at night, a tower lights per line */
 statement:function(s){return''+
  '<div class="stage"><div class="ph-box"><img src="'+esc(s.image)+'" alt="" decoding="async">'+
   s.lights.map(function(l,i){return'<i class="lt" data-lt="'+i+'" style="left:'+l[0]+'%;top:'+l[1]+'%"></i>'}).join('')+
  '</div><div class="veil"></div>'+
  '<div class="wrap"><h2 class="st-lines">'+s.lines.map(function(l,i){return'<span class="ln" data-r="l'+i+'"><span>'+esc(l)+'</span></span>'}).join('')+
   '<span class="ln st-strong" data-r="strong"><span>'+esc(s.strong)+'</span></span></h2>'+
  '<p class="st-coda fu" data-r="coda">'+esc(s.coda)+'</p></div></div>'},

 /* 04 · the ground: web v2's own Living World Model scene (anim-scenes.js preset lwm), as on stormeye-living-world-model.html */
 lwm:function(s){return''+
  '<div class="stage"><div class="m" data-scene="lwm" data-scene-calm="bl" data-scene-gain="1.6"></div><div class="veil"></div>'+
  '<div class="wrap lw-wrap"><div class="eyebrow fu" data-r="eb">'+esc(s.eyebrow)+'</div>'+
   '<h2 class="h-big lw-t" data-r="t">'+lines(s.title)+'</h2>'+
   '<p class="lead fu" data-r="body">'+esc(s.body)+'</p>'+
   '<p class="lw-tail h-mid" data-r="tail">'+lines(s.tail)+'</p></div>'+
  (s.video||s.shot?'<figure class="app-win lw-shot fu" data-r="shot">'+mov(s)+'</figure>':'')+'</div>'},

 /* 05 · one question, one tool — the question types itself over the whole application window; the turbine turns (no zoom, v0.9) */
 screen:function(s){return''+
  '<div class="stage"><div class="scr-glow"></div>'+
  '<div class="scr-head"><div class="eyebrow fu" data-r="eb">'+esc(s.eyebrow)+'</div>'+
   '<h2 class="h-big"><span class="ln" data-r="t0"><span>'+esc(s.title[0])+'</span></span><span class="ln" data-r="t1"><span class="ac">'+esc(s.title[1])+'</span></span></h2></div>'+
  '<figure class="app-win scr-win fu" data-r="win">'+mov(s)+'</figure>'+
  '<div class="scr-foot"><div class="scr-q"><div class="scr-bar fu" data-r="bar"><i></i><span data-type></span></div><p class="scr-lead fu" data-r="lead" style="--i:2">'+esc(s.lead)+'</p></div>'+
  '<h3 class="h-mid scr-after" data-r="after">'+lines(s.after)+'</h3></div></div>'},

 /* 06 · the product frame plays the tool; the world behind it changes, and its screens show the tool too */
 domains:function(s){return''+
  '<div class="stage"><div class="dm-bg">'+s.domains.map(function(d,i){return'<div class="dm-ph" data-ph="'+i+'">'+fitHTML(d)+'</div>'}).join('')+'</div><div class="veil"></div>'+
  '<div class="dm-head"><h2 class="h-mid" data-r="t">'+lines(s.title.replace(/\. /,'.|').split('|'))+'</h2><p class="lead fu" data-r="body">'+esc(s.body)+'</p></div>'+
  '<div class="dm-frame fu" data-r="frame"><div class="dm-chrome"><i></i><span class="mono">'+esc(L.domain)+'</span><b class="mono" data-dm-name>'+esc(s.domains[0].d)+'</b><span class="mono dm-view" data-dm-view>'+esc(s.domains[0].view||'')+'</span></div>'+
   '<div class="dm-screen">'+s.domains.map(function(d,i){return'<img data-reel="'+i+'" src="'+esc(d.shot)+'" alt="" decoding="async" style="--ox:'+[20,70,35,60,25,75][i%6]+'%;--oy:'+[20,40,30,60,25,45][i%6]+'%">'}).join('')+'<i class="dm-scan"></i></div></div>'+
  '<div class="dm-now fu" data-r="now"><p class="mono" data-dm-d>'+esc(s.domains[0].d)+'</p><p class="dm-line" data-dm-t>'+esc(s.domains[0].t)+'</p>'+
   '<div class="dm-ticks">'+s.domains.map(function(_,i){return'<i data-tk="'+i+'"></i>'}).join('')+'</div></div>'+
  /* the composed set — the static (PDF) state of this scene */
  '<div class="dm-set">'+(PDF?s.domains.map(function(d){return'<figure><div class="ph">'+fitHTML(d)+'<img class="dm-set-shot" src="'+esc(d.shot)+'" alt=""></div><figcaption><span class="mono">'+esc(d.d)+(d.view?' · '+esc(d.view):'')+'</span><b>'+esc(d.t)+'</b></figcaption></figure>'}).join(''):'')+'</div></div>'},

 /* 07 · agentic coding: Collaborative World (the first domain app on the SDK) with the two StormBit coding screens, over web v2's edge scene */
 coding:function(s){var sh=s.shots;return''+
  '<div class="stage"><div class="m cd-gl" data-scene="edge" data-scene-calm="bl" data-scene-hud="off"></div><div class="veil"></div>'+
  '<div class="cd-text"><div class="eyebrow fu" data-r="eb">'+esc(s.eyebrow)+'</div><h2 class="h-mid" data-r="t">'+lines(s.title.replace(/ (?=knows)/,'|').split('|'))+'</h2>'+
   '<p class="lead fu" data-r="body">'+esc(s.body)+'</p><p class="cd-tail fu" data-r="tail">'+esc(s.tail)+'</p></div>'+
  '<div class="cd-apps" role="img" aria-label="'+esc(s.shotsAlt||'')+'">'+
   '<figure class="cd-win cd-world fu" data-r="world"><img src="'+esc(sh.world)+'" alt="" decoding="async"></figure>'+
   sh.code.map(function(u,i){return'<figure class="cd-win cd-code cd-code'+i+' fu" data-r="code'+i+'"><img src="'+esc(u)+'" alt="" decoding="async"></figure>'}).join('')+'</div></div>'},

 /* 08 · the base, turned around (v1.0): the physical thing — Storm-in-a-Box locking into a dark row of racks, played once, then held on
    the founder's frame; the copy on the right, «Your world, working in 48 hours.» as a line (no counter) */
 base:function(s){return''+
  '<div class="stage"><div class="fill bs-fill" role="img" aria-label="'+esc(s.shotAlt||'')+'">'+mov(s,'bs-vid',true)+(PDF?'':'<img class="bs-still" src="'+esc(s.still)+'" alt="" decoding="async">')+'</div><div class="veil"></div>'+
  '<div class="bs-text"><h2 class="h-mid" data-r="t">'+lines(s.title.replace(/ (?=Yours)/,'|').split('|'))+'</h2>'+
   '<p class="lead fu" data-r="body">'+esc(s.body)+'</p><p class="bs-line fu" data-r="line">'+esc(s.line)+'</p>'+
   '<p class="bs-strap fu" data-r="strap">'+esc(s.strap)+'</p></div></div>'},

 /* 09 · investors only — the path: a rail that fills with the scroll, one step per build stop */
 path:function(s){return''+
  '<div class="stage"><img class="pt-map" src="'+esc(s.bg)+'" alt="" decoding="async"><div class="pt-glow"></div>'+
  '<div class="pt-head"><div class="eyebrow fu" data-r="eb">'+esc(s.eyebrow)+'</div><h2 class="h-big" data-r="t">'+lines(s.title)+'</h2><p class="lead pt-lead fu" data-r="lead">'+esc(s.lead)+'</p></div>'+
  '<div class="pt-line"><i class="pt-rail"><b data-rail></b></i><ol>'+s.steps.map(function(st,i){return'<li class="pt-step fu" data-r="s'+i+'"><span class="pt-dot"></span>'+
   '<span class="mono pt-when">'+esc(st.when)+'</span><span class="pt-what">'+esc(st.what)+'</span>'+(st.big?'<b class="pt-big">'+esc(st.big)+'</b>':'')+
   '<p class="pt-txt">'+st.txt.map(esc).join('<br>')+'</p></li>'}).join('')+'</ol></div></div>'},

 /* 10 · investors only — where we stand: three columns, counts and kinds (no customer names); «[MIKE…» = visible placeholder */
 stand:function(s){return''+
  '<div class="stage"><div class="pt-glow"></div>'+
  '<div class="sd-head"><div class="eyebrow fu" data-r="eb">'+esc(s.eyebrow)+'</div><h2 class="h-mid" data-r="t">'+lines(s.title)+'</h2></div>'+
  '<div class="sd-cols">'+s.cols.map(function(c,i){return'<section class="sd-col fu" data-r="c'+i+'"><h3 class="mono sd-k">'+esc(c.k)+'</h3><ul>'+
   c.items.map(function(it){return'<li><b'+(/^\[MIKE/.test(it[0])?' class="mk"':'')+'>'+esc(it[0])+'</b><span>'+esc(it[1])+'</span></li>'}).join('')+'</ul></section>'}).join('')+'</div>'+
  '<p class="mono sd-note fu" data-r="note">'+esc(s.note||'')+'</p></div>'},

 /* close: the storm returns, calm — the eye of the storm settles (anim-eye.js mounts on [data-eos]) */
 close:function(s){return''+
  '<div class="stage"><div class="m" data-eos data-eos-poster="'+esc(s.poster)+'"></div><div class="veil"></div>'+
  '<div class="wrap"><div class="cl-pre" data-ko data-r="pre">'+lines(s.lines)+'</div><h2 class="h-huge" data-ko data-r="t">'+lines(s.title)+'</h2>'+
  '<a class="cl-mail fu" data-ko data-r="mail" href="mailto:'+esc(s.email)+'">'+esc(s.email)+'</a>'+
  '<p class="mono cl-line fu" data-r="line" style="--i:2">'+esc(s.line)+'</p></div>'+
  '<img class="cl-logo" src="'+esc(K.meta.logo)+'" alt="Stormbringer"></div>'}
};
/* a domain photo with its screens (tool captures fitted in perspective) and the occluders redrawn on top */
function fitHTML(d){return'<div class="dm-fit" data-fit>'+
    '<img class="dm-img" src="'+esc(d.img)+'" alt="" decoding="async">'+
    (d.screens||[]).map(function(sc,k){return'<div class="dm-scr" data-q="'+sc.q.map(function(p){return p.join(',')}).join(' ')+'"><img src="'+esc(sc.src)+'" alt="" decoding="async"><i></i></div>'}).join('')+
    (d.occlude||[]).map(function(poly){return'<img class="dm-occ" src="'+esc(d.img)+'" alt="" decoding="async" style="clip-path:polygon('+poly.map(function(p){return(p[0]/19.2).toFixed(2)+'% '+(p[1]/12.75).toFixed(2)+'%'}).join(',')+')">'}).join('')+
   '</div>'}
/* homography: the matrix3d that maps a w×h box onto the quad q (TL, TR, BR, BL, in px) */
function quad(w,h,q){var x0=q[0][0],y0=q[0][1],x1=q[1][0],y1=q[1][1],x2=q[2][0],y2=q[2][1],x3=q[3][0],y3=q[3][1],
 dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3,det=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/det,k=(dx1*dy3-dx3*dy1)/det,
 a=x1-x0+g*x1,b=x3-x0+k*x3,d=y1-y0+g*y1,e=y3-y0+k*y3;
 return'matrix3d('+[a/w,d/w,0,g/w,b/h,e/h,0,k/h,0,0,1,0,x0,y0,0,1].map(function(v){return+v.toFixed(8)}).join(',')+')'}

/* ---------- build ---------- */
var root=D.querySelector('[data-deck]'),pager=D.querySelector('[data-pager]'),SC=[];
var all=K.scenes.concat([K.close]);
all.forEach(function(s,i){
 var el=D.createElement('section');el.className='sc sc--'+s.kind;el.id=s.id;el.setAttribute('aria-label',s.pager||s.id);
 if(s.vh)el.style.height=s.vh+'vh';
 if(s.kind==='map'){el.classList.add('snet');el.setAttribute('data-snet','');el.setAttribute('data-snet-from','0.3')}
 if(s.kind==='close')el.setAttribute('data-prog','');
 el.innerHTML=lite(T[s.kind](s));root.appendChild(el);
 var r={};[].slice.call(el.querySelectorAll('[data-r]')).forEach(function(n){r[n.getAttribute('data-r')]=n});
 var a=D.createElement('a');a.href='#'+s.id;a.setAttribute('aria-label',pad(i+1,2)+' '+(s.pager||''));a.setAttribute('data-tip',pad(i+1,2)+' · '+(s.pager||''));pager.appendChild(a);
 SC.push({s:s,el:el,r:r,dot:a,p:-1,i:i});
});
D.title=K.meta.title+(VAR==='investors'&&VL?' · '+VL:'');
var hint=D.querySelector('[data-keys]');if(hint&&K.meta.hint)hint.innerHTML=esc(K.meta.hint[0])+' <kbd>↓</kbd> <kbd>Space</kbd> '+esc(K.meta.hint[1]);

/* pager tooltip */
var tip=D.createElement('div');tip.className='pager-tip';D.body.appendChild(tip);
pager.addEventListener('mouseover',function(e){var a=e.target.closest('a');if(!a)return;var b=a.getBoundingClientRect();tip.textContent=a.getAttribute('data-tip');tip.style.top=(b.top-3)+'px';tip.style.right=(W.innerWidth-b.left+12)+'px';tip.classList.add('on')});
pager.addEventListener('mouseout',function(){tip.classList.remove('on')});
pager.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;e.preventDefault();var k=[].indexOf.call(pager.children,a);go(stopsOf(SC[k])[0])});

/* ---------- the WORK · DOMAIN read-out (scenes 4–7) ---------- */
var RO=D.querySelector('[data-ro]'),roK1=RO.querySelector('[data-ro-k1]'),roV1=RO.querySelector('[data-ro-v1]'),roK2=RO.querySelector('[data-ro-k2]'),roV2=RO.querySelector('[data-ro-v2]'),roState='';
function flip(el,txt){if(el.textContent===txt)return;el.textContent=txt;el.classList.remove('flip');void el.offsetWidth;el.classList.add('flip')}
function readout(c){var ro=c&&c.s.readout;if(!ro){RO.classList.remove('on');return}
 var k1,v1,k2,v2;
 if(ro.base){k1=L.base;v1=ro.base;k2='';v2=''}
 else{k1=L.work;v1=ro.work;k2=L.domain;v2=ro.domain==='@domains'?c.s.domains[c.di||0].d:ro.domain}
 var st=[k1,v1,k2,v2].join('|');if(st===roState){RO.classList.add('on');return}roState=st;
 roK1.textContent=k1;flip(roV1,v1);roK2.textContent=k2;flip(roV2,v2);RO.classList.toggle('one',!k2);RO.classList.add('on')}

/* ---------- per-scene choreography: p = scroll progress through the scene's pinned length ---------- */
var STOPS={map:[0,.55,1],anchor:[.45],statement:[.2,.38,.56,.74,.92],lwm:[.25,.45,.9],screen:[.3,.86],domains:[.1,.27,.41,.55,.69,.83,.97],coding:[.3,.6,.95],base:[.3,.9],path:[.14,.29,.44,.59,.74],stand:[.14,.34,.56],close:[.45,1]};
var CH={
 map:function(c,p){var r=c.r;on(r.for,c.boot);on(r.name,c.boot);on(r.t,c.boot);on(r.line,c.boot);
  c.el.querySelector('[data-cue]').classList.toggle('off',p>.03)},
 anchor:function(c,p,v){var r=c.r;on(r.t,v);on(r.body,v);on(r.shot,v)},
 statement:function(c,p){var r=c.r,n=c.s.lines.length;
  if(!c.lt)c.lt=[].slice.call(c.el.querySelectorAll('[data-lt]'));
  for(var i=0;i<n;i++){on(r['l'+i],p>.06+i*.17);on(c.lt[i],p>.06+i*.17)}
  var sp=p>.06+n*.17;on(r.strong,sp);on(c.lt[n],sp);c.el.classList.toggle('lit',sp);
  on(r.coda,p>.84)},
 lwm:function(c,p){var r=c.r;on(r.eb,p>.02);on(r.t,p>.05);on(r.body,p>.16);on(r.tail,p>.5);on(r.shot,p>.3)},
 screen:function(c,p){var r=c.r;
  on(r.eb,p>.01);on(r.t0,p>.03);on(r.t1,p>.1);on(r.win,p>.04);on(r.bar,p>.08&&(p<.62||PDF));on(r.lead,p>.2&&p<.62);on(r.after,p>.66||PDF);
  var q=c.s.query,n=PDF?q.length:Math.round(q.length*ss(.1,.24,p));if(n!==c.n){c.n=n;(c.ty||(c.ty=c.el.querySelector('[data-type]'))).textContent=q.slice(0,n)}},
 domains:function(c,p){var r=c.r,s=c.s,N=s.domains.length;on(r.t,p>.01);on(r.body,p>.04);on(r.frame,p>.03);on(r.now,p>.06);
  if(!c.ph){c.ph=[].slice.call(c.el.querySelectorAll('[data-ph]'));c.tk=[].slice.call(c.el.querySelectorAll('[data-tk]'));c.dn=c.el.querySelector('[data-dm-name]');c.dd=c.el.querySelector('[data-dm-d]');c.dt=c.el.querySelector('[data-dm-t]')}
  var i=PDF?N-1:cl(Math.floor(cl((p-.06)/.91,0,1)*N),0,N-1); /* linear: each build stop lands on its own domain */
  if(i!==c.di){c.di=i;c.ph.forEach(function(e,k){on(e,k===i)});(c.rl||(c.rl=[].slice.call(c.el.querySelectorAll('[data-reel]')))).forEach(function(e,k){on(e,k===i)});c.tk.forEach(function(e,k){on(e,k<=i)});flip(c.dn,s.domains[i].d);flip(c.el.querySelector('[data-dm-view]'),s.domains[i].view||'');flip(c.dd,s.domains[i].d);flip(c.dt,s.domains[i].t);if(c.act)readout(c)}},
 coding:function(c,p){var r=c.r;on(r.eb,p>.01);on(r.t,p>.03);on(r.body,p>.1);on(r.world,p>.06);on(r.code0,p>.22);on(r.code1,p>.45);on(r.tail,p>.86)},
 base:function(c,p){var r=c.r;on(r.t,p>.03);on(r.body,p>.12);on(r.line,p>.22);on(r.strap,p>.5||PDF)},
 path:function(c,p){var r=c.r,n=c.s.steps.length;on(r.eb,p>.01||PDF);on(r.t,p>.03||PDF);on(r.lead,p>.07||PDF);
  for(var i=0;i<n;i++)on(r['s'+i],p>.12+i*.15||PDF);
  (c.rail||(c.rail=c.el.querySelector('[data-rail]'))).style.setProperty('--f',(PDF?1:cl((p-.1)/.58,0,1)).toFixed(4))},
 stand:function(c,p){var r=c.r;on(r.eb,p>.01||PDF);on(r.t,p>.03||PDF);for(var i=0;i<c.s.cols.length;i++)on(r['c'+i],p>.1+i*.2||PDF);on(r.note,p>.5||PDF)},
 close:function(c,p){var r=c.r;on(r.pre,p>.16);on(r.t,p>.5);on(r.mail,p>.6);on(r.line,p>.72)}
};
function stopsOf(c){var Lh=c.el.offsetHeight-W.innerHeight,top=c.el.offsetTop;return(STOPS[c.s.kind]||[0]).map(function(f){return Math.round(top+Math.max(0,Lh)*f)})}

/* ---------- scene 6 media: fit each photo's screens (homography, recomputed on resize) and play the tool in the frame ---------- */
function fitScreens(){[].slice.call(D.querySelectorAll('[data-fit]')).forEach(function(box){var k=box.offsetWidth/1920;if(!k)return;
 [].slice.call(box.querySelectorAll('.dm-scr')).forEach(function(el){var q=el.getAttribute('data-q').split(' ').map(function(s){return s.split(',').map(function(v){return+v*k})}),
  w=(Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])+Math.hypot(q[2][0]-q[3][0],q[2][1]-q[3][1]))/2,h=(Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1])+Math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1]))/2,
  bw=600,bh=Math.round(600*h/w);el.style.width=bw+'px';el.style.height=bh+'px';el.style.transform=quad(bw,bh,q)})})}
fitScreens();W.addEventListener('resize',function(){requestAnimationFrame(fitScreens)});W.addEventListener('load',fitScreens);
/* the frame shows the screen of the domain named at that moment (toggled in CH.domains) */
SC.forEach(function(c){var reel=[].slice.call(c.el.querySelectorAll('[data-reel]'));if(reel.length)on(reel[0],true)});
/* videos play only while their scene is on screen */
SC.forEach(function(c){c.vids=[].slice.call(c.el.querySelectorAll('video'))});
SC.forEach(function(c){c.vids.forEach(function(v){if(!v.loop)v.addEventListener('ended',function(){c.el.classList.add('held')})})});
function playVis(c){if(!c.vids||!c.vids.length)return;c.vids.forEach(function(v){
 /* LITE: only the scene on screen holds a video; leaving it removes the src so the decoder and its buffers are freed */
 if(LITE){if(c.vis&&!v.getAttribute('src')){v.preload='auto';v.src=v.getAttribute('data-src')}else if(!c.vis&&v.getAttribute('src')){v.pause();v.removeAttribute('src');v.load();return}}
 if(c.vis&&!RM){if(!v.loop&&(v.ended||c.el.classList.contains('held'))&&!c.wasVis){c.el.classList.remove('held');try{v.currentTime=0}catch(e){}}if(v.paused&&!v.ended){var pr=v.play();if(pr&&pr.catch)pr.catch(function(){})}}
 else if(!v.paused)v.pause()});c.wasVis=c.vis}
/* decode the next scene's images ahead, so its crossfade never waits on a decode */
function warm(c){if(!c||c.warm)return;c.warm=true;if(LITE)[].slice.call(c.el.querySelectorAll('img[data-src]')).forEach(function(im){if(!im.getAttribute('src'))im.src=im.getAttribute('data-src')});[].slice.call(c.el.querySelectorAll('img')).forEach(function(im){if(im.decode)im.decode().catch(function(){})});if(!LITE)c.vids.forEach(function(v){if(v.readyState<2){v.preload='auto';v.load()}})}

/* ---------- loop ---------- */
var bar=D.querySelector('[data-prog-bar]'),nowN=D.querySelector('[data-now-n]'),nowT=D.querySelector('[data-now-t]'),keys=D.querySelector('[data-keys]'),cur=-1,dirty=true;
/* scene-to-scene transition: every stage is a fixed layer; over the screen of scroll between scene i's last frame and scene i+1's
   first, i fades and recedes while i+1 fades in and settles (one easing, one length for the whole deck). Choreography untouched. */
function ez(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
SC.forEach(function(c,i){c.st=c.el.querySelector('.stage');c.st.setAttribute('data-slide','');c.st.style.zIndex=i+1;c.pres=-1});
function present(c,i,y,vh){var top=c.el.offsetTop,h=c.el.offsetHeight,a=i===0?1:ez(cl((y-(top-vh))/vh,0,1)),b=i===SC.length-1?0:ez(cl((y-(top+h-vh))/vh,0,1)),v=a*(1-b);
 v=Math.round(v*1000)/1000;if(v===c.pres&&!dirty)return;c.pres=v;var st=c.st,live=v>0;
 st.style.opacity=v;st.style.visibility=live?'visible':'hidden';st.style.pointerEvents=v>.5?'auto':'none';
 st.style.transform=RM||PDF||(a===1&&b===0)?'':'translate3d(0,'+(-2.2*b).toFixed(3)+'vh,0) scale('+(1+.035*(1-a)-.02*b).toFixed(4)+')';
 st.classList.toggle('mv',v>0&&v<1);on(st,live)}
function frame(){var vh=W.innerHeight,y=W.scrollY,mid=y+vh*.5,act=0;
 SC.forEach(function(c,i){present(c,i,y,vh)});
 SC.forEach(function(c,i){var top=c.el.offsetTop,h=c.el.offsetHeight,Lh=h-vh,p=Lh>0?cl((y-top)/Lh,0,1):(y>=top?1:0),vis=y+vh>top&&y<top+h;
  if(RM)p=1;
  if(mid>=top)act=i;
  if(p!==c.p||c.vis!==vis||dirty){if(c.vis!==vis){c.vis=vis;playVis(c)}c.p=p;c.vis=vis;c.el.style.setProperty('--p',p.toFixed(4));CH[c.s.kind](c,p,vis||RM)}});
 if(act!==cur){cur=act;if(LITE){warm(SC[act-1]);SC.forEach(function(c,i){if(c.warm&&Math.abs(i-act)>1){c.warm=false;[].slice.call(c.el.querySelectorAll('img[data-src]')).forEach(function(im){im.removeAttribute('src')})}})}warm(SC[act]);warm(SC[act+1]);SC.forEach(function(c,i){c.act=i===act;c.dot.classList.toggle('on',i===act)});nowN.textContent=pad(act+1,2);nowT.textContent=SC[act].s.pager||'';readout(SC[act])}
 var max=D.documentElement.scrollHeight-vh;bar.style.transform='scaleX('+(max>0?y/max:0).toFixed(4)+')';
 keys.classList.toggle('off',y>vh*.4);dirty=false;requestAnimationFrame(frame)}
SC[0].boot=PDF;setTimeout(function(){SC[0].boot=true;dirty=true},PDF?0:350);
W.addEventListener('resize',function(){dirty=true});
requestAnimationFrame(frame);

/* ---------- deck navigation: keyboard / clicker → build stops ---------- */
var tw=null;
function go(y){y=cl(y,0,D.documentElement.scrollHeight-W.innerHeight);if(RM||PDF){W.scrollTo(0,y);return}
 var y0=W.scrollY,d=y-y0,t0=performance.now(),dur=cl(Math.abs(d)/W.innerHeight*420,550,1400);if(tw)cancelAnimationFrame(tw);
 (function st(t){var k=cl((t-t0)/dur,0,1),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;W.scrollTo(0,y0+d*e);if(k<1)tw=requestAnimationFrame(st);else tw=null})(t0)}
function allStops(){var s=[];SC.forEach(function(c){s=s.concat(stopsOf(c))});return s.sort(function(a,b){return a-b})}
W.addEventListener('wheel',function(){if(tw){cancelAnimationFrame(tw);tw=null}},{passive:true});
W.addEventListener('touchstart',function(){if(tw){cancelAnimationFrame(tw);tw=null}},{passive:true});
W.addEventListener('keydown',function(e){if(e.metaKey||e.ctrlKey||e.altKey)return;var k=e.key,y=W.scrollY,S=allStops(),t=null;
 if(k==='ArrowDown'||k==='PageDown'||k==='ArrowRight'||(k===' '&&!e.shiftKey)){for(var i=0;i<S.length;i++)if(S[i]>y+8){t=S[i];break}if(t===null)t=D.documentElement.scrollHeight}
 else if(k==='ArrowUp'||k==='PageUp'||k==='ArrowLeft'||(k===' '&&e.shiftKey)){for(var j=S.length-1;j>=0;j--)if(S[j]<y-8){t=S[j];break}if(t===null)t=0}
 else if(k==='Home')t=0;else if(k==='End')t=D.documentElement.scrollHeight;
 if(t!==null){e.preventDefault();go(t)}});
D.querySelector('[data-go]').addEventListener('click',function(e){e.preventDefault();go(0)});

/* for tools/build-pdf.mjs: where each scene is fully built */
/* the PDF page of a scene = its last build stop (scene 5 shows the window with the question typed and the closing line in ?pdf) */
var PDFSTOP={anchor:0};
W.deckCapture=function(){return SC.map(function(c){var st=stopsOf(c),k=PDFSTOP[c.s.kind];return{id:c.s.id,kind:c.s.kind,y:st[k==null?st.length-1:k]}})};
})();
