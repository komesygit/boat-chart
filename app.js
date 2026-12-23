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
