// 線上展間：應用程式入口
import * as THREE from 'three';
import { SUPABASE_CONFIG } from '../config.js';
import { W, ZF, ZB, EYE, AD, N } from './constants.js';
import { setMaxAnisotropy, lin } from './scene/textures.js';
import { buildRoom } from './scene/buildRoom.js';
import { frames, works, pickables, defaultMeta, isDefaultDesc, genArt, initFrames, applyImage, drawPlacard } from './scene/frames.js';
import { walkable } from './scene/walkable.js';

function main(){
'use strict';
var $=function(s){return document.querySelector(s)};
var fade=$('#fade');

var DEF_DESC=(SUPABASE_CONFIG&&SUPABASE_CONFIG.supabaseUrl)?'這個畫框還在等一件作品，目前掛的是示範畫面。':'這是預設的示範畫面。點「更換作品」上傳你自己的圖片，並填上標題、作者與介紹，它就會掛在這個畫框裡。';

/* ---------- renderer / scene ---------- */
var canvas=$('#gl');
var renderer;
try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,powerPreference:'high-performance'});}
catch(e){fade.textContent='這個瀏覽器無法啟用 WebGL';return;}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
var scene=new THREE.Scene();
scene.background=new THREE.Color(0xe9e4d8);
scene.fog=new THREE.Fog(lin(0xf1eee8),40,110);
var camera=new THREE.PerspectiveCamera(60,1,0.1,120);
camera.position.set(0,EYE,18.5);
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

buildRoom(scene);
initFrames(scene,{defaultDesc:DEF_DESC});
var SLOTS=frames; // runtime frame objects (position, size, meshes)
/* ---------- tour path ---------- */
var stops=[],trans=[],dummy=new THREE.PerspectiveCamera();
function qLook(px,py,pz,tx,ty,tz){dummy.position.set(px,py,pz);dummy.lookAt(tx,ty,tz);return dummy.quaternion.clone();}
function mkStop(px,py,pz,tx,ty,tz,slot){return {pos:new THREE.Vector3(px,py,pz),q:qLook(px,py,pz,tx,ty,tz),slot:slot};}
function buildStops(){
  var portrait=camera.aspect<0.9, vt=Math.tan(camera.fov*Math.PI/360), ht=vt*camera.aspect;
  stops=[mkStop(0,EYE,18.6,0,2.5,0,-1)];
  SLOTS.forEach(function(s,i){
    var fw=s.w+0.6,fh=s.h+0.6;
    var d=Math.max(fh/(2*vt),fw/(2*ht))*(portrait?1.2:1.3);
    d=Math.min(Math.max(d,2.6),s.wall==='E'?AD+7:W-2.2);
    var p=s.center.clone().addScaledVector(s.n,d);
    var ty=s.cy-(portrait?d*0.2:0);
    stops.push(mkStop(p.x,EYE,p.z,s.center.x,ty,s.center.z,i));
  });
  stops.push(mkStop(0,EYE,ZB-AD+3.2,0,2.6,ZF,-2));
  trans=[];
  for(var i=0;i<stops.length-1;i++){
    var A=stops[i],B=stops[i+1],mz=(A.pos.z+B.pos.z)/2;
    if(i===stops.length-2){trans.push({pos:new THREE.Vector3(1.4,EYE,mz),q:qLook(1.4,EYE,mz,8,EYE,mz)});}
    else{trans.push({pos:new THREE.Vector3(0,EYE,mz),q:qLook(0,EYE,mz,0,EYE+0.9,mz-6)});}
  }
}
var tPos=new THREE.Vector3(),tQ=new THREE.Quaternion();
function tourPose(p){
  var n=stops.length-1,f=Math.min(Math.max(p,0),1)*n,i=Math.min(Math.floor(f),n-1),u=f-i;
  var e=u*u*u*(u*(u*6-15)+10),A=stops[i],B=stops[i+1],T=trans[i],a=(1-e)*(1-e),b=2*(1-e)*e,c=e*e;
  tPos.set(a*A.pos.x+b*T.pos.x+c*B.pos.x,EYE,a*A.pos.z+b*T.pos.z+c*B.pos.z);
  if(e<0.5)tQ.copy(A.q).slerp(T.q,e*2);else tQ.copy(T.q).slerp(B.q,(e-0.5)*2);
}

/* ---------- layout / scroll ---------- */
var track=$('#track'),seg=1,VW=1,VH=1;
function resize(){
  VW=window.innerWidth;VH=window.innerHeight;
  renderer.setSize(VW,VH,false);
  camera.aspect=VW/VH;camera.fov=camera.aspect<0.9?70:58;camera.updateProjectionMatrix();
  buildStops();
  seg=Math.round(VH*0.9);
  track.style.height=((stops.length-1)*seg+VH)+'px';
}
function progress(){var max=(stops.length-1)*seg;return max>0?Math.min(Math.max((window.pageYOffset||0)/max,0),1):0;}
function goStop(i,instant){i=Math.min(Math.max(i,0),stops.length-1);
  try{window.scrollTo({top:i*seg,behavior:instant?'auto':'smooth'});}catch(e){window.scrollTo(0,i*seg);}}
function curStop(){return Math.round(progress()*(stops.length-1));}

