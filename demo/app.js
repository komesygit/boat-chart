// App shell for the boat chart: job list, a chart that works with no signal, home-screen install. Runs after the chart page's own script and
// uses its names (map, BASES, JOB, $, esc, decodePoly). Kept apart so the chart stays one template (marine-quote/chart/template.html).
(function(){
  // ---------- offline chart, always under the satellite, so when tiles stop loading the chart is simply there ----------
  let PACK=null, early=false; const wait=[];
  // which pixels of a square are water on MSQ's maps (its water colours are the only ones bluer than they are red)
  window.WETMASK=async(c,w,h)=>{ if(!PACK){ early=true; return null; } const d=Math.max(0,c.z-16), n=1<<d, s=PACK[(c.z-d)+"/"+(c.x>>d)+"/"+(c.y>>d)]; if(!s) return null;
    const im=new Image(); im.src="data:image/png;base64,"+s; await im.decode(); const cv=document.createElement("canvas"); cv.width=w; cv.height=h; const g=cv.getContext("2d",{willReadFrequently:true}), q=256/n;
    g.drawImage(im,(c.x%n)*q,(c.y%n)*q,q,q,0,0,w,h); const p=g.getImageData(0,0,w,h).data, o=new Uint8Array(w*h); for(let i=0;i<o.length;i++) o[i]=p[i*4+3]>200 && p[i*4+2]>p[i*4]+4?(p[i*4]<131?2:1):0; return o; };
  fetch("base.json").then(r=>r.json()).then(p=>{ PACK=p; wait.splice(0).forEach(f=>f()); if(early) ahoOver.redraw(); }).catch(()=>{});
  const pane=map.createPane("offline", map.getPane("tilePane").parentNode); pane.style.zIndex=150; pane.style.pointerEvents="none";
  const Off=L.GridLayer.extend({createTile(c,done){ const im=document.createElement("img"); im.alt="";
    const go=()=>{ const s=PACK[c.z+"/"+c.x+"/"+c.y]; if(s) im.src="data:image/png;base64,"+s; done(null,im); };
    if(PACK) setTimeout(go,0); else wait.push(go); return im; }});
  const opt={pane:"offline",minNativeZoom:11,maxNativeZoom:16,maxZoom:19,attribution:"MSQ (CC BY 4.0), altered"};
  const off=new Off(opt).addTo(map);
  // chosen on purpose from Chart layers: the same chart with nothing over it
  BASES["Offline chart (MSQ)"]=L.layerGroup();
  const setBase0=setBase; window.setBase=setBase=function(k){ setBase0Safe(k); };
  function setBase0Safe(k){ const plain=k==="Offline chart (MSQ)"; if(plain){ for(const b in BASES) map.removeLayer(BASES[b]); map.removeLayer(ahoOver); BASES[k].addTo(map); pref.base=k; savePref(); $("basebtn").textContent="Satellite chart"; } else setBase0(k); light(); }
  $("basebtn").onclick=()=>{ setBase(pref.base==="Satellite"?"Official chart (AHO)":"Satellite"); $("moreSheet").classList.remove("show"); };
  if(pref.base==="Offline chart (MSQ)") setBase(pref.base);

  // ---------- no signal ----------
  // One small satellite picture is asked for, fresh. No answer in 6 seconds counts as no signal, so a weak signal does too. While there is none the
  // online pictures are hidden, stored squares included: the two charts use opposite colours for deep and shallow and must never mix.
  const tag=document.createElement("div"); tag.id="offtag"; tag.innerHTML="<b>No signal: offline chart</b><br>White deepest, darker blue shallow. Canals: no depths"; document.body.appendChild(tag);
  let bad=0, dead=!navigator.onLine, asking=false;
  const probe=()=>{ if(asking) return; if(!navigator.onLine){ set(true); return; } asking=true; const c=new AbortController(), t=setTimeout(()=>c.abort(),6000);
    fetch(esri._url.replace("{z}",11).replace("{y}",1188).replace("{x}",1896),{mode:"no-cors",cache:"no-store",signal:c.signal}).then(()=>{ bad=0; const was=dead; set(false); if(was) esri.redraw(); }).catch(()=>set(true)).finally(()=>{ clearTimeout(t); asking=false; }); };
  esri.on("tileerror",()=>{ if(++bad>3 && !dead) probe(); });
  addEventListener("offline",()=>set(true)); addEventListener("online",probe); setInterval(()=>{ if(dead && !document.hidden) probe(); },15000); probe();
  function set(v){ dead=v; light(); }
  function light(){ const plain=pref.base==="Offline chart (MSQ)"; tag.classList.toggle("show",dead||plain); tag.firstChild.textContent=dead?"No signal: offline chart":"Offline chart"; document.body.classList.toggle("lightchart",dead||plain); document.body.classList.toggle("nosignal",dead); }
  light();

  // ---------- ETA button (his "add an eta if I press it on the main screen", Thu 24 Dec 2026) ----------
  // On the line: distance along the line. Off it (he took the Labrador side): distance by water, from a map of how far every bit of water is from the stop,
  // worked out once from MSQ's shapes at zoom 14 (about 8 m squares, dry banks left out). Speed: made good over the last 3 minutes, so tide is in it as it is now.
  const eb=document.createElement("button"); eb.className="hud"; eb.id="etabtn"; eb.textContent="ETA"; const ec=document.createElement("div"); ec.className="hud"; ec.id="etacard"; document.body.append(eb,ec);
  let etaOn=false, etaStop=-1, field=null, busy=false; const seen=[];
  const place=()=>{ const h=parseFloat($("centre").style.bottom)||180; eb.style.bottom=(h+48)+"px"; ec.style.bottom=(h-10)+"px"; }; setInterval(()=>{ place(); if(last && (!seen.length||seen[seen.length-1][0]!==last.t)) seen.push([last.t,last.lat,last.lon]); while(seen.length && Date.now()-seen[0][0]>180000) seen.shift(); if(etaOn) showEta(); },1000); place();
  const defaultStop=()=>{ let i=STOPS.findIndex(s=>/drop/i.test(s.n)); if(i<0) i=STOPS.length-1; const n=S.stamps.reduce((m,s)=>s.s!=null?Math.max(m,s.s):m,-1); return Math.min(STOPS.length-1,Math.max(i,n+1)); };
  const G=14, N14=256*Math.pow(2,G), gx=lo=>Math.floor((lo+180)/360*N14), gy=la=>Math.floor((1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*N14);
  async function makeField(i){ const s=STOPS[i], P=ROUTE.concat([[last.lat,last.lon]]), X=P.map(p=>gx(p[1])>>8), Y=P.map(p=>gy(p[0])>>8), x0=Math.min(...X), x1=Math.max(...X), y0=Math.min(...Y), y1=Math.max(...Y), w=(x1-x0+1)*256, h=(y1-y0+1)*256;
    if(w*h>12e6) return null; const wet=new Uint8Array(w*h);
    for(let ty=y0;ty<=y1;ty++) for(let tx=x0;tx<=x1;tx++){ const m=await window.WETMASK({x:tx,y:ty,z:G},256,256); if(m) for(let r=0;r<256;r++) for(let c=0;c<256;c++) if(m[r*256+c]) wet[((ty-y0)*256+r)*w+(tx-x0)*256+c]=1; }
    const D=new Int32Array(w*h).fill(-1), B=[[],[],[],[],[],[],[],[]], sx=gx(s.lon)-x0*256, sy=gy(s.lat)-y0*256; let b=-1, bd=1e9;
    for(let dy=-12;dy<=12;dy++) for(let dx=-12;dx<=12;dx++){ const x=sx+dx,y=sy+dy; if(x<1||y<1||x>=w-1||y>=h-1) continue; const q=dx*dx+dy*dy; if(wet[y*w+x] && q<bd){ bd=q; b=y*w+x; } } if(b<0) return null;
    const done=new Uint8Array(w*h); D[b]=0; B[0].push(b); let left=1; for(let c=0;left;c++){ const L=B[c&7]; B[c&7]=[]; for(const n of L){ left--; if(done[n]||D[n]!==c) continue; done[n]=1; const x=n%w; if(x<1||x>=w-1||n<w||n>=w*(h-1)) continue;
      for(const [o,v] of [[-1,5],[1,5],[-w,5],[w,5],[-w-1,7],[-w+1,7],[w-1,7],[w+1,7]]){ const q=n+o; if(!wet[q]||done[q]) continue; if(D[q]<0||c+v<D[q]){ D[q]=c+v; B[(c+v)&7].push(q); left++; } } } }
    return {i,D,w,h,x0:x0*256,y0:y0*256}; }
  function byWater(){ if(!field||field.i!==etaStop) return null; const x=gx(last.lon)-field.x0, y=gy(last.lat)-field.y0; let v=-1, bd=1e9;
    for(let dy=-12;dy<=12;dy++) for(let dx=-12;dx<=12;dx++){ const a=x+dx,b=y+dy; if(a<0||b<0||a>=field.w||b>=field.h) continue; const d=field.D[b*field.w+a], q=dx*dx+dy*dy; if(d>=0&&q<bd){ bd=q; v=d; } }
    return v<0?null:(v/5+Math.sqrt(bd))*40075016.686*Math.cos(last.lat*Math.PI/180)/N14; }
  function madeGood(){ if(seen.length>1){ const A=seen[0], Z=seen[seen.length-1], dt=(Z[0]-A[0])/1000; if(dt>=40){ let d=0, p=A; for(const q of seen) if(q[0]-p[0]>=10000){ d+=hav([p[1],p[2]],[q[1],q[2]]); p=q; } const u=(p[0]-A[0])/1000; if(u>=30) return [d/u*1.94384,Math.round(u/60)]; } } return [sogS||0,0]; }
  function showEta(){ if(!JOB||!STOPS.length){ ec.textContent="No job open"; return; } const s=STOPS[etaStop], top="<small>"+esc(s.n)+(STOPS.length>1?" (tap to change)":"")+"</small>"; if(!last){ ec.innerHTML=top+"<b>Waiting for GPS</b>"; return; }
    const pr=routeProgress(); let m=null, how="along the line"; if(pr&&pr.off<=80&&s.cum>=boatCum(pr)) m=s.cum-boatCum(pr); else { how="by water"; m=byWater(); if(m==null){ ec.innerHTML=top+"<b>Working it out</b>"; if(!busy&&(!field||field.i!==etaStop)){ busy=true; const i=etaStop; setTimeout(()=>makeField(i).then(f=>{ field=f||{i,D:new Int32Array(0),w:0,h:0,x0:0,y0:0}; }).catch(()=>{}).finally(()=>{ busy=false; }),30); } else if(field&&field.i===etaStop) ec.innerHTML=top+"<b>Too far off to say</b>"; return; } }
    const [v,mins]=madeGood(), t=(m/1000).toFixed(1)+" km "+how; if(v<0.4){ ec.innerHTML=top+"<b>Stopped</b><small>"+t+"</small>"; return; }
    const left=m/(v/1.94384), hrs=Math.floor(left/3600), mn=Math.round(left/60)%60; ec.innerHTML=top+"<b>"+hhmm(Date.now()+left*1000)+"</b><small>"+(hrs?hrs+" h ":"")+mn+" min, "+(m/1000).toFixed(1)+" km, if you hold "+v.toFixed(1)+" kn</small>"; }
  eb.onclick=()=>{ etaOn=!etaOn; if(etaOn&&etaStop<0&&STOPS.length) etaStop=defaultStop(); if(etaOn&&!last) startGps(); eb.classList.toggle("on",etaOn); ec.classList.toggle("show",etaOn); showEta(); };
  ec.onclick=()=>{ etaStop=(etaStop+1)%STOPS.length; showEta(); };

  // ---------- house numbers and street names on the water (his ask, Thu 24 Dec 2026), from zoom 17, no signal needed ----------
  const houses=L.layerGroup(), HN="House numbers"; OVER[HN]=houses; let ADDR=null, drawn=""; const hp=map.createPane("houses", map.getPane("markerPane").parentNode); hp.style.zIndex=450; hp.style.pointerEvents="none";
  fetch("addr.json").then(r=>r.json()).then(j=>{ ADDR=j; showHouses(); }).catch(()=>{}); if(overOn(HN)) houses.addTo(map);
  const word=(at,cls,s)=>L.marker(at,{pane:"houses",interactive:false,keyboard:false,icon:L.divIcon({className:cls,html:"<span>"+esc(s)+"</span>",iconSize:[0,0]})}).addTo(houses);
  function showHouses(){ if(!ADDR||!map.hasLayer(houses)) return; const z=Math.round(map.getZoom()), c=map.getCenter(), q=.0008, key=z<17?"":z+"_"+Math.round(c.lat/q)+"_"+Math.round(c.lng/q);
    if(key===drawn) return; drawn=key; houses.clearLayers(); if(!key) return;
    const mpp=40075016.686*Math.cos(c.lat*Math.PI/180)/Math.pow(2,z+8), R=620*mpp, H=[], S0={}, kept=[];      // R: a little past the screen corner, any heading
    for(let y=Math.floor((c.lat-R/110540)/.005);y<=(c.lat+R/110540)/.005;y++) for(let x=Math.floor((c.lng-R/98300)/.005);x<=(c.lng+R/98300)/.005;x++)
      for(const [a,b,s,n] of ADDR.cells[y+"_"+x]||[]){ const p=[y*.005+a/1e5,x*.005+b/1e5]; if(hav(p,[c.lat,c.lng])<R) H.push([p,s,n]); }
    for(const [p,s,n] of H){ (S0[s]=S0[s]||[]).push([p,parseInt(n)%2]); if(kept.some(o=>hav(o,p)<17*mpp)) continue; kept.push(p); word(p,"hn",n); }      // numbers that would touch wait for the next zoom in
    for(const s in S0){ const P=S0[s].map(o=>o[0]); if(P.length<3) continue; const m=P.reduce((o,p)=>[o[0]+p[0]/P.length,o[1]+p[1]/P.length],[0,0]), near=(L,o)=>L.reduce((x,p)=>hav(p,o)<hav(x,o)?p:x), at=near(P,m), odd=S0[s].find(o=>o[0]===at)[1], over=S0[s].filter(o=>o[1]!==odd).map(o=>o[0]), b=over.length?near(over,at):at;
      word([(at[0]+b[0])/2,(at[1]+b[1])/2],"sn",ADDR.streets[s]); } }
  map.on("moveend zoomend",showHouses); map.on("layeradd",e=>{ if(e.layer===houses){ drawn="x"; showHouses(); } });

  // ---------- parts of the route nobody has checked yet ----------
  if(JOB && JOB.chk && !JOB.chk.ok) for(const e of JOB.chk.new||[]) L.polyline(decodePoly(e),{color:"#f59e0b",weight:12,opacity:.45,interactive:false}).bindTooltip("Not checked yet").addTo(routeLayer);

  // ---------- jobs ----------
  const sh=document.createElement("div"); sh.className="sheet"; sh.id="jobSheet";
  sh.innerHTML='<h2>Jobs</h2><div id="jobList"></div><div class="row"><button id="closeJobs">Back to chart</button></div>'; document.body.appendChild(sh);
  const b=document.createElement("button"); b.id="mJobs"; b.textContent="Jobs"; const g=$("mTimes").parentNode; g.insertBefore(b,g.firstChild);
  const cr=document.createElement("button"); cr.id="mCred"; cr.textContent="Map credits"; g.appendChild(cr);
  const cs=document.createElement("div"); cs.className="sheet"; cs.id="credSheet"; document.body.appendChild(cs);
  cs.innerHTML='<h2>Map credits</h2><p class="mute">Offline chart, and some beacons, bridges and rocks: Copyright The State of Queensland, Department of Transport and Main Roads (Maritime Safety Queensland), Beacon to Beacon Guides for the Northern and Southern Gold Coast, CC BY 4.0. <b>Altered:</b> redrawn from the guide shapes without their text and symbols, with marks corrected from later notices to mariners. MSQ does not endorse this chart.</p><p class="mute">When using the Beacon to Beacon Guide booklets and/or the maps contained therein for commercial or non-commercial purposes, the Department of Transport and Main Roads (Maritime Safety Queensland) gives no warranty of any kind whether express, implied, statutory or otherwise in respect to the availability, accuracy, currency, completeness, quality or reliability of the information or that the information will be fit for any particular purpose or will not infringe any third party Intellectual Property rights and the liability (including without limitation, liability in negligence, negligent misstatement and pure economic loss) of the Department of Transport and Main Roads (Maritime Safety Queensland) for any direct, indirect or consequential loss, damage, cost or expense howsoever resulting from the use of, or reliance on, the information is entirely excluded.</p><p class="mute">House numbers: Copyright The State of Queensland, Property address Queensland, CC BY 4.0, thinned to homes near the water.</p><p class="mute">Satellite: Esri World Imagery. Official chart: AHO ENC Online, not for navigation. Some beacons: OpenSeaMap, (c) OpenStreetMap contributors. Both pictures need signal.</p><div class="row"><button id="closeCred">Back to chart</button></div>';
  cr.onclick=()=>{ $("moreSheet").classList.remove("show"); cs.classList.add("show"); }; $("closeCred").onclick=()=>cs.classList.remove("show");
  const day=d=>new Date(d+"T00:00:00").toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"});
  function open(){ $("moreSheet").classList.remove("show"); sh.classList.add("show"); $("jobList").innerHTML='<p class="mute">Loading</p>';
    fetch("jobs/index.json").then(r=>r.json()).then(L0=>{ const today=new Date(Date.now()+36e6).toISOString().slice(0,10);
      const row=j=>'<button class="job'+(JOB&&JOB.id===j.id?" on":"")+'" data-f="'+esc(j.f)+'"><b>'+esc(j.n)+(JOB&&JOB.id===j.id?' <em>Open now</em>':'')+'</b><span>'+day(j.d)+', '+j.km.toFixed(1)+' km'+(j.ok?"":' <i>ends not checked</i>')+'</span></button>';
      const now=L0.filter(j=>j.d===today), up=L0.filter(j=>j.d>today).sort((a,b)=>a.d<b.d?-1:1), old=L0.filter(j=>j.d<today).sort((a,b)=>a.d<b.d?1:-1);
      $("jobList").innerHTML=(now.length?"<h3>Today</h3>"+now.map(row).join(""):"")+(up.length?"<h3>Coming up</h3>"+up.map(row).join(""):"")+(old.length?"<h3>Done</h3>"+old.map(row).join(""):"");
      $("jobList").querySelectorAll(".job").forEach(x=>x.onclick=()=>{ if(x.classList.contains("on")) sh.classList.remove("show"); else location.href="?job="+x.dataset.f; });
    }).catch(()=>{ $("jobList").innerHTML='<p class="mute">The job list needs signal the first time.</p>'; }); }
  b.onclick=open; $("closeJobs").onclick=()=>sh.classList.remove("show");
  if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
