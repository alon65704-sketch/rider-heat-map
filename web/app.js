"use strict";

const $ = id => document.getElementById(id);
const chinese = {
  "Stopped {n} min": "停留 {n} 分钟",
  "Clear temperature filter, {t}°C or above": "清除 {t}°C 及以上的筛选",
  "Air temperature during stop": "停留期间气温",
  "Longest stop": "最长停留",
  "Longest stop nearby": "附近最长停留",
  "No saved readings": "无对应读数",

  "Language": "语言",
  "Rider Heat Map": "骑手热地图",
  "Connecting": "正在连接",
  "Temperature views": "气温视图",
  "Filter": "筛选",
  "Temperature map": "气温地图",
  "Temperature samples. Tap a point for its reading.": "气温采样点，点按可查看读数。",
  "Zoom in": "放大",
  "Zoom out": "缩小",
  "Centre on current location": "回到当前位置",
  "Blue for cooler temperatures, orange-red for hotter temperatures": "蓝色表示低温，橙红色表示高温",
  "Humidity": "湿度",
  "Temperature filter": "温度筛选",
  "Close": "关闭",
  "Minimum temperature": "最低气温",
  "Reset": "重置",
  "Apply filter": "应用筛选",
  "Location note": "地点备注",
  "Choose again": "重新选点",
  "Save pin": "保存标记",
  "Location pin": "地点标记",
  "Keep pin": "保留标记",
  "Delete pin": "删除标记",
  "Cancel": "取消",
  "Save settings": "保存设置",
  "Auto-detected": "自动标记",
  "Added manually": "手动标记",
  "Open pin: {label}": "查看标记：{label}",
  "No samples in view at or above {t}°C": "当前视野内没有达到 {t}°C 的采样点",
  "GPS fixed. Waiting for a sensor reading.": "已定位，正在等待传感器读数",
  "Waiting for a GPS fix": "等待 GPS 定位",
  "Connect to the RiderHeat Wi-Fi network": "请连接 RiderHeat 热点",
  "Tap the map to place a pin": "点按地图选择标记位置",
  "GPS track": "GPS 采样轨迹",
  "Disconnected": "设备未连接",
  "GPS fixed": "GPS 已定位",
  "Searching for GPS": "GPS 搜星中",
  "Waiting for GPS": "等待 GPS 数据",
  "{n} sats": "{n} 颗卫星",
  "Bike sensor": "车载传感器",
  "Current location": "当前位置",
  "Sample data": "示例数据",
  "Waiting for DHT11": "等待温湿度读数",
  "ESP32 connected": "ESP32 已连接",
  "Saved readings": "已保存上次读数",
  "Waiting for ESP32": "等待连接 ESP32",
  "LEDs {n}/15 · {time}/LED": "灯带 {n}/15 颗 · 每颗 {time}",
  "1 hr": "1 小时",
  "{n} sec": "{n} 秒",
  "Off": "已关闭",
  "Cancel pin": "取消选点",
  "All readings": "全部气温",
  "Clear · ≥ {t}°C": "清除筛选 · ≥ {t}°C",
  "Saved: {label}": "已保存：{label}",
  "Deleted: {label}": "已删除：{label}",
  "Storage is unavailable. Live readings still work.": "无法保存记录，仍可查看实时读数。",
  "Offline storage is not ready yet": "离线缓存尚未就绪",
  "Mark a waiting area": "标记等候区",
  "Waiting area": "等候区",
  "Stop detection": "久停识别",
  "Stop detection settings": "久停识别设置",
  "Automatically mark long stops": "自动标记久停位置",
  "Minimum stop duration": "最短停留时间",
  "min": "分钟",
  "Long stop": "久停位置",
  "On · {n} min": "已开启 · {n} 分钟",
  "Longest stop: {n} min": "最长停留 {n} 分钟",
  "Lower minimum temperature": "降低最低气温",
  "Raise minimum temperature": "提高最低气温",
  "A stop counts while GPS samples stay within 25 m of the starting point. Gaps restart the timer. Changes apply to saved samples.": "定位持续在起点 25 米内算作停留。采样中断会重新计时。修改设置后会重新检查已保存的采样。",
  "Ridden route": "骑行路线"
};
const languageKey = "riderheat-language";
function initialLanguage() {
  try {
    const saved = localStorage.getItem(languageKey);
    if (saved === "en" || saved === "zh") return saved;
  } catch {}
  for (const tag of navigator.languages || [navigator.language]) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "zh" || base === "en") return base;
  }
  return "en";
}
let language = initialLanguage();
function msg(key, values = {}) {
  const template = language === "zh" ? (chinese[key] ?? key) : key;
  return template.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}
