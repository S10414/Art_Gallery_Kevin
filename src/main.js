// 線上展間：應用程式入口
import * as THREE from 'three';
import { SUPABASE_CONFIG } from '../config.js';

function main(){
'use strict';
var $=function(s){return document.querySelector(s)};
var fade=$('#fade');

/* ---------- constants ---------- */
var W=8,H=6.4,RISE=2.3,ZF=20,ZB=-22,EYE=1.65;
var AR=1.9,ASP=3.7,AW=6.2,AD=8.5,AH=7.4;
var DOORZ=-12,DOORHW=1.2,DOORSP=2.7,WINZ=[8,-4]; // opening to the outside and the tall windows, all on the left (sunny) wall
// // arch half-width, arch springing height, apse width/depth/height
var SLOTS=[
  {wall:'L',z:16},{wall:'L',z:12},{wall:'R',z:12},{wall:'R',z:8},{wall:'L',z:4},{wall:'L',z:0},
  {wall:'R',z:0},{wall:'R',z:-4},{wall:'L',z:-8},{wall:'R',z:-12},{wall:'R',z:-16},{wall:'E',z:ZB-AD}
];
var N=SLOTS.length;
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
var maxAniso=renderer.capabilities.getMaxAnisotropy();
// r128 had no colour management and used hex material/light colours as linear values. The hall was tuned that way,
// so lin() keeps those exact values; images and canvases (art, placards, floor) are proper sRGB textures.
function lin(h){return new THREE.Color().setHex(h,THREE.LinearSRGBColorSpace);}
// r155+ lights are physical: no hidden ×π, point lights fall off with distance squared. These convert the old intensities.
var LEG=Math.PI, PT=Math.PI*0.55, PDECAY=0; // PT/PDECAY: matched against r128 screenshots

function tex(src){var t=new THREE.Texture(src);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=maxAniso;t.needsUpdate=true;return t;}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* ---------- room: tall nave lit from the left, with pilasters, an opening to the outside and an apse ---------- */
(function buildRoom(){
  var len=ZF-ZB, cz=(ZF+ZB)/2, DADO=1.0, WY0=1.25, WH=4.5, WHW=1.15;
  var wallM=new THREE.MeshLambertMaterial({color:lin(0xe9e6df),side:THREE.DoubleSide});
  var trim=new THREE.MeshLambertMaterial({color:lin(0xfaf8f3)}), gold=new THREE.MeshLambertMaterial({color:lin(0xa9843f)});
  var dark=new THREE.MeshLambertMaterial({color:lin(0x3a2a1c)}), lamp=new THREE.MeshBasicMaterial({color:lin(0xfffdf5)});
  var shade=new THREE.MeshLambertMaterial({color:lin(0xc9c6c0)});
  function box(m,w,h,d,x,y,z){var o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);scene.add(o);return o;}
  function plane(m,w,h,x,y,z,ry,rx){var o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);o.position.set(x,y,z);if(ry)o.rotation.y=ry;if(rx)o.rotation.x=rx;scene.add(o);return o;}
  function canvas(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}

  // --- weathered plank floor: uneven widths, grey-brown, worn pale down the middle of each board ---
  var c=canvas(1024,1024),g=c.getContext('2d'),r=mulberry(11),i,k,x,y;
  g.fillStyle='#2a211a';g.fillRect(0,0,1024,1024);
  x=0;
  while(x<1024){
    var pw=Math.min(58+Math.floor(r()*56),1024-x);if(1024-x-pw<40)pw=1024-x;
    var hue=24+r()*10,sat=10+r()*14,lig=27+r()*13,joint=Math.floor(r()*1024),two=r()>0.45;
    for(var part=0;part<(two?2:1);part++){
      var y0=part?joint:0,y1=two?(part?1024:joint):1024,l2=lig+(part?(r()-0.5)*8:0);
      g.fillStyle='hsl('+hue+','+sat+'%,'+l2+'%)';g.fillRect(x+2,y0+(part?2:0),pw-3,y1-y0-(two?2:0));
      var wg=g.createLinearGradient(x,0,x+pw,0);wg.addColorStop(0,'rgba(0,0,0,.28)');wg.addColorStop(.18,'rgba(225,205,175,.05)');
      wg.addColorStop(.5,'rgba(232,214,186,'+(0.08+r()*0.14)+')');wg.addColorStop(.85,'rgba(225,205,175,.04)');wg.addColorStop(1,'rgba(0,0,0,.3)');
      g.fillStyle=wg;g.fillRect(x+2,y0,pw-3,y1-y0);
    }
    for(k=0;k<pw*1.6;k++){var gx=x+2+r()*(pw-4),gy=r()*1024,gl=40+r()*240;
      g.fillStyle='rgba('+(r()>.5?'238,222,196':'18,11,6')+','+(0.03+r()*0.09)+')';g.fillRect(gx,gy,1+(r()>.9?1:0),gl);}
    for(k=0;k<3;k++){var ny=r()*1024;g.fillStyle='rgba(12,8,5,.55)';g.fillRect(x+7,ny,3,3);g.fillRect(x+pw-10,ny,3,3);}
    g.fillStyle='rgba(8,5,3,.9)';g.fillRect(x,0,2,1024);
    x+=pw;
  }
  for(k=0;k<70;k++){var bx=r()*1024,by=r()*1024,rx=40+r()*150,ry=20+r()*70,bg=g.createRadialGradient(bx,by,0,bx,by,rx);
    var pale=r()>.4;bg.addColorStop(0,pale?'rgba(226,208,180,.13)':'rgba(20,13,8,.2)');bg.addColorStop(1,'rgba(0,0,0,0)');
    g.save();g.translate(bx,by);g.scale(ry/rx,1);g.translate(-bx,-by);g.fillStyle=bg;g.fillRect(bx-rx,by-rx,rx*2,rx*2);g.restore();}
  function floorMat(w,l){var t=tex(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w/3.6,l/3.6);return new THREE.MeshPhongMaterial({map:t,shininess:18,specular:lin(0x2a241c)});}
  // --- dark panelled wainscot ---
  var cw=canvas(512,256),gw=cw.getContext('2d');r=mulberry(21);
  for(i=0;i<16;i++){gw.fillStyle='hsl('+(22+r()*8)+','+(18+r()*10)+'%,'+(14+r()*8)+'%)';gw.fillRect(i*32,0,32,256);gw.fillStyle='rgba(0,0,0,.5)';gw.fillRect(i*32,0,2,256);}
  for(k=0;k<2400;k++){gw.fillStyle='rgba('+(r()>.5?'215,188,150':'0,0,0')+','+(r()*0.09)+')';gw.fillRect(r()*512,r()*256,1,10+r()*70);}
  [[26,34,460,188]].forEach(function(q){ // one recessed panel per repeat
    gw.fillStyle='rgba(0,0,0,.2)';gw.fillRect(q[0],q[1],q[2],q[3]);
    gw.fillStyle='rgba(0,0,0,.6)';gw.fillRect(q[0],q[1],q[2],7);gw.fillRect(q[0],q[1],7,q[3]);
    gw.fillStyle='rgba(225,200,160,.22)';gw.fillRect(q[0],q[1]+q[3]-6,q[2],6);gw.fillRect(q[0]+q[2]-6,q[1],6,q[3]);});
  gw.fillStyle='rgba(0,0,0,.45)';gw.fillRect(0,0,512,10);gw.fillStyle='rgba(225,200,160,.14)';gw.fillRect(0,10,512,3);
  function dadoMat(l){var t=tex(cw);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(Math.max(1,Math.round(l/2)),1);return new THREE.MeshLambertMaterial({map:t});}
  // --- arched window + the pool of sun it throws ---
  var R=176,cx=192,sp=200;
  function archPath(gn){gn.beginPath();gn.moveTo(cx-R,768);gn.lineTo(cx-R,sp);gn.arc(cx,sp,R,Math.PI,0,false);gn.lineTo(cx+R,768);gn.closePath();}
  function bars(gn,scale){gn.lineCap='butt';
    gn.lineWidth=16*scale;gn.beginPath();gn.moveTo(cx,sp+4);gn.lineTo(cx,768);gn.moveTo(0,sp+8);gn.lineTo(384,sp+8);gn.stroke();
    gn.lineWidth=8*scale;gn.beginPath();[cx-R/2-6,cx+R/2+6].forEach(function(vx){gn.moveTo(vx,sp);gn.lineTo(vx,768);});
    for(var yy=sp+140;yy<760;yy+=140){gn.moveTo(0,yy);gn.lineTo(384,yy);}
    gn.moveTo(cx+96,sp);gn.arc(cx,sp,96,0,Math.PI,true);
    for(var q=1;q<6;q++){var an=Math.PI*q/6;gn.moveTo(cx-Math.cos(an)*96,sp-Math.sin(an)*96);gn.lineTo(cx-Math.cos(an)*R,sp-Math.sin(an)*R);}
    gn.stroke();}
  var cwin=canvas(384,768),gn=cwin.getContext('2d');
  archPath(gn);var gg=gn.createLinearGradient(0,0,0,768);gg.addColorStop(0,'#ffffff');gg.addColorStop(1,'#f6f8f9');gn.fillStyle=gg;gn.fill();
  gn.save();archPath(gn);gn.clip();gn.strokeStyle='#cfd0cc';bars(gn,1);gn.restore();
  gn.lineWidth=14;gn.strokeStyle='#f1eee7';archPath(gn);gn.stroke();
  var winM=new THREE.MeshBasicMaterial({map:tex(cwin),transparent:true,alphaTest:0.5});
  function sunTex(withBars){var cv=canvas(384,768),q=cv.getContext('2d'),tmp=canvas(384,768),t=tmp.getContext('2d');
    archPath(t);t.fillStyle='rgb(255,236,205)';t.fill();
    if(withBars){t.globalCompositeOperation='destination-out';t.strokeStyle='#000';t.save();archPath(t);t.clip();bars(t,1.5);t.restore();}
    if('filter' in q)q.filter='blur(7px)';q.drawImage(tmp,12,12,360,744);return tex(cv);}
  var KX=1,KZ=-0.22;   // KX=1: the pool on the floor is as long as the window is tall (1:1) // metres the light travels across (x) and along (z) the floor per metre it falls
  function sunPatch(zc,hw,y0,y1,t,op){
    function P(z,yy){return [-W/2+yy*KX,0.008,z+yy*KZ];}
    var a=P(zc+hw,y0),b=P(zc-hw,y0),cc=P(zc-hw,y1),d=P(zc+hw,y1),geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(a.concat(b,cc,d),3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geo.setIndex([0,1,2,0,2,3]);
    scene.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false})));
  }
  var sunBars=sunTex(true),sunOpen=sunTex(false);
  // --- skylight glazing ---
  var cs=canvas(256,256),gs=cs.getContext('2d');gs.fillStyle='#ffffff';gs.fillRect(0,0,256,256);gs.strokeStyle='#d9dad6';gs.lineWidth=8;
  gs.strokeRect(0,0,256,256);gs.lineWidth=4;gs.beginPath();gs.moveTo(128,0);gs.lineTo(128,256);gs.moveTo(0,128);gs.lineTo(256,128);gs.stroke();

  // --- floor and side walls (the left wall has the doorway cut out of it) ---
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(W,len),floorMat(W,len));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,0.002,cz);scene.add(floor);
  plane(wallM,len,H,W/2,H/2,cz,-Math.PI/2);
  function doorPath(o,grow){var hw=DOORHW+grow;o.moveTo(-DOORZ-hw,0);o.lineTo(-DOORZ-hw,DOORSP);o.absarc(-DOORZ,DOORSP,hw,Math.PI,0,true);o.lineTo(-DOORZ+hw,0);}
  var ls=new THREE.Shape();ls.moveTo(-ZF,0);ls.lineTo(-ZB,0);ls.lineTo(-ZB,H);ls.lineTo(-ZF,H);ls.lineTo(-ZF,0);
  var dh=new THREE.Path();doorPath(dh,0);dh.lineTo(-DOORZ-DOORHW,0);ls.holes.push(dh);
  var lw=new THREE.Mesh(new THREE.ShapeGeometry(ls,32),wallM);lw.rotation.y=Math.PI/2;lw.position.set(-W/2,0,0);scene.add(lw);
  function doorRing(grow,depth,m,x){var sh=new THREE.Shape();doorPath(sh,grow);sh.lineTo(-DOORZ+DOORHW,0);
    sh.lineTo(-DOORZ+DOORHW,DOORSP);sh.absarc(-DOORZ,DOORSP,DOORHW,0,Math.PI,false);sh.lineTo(-DOORZ-DOORHW,0);sh.lineTo(-DOORZ-DOORHW-grow,0);
    var o=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:depth,bevelEnabled:false,curveSegments:28}),m);o.rotation.y=Math.PI/2;o.position.set(x,0,0);scene.add(o);}
  doorRing(0.5,0.85,shade,-W/2-0.85);          // deep shaded reveal
  doorRing(0.2,0.07,trim,-W/2);                 // moulding on the hall side
  var outside=new THREE.Mesh(new THREE.PlaneGeometry(4.4,5.2),new THREE.MeshBasicMaterial({color:lin(0xffffff),fog:false}));
  outside.rotation.y=Math.PI/2;outside.position.set(-W/2-0.86,2.6,DOORZ);scene.add(outside);
  var sill=new THREE.Mesh(new THREE.PlaneGeometry(0.9,DOORHW*2),floorMat(0.9,DOORHW*2));sill.rotation.x=-Math.PI/2;sill.position.set(-W/2-0.43,0.003,DOORZ);scene.add(sill);

  // --- end walls with lunettes; the far one has an archway into the apse ---
  function endShape(hole){
    var sh=new THREE.Shape();sh.moveTo(-W/2,0);sh.lineTo(W/2,0);sh.lineTo(W/2,H);sh.absellipse(0,H,W/2,RISE,0,Math.PI,false,0);sh.lineTo(-W/2,0);
    if(hole){var hp=new THREE.Path();hp.moveTo(-AR,0);hp.lineTo(-AR,ASP);hp.absarc(0,ASP,AR,Math.PI,0,true);hp.lineTo(AR,0);hp.lineTo(-AR,0);sh.holes.push(hp);}
    return new THREE.ShapeGeometry(sh,40);
  }
  var back=new THREE.Mesh(endShape(true),wallM);back.position.set(0,0,ZB);scene.add(back);
  var front=new THREE.Mesh(endShape(false),wallM);front.position.set(0,0,ZF);front.rotation.y=Math.PI;scene.add(front);
  var ring=new THREE.Shape();ring.moveTo(-AR-0.32,0);ring.lineTo(-AR-0.32,ASP);ring.absarc(0,ASP,AR+0.32,Math.PI,0,true);ring.lineTo(AR+0.32,0);ring.lineTo(AR,0);
  ring.lineTo(AR,ASP);ring.absarc(0,ASP,AR,0,Math.PI,false);ring.lineTo(-AR,0);ring.lineTo(-AR-0.32,0);
  var arch=new THREE.Mesh(new THREE.ExtrudeGeometry(ring,{depth:0.5,bevelEnabled:false,curveSegments:32}),trim);arch.position.set(0,0,ZB-0.25);scene.add(arch);

  // --- barrel vault, ribs and skylight ---
  function arcStrip(a0,a1,z0,z1,rad,rise,seg,uRep,vRep){
    var pos=[],uv=[],idx=[],j;
    for(j=0;j<=seg;j++){var a=a0+(a1-a0)*j/seg,px=-rad*Math.cos(a),py=H+rise*Math.sin(a);
      pos.push(px,py,z0,px,py,z1);uv.push(j/seg*uRep,0,j/seg*uRep,vRep);}
    for(j=0;j<seg;j++){var q=j*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}
    var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();return geo;
  }
  scene.add(new THREE.Mesh(arcStrip(0,Math.PI,ZB,ZF,W/2,RISE,40,1,1),new THREE.MeshLambertMaterial({color:lin(0xf3f1ec),side:THREE.DoubleSide})));
  var st=tex(cs);st.wrapS=st.wrapT=THREE.RepeatWrapping;
  var A0=Math.PI*0.34,A1=Math.PI*0.66;
  scene.add(new THREE.Mesh(arcStrip(A0,A1,ZB+1,ZF-1,W/2-0.05,RISE-0.03,12,3,(len-2)/1.1),new THREE.MeshBasicMaterial({map:st,side:THREE.DoubleSide})));
  var ribM=new THREE.MeshLambertMaterial({color:lin(0xfaf8f3),side:THREE.DoubleSide});
  [A0,A1].forEach(function(a){box(trim,0.14,0.14,len-2,-(W/2-0.1)*Math.cos(a),H+(RISE-0.08)*Math.sin(a),cz);});
  var BAYS=[];for(var z=ZB+4;z<=ZF-2;z+=4)BAYS.push(z);            // pilaster lines: -18 … 18
  BAYS.forEach(function(z){scene.add(new THREE.Mesh(arcStrip(0,Math.PI,z-0.2,z+0.2,W/2-0.14,RISE-0.12,40,1,1),ribM));});

  // --- side walls: wainscot, cornice, pilasters, sconces ---
  function dadoRun(sd,z0,z1){var l=z1-z0,m=(z0+z1)/2,wx=sd*W/2;
    box(dadoMat(l),0.05,DADO,l,wx-sd*0.025,DADO/2,m);box(dark,0.09,0.06,l,wx-sd*0.045,DADO+0.03,m);box(dark,0.08,0.14,l,wx-sd*0.04,0.07,m);}
  dadoRun(1,ZB,ZF);dadoRun(-1,ZB,DOORZ-DOORHW-0.2);dadoRun(-1,DOORZ+DOORHW+0.2,ZF);
  [-1,1].forEach(function(dz){var zz=DOORZ+dz*(DOORHW-0.03);box(dark,0.9,DADO,0.05,-W/2-0.4,DADO/2,zz);box(dark,0.9,0.06,0.09,-W/2-0.4,DADO+0.03,zz);}); // wainscot returns into the doorway
  [-1,1].forEach(function(sd){
    var wx=sd*W/2;
    box(trim,0.26,0.16,len,wx-sd*0.13,H-0.08,cz);box(trim,0.16,0.14,len,wx-sd*0.08,H-0.23,cz);box(trim,0.08,0.1,len,wx-sd*0.04,H-0.35,cz);
    BAYS.forEach(function(z){
      box(trim,0.18,H-0.9,0.62,wx-sd*0.09,0.45+(H-0.9)/2,z);
      box(trim,0.26,0.3,0.74,wx-sd*0.13,0.45,z);box(trim,0.32,0.3,0.84,wx-sd*0.16,0.15,z);
      box(dark,0.3,0.22,0.78,wx-sd*0.15,H-0.56,z);box(dark,0.38,0.14,0.9,wx-sd*0.19,H-0.4,z);
      var gx=wx-sd*0.185,y0=0.85,y1=H-0.95;
      box(gold,0.012,y1-y0,0.03,gx,(y0+y1)/2,z-0.2);box(gold,0.012,y1-y0,0.03,gx,(y0+y1)/2,z+0.2);
      box(gold,0.012,0.03,0.43,gx,y0,z);box(gold,0.012,0.03,0.43,gx,y1,z);
      box(dark,0.2,0.1,0.1,wx-sd*0.28,3.55,z);box(dark,0.06,0.3,0.12,wx-sd*0.21,3.5,z);box(lamp,0.2,0.3,0.2,wx-sd*0.36,3.78,z);
    });
  });
  // tall windows on the sunny wall only, each with its pool of light; the doorway throws a bigger one
  WINZ.forEach(function(wz){plane(winM,WHW*2,WH,-W/2+0.012,WY0+WH/2,wz,Math.PI/2);box(trim,0.12,0.08,WHW*2+0.2,-W/2+0.06,WY0-0.03,wz);
    sunPatch(wz,WHW,WY0,WY0+WH,sunBars,0.85);});
  box(trim,W,0.16,0.26,0,H-0.08,ZF-0.13);box(trim,W,0.16,0.26,0,H-0.08,ZB+0.13);
  [-1,1].forEach(function(sd){var l=(W/2-AR-0.32),x=sd*(AR+0.32+l/2);box(dadoMat(l),l,DADO,0.05,x,DADO/2,ZB+0.03);box(dark,l,0.06,0.09,x,DADO+0.03,ZB+0.05);
    var l2=(AW/2-AR-0.32),x2=sd*(AR+0.32+l2/2);box(dadoMat(l2),l2,DADO,0.05,x2,DADO/2,ZB-0.03);box(dark,l2,0.06,0.09,x2,DADO+0.03,ZB-0.05);});
  box(dadoMat(W),W,DADO,0.05,0,DADO/2,ZF-0.025);box(dark,W,0.06,0.09,0,DADO+0.03,ZF-0.045);

  // --- apse beyond the archway, also lit from the left ---
  var az=ZB-AD/2,aEnd=ZB-AD;
  var af=new THREE.Mesh(new THREE.PlaneGeometry(AW,AD),floorMat(AW,AD));af.rotation.x=-Math.PI/2;af.position.set(0,0.002,az);scene.add(af);
  var apM=new THREE.MeshLambertMaterial({color:lin(0xf2efe9)});
  plane(apM,AD,AH,-AW/2,AH/2,az,Math.PI/2);plane(apM,AD,AH,AW/2,AH/2,az,-Math.PI/2);plane(apM,AW,AH,0,AH/2,aEnd,0);
  plane(new THREE.MeshLambertMaterial({color:lin(0xf8f6f1)}),AW,AD,0,AH,az,0,Math.PI/2);
  [-1,1].forEach(function(sd){var wx=sd*AW/2;
    box(dadoMat(AD),0.05,DADO,AD,wx-sd*0.025,DADO/2,az);box(dark,0.09,0.06,AD,wx-sd*0.045,DADO+0.03,az);box(trim,0.2,0.16,AD,wx-sd*0.1,AH-0.08,az);});
  plane(winM,2.6,5.0,-AW/2+0.012,WY0+2.5,az+0.6,Math.PI/2);box(trim,0.12,0.08,2.8,-AW/2+0.06,WY0-0.03,az+0.6);
  (function(){var keep=W;W=AW;sunPatch(az+0.6,1.3,WY0,WY0+4.7,sunBars,0.85);W=keep;})();
  box(dadoMat(AW),AW,DADO,0.05,0,DADO/2,aEnd+0.025);box(dark,AW,0.06,0.09,0,DADO+0.03,aEnd+0.045);box(trim,AW,0.16,0.2,0,AH-0.08,aEnd+0.1);

  // --- light: sun from high on the left, so the right wall is the bright one ---
  scene.add(new THREE.AmbientLight(lin(0xffffff),0.5*LEG));
  scene.add(new THREE.HemisphereLight(lin(0xffffff),lin(0x8a7458),0.26*LEG));
  var sun=new THREE.DirectionalLight(lin(0xfff1dc),0.42*LEG);sun.position.set(-9,10,4);scene.add(sun);
  [12,-4].forEach(function(z){var p=new THREE.PointLight(lin(0xfff3dd),0.12*PT,30,PDECAY);p.position.set(0,H+1.2,z);scene.add(p);});
  var dl=new THREE.PointLight(lin(0xfff0d6),0.25*PT,9,PDECAY);dl.position.set(-W/2+1.2,2.2,DOORZ);scene.add(dl);
  var ap=new THREE.PointLight(lin(0xffffff),0.4*PT,16,PDECAY);ap.position.set(-1,4.6,az);scene.add(ap);
})();