/* ---------- caption ---------- */
var cap=$('#cap'),capIdx=-9;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function renderCap(idx){
  capIdx=idx;var st=stops[idx];
  if(st.slot===-1){cap.innerHTML='<div class="no">ENTRANCE</div><h2>歡迎來到展間</h2><p>向下滑動，鏡頭會帶你沿著長廊走過 '+N+' 件作品，最後穿過拱門。也可以切到「自由走動」自己逛。</p><div class="row"><button class="btn gold" data-a="start">開始導覽 ↓</button></div>';}
  else if(st.slot===-2){cap.innerHTML='<div class="no">END</div><h2>導覽結束</h2><p>回頭看看整個展廳，或是自己走一圈、把作品換成你的。</p><div class="row"><button class="btn gold" data-a="free">自由走動</button><button class="btn" data-a="top">回到入口</button></div>';}
  else{var m=works[st.slot];
    cap.innerHTML='<div class="no">'+('0'+(st.slot+1)).slice(-2)+' / '+('0'+N).slice(-2)+'</div><h2>'+esc(m.title||'未命名')+'</h2><div class="by">'+esc([m.artist,m.year,m.medium].filter(Boolean).join(' · '))+'</div><p>'+esc(m.desc)+'</p><div class="row"><button class="btn" data-a="info" data-i="'+st.slot+'">作品資訊</button>'+(canEdit()?'<button class="btn" data-a="edit" data-i="'+st.slot+'">更換作品</button>':'')+'</div>';}
}
cap.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;var a=b.dataset.a;
  if(a==='start')goStop(1);else if(a==='free')setMode('free');else if(a==='top')goStop(0);
  else if(a==='info')openSheet(+b.dataset.i,false);else if(a==='edit')openSheet(+b.dataset.i,true);});
$('#prev').onclick=function(){goStop(curStop()-1);};
$('#next').onclick=function(){goStop(curStop()+1);};

/* ---------- modes ---------- */
var mode='tour',yaw=0,pitch=0,eul=new THREE.Euler(0,0,0,'YXZ'),hint=$('#hint'),hintT;
var isTouch=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||('ontouchstart' in window);
if(isTouch)document.documentElement.classList.add('touch');
function setMode(m){
  if(m===mode)return;mode=m;
  $('#mTour').setAttribute('aria-pressed',m==='tour');$('#mFree').setAttribute('aria-pressed',m==='free');
  if(m==='free'){
    eul.setFromQuaternion(camera.quaternion,'YXZ');yaw=eul.y;pitch=eul.x;
    document.documentElement.classList.add('free');
    hint.textContent=isTouch?'左下搖桿移動 · 拖曳畫面轉頭 · 點畫作看介紹':'方向鍵／WASD 移動 · 觸控板雙指滑動前進與轉向 · 拖曳或 Q／E 轉頭 · 點畫作看介紹';
    hint.style.opacity=1;clearTimeout(hintT);hintT=setTimeout(function(){hint.style.opacity=0;},9000);
    canvas.focus({preventScroll:true});
  }else{
    document.documentElement.classList.remove('free');
    var best=0,bd=1e9;stops.forEach(function(s,i){var d=s.pos.distanceToSquared(camera.position);if(d<bd){bd=d;best=i;}});
    goStop(best,true);
    hots.forEach(function(h){h.style.display='none';});
  }
}
$('#mTour').onclick=function(){setMode('tour');};
$('#mFree').onclick=function(){setMode('free');};

/* ---------- input ---------- */
var keys={},joy={x:0,y:0};
window.addEventListener('keydown',function(e){
  if(ed){if(e.key==='Escape')ed.cancel();return;}
  if(sheetOpen){if(e.key==='Escape')closeSheet();return;}
  if(mode!=='free')return;var t=e.target.tagName;if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return;
  keys[e.code]=true;if(/^Arrow|Space/.test(e.code))e.preventDefault();});
window.addEventListener('keyup',function(e){keys[e.code]=false;});
window.addEventListener('blur',function(){keys={};});

// touchpad / mouse wheel walks in free mode: two-finger up-down = forward/back, left-right = turn
var wheel={fwd:0,turn:0};
canvas.addEventListener('wheel',function(e){
  if(mode!=='free')return;e.preventDefault();
  var u=e.deltaMode===1?32:e.deltaMode===2?VH:1,dx=e.deltaX*u,dy=e.deltaY*u;
  if(e.ctrlKey){wheel.fwd=Math.max(-2.2,Math.min(2.2,wheel.fwd-dy*0.05));return;}
  if(Math.abs(dy)>=Math.abs(dx))wheel.fwd=Math.max(-2.2,Math.min(2.2,wheel.fwd+dy*0.012));
  else wheel.turn=Math.max(-3,Math.min(3,wheel.turn-dx*0.02));
},{passive:false});
var ptr=null;
canvas.addEventListener('pointerdown',function(e){
  ptr={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now(),moved:0};
  if(mode==='free'){try{canvas.setPointerCapture(e.pointerId);}catch(_){ }canvas.classList.add('drag');}
});
canvas.addEventListener('pointermove',function(e){
  if(!ptr||e.pointerId!==ptr.id)return;
  var dx=e.clientX-ptr.x,dy=e.clientY-ptr.y;ptr.x=e.clientX;ptr.y=e.clientY;ptr.moved+=Math.abs(dx)+Math.abs(dy);
  if(mode==='free'){var k=0.0042;yaw+=dx*k;pitch=Math.min(Math.max(pitch+dy*k,-1.05),1.05);}
});
function endPtr(e){
  if(!ptr||e.pointerId!==ptr.id)return;var p=ptr;ptr=null;canvas.classList.remove('drag');
  lastMoved=e.type==='pointerup'?p.moved:99;
}
var lastMoved=0;
canvas.addEventListener('click',function(e){if(lastMoved<10)pick(e.clientX,e.clientY);lastMoved=0;});
canvas.addEventListener('pointerup',endPtr);canvas.addEventListener('pointercancel',endPtr);

var ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function pick(x,y){
  ndc.set(x/VW*2-1,-(y/VH)*2+1);ray.setFromCamera(ndc,camera);
  var hit=ray.intersectObjects(pickables,false)[0];
  if(hit&&hit.distance<16)openSheet(hit.object.userData.slot,false);
}

// joystick
(function(){
  var el=$('#joy'),knob=el.firstElementChild,id=null,R=40;
  function set(e){var r=el.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),l=Math.hypot(dx,dy);
    if(l>R){dx*=R/l;dy*=R/l;}joy.x=dx/R;joy.y=dy/R;knob.style.transform='translate('+dx+'px,'+dy+'px)';}
  function end(e){if(e.pointerId!==id)return;id=null;joy.x=joy.y=0;knob.style.transform='';}
  el.addEventListener('pointerdown',function(e){id=e.pointerId;try{el.setPointerCapture(id);}catch(_){ }set(e);e.preventDefault();});
  el.addEventListener('pointermove',function(e){if(e.pointerId===id)set(e);});
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
})();

/* ---------- hotspots (free mode annotations) ---------- */
var hotBox=$('#hots'),hots=[],hv=new THREE.Vector3(),toCam=new THREE.Vector3();
SLOTS.forEach(function(s,i){var b=document.createElement('button');b.className='hot';b.textContent=i+1;b.setAttribute('aria-label','作品 '+(i+1)+' 資訊');
  b.onclick=function(){openSheet(i,false);};hotBox.appendChild(b);hots.push(b);});
function updateHots(){
  for(var i=0;i<N;i++){
    var s=SLOTS[i],b=hots[i];
    toCam.copy(camera.position).sub(s.center);var dist=toCam.length();
    if(sheetOpen||dist>11||toCam.dot(s.n)<0.3){b.style.display='none';continue;}
    hv.set(s.w/2+0.15,s.h/2+0.15,0.1);s.grp.localToWorld(hv);hv.project(camera);
    if(hv.z>1||Math.abs(hv.x)>1.05||Math.abs(hv.y)>1.05){b.style.display='none';continue;}
    b.style.display='block';b.style.transform='translate('+((hv.x+1)/2*VW).toFixed(1)+'px,'+((1-hv.y)/2*VH).toFixed(1)+'px)';
  }
}

/* ---------- storage: shared (Supabase, if config.js is filled in) or this browser only ---------- */
var CFG=SUPABASE_CONFIG||{},SB=String(CFG.supabaseUrl||'').replace(/\/+$/,''),SBK=String(CFG.supabaseKey||''),BUCKET=CFG.bucket||'artworks';
var REMOTE=!!(SB&&SBK);
// Requests carry the public key; a signed-in admin's token is added for writes.
function sbHead(extra,tok){var h={apikey:SBK};if(tok)h.Authorization='Bearer '+tok;else if(!/^sb_/.test(SBK))h.Authorization='Bearer '+SBK;for(var k in extra)h[k]=extra[k];return h;}
var session=null,isAdmin=false;
try{session=JSON.parse(localStorage.getItem('gallery-auth')||'null');}catch(e){session=null;}
function saveSess(){try{if(session)localStorage.setItem('gallery-auth',JSON.stringify(session));else localStorage.removeItem('gallery-auth');}catch(e){}}
function setSess(j){session={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Date.now()+(j.expires_in||3600)*1000};saveSess();}
function authPost(path,body){
  return fetch(SB+'/auth/v1/'+path,{method:'POST',headers:{apikey:SBK,'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok){var e=new Error(j.msg||j.error_description||j.message||('HTTP '+r.status));e.code=j.error_code||j.error||'';throw e;}return j;});});
}
function token(){
  if(!session)return Promise.resolve(null);
  if(Date.now()<session.expires_at-60000)return Promise.resolve(session.access_token);
  return authPost('token?grant_type=refresh_token',{refresh_token:session.refresh_token}).then(function(j){setSess(j);return session.access_token;},
    function(){signOut();return null;});
}
function needToken(){return token().then(function(t){if(!t)throw new Error('not signed in');return t;});}
function signOut(){session=null;isAdmin=false;saveSess();updateAuthUI();}
// The first account to call claim_admin becomes the only admin; afterwards it just reports whether you are that account.
function checkAdmin(){
  return token().then(function(t){
    if(!t)return false;
    return fetch(SB+'/rest/v1/rpc/claim_admin',{method:'POST',headers:sbHead({'Content-Type':'application/json'},t),body:'{}'}).then(sbOk).then(function(r){return r.json();}).then(function(v){return v===true;});
  }).catch(function(){return false;}).then(function(v){isAdmin=v;updateAuthUI();return v;});
}
function canEdit(){return !REMOTE||isAdmin;}
function updateAuthUI(){
  var b=$('#upTop');if(!b)return;
  if(canEdit()){b.innerHTML='＋<span> 上傳作品</span>';b.setAttribute('aria-label','上傳作品');}
  else{b.textContent='登入';b.setAttribute('aria-label','管理員登入');}
  capIdx=-9;
}
function sbOk(r){if(!r.ok)return r.text().then(function(t){throw new Error('HTTP '+r.status+' '+t.slice(0,140));});return r;}
function dataURLtoBlob(u){var p=u.split(','),bin=atob(p[1]),n=bin.length,a=new Uint8Array(n);while(n--)a[n]=bin.charCodeAt(n);return new Blob([a],{type:'image/jpeg'});}
function storeAll(){
  if(!REMOTE)return dbAll();
  return fetch(SB+'/rest/v1/works?select=*',{headers:sbHead()}).then(sbOk).then(function(r){return r.json();}).then(function(rows){
    var out={};rows.forEach(function(w){out[w.slot]={title:w.title,artist:w.artist,year:w.year,medium:w.medium,desc:w.description,img:w.image_url};});return out;});
}
// v.img is either an existing URL or a fresh data: URL that still needs uploading; resolves to the saved record
function storeSave(i,v){
  if(!REMOTE)return dbPut(i,v).then(function(){return v;});
  var up=Promise.resolve(v.img);
  if(/^data:/.test(v.img)){
    var path='slot-'+i+'-'+Date.now()+'.jpg';
    up=needToken().then(function(t){return fetch(SB+'/storage/v1/object/'+BUCKET+'/'+path,{method:'POST',headers:sbHead({'Content-Type':'image/jpeg'},t),body:dataURLtoBlob(v.img)});})
      .then(sbOk).then(function(){return SB+'/storage/v1/object/public/'+BUCKET+'/'+path;});
  }
  return Promise.all([up,needToken()]).then(function(a){var url=a[0],tok=a[1];
    var row={slot:i,title:v.title,artist:v.artist,year:v.year,medium:v.medium,description:v.desc,image_url:url,updated_at:new Date().toISOString()};
    return fetch(SB+'/rest/v1/works?on_conflict=slot',{method:'POST',headers:sbHead({'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},tok),body:JSON.stringify(row)})
      .then(sbOk).then(function(){return {title:v.title,artist:v.artist,year:v.year,medium:v.medium,desc:v.desc,img:url};});
  });
}
function storeDel(i){
  if(!REMOTE)return dbDel(i);
  return needToken().then(function(t){return fetch(SB+'/rest/v1/works?slot=eq.'+i,{method:'DELETE',headers:sbHead({},t)});}).then(sbOk);
}
var dbp=null;
function db(){
  if(dbp)return dbp;
  dbp=new Promise(function(res,rej){try{var r=indexedDB.open('gallery3d-v1',1);
    r.onupgradeneeded=function(){r.result.createObjectStore('works');};
    r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};}catch(e){rej(e);}});
  return dbp;
}
function dbPut(i,v){return db().then(function(d){return new Promise(function(res,rej){var t=d.transaction('works','readwrite');t.objectStore('works').put(v,i);t.oncomplete=res;t.onerror=function(){rej(t.error);};});});}
function dbDel(i){return db().then(function(d){return new Promise(function(res){var t=d.transaction('works','readwrite');t.objectStore('works').delete(i);t.oncomplete=res;t.onerror=res;});});}
function dbAll(){return db().then(function(d){return new Promise(function(res,rej){var out={},t=d.transaction('works','readonly'),c=t.objectStore('works').openCursor();
  c.onsuccess=function(){var cur=c.result;if(cur){out[cur.key]=cur.value;cur.continue();}else res(out);};c.onerror=function(){rej(c.error);};});});}
function loadImg(url){return new Promise(function(res,rej){var im=new Image();if(!/^data:/.test(url))im.crossOrigin='anonymous';im.onload=function(){res(im);};im.onerror=function(){rej(new Error('img'));};im.src=url;});}
function fileToDataURL(file){
  return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result);};fr.onerror=function(){rej(fr.error);};fr.readAsDataURL(file);})
  .then(loadImg).then(function(im){
    var max=1600,w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,max/Math.max(w,h));
    var c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
    var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',0.88);
  });
}
function fileToImage(file){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result);};fr.onerror=function(){rej(fr.error);};fr.readAsDataURL(file);}).then(loadImg);}