// Store the original keys once so switching remains reversible.
const staticText = [...document.querySelectorAll("[data-i18n]")].map(el => [el, el.textContent]);
const ariaText = [...document.querySelectorAll("[aria-label]")].map(el => [el, el.getAttribute("aria-label")]);
let defaultNote = true;
function translatePage() {
  document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  for (const [el,key] of staticText) el.textContent = msg(key);
  for (const [el,key] of ariaText) el.setAttribute("aria-label", msg(key));
  for (const button of document.querySelectorAll("[data-lang]")) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === language));
  }
  if (defaultNote) $("markName").value = msg("Waiting area");
  if (detailMark && $("detailSheet").open) renderDetail(detailMark);
  if (notice) $("note").textContent = notice();
}
function selectLanguage(next) {
  language = next;
  try { localStorage.setItem(languageKey,next); } catch {}
  translatePage();
  update();
}
for (const button of document.querySelectorAll("[data-lang]")) {
  button.onclick = () => selectLanguage(button.dataset.lang);
}
$("markName").addEventListener("input", () => { defaultNote=false; });
const demo = location.protocol === "file:" || new URLSearchParams(location.search).has("preview");
const palette = [[119,157,206],[189,209,235],[239,219,198],[235,173,127],[213,128,87]];
const canvas = $("map"), ctx = canvas.getContext("2d");
const pinButtons = new Map();
const legacyKey = demo ? "riderheat-example-v1" : "riderheat-field-v1";
const storageKey = legacyKey+"-stops-v2";
let session=null, points=[], marks=[], lastId=0, live=null, online=false;
let filter = null, marking = false, selectedMark = null, detailMark = null, focusedStop = null;
let centre = null, metres = 1.9, follow = true, screenPoints = [], flashUntil = 0;
const extent = {min:-2, max:3};
const zoomRange = {min:.25, max:5};
let demoZoom = 1, demoCentre = [.5,.5], drag = null, reconnecting = false;
// Preview vertices sit on the centre lines of the bundled street drawing.
const vertices=[[0.0827228, 0.8515829, 30], [0.3220279, 0.7743677, 31], [0.3940146, 0.7227403, 32], [0.3509809, 0.5257175, 33], [0.3118129, 0.3994351, 34], [0.4904278, 0.3644501, 35], [0.8567714, 0.1923931, 38]];
const examples=[vertices[0]];
for(let i=1;i<vertices.length;i++){
  const a=vertices[i-1],b=vertices[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.035);
  for(let n=1;n<=steps;n++)examples.push(b.map((v,k)=>a[k]+(v-a[k])*n/steps));
}
const exampleHere=examples.at(-1);
let storageWarned=false, scaleLow=30;
const STAY_RADIUS_M=25, MAX_SAMPLE_GAP_S=10;
let autoEnabled=true, stopMinutes=3, autoPins=[], dismissed=[], stay=null;
function save(){
  try {localStorage.setItem(storageKey,JSON.stringify({session,points,marks,lastId,scaleLow,autoEnabled,stopMinutes,autoPins,dismissed,activeStay:stay}));}
  catch {if(!storageWarned){storageWarned=true;say(()=>msg("Storage is unavailable. Live readings still work."));}}
}
function restore(){
  try {
    const current=JSON.parse(localStorage.getItem(storageKey));
    const x=current||JSON.parse(localStorage.getItem(legacyKey));
    if(!x)return;
    session=x.session; lastId=Number(x.lastId)||0;
    if(!demo&&Number.isFinite(x.scaleLow))scaleLow=x.scaleLow;
    points=(x.points||[]).filter(p=>Array.isArray(p)&&p.length>=7&&p.slice(0,5).every(Number.isFinite)&&Number.isFinite(p[6])).slice(-3600);
    if(points.length)centre=project(points.at(-1)[1],points.at(-1)[2]);
    // The old key retains its original heat pins. Only GPS readings are migrated.
    if(!current)return;
    const located=m=>m&&Number.isFinite(m.x)&&Number.isFinite(m.y);
    marks=(x.marks||[]).filter(m=>located(m)&&typeof m.label==="string").slice(-100);
    autoEnabled=x.autoEnabled!==false;
    if(Number.isInteger(x.stopMinutes)&&x.stopMinutes>=1&&x.stopMinutes<=30)stopMinutes=x.stopMinutes;
    autoPins=(x.autoPins||[]).filter(m=>located(m)&&m.auto&&Number.isFinite(m.seconds));
    dismissed=(x.dismissed||[]).filter(located);
    const saved=x.activeStay;
    if(!demo&&autoEnabled&&located(saved)&&saved.id===lastId&&Number.isFinite(saved.firstId)&&Number.isFinite(saved.start)&&Number.isFinite(saved.last))stay=saved;
  } catch {}
}
let notice = null;
function say(render) {
  notice = render || null;
  $("note").hidden = !notice;
  $("note").textContent = notice ? notice() : "";
  flashUntil = notice ? Date.now()+7000 : 0;
}
function pinLabel(mark) {
  if (mark.auto) return msg("Long stop");
  return mark.defaultLabel ? msg("Waiting area") : mark.label;
}
function tint(t) {
  const v=Math.max(0,Math.min(4,(t-scaleLow)/2)), i=Math.floor(v), f=v-i;
  return palette[i].map((a,k)=>Math.round(a+((palette[i+1]||palette[i])[k]-a)*f));
}
const R = 6378137;
function project(lat,lon) {const phi=Math.max(-85,Math.min(85,lat))*Math.PI/180;return [R*lon*Math.PI/180,R*Math.log(Math.tan(Math.PI/4+phi/2))];}
function unproject(x,y) {return [(2*Math.atan(Math.exp(y/R))-Math.PI/2)*180/Math.PI,x/R*180/Math.PI];}
function stopDistance(a,b){
  const dx=Math.abs(a.x-b.x);
  if(demo)return Math.hypot(dx,a.y-b.y);
  const lat=unproject(a.x,a.y)[0]*Math.PI/180;
  return Math.hypot(Math.min(dx,Math.abs(2*Math.PI*R-dx)),a.y-b.y)*Math.cos(lat);
}
function stopRadius(){return demo ? .035 :STAY_RADIUS_M;}
function visitAt(mark){
  if(mark.auto)return mark;
  let nearest=null,dist=stopRadius();
  for(const pin of autoPins){const d=stopDistance(mark,pin);if(d<=dist){dist=d;nearest=pin;}}
  return nearest;
}
function observeStop(x,y,id,sec,temp){
  if(!autoEnabled||!Number.isFinite(sec)){stay=null;return;}
  const now={x,y};
  if(!stay||id!==stay.id+1||sec<=stay.last||sec-stay.last>MAX_SAMPLE_GAP_S||stopDistance(stay,now)>stopRadius())
    stay={x,y,start:sec,firstId:id,low:null,high:null};
  stay.id=id;stay.last=sec;
  if(Number.isFinite(temp)){
    stay.low=stay.low===null?temp:Math.min(stay.low,temp);
    stay.high=stay.high===null?temp:Math.max(stay.high,temp);
  }
  const seconds=sec-stay.start;
  if(seconds<stopMinutes*60||dismissed.some(p=>stopDistance(p,stay)<=stopRadius()))return;
  let pin=autoPins.find(p=>stopDistance(p,stay)<=stopRadius());
  if(!pin){pin={x:stay.x,y:stay.y,auto:true,seconds:0};autoPins.push(pin);}
  // Keep the duration and limits of a single visit together. The newest wins an equal-duration tie.
  if(seconds>pin.seconds||(seconds===pin.seconds&&(!Number.isFinite(pin.firstId)||stay.firstId>=pin.firstId))){
    Object.assign(pin,{seconds,firstId:stay.firstId,lastId:id,low:stay.low,high:stay.high});
  }
}
function detectSample(p){
  if(!Number.isFinite(p[1])||Math.abs(p[1])>85||!Number.isFinite(p[2])||Math.abs(p[2])>180){stay=null;return;}
  observeStop(...project(p[1],p[2]),p[0],p[6],p[3]);
}
function checkSavedSamples(){
  const prior=stay;stay=null;
  if(!autoEnabled)return;
  if(!demo){
    for(const p of points)detectSample(p);
    // A continuous visit can outlive the phone's retained sample window.
    if(prior&&stay&&prior.id===stay.id&&prior.start<stay.start)stay=prior;
    return;
  }
  let id=0,paused=false;
  for(const [x,y,t] of examples){
    observeStop(x,y,++id,id*5,Math.round(t));
    if(!paused&&Math.hypot(x-vertices[5][0],y-vertices[5][1])<.003){
      for(let i=0;i<60;i++)observeStop(x,y,++id,id*5,i<12||i>=52?35:i<28?36:37);
      paused=true;
    }
  }
}
function size() {const bounds=canvas.getBoundingClientRect();return [bounds.width,bounds.height];}
function screen(x,y) {const [w,h]=size();return [w/2+(x-centre[0])/metres,h/2-(y-centre[1])/metres];}
function world(x,y) {const [w,h]=size();return [centre[0]+(x-w/2)*metres,centre[1]-(y-h/2)*metres];}
function demoPixel(x,y) {
  const [w,h]=size();
  return [w*(.5+(x-demoCentre[0])*demoZoom),h*(.5+(y-demoCentre[1])*demoZoom)];
}
function positionAtlas(w,h) {
  const half=.5/demoZoom;
  demoCentre=demoCentre.map(c=>Math.max(extent.min+half,Math.min(extent.max-half,c)));
  const [x,y]=demoPixel(extent.min,extent.min);
  const span=(extent.max-extent.min)*demoZoom, atlas=$("atlas");
  atlas.style.width=w*span+"px";atlas.style.height=h*span+"px";
  atlas.style.transform="translate("+x+"px,"+y+"px)";
}
function pointer(x,y) {
  if(!demo) return centre&&world(x,y);
  const [w,h]=size();return [demoCentre[0]+(x/w-.5)/demoZoom,demoCentre[1]+(y/h-.5)/demoZoom];
}
function routeSegment(a,b){
  // Clip the coloured line at the temperature crossing without extending past samples.
  if(filter!==null){
    if(Math.max(a.t,b.t)<filter)return;
    if((a.t<filter)!==(b.t<filter)){
      const f=(filter-a.t)/(b.t-a.t),cut={sx:a.sx+(b.sx-a.sx)*f,sy:a.sy+(b.sy-a.sy)*f,t:filter};
      if(a.t<filter)a=cut;else b=cut;
    }
  }
  if(Math.hypot(b.sx-a.sx,b.sy-a.sy)<.1)return;
  const g=ctx.createLinearGradient(a.sx,a.sy,b.sx,b.sy);
  g.addColorStop(0,"rgb("+tint(a.t)+")");g.addColorStop(1,"rgb("+tint(b.t)+")");
  ctx.lineWidth=7;ctx.lineCap="round";ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(a.sx,a.sy);ctx.lineTo(b.sx,b.sy);ctx.stroke();
}
function paintPoint(x,y,t,dot,label){
  const rgb=tint(t).join(",");
  if(dot){ctx.fillStyle="rgb("+rgb+")";ctx.beginPath();ctx.arc(x,y,3.5,0,2*Math.PI);ctx.fill();}
  if(label){
    const txt=Number(t.toFixed(1))+"°";ctx.font="600 13px system-ui";
    const w=ctx.measureText(txt).width+14;
    ctx.fillStyle="#fffef9";ctx.strokeStyle="rgb("+rgb+")";ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(x-w/2,y-11,w,22,9);ctx.fill();ctx.stroke();
    ctx.fillStyle="#252d31";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(txt,x,y);
  }
}
function here(x,y) {
  ctx.fillStyle="#555e6a38";ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#252d31";ctx.strokeStyle="white";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5.5,0,Math.PI*2);ctx.fill();ctx.stroke();
}
function openMark(mark) {
  detailMark=mark;focusedStop=visitAt(mark);draw();
  renderDetail(mark);
  $("detailSheet").showModal();
}
function renderDetail(mark) {
  $("detailName").textContent=pinLabel(mark);
  const v=visitAt(mark);
  $("visitStats").hidden=!v;
  if(v){
    $("visitLabel").textContent=msg(mark.auto?"Longest stop":"Longest stop nearby");
    $("visitDuration").textContent=Math.floor(v.seconds/60)+" "+msg("min");
    const fmt=n=>String(Number(n.toFixed(1)));
    $("visitTemp").textContent=Number.isFinite(v.low)&&Number.isFinite(v.high)
      ? (fmt(v.low)===fmt(v.high)?fmt(v.low):fmt(v.low)+"–"+fmt(v.high))+"°C"
      :msg("No saved readings");
  }
  const details=[msg(mark.auto?"Auto-detected":"Added manually")];
  if(!demo)details.push(unproject(mark.x,mark.y).map(v=>v.toFixed(5)).join(", "));
  $("detailMeta").textContent=details.join(" · ");
  $("detailMeta").hidden=!details.length;
}
function positionMarks(w,h) {
  const visible=new Set(),onMap=[];
  for(const mark of [...autoPins,...marks]) {
    if(!demo&&!centre)continue;
    const [x,y]=demo?demoPixel(mark.x,mark.y):screen(mark.x,mark.y);
    if(x<0||y<0||x>w||y>h)continue;
    visible.add(mark);onMap.push({mark,x,y});
  }
  const autos=onMap.filter(p=>p.mark.auto);
  const active=autos.find(p=>p.mark===focusedStop)||autos.reduce((a,p)=>!a||p.mark.seconds>a.mark.seconds?p:a,null);
  for(const {mark,x,y} of onMap){
    let button=pinButtons.get(mark);
    if(!button){
      button=document.createElement("button");
      button.type="button";button.className=mark.auto?"mapPin autoPin":"mapPin";
      if(mark.auto)button.append($("clockTemplate").content.cloneNode(true));
      button.onclick=()=>openMark(mark);
      pinButtons.set(mark,button);$("pins").append(button);
    }
    let label=pinLabel(mark);
    if(mark.auto){
      const duration=msg("Stopped {n} min",{n:Math.floor(mark.seconds/60)}),selected=active?.mark===mark;
      const caption=button.querySelector(".stopText");caption.textContent=duration;caption.hidden=!selected;
      button.classList.toggle("selectedStop",selected);button.classList.toggle("leftward",x>w-136);
      button.classList.toggle("downward",y<48);label+=" · "+duration;
    }
    // Separate coincident pins so the manual note and recorded visit remain tappable.
    const offset=!mark.auto&&autos.some(a=>Math.hypot(a.x-x,a.y-y)<32);
    button.setAttribute("aria-label",msg("Open pin: {label}",{label}));
    button.disabled=marking;button.style.left=(offset?Math.min(w-18,Math.max(18,x+(x>w-56?-28:28))):x)+"px";button.style.top=(offset?Math.min(h-4,y+16):y)+"px";
  }
  for(const [mark,button] of pinButtons)if(!visible.has(mark)){button.remove();pinButtons.delete(mark);}
}
function grid(w,h) {
  ctx.fillStyle="#e8e8e5";ctx.fillRect(0,0,w,h);
  const step=72, ox=centre ? (w/2-centre[0]/metres)%step : 0, oy=centre ? (h/2+centre[1]/metres)%step : 0;
  ctx.beginPath();for(let x=ox;x<w;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,h);} for(let y=oy;y<h;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y);}
  ctx.lineWidth=1;ctx.strokeStyle="#d6d7d4";ctx.stroke();
}
function draw() {
  const [w,h]=size();if(!w||!h)return;
  const ratio=Math.min(3,devicePixelRatio||1);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);if(!demo)grid(w,h);
  screenPoints=[];let message="";
  if(demo) {
    positionAtlas(w,h);
    const samples=examples.map(([a,b,t])=>{const [sx,sy]=demoPixel(a,b);return {sx,sy,t:Number(t.toFixed(1))};});
    for(let i=1;i<samples.length;i++)routeSegment(samples[i-1],samples[i]);
    screenPoints=samples.filter(p=>(filter===null||p.t>=filter)&&p.sx>=-12&&p.sx<=w+12&&p.sy>=-12&&p.sy<=h+12);
    screenPoints.forEach(p=>paintPoint(p.sx,p.sy,p.t,true,false));
    const labels=[];
    for(const t of [31,34,37,30,32,33,35,36,38]){
      const p=screenPoints.reduce((best,v)=>!best||Math.abs(v.t-t)<Math.abs(best.t-t)?v:best,null);
      if(p&&Math.abs(p.t-t)<.31&&p.sx>25&&p.sx<w-26&&p.sy>18&&p.sy<h-18&&!labels.some(q=>Math.abs(q.sx-p.sx)<80&&Math.abs(q.sy-p.sy)<52)){
        paintPoint(p.sx,p.sy,p.t,false,true);labels.push(p);if(labels.length===3)break;
      }
    }
    here(...demoPixel(...exampleHere));
  } else if(centre) {
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dt=b[6]-a[6];
      if(b[0]!==a[0]+1||dt<=0||dt>MAX_SAMPLE_GAP_S)continue;
      const u=project(a[1],a[2]),v=project(b[1],b[2]);
      if(Math.hypot(u[0]-v[0],u[1]-v[1])*Math.cos(a[1]*Math.PI/180)>dt*12+15)continue;
      const [ax,ay]=screen(...u),[bx,by]=screen(...v);
      routeSegment({sx:ax,sy:ay,t:a[3]},{sx:bx,sy:by,t:b[3]});
    }
    const occupied=new Set();const candidates=[];
    for(let i=points.length-1;i>=0;i--) {
      const p=points[i]; if(filter!==null && p[3]<filter)continue;
      const [sx,sy]=screen(...project(p[1],p[2]));if(sx< -28||sy< -28||sx>w+28||sy>h+28)continue;
      const cell=Math.floor(sx/14)+","+Math.floor(sy/14);if(occupied.has(cell))continue;occupied.add(cell);
      candidates.push({sx,sy,t:p[3],h:p[4],utc:p[5]});
    }
    candidates.slice().reverse().forEach(p=>paintPoint(p.sx,p.sy,p.t,true,false));
    const labels=[];for(const p of candidates) {
      if(!labels.some(a=>Math.abs(a.sx-p.sx)<66&&Math.abs(a.sy-p.sy)<36)) {paintPoint(p.sx,p.sy,p.t,false,true);labels.push(p);}
    } screenPoints=candidates;
    if(online && live?.gps==="fixed") here(...screen(...project(live.lat,live.lon)));
  }
  positionMarks(w,h);
  if(!screenPoints.length && (demo || online || points.length)) {
    if(filter!==null)message=msg("No samples in view at or above {t}°C",{t:filter});
    else if(!demo && !points.length)message=msg(live?.gps==="fixed"?"GPS fixed. Waiting for a sensor reading.":"Waiting for a GPS fix");
  }
  if(!demo&&!online&&!points.length)message=msg("Connect to the RiderHeat Wi-Fi network");
  $("empty").hidden=!message;$("empty").textContent=message;
  const tag=marking?"Tap the map to place a pin":!demo&&(points.length||centre)?"GPS track":"";
  $("mapLabel").hidden=!tag;$("mapLabel").textContent=msg(tag);
}
function update() {
  const d=online||demo ? live : null;
  $("gps").textContent=msg(demo?"GPS":!online?"Disconnected":d.gps==="fixed"?"GPS fixed":d.gps==="searching"?"Searching for GPS":"Waiting for GPS");
  if(!demo&&Number.isInteger(d?.sat)&&d.sat>=0)$("gps").textContent+=" · "+msg("{n} sats",{n:d.sat});
  $("coords").hidden=demo||!d||d.gps!=="fixed";
  $("coords").textContent=$("coords").hidden?"":"GPS  "+d.lat.toFixed(5)+", "+d.lon.toFixed(5);
  $("low").textContent=scaleLow+"°C";$("high").textContent=(scaleLow+8)+"°C";
  const panel=$("reading");
  if(Number.isFinite(d?.t))panel.style.setProperty("--sample-paper",d.t>=scaleLow+4?"#fffefa":"#fffefa");
  else panel.style.removeProperty("--sample-paper");
  $("temp").textContent=d?.t??"—";$("hum").textContent=d?.h??"—";
  $("place").textContent=msg(!demo&&d?.gps!=="fixed"?"Bike sensor":"Current location");
  $("device").textContent=msg(demo?"Sample data":online?(d.t==null?"Waiting for DHT11":"ESP32 connected"):(points.length?"Saved readings":"Waiting for ESP32"));
  $("lamp").textContent=d && !demo ? msg("LEDs {n}/15 · {time}/LED",{n:d.lit,time:d.segmentMs===3600000?msg("1 hr"):msg("{n} sec",{n:d.segmentMs/1000})}) : "";
  $("mark").disabled=!demo&&(!online||!centre);$("locate").disabled=!demo&&(!online||d?.gps!=="fixed");
  $("mark").lastChild.textContent=msg(marking?"Cancel pin":"Mark a waiting area");
  $("autoStatus").textContent=autoEnabled?msg("On · {n} min",{n:stopMinutes}):msg("Off");
  $("allCaption").hidden=filter!==null;$("all").hidden=filter===null;
  if(filter!==null){$("activeMinimum").textContent="≥ "+filter+"°C";$("all").setAttribute("aria-label",msg("Clear temperature filter, {t}°C or above",{t:filter}));}
  if(detailMark&&$("detailSheet").open)renderDetail(detailMark);
  if(flashUntil && Date.now()>flashUntil)say("");draw();
}
async function get(url) {
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4500);
  try{const r=await fetch(url,{cache:"no-store",signal:ctrl.signal});if(!r.ok)throw Error("HTTP "+r.status);return await r.json();}finally{clearTimeout(timer);}
}
async function poll() {
  if(reconnecting)return;reconnecting=true;
  try {
    const d=await get("/api/live");if(!Number.isFinite(d.session))throw Error("no sample");
    if(session!==d.session){if($("detailSheet").open)$("detailSheet").close();session=d.session;lastId=0;points=[];marks=[];autoPins=[];dismissed=[];stay=null;focusedStop=null;centre=null;follow=true;save();}
    live=d;online=true;scaleLow=Number.isFinite(d.scaleLow)?d.scaleLow:30;
    if(d.gps==="fixed" && Number.isFinite(d.lat)&&Number.isFinite(d.lon)&&(!centre||follow))centre=project(d.lat,d.lon);
    update();
    for(let batch=0;batch<6&&lastId<d.lastId;batch++) {
      const b=await get("/api/history?after="+lastId);
      if(b.session!==session||!Array.isArray(b.points)||!b.points.length) break;
      for(const p of b.points)if(Array.isArray(p)&&p.length>=7&&p[0]>lastId && p.slice(0,5).every(Number.isFinite)){lastId=p[0];points.push(p);detectSample(p);}
      if(points.length>3600)points=points.slice(-3600);
      if(!centre&&points.length){const p=points.at(-1);centre=project(p[1],p[2]);}
      save();
    }
  } catch {online=false;marking=false;if($("markSheet").open)$("markSheet").close();}
  finally {reconnecting=false;update();setTimeout(poll,1800);}
}
const field=$("threshold");
$("autoSettings").onclick=()=>{
  $("autoEnabled").checked=autoEnabled;
  $("stopMinutes").value=stopMinutes;
  $("stopMinutes").disabled=!autoEnabled;
  $("autoSheet").showModal();
};
$("autoEnabled").onchange=()=>{$("stopMinutes").disabled=!$("autoEnabled").checked;};
$("closeAuto").onclick=$("cancelAuto").onclick=()=>$("autoSheet").close();
$("autoForm").onsubmit=e=>{
  e.preventDefault();
  autoEnabled=$("autoEnabled").checked;
  if(autoEnabled)stopMinutes=$("stopMinutes").valueAsNumber;
  autoPins=autoPins.filter(p=>p.seconds>=stopMinutes*60);
  checkSavedSamples();save();$("autoSheet").close();update();
};
function showThreshold(){
  $("thresholdValue").textContent=field.value+"°C";field.setAttribute("aria-valuetext",field.value+"°C");
  $("stepDown").disabled=field.valueAsNumber<=Number(field.min);
  $("stepUp").disabled=field.valueAsNumber>=Number(field.max);
}
$("filter").onclick=()=>{field.value=filter??(scaleLow+5);showThreshold();$("filterSheet").showModal();};
field.oninput=showThreshold;
$("stepDown").onclick=()=>{field.stepDown();showThreshold();};
$("stepUp").onclick=()=>{field.stepUp();showThreshold();};
function setFilter(t){filter=t;marking=false;$("filterSheet").close();update();}
$("filterForm").onsubmit=e=>{
  e.preventDefault();
  if(Number.isFinite(field.valueAsNumber))setFilter(field.valueAsNumber);
};
$("closeFilter").onclick=()=>$("filterSheet").close();
$("all").onclick=$("reset").onclick=()=>setFilter(null);
$("locate").onclick=()=>{
  follow=true;
  if(demo){demoCentre=[.5,.5];demoZoom=1;}
  else if(live?.gps==="fixed")centre=project(live.lat,live.lon);
  draw();
};
function zoom(by){
  if(demo)demoZoom=Math.min(zoomRange.max,Math.max(zoomRange.min,demoZoom*by));
  else metres=Math.min(64,Math.max(.16,metres/by));
  draw();
}
$("plus").onclick=()=>zoom(1.55);$("minus").onclick=()=>zoom(1/1.55);
$("mark").onclick=()=>{marking=!marking;update();};
canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(e.clientX-drag.startX)+Math.abs(e.clientY-drag.startY)>5)drag.moved=true;
  if(drag.moved){if(demo){const [w,h]=size();demoCentre[0]-=dx/(w*demoZoom);demoCentre[1]-=dy/(h*demoZoom);}else if(centre){centre=[centre[0]-dx*metres,centre[1]+dy*metres];follow=false;}draw();}
  drag.x=e.clientX;drag.y=e.clientY;};
