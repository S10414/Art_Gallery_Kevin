// 畫框：依圖片比例縮放、牆上的說明牌、尚未上傳時顯示的程式生成示範畫（genArt）。
import * as THREE from 'three';
import { W, SLOTS, N } from '../constants.js';
import { tex, lin, mulberry } from './textures.js';

// frames[i]：第 i 個畫框的位置、尺寸與 3D 物件；works[i]：掛在上面的作品資料；pickables：可點擊的物件
export const frames = [];
export const works = [];
export const pickables = [];
let DEF_DESC = '';

export function defaultMeta(i){
  if(SLOTS[i].type==='sculpture')return {title:'示範雕塑 '+(i+1),artist:'尚未命名',year:'',medium:'程式生成雕塑',desc:DEF_DESC,img:null,mediaType:'glb',yaw:0,size:null};
  return {title:'示範作品 '+('0'+(i+1)).slice(-2),artist:'尚未命名',year:'',medium:'程式生成圖像',desc:DEF_DESC,img:null,mediaType:'image'};
}
export function isDefaultDesc(d){return d===DEF_DESC;}

var PALS=[['#1f3a5f','#e8d5b0','#c8553d','#f2efe6'],['#2d4a3e','#e9c46a','#f4a261','#264653'],['#3d2b3d','#e07a5f','#f2cc8f','#81b29a'],
  ['#0f2a3a','#3d8b9b','#f0e6d2','#d9843b'],['#4a2c2a','#d4a373','#faedcd','#606c38'],['#22223b','#9a8c98','#f2e9e4','#c9ada7'],
  ['#283618','#dda15e','#fefae0','#bc6c25'],['#1d3557','#a8dadc','#f1faee','#e63946'],['#2b2d42','#ef8354','#f7ede2','#84a59d']];