/* ---------- image editor: straighten (4 corners), white balance, tame glare. Nothing else is changed. ---------- */
var ed=null;
function applyAdj(d,gn,hl){
  if(gn[0]===1&&gn[1]===1&&gn[2]===1&&hl===0)return;
  var t=158,kk=hl*0.75;
  for(var i=0;i<d.length;i+=4){
    var r=d[i]*gn[0],g=d[i+1]*gn[1],b=d[i+2]*gn[2];
    if(kk>0){var L=0.299*r+0.587*g+0.114*b;if(L>t){var f=(t+(L-t)*(1-kk))/L;r*=f;g*=f;b*=f;}}
    d[i]=r;d[i+1]=g;d[i+2]=b;
  }
}
function openEditor(img){
  return new Promise(function(resolve){
    var k=Math.min(1,2200/Math.max(img.naturalWidth,img.naturalHeight));
    var sw=Math.max(2,Math.round(img.naturalWidth*k)),sh=Math.max(2,Math.round(img.naturalHeight*k));
    var src=document.createElement('canvas');src.width=sw;src.height=sh;var sg=src.getContext('2d');
    sg.fillStyle='#fff';sg.fillRect(0,0,sw,sh);sg.drawImage(img,0,0,sw,sh);
    var S=sg.getImageData(0,0,sw,sh).data;
    var st={pts:[[0,0],[1,0],[1,1],[0,1]],gain:[1,1,1],hl:0,pick:false};
    var el=$('#editor');
    el.innerHTML='<div class="top"><b>校正圖片</b><p id="edMsg"></p></div>'+
      '<div class="stage"><canvas class="img"></canvas><canvas class="ov"></canvas></div>'+
      '<div class="ctl"><div class="r"><button class="eb" data-a="wb">白平衡：點選白色或灰色處</button><button class="eb" data-a="reset">全部還原</button></div>'+
      '<div class="r"><label>壓低反光<input type="range" id="edHl" min="0" max="100" value="0"></label></div>'+
      '<p class="tip">只做裁切拉正、白平衡和壓暗過亮處，不加濾鏡。反光沒辦法真的消掉，只能壓暗；拍的時候避開光源效果最好。</p>'+
      '<div class="r"><button class="eb go" data-a="ok">套用</button><button class="eb" data-a="cancel">取消</button></div></div>';
    el.classList.add('on');
    var MSG='拖曳四個角，對齊畫作的四個角落；畫框外的牆面會被裁掉並拉正。',msg=$('#edMsg');msg.textContent=MSG;
    var stage=el.querySelector('.stage'),cv=el.querySelector('.img'),ov=el.querySelector('.ov'),wbBtn=el.querySelector('[data-a=wb]');
    var dw=1,dh=1,ox=0,oy=0,base=null,dpr=Math.min(window.devicePixelRatio||1,2),SW=1,SH=1;
    function paint(){if(!base)return;var out=new ImageData(new Uint8ClampedArray(base.data),dw,dh);applyAdj(out.data,st.gain,st.hl);cv.getContext('2d').putImageData(out,0,0);}
    function X(p){return ox+p[0]*dw;}function Y(p){return oy+p[1]*dh;}
    function drawOv(){
      var g=ov.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,SW,SH);
      g.beginPath();g.rect(0,0,SW,SH);g.moveTo(X(st.pts[0]),Y(st.pts[0]));for(var i=1;i<4;i++)g.lineTo(X(st.pts[i]),Y(st.pts[i]));g.closePath();
      g.fillStyle='rgba(10,8,6,.6)';g.fill('evenodd');
      g.beginPath();g.moveTo(X(st.pts[0]),Y(st.pts[0]));for(i=1;i<4;i++)g.lineTo(X(st.pts[i]),Y(st.pts[i]));g.closePath();
      g.strokeStyle='#c9a45c';g.lineWidth=2;g.stroke();
      if(!st.pick)st.pts.forEach(function(p){g.beginPath();g.arc(X(p),Y(p),11,0,7);g.fillStyle='rgba(27,25,22,.55)';g.fill();g.strokeStyle='#fff';g.lineWidth=2.5;g.stroke();});
    }
    function layout(){
      var r=stage.getBoundingClientRect();SW=r.width;SH=r.height;var pad=26,sc=Math.min((SW-pad*2)/sw,(SH-pad*2)/sh);
      dw=Math.max(2,Math.round(sw*sc));dh=Math.max(2,Math.round(sh*sc));ox=Math.round((SW-dw)/2);oy=Math.round((SH-dh)/2);
      cv.width=dw;cv.height=dh;cv.style.left=ox+'px';cv.style.top=oy+'px';cv.style.width=dw+'px';cv.style.height=dh+'px';
      ov.width=Math.round(SW*dpr);ov.height=Math.round(SH*dpr);
      var g=cv.getContext('2d');g.drawImage(src,0,0,dw,dh);base=g.getImageData(0,0,dw,dh);paint();drawOv();
    }
    var drag=-1;
    function pos(e){var r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
    ov.onpointerdown=function(e){
      var q=pos(e),u=(q[0]-ox)/dw,v=(q[1]-oy)/dh;
      if(st.pick){
        if(u<0||u>1||v<0||v>1)return;
        var cx=Math.round(u*(sw-1)),cy=Math.round(v*(sh-1)),n=0,a=[0,0,0],rad=Math.max(2,Math.round(sw/250));
        for(var y=Math.max(0,cy-rad);y<=Math.min(sh-1,cy+rad);y++)for(var x=Math.max(0,cx-rad);x<=Math.min(sw-1,cx+rad);x++){var o=(y*sw+x)*4;a[0]+=S[o];a[1]+=S[o+1];a[2]+=S[o+2];n++;}
        var gr=(a[0]+a[1]+a[2])/3;
        if(gr/n<24){msg.textContent='這裡太暗了，請改點比較亮的白色或灰色區域。';return;}
        st.gain=a.map(function(c){return Math.min(2,Math.max(0.5,gr/Math.max(c,1)));});
        st.pick=false;wbBtn.classList.remove('on');wbBtn.textContent='白平衡已校正，可再點一次重選';msg.textContent=MSG;paint();drawOv();return;
      }
      var best=-1,bd=34*34;st.pts.forEach(function(p,i){var d=(X(p)-q[0])*(X(p)-q[0])+(Y(p)-q[1])*(Y(p)-q[1]);if(d<bd){bd=d;best=i;}});
      drag=best;if(drag>=0){try{ov.setPointerCapture(e.pointerId);}catch(_){ }e.preventDefault();}
    };
    ov.onpointermove=function(e){if(drag<0)return;var q=pos(e);st.pts[drag]=[Math.min(1,Math.max(0,(q[0]-ox)/dw)),Math.min(1,Math.max(0,(q[1]-oy)/dh))];drawOv();};
    ov.onpointerup=ov.onpointercancel=function(){drag=-1;};
    $('#edHl').oninput=function(){st.hl=this.value/100;paint();};
    function close(v){el.classList.remove('on');el.innerHTML='';window.removeEventListener('resize',layout);ed=null;resolve(v);}
    function finish(){
      var P=st.pts.map(function(p){return [p[0]*(sw-1),p[1]*(sh-1)];});
      function D(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
      var ow=(D(P[0],P[1])+D(P[3],P[2]))/2,oh=(D(P[0],P[3])+D(P[1],P[2]))/2;
      if(ow<16||oh<16){msg.textContent='框選的範圍太小了，請把四個角拉開一點。';return;}
      var sc=Math.min(1,1600/Math.max(ow,oh));ow=Math.round(ow*sc);oh=Math.round(oh*sc);
      // square-to-quad homography: (u,v) in the output maps to a point inside the dragged quad
      var x0=P[0][0],y0=P[0][1],x1=P[1][0],y1=P[1][1],x2=P[2][0],y2=P[2][1],x3=P[3][0],y3=P[3][1];
      var dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3,den=dx1*dy2-dx2*dy1,hg=0,hh=0;
      if(Math.abs(den)<1e-6){msg.textContent='四個角的位置不太對，請重新拖曳。';return;}
      if(Math.abs(sx)>1e-9||Math.abs(sy)>1e-9){hg=(sx*dy2-dx2*sy)/den;hh=(dx1*sy-sx*dy1)/den;}
      var a=x1-x0+hg*x1,b=x3-x0+hh*x3,c=x0,d=y1-y0+hg*y1,e=y3-y0+hh*y3,f=y0;
      var out=new ImageData(ow,oh),O=out.data,i=0;
      for(var y=0;y<oh;y++){var v=(y+0.5)/oh;for(var x=0;x<ow;x++,i+=4){var u=(x+0.5)/ow,w=hg*u+hh*v+1,fx=(a*u+b*v+c)/w,fy=(d*u+e*v+f)/w;
        if(fx<0)fx=0;else if(fx>sw-1.001)fx=sw-1.001;if(fy<0)fy=0;else if(fy>sh-1.001)fy=sh-1.001;
        var ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,o=(iy*sw+ix)*4,o2=o+sw*4,w00=(1-tx)*(1-ty),w10=tx*(1-ty),w01=(1-tx)*ty,w11=tx*ty;
        O[i]=S[o]*w00+S[o+4]*w10+S[o2]*w01+S[o2+4]*w11;O[i+1]=S[o+1]*w00+S[o+5]*w10+S[o2+1]*w01+S[o2+5]*w11;
        O[i+2]=S[o+2]*w00+S[o+6]*w10+S[o2+2]*w01+S[o2+6]*w11;O[i+3]=255;}}
      applyAdj(O,st.gain,st.hl);
      var oc=document.createElement('canvas');oc.width=ow;oc.height=oh;oc.getContext('2d').putImageData(out,0,0);
      close(oc.toDataURL('image/jpeg',0.9));
    }
    el.onclick=function(ev){var b=ev.target.closest('button');if(!b)return;var a=b.dataset.a;
      if(a==='wb'){st.pick=!st.pick;wbBtn.classList.toggle('on',st.pick);msg.textContent=st.pick?'點一下畫面中「本來應該是白色或中性灰」的地方，例如畫紙留白或白色畫框。':MSG;drawOv();}
      else if(a==='reset'){st.pts=[[0,0],[1,0],[1,1],[0,1]];st.gain=[1,1,1];st.hl=0;st.pick=false;$('#edHl').value=0;wbBtn.classList.remove('on');wbBtn.textContent='白平衡：點選白色或灰色處';msg.textContent=MSG;paint();drawOv();}
      else if(a==='ok')finish();else if(a==='cancel')close(null);};
    ed={cancel:function(){close(null);}};
    window.addEventListener('resize',layout);layout();
  });
}
function restore(){
  return storeAll().then(function(all){
    var jobs=Object.keys(all).map(function(k){var i=+k,v=all[k];if(!(i>=0&&i<N)||!v)return null;
      works[i]={title:v.title||'',artist:v.artist||'',year:v.year||'',medium:v.medium||'',desc:v.desc||'',img:v.img||null};
      drawPlacard(i);
      return v.img?loadImg(v.img).then(function(im){applyImage(i,im);}).catch(function(){works[i].img=null;}):null;});
    return Promise.all(jobs);
  }).catch(function(e){if(REMOTE)toast('共用儲存連線失敗，目前顯示示範作品');if(window.console)console.warn(e);});
}

/* ---------- sheet: info + upload ---------- */
function toast(t){hint.textContent=t;hint.style.display='block';hint.style.top='62px';hint.style.bottom='auto';hint.style.opacity=1;clearTimeout(hintT);hintT=setTimeout(function(){hint.style.opacity=0;hint.style.display='';hint.style.top='';hint.style.bottom='';},6000);}
var sheet=$('#sheet'),veil=$('#veil'),sheetOpen=false,pendingImg=null,lastFocus=null;
function openSheet(i,edit){
  if(edit&&!canEdit()){openLogin();return;}
  if(!sheetOpen)lastFocus=document.activeElement;
  sheetOpen=true;pendingImg=null;sheet.classList.add('on');veil.classList.add('on');keys={};
  if(i==='login')renderLogin();else edit?renderEdit(i):renderView(i);sheet.scrollTop=0;
  var f=sheet.querySelector(i==='login'?'#lEmail':edit?'#fTitle':'.x');if(f&&!isTouch)f.focus();
}
function closeSheet(){sheetOpen=false;sheet.classList.remove('on');veil.classList.remove('on');if(lastFocus&&lastFocus.focus)try{lastFocus.focus({preventScroll:true});}catch(e){}}
veil.onclick=closeSheet;
function openLogin(){openSheet('login',false);}
function renderLogin(){
  sheet.innerHTML='<button class="x" aria-label="關閉">×</button><div class="no">管理員</div><h3>登入後上傳作品</h3>'+
    '<p class="desc" style="margin-bottom:6px">所有人都能參觀；只有展間的管理員可以更換作品。</p>'+
    '<form id="lf" novalidate><label for="lEmail">Email</label><input type="text" inputmode="email" autocomplete="username" id="lEmail" maxlength="120">'+
    '<label for="lPass">密碼</label><input type="password" autocomplete="current-password" id="lPass" maxlength="72" style="width:100%;font:15px var(--sans);padding:10px 12px;border:1px solid #c9c2b3;border-radius:6px;background:#fff;color:#1b1916">'+
    '<div class="err" id="lErr" role="alert"></div>'+
    '<div class="acts"><button class="b" type="submit">登入</button><button class="b o" type="button" data-a="signup">第一次使用：建立帳號</button></div></form>'+
    '<p class="note">第一個建立帳號並登入的人會成為這個展間唯一的管理員。建立帳號後會收到一封確認信，點信裡的連結再回來登入（連結開出來的頁面打不開是正常的）。</p>';
  var err=$('#lErr'),form=$('#lf');
  function val(){var e=$('#lEmail').value.trim(),p=$('#lPass').value;if(!/^\S+@\S+\.\S+$/.test(e)){err.textContent='請輸入 Email。';return null;}if(p.length<8){err.textContent='密碼至少 8 個字元。';return null;}return {email:e,password:p};}
  function busy(b){[].forEach.call(form.querySelectorAll('button'),function(x){x.disabled=b;});}
  function after(j){setSess(j);return checkAdmin().then(function(ok){
    if(ok){closeSheet();toast('已登入，可以上傳與更換作品');}
    else{signOut();busy(false);err.textContent='這個帳號不是管理員，沒有上傳權限。';}});}
  function msg(e){var c=e.code||'';return c==='invalid_credentials'?'Email 或密碼不對。':c==='email_not_confirmed'?'請先點確認信裡的連結，再回來登入。':c==='user_already_exists'?'這個 Email 已經建立過帳號，請直接登入。':/rate|429/i.test(c+e.message)?'嘗試太多次，請稍後再試。':'沒有成功：'+e.message;}
  form.onsubmit=function(ev){ev.preventDefault();err.textContent='';var v=val();if(!v)return;busy(true);
    authPost('token?grant_type=password',v).then(after).catch(function(e){busy(false);err.textContent=msg(e);});};
  sheet.onclick=function(ev){var b=ev.target.closest('button');if(!b)return;
    if(b.classList.contains('x')){closeSheet();return;}
    if(b.dataset.a==='signup'){err.textContent='';var v=val();if(!v)return;busy(true);
      authPost('signup',v).then(function(j){if(j.access_token)return after(j);busy(false);err.style.color='#3b6b3b';err.textContent='確認信已寄出。點信裡的連結後，回來按「登入」。';})
        .catch(function(e){busy(false);err.style.color='';err.textContent=msg(e);});}};
}
function artURL(i){var m=works[i];if(m.img)return m.img;try{return SLOTS[i].art.material.map.image.toDataURL('image/jpeg',.8);}catch(e){return '';}}
function renderView(i){
  var m=works[i];
  sheet.innerHTML='<button class="x" aria-label="關閉">×</button><img class="pv" alt="" src="'+artURL(i)+'">'+
    '<div class="no">作品 '+('0'+(i+1)).slice(-2)+'</div><h3>'+esc(m.title||'未命名')+'</h3>'+
    '<div class="by">'+esc([m.artist,m.year].filter(Boolean).join(' · '))+'</div><div class="med">'+esc(m.medium)+'</div>'+
    '<p class="desc">'+esc(m.desc)+'</p><div class="acts">'+(canEdit()?'<button class="b" data-a="edit">更換／編輯作品</button>':'')+'<button class="b o" data-a="close">關閉</button></div>';
  sheet.onclick=function(ev){var b=ev.target.closest('button');if(!b)return;
    if(b.dataset.a==='edit')openSheet(i,true);else closeSheet();};
}
function renderEdit(i){
  var m=works[i],isDef=!m.img&&isDefaultDesc(m.desc),opts='';
  for(var k=0;k<N;k++)opts+='<option value="'+k+'"'+(k===i?' selected':'')+'>第 '+(k+1)+' 號畫框'+(k===N-1?'（端牆大幅）':'')+(works[k].img?' · 已掛你的作品':'')+'</option>';
  sheet.innerHTML='<button class="x" aria-label="關閉">×</button><div class="no">上傳作品</div><h3>掛上你的作品</h3>'+
    '<form id="f" novalidate><label for="fSlot">畫框位置</label><select id="fSlot">'+opts+'</select>'+
    '<label>作品圖片</label><div class="drop'+(m.img?' has':'')+'" id="drop" role="button" tabindex="0">'+(m.img?'已有圖片，點這裡可更換':'點這裡選擇圖片（JPG／PNG）')+'</div>'+
    '<input type="file" id="fFile" accept="image/*" hidden>'+
    '<label for="fTitle">標題</label><input type="text" id="fTitle" maxlength="60" value="'+esc(isDef?'':m.title)+'" placeholder="作品名稱">'+
    '<div class="two"><div><label for="fArtist">作者</label><input type="text" id="fArtist" maxlength="40" value="'+esc(isDef?'':m.artist)+'"></div>'+
    '<div><label for="fYear">年份</label><input type="text" id="fYear" maxlength="20" value="'+esc(m.year)+'"></div></div>'+
    '<label for="fMed">媒材／尺寸</label><input type="text" id="fMed" maxlength="60" value="'+esc(isDef?'':m.medium)+'" placeholder="例：壓克力、畫布，60 × 80 cm">'+
    '<label for="fDesc">作品介紹</label><textarea id="fDesc" maxlength="600" placeholder="這件作品想說什麼？">'+esc(isDef?'':m.desc)+'</textarea>'+
    '<div class="err" id="fErr" role="alert"></div>'+
    '<div class="acts"><button class="b" type="submit">儲存並掛上</button><button class="b o" type="button" data-a="close">取消</button>'+
    (isDef?'':'<button class="b t" type="button" data-a="reset">恢復示範作品</button>')+(REMOTE?'<button class="b t" type="button" data-a="logout">登出</button>':'')+'</div></form>'+
    '<p class="note">'+(REMOTE?'作品會存到共用空間，所有打開這個網站的人都看得到。':'作品只存在你這台裝置的瀏覽器裡，其他人打開這個頁面看不到，換裝置或清除瀏覽資料後也會消失。')+'</p>';
  var file=$('#fFile'),drop=$('#drop'),err=$('#fErr');
  drop.onclick=function(){file.click();};
  drop.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();file.click();}};
  file.onchange=function(){var f=file.files&&file.files[0];if(!f)return;err.textContent='';drop.textContent='處理中…';
    fileToImage(f).then(openEditor).then(function(u){file.value='';
        if(!u){drop.textContent=pendingImg?'已選擇圖片，點這裡可重選':(m.img?'已有圖片，點這裡可更換':'點這裡選擇圖片（JPG／PNG）');return;}
        pendingImg=u;drop.classList.add('has');drop.textContent='已校正：'+f.name;})
      .catch(function(){pendingImg=null;drop.textContent='點這裡選擇圖片（JPG／PNG）';err.textContent='這個檔案讀不出來，請換一張 JPG 或 PNG。';});};
  $('#fSlot').onchange=function(){var keep=pendingImg;renderEdit(+this.value);if(keep){pendingImg=keep;var d=$('#drop');d.classList.add('has');d.textContent='已選擇圖片';}};
  sheet.onclick=function(ev){var b=ev.target.closest('button');if(!b)return;
    if(b.classList.contains('x')||b.dataset.a==='close')closeSheet();
    else if(b.dataset.a==='logout'){signOut();closeSheet();toast('已登出');}
    else if(b.dataset.a==='reset'){b.disabled=true;
      storeDel(i).then(function(){works[i]=defaultMeta(i);applyImage(i,genArt(i));drawPlacard(i);afterChange(i);closeSheet();})
        .catch(function(){b.disabled=false;err.textContent='移除失敗，請稍後再試。';});}};
  $('#f').onsubmit=function(ev){
    ev.preventDefault();
    var img=pendingImg||m.img;
    if(!img){err.textContent='請先選一張作品圖片。';return;}
    var v={title:$('#fTitle').value.trim()||'未命名',artist:$('#fArtist').value.trim(),year:$('#fYear').value.trim(),medium:$('#fMed').value.trim(),desc:$('#fDesc').value.trim(),img:img};
    var btn=this.querySelector('button[type=submit]');btn.disabled=true;btn.textContent=REMOTE?'上傳中…':'儲存中…';err.textContent='';
    function done(saved,im){works[i]=saved;applyImage(i,im);drawPlacard(i);afterChange(i);closeSheet();}
    loadImg(img).then(function(im){
      return storeSave(i,v).then(function(saved){done(saved,im);},function(e){
        if(REMOTE){btn.disabled=false;btn.textContent='儲存並掛上';err.textContent='上傳到共用空間失敗，請稍後再試。';if(window.console)console.warn(e);}
        else{done(v,im);toast('這個瀏覽器無法儲存，重新整理後作品會消失');}
      });
    },function(){btn.disabled=false;btn.textContent='儲存並掛上';err.textContent='圖片載入失敗，請再選一次。';});
  };
}
function afterChange(i){buildStops();capIdx=-9;if(mode==='tour')goStop(i+1);}
$('#upTop').onclick=function(){if(!canEdit()){openLogin();return;}var i=0;for(var k=0;k<N;k++){if(!works[k].img){i=k;break;}}openSheet(i,true);};