canvas.onpointercancel=()=>{drag=null;};
canvas.onpointerup=e=>{
  if(!drag)return;const moved=drag.moved;drag=null;if(moved)return;
  const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  const nearest=screenPoints.map(p=>({p,dist:Math.hypot(x-p.sx,y-p.sy)})).filter(v=>v.dist<22).sort((a,b)=>a.dist-b.dist)[0]?.p;
  if(!marking){if(nearest)say(()=>nearest.t+"°C"+(Number.isFinite(nearest.h)?" · "+msg("Humidity")+" "+nearest.h+"%":"")+(nearest.utc?" · "+nearest.utc.replace("T"," ").replace("Z"," UTC"):""));return;}
  const xy=pointer(x,y);if(!xy)return;
  selectedMark={x:xy[0],y:xy[1],};
  defaultNote=true;$("markName").value=msg("Waiting area");
  $("markCoord").hidden=demo;
  $("markCoord").textContent=demo?"":unproject(...xy).map(v=>v.toFixed(5)).join(", ");
  $("markSheet").showModal();
};
$("reselect").onclick=()=>$("markSheet").close();
$("confirm").onclick=()=>{if(!selectedMark)return;const label=$("markName").value.trim();if(!label){$("markName").focus();return;}
  const mark={...selectedMark,label,defaultLabel:defaultNote}; marks.push(mark);marks=marks.slice(-100);save();selectedMark=null;marking=false;$("markSheet").close();say(()=>msg("Saved: {label}",{label:pinLabel(mark)}));update();};
$("deleteMark").onclick=()=>{
  const list=detailMark?.auto?autoPins:marks;
  const i=list.indexOf(detailMark);
  if(i>=0){
    if(detailMark.auto)dismissed.push({x:detailMark.x,y:detailMark.y});
    const removed=list.splice(i,1)[0];save();say(()=>msg("Deleted: {label}",{label:pinLabel(removed)}));
  }
  $("detailSheet").close();update();
};
$("detailSheet").addEventListener("close",()=>{detailMark=null;});
translatePage();
$("atlas").hidden=!demo;
restore();
checkSavedSamples();save();
new ResizeObserver(draw).observe(canvas);
if(demo){live={t:exampleHere[2],h:62,gps:"fixed"};update();}else{update();poll();}
if(!demo&&window.isSecureContext&&"serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>say(()=>msg("Offline storage is not ready yet")));