/* ---------- generative placeholder art ---------- */
var PALS=[['#1f3a5f','#e8d5b0','#c8553d','#f2efe6'],['#2d4a3e','#e9c46a','#f4a261','#264653'],['#3d2b3d','#e07a5f','#f2cc8f','#81b29a'],
  ['#0f2a3a','#3d8b9b','#f0e6d2','#d9843b'],['#4a2c2a','#d4a373','#faedcd','#606c38'],['#22223b','#9a8c98','#f2e9e4','#c9ada7'],
  ['#283618','#dda15e','#fefae0','#bc6c25'],['#1d3557','#a8dadc','#f1faee','#e63946'],['#2b2d42','#ef8354','#f7ede2','#84a59d']];
var SIZES=[[900,1100],[1200,900],[1000,1000],[900,1200],[1200,800],[1000,1250],[1200,900],[1000,1000],[1600,1000]];
function genArt(i){
  var sty=i===N-1?8:i%8,w=SIZES[sty][0],h=SIZES[sty][1],c=document.createElement('canvas');c.width=w;c.height=h;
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

/* ---------- frames ---------- */
var glowTex=(function(){var c=document.createElement('canvas');c.width=c.height=256;var g=c.getContext('2d');
  g.filter='blur(14px)';g.fillStyle='rgba(40,28,12,.5)';g.fillRect(40,40,176,176);g.filter='none';
  if(!('filter' in g)){var gr=g.createRadialGradient(128,128,60,128,128,128);gr.addColorStop(0,'rgba(40,28,12,.35)');gr.addColorStop(1,'rgba(40,28,12,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}
  return tex(c);})();
var unitPlane=new THREE.PlaneGeometry(1,1), unitBox=new THREE.BoxGeometry(1,1,0.08);
var frameMat=new THREE.MeshPhongMaterial({color:lin(0x2a2019),shininess:40,specular:lin(0x3a3026)}), lipMat=new THREE.MeshLambertMaterial({color:lin(0xa9843f)}), matMat=new THREE.MeshBasicMaterial({color:lin(0xfaf7f0)});
var works=[], pickables=[];

function defaultMeta(i){return {title:'示範作品 '+('0'+(i+1)).slice(-2),artist:'尚未命名',year:'',medium:'程式生成圖像',desc:DEF_DESC,img:null};}

SLOTS.forEach(function(s,i){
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

function applyImage(i,src){
  var s=SLOTS[i],iw=src.naturalWidth||src.width,ih=src.naturalHeight||src.height,a=iw/ih;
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
function drawPlacard(i){
  var s=SLOTS[i],m=works[i],g=s.pc.getContext('2d');
  g.fillStyle='#fffdf8';g.fillRect(0,0,512,320);g.strokeStyle='#b9b09c';g.lineWidth=6;g.strokeRect(3,3,506,314);
  g.fillStyle='#8a6a2a';g.font='600 26px -apple-system,"PingFang TC",sans-serif';g.fillText(('0'+(i+1)).slice(-2),36,58);
  g.fillStyle='#1b1916';var t=fitText(g,m.title||'未命名',440,50,'700');g.fillText(t,36,130);
  g.fillStyle='#4d483f';var by=[m.artist,m.year].filter(Boolean).join('　');by=fitText(g,by||' ',440,32,'500');g.fillText(by,36,190);
  g.fillStyle='#8a8375';var md=fitText(g,m.medium||' ',440,26,'500');g.fillText(md,36,244);
  s.plac.material.map.needsUpdate=true;
}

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
  var m=works[i],isDef=!m.img&&m.desc===DEF_DESC,opts='';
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

/* ---------- where you can walk: hall, archway, apse ---------- */
function walkable(x,z){
  var ax=Math.abs(x);
  if(z>=ZB+0.8){
    if(Math.abs(z-DOORZ)<=DOORHW-0.45)return x>=-W/2-0.25&&x<=W/2-0.75; // step into the doorway
    return ax<=W/2-0.75&&z<=ZF-0.8;
  }
  if(z>=ZB-0.8)return ax<=AR-0.6;
  return ax<=AW/2-0.75&&z>=ZB-AD+0.9;
}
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