/* ---------- loop ---------- */
var clock=new THREE.Clock(),prog=$('#bar-prog'),fq=new THREE.Quaternion(),reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
function frame(){
  requestAnimationFrame(frame);
  var dt=Math.min(clock.getDelta(),0.05);
  if(mode==='tour'){
    var p=progress();tourPose(p);
    var k=reduce?1:1-Math.exp(-dt*5.5);
    camera.position.lerp(tPos,k);camera.quaternion.slerp(tQ,k);
    prog.style.width=(p*100).toFixed(2)+'%';
    var f=p*(stops.length-1),idx=Math.round(f),near=Math.abs(f-idx)<0.27;
    if(near&&idx!==capIdx)renderCap(idx);
    cap.classList.toggle('on',near&&!sheetOpen);
  }else{
    if(!sheetOpen){
      var turn=(keys.KeyQ?1:0)-(keys.KeyE?1:0);yaw+=turn*1.7*dt+wheel.turn*dt;
      var fw=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;
      var st=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x;
      var l=Math.hypot(fw,st);if(l>1){fw/=l;st/=l;}
      fw+=wheel.fwd;var wd=Math.exp(-dt*7);wheel.fwd*=wd;wheel.turn*=wd;
      var sp=3.3*dt,sy=Math.sin(yaw),cy=Math.cos(yaw);
      var ox=camera.position.x,oz=camera.position.z,nx=ox+(-sy*fw+cy*st)*sp,nz=oz+(-cy*fw-sy*st)*sp;
      if(walkable(nx,nz)){ox=nx;oz=nz;}else if(walkable(nx,oz)){ox=nx;}else if(walkable(ox,nz)){oz=nz;}
      camera.position.x=ox;camera.position.z=oz;
      camera.position.y=EYE;
    }
    eul.set(pitch,yaw,0,'YXZ');fq.setFromEuler(eul);camera.quaternion.slerp(fq,reduce?1:1-Math.exp(-dt*18));
    updateHots();
  }
  renderer.render(scene,camera);
}

/* ---------- boot ---------- */
resize();
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',function(){setTimeout(resize,200);});
tourPose(0);camera.position.copy(tPos);camera.quaternion.copy(tQ);
renderCap(0);
updateAuthUI();
if(REMOTE&&session)checkAdmin();
restore().then(function(){buildStops();capIdx=-9;});
frame();
fade.style.opacity=0;
window.__galleryReady=true;
}
main();