var SIZES=[[900,1100],[1200,900],[1000,1000],[900,1200],[1200,800],[1000,1250],[1200,900],[1000,1000],[1600,1000]];
export function genArt(i){
  var sty=SLOTS[i].wall==='E'?8:i%8,w=SIZES[sty][0],h=SIZES[sty][1],c=document.createElement('canvas');c.width=w;c.height=h;
  var g=c.getContext('2d'),r=mulberry(101+i*17),P=PALS[(i<8?i:i+4)%PALS.length],k,x,y;
  g.fillStyle=P[3];g.fillRect(0,0,w,h);
  switch(sty){
  case 0: // colour bands
    var ys=[0.06,0.44,0.5,0.94];
    g.fillStyle=P[0];g.fillRect(w*.08,h*ys[0],w*.84,h*(ys[1]-ys[0]));
    g.fillStyle=P[2];g.fillRect(w*.08,h*ys[2],w*.84,h*(ys[3]-ys[2]));break;
  case 1: // concentric arcs
    g.fillStyle=P[0];g.fillRect(0,0,w,h);
    for(k=12;k>0;k--){g.beginPath();g.arc(w*.35,h*.62,k*58,0,7);g.fillStyle=P[k%4];g.fill();}break;
  case 2: // flowing lines
    g.fillStyle=P[1];g.fillRect(0,0,w,h);g.lineWidth=5;
    for(k=0;k<46;k++){g.beginPath();g.strokeStyle=P[k%3===0?2:0];var ph=r()*6;
      for(x=0;x<=w;x+=20){y=h*(k/46)+Math.sin(x/170+ph+k*.12)*46;x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}break;
  case 3: // grid
    var cell=w/6;for(y=0;y<h/cell;y++)for(x=0;x<6;x++){g.fillStyle=P[Math.floor(r()*4)];g.fillRect(x*cell,y*cell,cell,cell);
      if(r()>.55){g.fillStyle=P[Math.floor(r()*4)];g.beginPath();g.arc(x*cell+cell/2,y*cell+cell/2,cell*.32,0,7);g.fill();}}break;
  case 4: // dots
    g.fillStyle=P[2];g.fillRect(0,0,w,h);
    for(k=0;k<170;k++){g.fillStyle=P[Math.floor(r()*2)];g.globalAlpha=.55+r()*.45;g.beginPath();g.arc(r()*w,r()*h,8+r()*46,0,7);g.fill();}g.globalAlpha=1;break;
  case 5: // diagonal stripes
    g.save();g.translate(w/2,h/2);g.rotate(-.6);for(k=-20;k<20;k++){g.fillStyle=P[(k+40)%4];g.fillRect(k*70,-h*1.2,70,h*2.4);}g.restore();break;
  case 6: // soft blobs
    g.fillStyle=P[2];g.fillRect(0,0,w,h);
    for(k=0;k<9;k++){x=r()*w;y=r()*h;var rad=220+r()*320,gr=g.createRadialGradient(x,y,0,x,y,rad);
      gr.addColorStop(0,P[k%4]);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.globalAlpha=.8;g.fillRect(0,0,w,h);}g.globalAlpha=1;break;
  case 7: // triangles
    var s=125;for(y=0;y<h/s+1;y++)for(x=0;x<w/s+1;x++){g.fillStyle=P[Math.floor(r()*4)];g.beginPath();
      if(r()>.5){g.moveTo(x*s,y*s);g.lineTo(x*s+s,y*s);g.lineTo(x*s,y*s+s);}else{g.moveTo(x*s+s,y*s);g.lineTo(x*s+s,y*s+s);g.lineTo(x*s,y*s+s);}g.fill();}break;
  default: // horizon
    var sky=g.createLinearGradient(0,0,0,h*.62);sky.addColorStop(0,P[0]);sky.addColorStop(1,P[1]);g.fillStyle=sky;g.fillRect(0,0,w,h*.62);
    g.fillStyle=P[2];g.beginPath();g.arc(w*.68,h*.5,h*.16,0,7);g.fill();
    for(k=0;k<5;k++){g.fillStyle=k%2?P[3]:P[0];g.globalAlpha=.5+k*.1;g.beginPath();g.moveTo(0,h);
      for(x=0;x<=w;x+=40)g.lineTo(x,h*(.6+k*.07)+Math.sin(x/260+k*2)*h*.035);g.lineTo(w,h);g.fill();}g.globalAlpha=1;
  }
  // canvas grain
  for(k=0;k<5000;k++){g.fillStyle='rgba('+(r()>.5?'255,255,255':'0,0,0')+','+(r()*.05)+')';g.fillRect(r()*w,r()*h,2,2);}
  return c;
}


function makeGlowTex(){var c=document.createElement('canvas');c.width=c.height=256;var g=c.getContext('2d');
  g.filter='blur(14px)';g.fillStyle='rgba(40,28,12,.5)';g.fillRect(40,40,176,176);g.filter='none';
  if(!('filter' in g)){var gr=g.createRadialGradient(128,128,60,128,128,128);gr.addColorStop(0,'rgba(40,28,12,.35)');gr.addColorStop(1,'rgba(40,28,12,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}
  return tex(c);}

let unitPlane, unitBox, frameMat, lipMat, matMat, glowTex;

// 建立所有畫框並掛上示範畫；defaultDesc 是示範畫的介紹文字
export function initFrames(scene, { defaultDesc }) {
DEF_DESC = defaultDesc;
glowTex = makeGlowTex();
unitPlane=new THREE.PlaneGeometry(1,1); unitBox=new THREE.BoxGeometry(1,1,0.08);
frameMat=new THREE.MeshPhongMaterial({color:lin(0x2a2019),shininess:40,specular:lin(0x3a3026)}); lipMat=new THREE.MeshLambertMaterial({color:lin(0xa9843f)}); matMat=new THREE.MeshBasicMaterial({color:lin(0xfaf7f0)});
SLOTS.forEach(function(def,i){
  if(def.type!=='painting')return;
  var s={type:'painting',wall:def.wall,z:def.z};frames[i]=s;
  var end=s.wall==='E';
  s.maxW=end?3.2:2.0; s.maxH=end?2.4:1.9; s.cy=end?2.45:2.25;
  var grp=new THREE.Group();
  if(s.wall==='L'){grp.position.set(-W/2+0.01,s.cy,s.z);grp.rotation.y=Math.PI/2;s.n=new THREE.Vector3(1,0,0);}
  else if(s.wall==='R'){grp.position.set(W/2-0.01,s.cy,s.z);grp.rotation.y=-Math.PI/2;s.n=new THREE.Vector3(-1,0,0);}
  else{grp.position.set(0,s.cy,s.z+0.01);s.n=new THREE.Vector3(0,0,1);}
  s.center=grp.position.clone();
  s.glow=new THREE.Mesh(unitPlane,new THREE.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.75,depthWrite:false}));s.glow.position.set(0.03,-0.07,0.006);
  s.lip=new THREE.Mesh(unitBox,lipMat);s.lip.position.z=0.045;
  s.frame=new THREE.Mesh(unitBox,frameMat);s.frame.position.z=0.05;
  s.mat=new THREE.Mesh(unitPlane,matMat);s.mat.position.z=0.092;
  s.art=new THREE.Mesh(unitPlane,new THREE.MeshBasicMaterial({color:lin(0xffffff)}));s.art.position.z=0.096;s.art.userData.slot=i;
  s.pc=document.createElement('canvas');s.pc.width=512;s.pc.height=320;
  s.plac=new THREE.Mesh(new THREE.PlaneGeometry(0.44,0.275),new THREE.MeshBasicMaterial({map:tex(s.pc)}));
  s.plac.userData.slot=i;
  grp.add(s.glow,s.lip,s.frame,s.mat,s.art,s.plac);scene.add(grp);s.grp=grp;
  pickables.push(s.art,s.plac);
  works[i]=defaultMeta(i);
  applyImage(i,genArt(i));
  drawPlacard(i);
});

return frames;
}

export function applyImage(i,src){
  var s=frames[i],iw=src.naturalWidth||src.width,ih=src.naturalHeight||src.height,a=iw/ih;
  var w=s.maxW,h=w/a;if(h>s.maxH){h=s.maxH;w=h*a;}
  s.w=w;s.h=h;
  if(s.art.material.map)s.art.material.map.dispose();
  s.art.material.map=tex(src);s.art.material.needsUpdate=true;
  s.art.scale.set(w,h,1);s.mat.scale.set(w+0.2,h+0.2,1);s.frame.scale.set(w+0.3,h+0.3,1);s.lip.scale.set(w+0.215,h+0.215,1.06);
  s.glow.scale.set((w+0.3)*1.45,(h+0.3)*1.45,1);
  s.plac.position.set(w/2+0.15+0.3,1.36-s.cy,0.06);
}
function fitText(g,t,maxW,size,weight){
  var f;do{f=weight+' '+size+'px "Noto Serif TC","PingFang TC",serif';g.font=f;size-=2;}while(g.measureText(t).width>maxW&&size>20);
  if(g.measureText(t).width>maxW){while(t.length>1&&g.measureText(t+'…').width>maxW)t=t.slice(0,-1);t+='…';}
  return t;
}
export function drawPlacard(i){
  var s=frames[i],m=works[i],g=s.pc.getContext('2d');
  g.fillStyle='#fffdf8';g.fillRect(0,0,512,320);g.strokeStyle='#b9b09c';g.lineWidth=6;g.strokeRect(3,3,506,314);
  g.fillStyle='#8a6a2a';g.font='600 26px -apple-system,"PingFang TC",sans-serif';g.fillText(('0'+(i+1)).slice(-2),36,58);
  g.fillStyle='#1b1916';var t=fitText(g,m.title||'未命名',440,50,'700');g.fillText(t,36,130);
  g.fillStyle='#4d483f';var by=[m.artist,m.year].filter(Boolean).join('　');by=fitText(g,by||' ',440,32,'500');g.fillText(by,36,190);
  g.fillStyle='#8a8375';var md=fitText(g,m.medium||' ',440,26,'500');g.fillText(md,36,244);
  s.plac.material.map.needsUpdate=true;
}

