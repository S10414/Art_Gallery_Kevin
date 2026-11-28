// 展廳建築：挑高筒形拱頂與天窗、白色壁柱、深色木腰牆、舊木地板、左側落地拱窗與戶外開口、盡頭的後殿。
// 全部用程式產生幾何與貼圖，不載入外部模型。
import * as THREE from 'three';
import { W, H, RISE, ZF, ZB, AR, ASP, AW, AD, AH, DOORZ, DOORHW, DOORSP, WINZ } from '../constants.js';
import { tex, lin, mulberry } from './textures.js';

// r155 起燈光改為物理單位：環境光／半球光／平行光少了內建的 ×π，點光源改成依距離平方衰減。
// LEG 補回 ×π；PT 與 PDECAY 是對照 r128 截圖調出來的點光源換算值。
const LEG = Math.PI, PT = Math.PI * 0.55, PDECAY = 0;

// 陽光從左上方照進來：光每下降 1 公尺，在地上往右（x）走 KX、往深處（z）走 KZ。
// KX = 1 讓地上的光影和窗戶 1:1（等長）。
const KX = 1, KZ = -0.22;

// 在牆 x = wallX 上、中心 z = zc、半寬 hw、從高度 y0 到 y1 的窗，投在地上的光影
export function sunPatch(parent, wallX, zc, hw, y0, y1, texture, opacity) {
  const P = (z, yy) => [wallX + yy * KX, 0.008, z + yy * KZ];
  const a = P(zc + hw, y0), b = P(zc - hw, y0), c = P(zc - hw, y1), d = P(zc + hw, y1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(a.concat(b, c, d), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: texture, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false
  }));
  parent.add(mesh);
  return mesh;
}

// 建好整個展廳，加進 scene，並回傳包住所有物件的 Group
export function buildRoom(scene) {
  const root = new THREE.Group();
  root.name = 'gallery-room';
  var len=ZF-ZB, cz=(ZF+ZB)/2, DADO=1.0, WY0=1.25, WH=4.5, WHW=1.15;
  var wallM=new THREE.MeshLambertMaterial({color:lin(0xe9e6df),side:THREE.DoubleSide});
  var trim=new THREE.MeshLambertMaterial({color:lin(0xfaf8f3)}), gold=new THREE.MeshLambertMaterial({color:lin(0xa9843f)});
  var dark=new THREE.MeshLambertMaterial({color:lin(0x3a2a1c)}), lamp=new THREE.MeshBasicMaterial({color:lin(0xfffdf5)});
  var shade=new THREE.MeshLambertMaterial({color:lin(0xc9c6c0)});
  function box(m,w,h,d,x,y,z){var o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);root.add(o);return o;}
  function plane(m,w,h,x,y,z,ry,rx){var o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);o.position.set(x,y,z);if(ry)o.rotation.y=ry;if(rx)o.rotation.x=rx;root.add(o);return o;}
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
  var sunBars=sunTex(true);
  // --- skylight glazing ---
  var cs=canvas(256,256),gs=cs.getContext('2d');gs.fillStyle='#ffffff';gs.fillRect(0,0,256,256);gs.strokeStyle='#d9dad6';gs.lineWidth=8;
  gs.strokeRect(0,0,256,256);gs.lineWidth=4;gs.beginPath();gs.moveTo(128,0);gs.lineTo(128,256);gs.moveTo(0,128);gs.lineTo(256,128);gs.stroke();

  // --- floor and side walls (the left wall has the doorway cut out of it) ---
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(W,len),floorMat(W,len));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,0.002,cz);root.add(floor);
  plane(wallM,len,H,W/2,H/2,cz,-Math.PI/2);
  function doorPath(o,grow){var hw=DOORHW+grow;o.moveTo(-DOORZ-hw,0);o.lineTo(-DOORZ-hw,DOORSP);o.absarc(-DOORZ,DOORSP,hw,Math.PI,0,true);o.lineTo(-DOORZ+hw,0);}
  var ls=new THREE.Shape();ls.moveTo(-ZF,0);ls.lineTo(-ZB,0);ls.lineTo(-ZB,H);ls.lineTo(-ZF,H);ls.lineTo(-ZF,0);
  var dh=new THREE.Path();doorPath(dh,0);dh.lineTo(-DOORZ-DOORHW,0);ls.holes.push(dh);
  var lw=new THREE.Mesh(new THREE.ShapeGeometry(ls,32),wallM);lw.rotation.y=Math.PI/2;lw.position.set(-W/2,0,0);root.add(lw);
  function doorRing(grow,depth,m,x){var sh=new THREE.Shape();doorPath(sh,grow);sh.lineTo(-DOORZ+DOORHW,0);
    sh.lineTo(-DOORZ+DOORHW,DOORSP);sh.absarc(-DOORZ,DOORSP,DOORHW,0,Math.PI,false);sh.lineTo(-DOORZ-DOORHW,0);sh.lineTo(-DOORZ-DOORHW-grow,0);
    var o=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:depth,bevelEnabled:false,curveSegments:28}),m);o.rotation.y=Math.PI/2;o.position.set(x,0,0);root.add(o);}
  doorRing(0.5,0.85,shade,-W/2-0.85);          // deep shaded reveal
  doorRing(0.2,0.07,trim,-W/2);                 // moulding on the hall side
  var outside=new THREE.Mesh(new THREE.PlaneGeometry(4.4,5.2),new THREE.MeshBasicMaterial({color:lin(0xffffff),fog:false}));
  outside.rotation.y=Math.PI/2;outside.position.set(-W/2-0.86,2.6,DOORZ);root.add(outside);
  var sill=new THREE.Mesh(new THREE.PlaneGeometry(0.9,DOORHW*2),floorMat(0.9,DOORHW*2));sill.rotation.x=-Math.PI/2;sill.position.set(-W/2-0.43,0.003,DOORZ);root.add(sill);

  // --- end walls with lunettes; the far one has an archway into the apse ---
  function endShape(hole){
    var sh=new THREE.Shape();sh.moveTo(-W/2,0);sh.lineTo(W/2,0);sh.lineTo(W/2,H);sh.absellipse(0,H,W/2,RISE,0,Math.PI,false,0);sh.lineTo(-W/2,0);
    if(hole){var hp=new THREE.Path();hp.moveTo(-AR,0);hp.lineTo(-AR,ASP);hp.absarc(0,ASP,AR,Math.PI,0,true);hp.lineTo(AR,0);hp.lineTo(-AR,0);sh.holes.push(hp);}
    return new THREE.ShapeGeometry(sh,40);
  }
  var back=new THREE.Mesh(endShape(true),wallM);back.position.set(0,0,ZB);root.add(back);
  var front=new THREE.Mesh(endShape(false),wallM);front.position.set(0,0,ZF);front.rotation.y=Math.PI;root.add(front);
  var ring=new THREE.Shape();ring.moveTo(-AR-0.32,0);ring.lineTo(-AR-0.32,ASP);ring.absarc(0,ASP,AR+0.32,Math.PI,0,true);ring.lineTo(AR+0.32,0);ring.lineTo(AR,0);
  ring.lineTo(AR,ASP);ring.absarc(0,ASP,AR,0,Math.PI,false);ring.lineTo(-AR,0);ring.lineTo(-AR-0.32,0);
  var arch=new THREE.Mesh(new THREE.ExtrudeGeometry(ring,{depth:0.5,bevelEnabled:false,curveSegments:32}),trim);arch.position.set(0,0,ZB-0.25);root.add(arch);

  // --- barrel vault, ribs and skylight ---
  function arcStrip(a0,a1,z0,z1,rad,rise,seg,uRep,vRep){
    var pos=[],uv=[],idx=[],j;
    for(j=0;j<=seg;j++){var a=a0+(a1-a0)*j/seg,px=-rad*Math.cos(a),py=H+rise*Math.sin(a);
      pos.push(px,py,z0,px,py,z1);uv.push(j/seg*uRep,0,j/seg*uRep,vRep);}
    for(j=0;j<seg;j++){var q=j*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}
    var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();return geo;
  }
  root.add(new THREE.Mesh(arcStrip(0,Math.PI,ZB,ZF,W/2,RISE,40,1,1),new THREE.MeshLambertMaterial({color:lin(0xf3f1ec),side:THREE.DoubleSide})));
  var st=tex(cs);st.wrapS=st.wrapT=THREE.RepeatWrapping;
  var A0=Math.PI*0.34,A1=Math.PI*0.66;
  root.add(new THREE.Mesh(arcStrip(A0,A1,ZB+1,ZF-1,W/2-0.05,RISE-0.03,12,3,(len-2)/1.1),new THREE.MeshBasicMaterial({map:st,side:THREE.DoubleSide})));
  var ribM=new THREE.MeshLambertMaterial({color:lin(0xfaf8f3),side:THREE.DoubleSide});
  [A0,A1].forEach(function(a){box(trim,0.14,0.14,len-2,-(W/2-0.1)*Math.cos(a),H+(RISE-0.08)*Math.sin(a),cz);});
  var BAYS=[];for(var z=ZB+4;z<=ZF-2;z+=4)BAYS.push(z);            // pilaster lines: -18 … 18
  BAYS.forEach(function(z){root.add(new THREE.Mesh(arcStrip(0,Math.PI,z-0.2,z+0.2,W/2-0.14,RISE-0.12,40,1,1),ribM));});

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
    sunPatch(root,-W/2,wz,WHW,WY0,WY0+WH,sunBars,0.85);});
  box(trim,W,0.16,0.26,0,H-0.08,ZF-0.13);box(trim,W,0.16,0.26,0,H-0.08,ZB+0.13);
  [-1,1].forEach(function(sd){var l=(W/2-AR-0.32),x=sd*(AR+0.32+l/2);box(dadoMat(l),l,DADO,0.05,x,DADO/2,ZB+0.03);box(dark,l,0.06,0.09,x,DADO+0.03,ZB+0.05);
    var l2=(AW/2-AR-0.32),x2=sd*(AR+0.32+l2/2);box(dadoMat(l2),l2,DADO,0.05,x2,DADO/2,ZB-0.03);box(dark,l2,0.06,0.09,x2,DADO+0.03,ZB-0.05);});
  box(dadoMat(W),W,DADO,0.05,0,DADO/2,ZF-0.025);box(dark,W,0.06,0.09,0,DADO+0.03,ZF-0.045);

  // --- apse beyond the archway, also lit from the left ---
  var az=ZB-AD/2,aEnd=ZB-AD;
  var af=new THREE.Mesh(new THREE.PlaneGeometry(AW,AD),floorMat(AW,AD));af.rotation.x=-Math.PI/2;af.position.set(0,0.002,az);root.add(af);
  var apM=new THREE.MeshLambertMaterial({color:lin(0xf2efe9)});
  plane(apM,AD,AH,-AW/2,AH/2,az,Math.PI/2);plane(apM,AD,AH,AW/2,AH/2,az,-Math.PI/2);plane(apM,AW,AH,0,AH/2,aEnd,0);
  plane(new THREE.MeshLambertMaterial({color:lin(0xf8f6f1)}),AW,AD,0,AH,az,0,Math.PI/2);
  [-1,1].forEach(function(sd){var wx=sd*AW/2;
    box(dadoMat(AD),0.05,DADO,AD,wx-sd*0.025,DADO/2,az);box(dark,0.09,0.06,AD,wx-sd*0.045,DADO+0.03,az);box(trim,0.2,0.16,AD,wx-sd*0.1,AH-0.08,az);});
  plane(winM,2.6,5.0,-AW/2+0.012,WY0+2.5,az+0.6,Math.PI/2);box(trim,0.12,0.08,2.8,-AW/2+0.06,WY0-0.03,az+0.6);
  sunPatch(root,-AW/2,az+0.6,1.3,WY0,WY0+4.7,sunBars,0.85);
  box(dadoMat(AW),AW,DADO,0.05,0,DADO/2,aEnd+0.025);box(dark,AW,0.06,0.09,0,DADO+0.03,aEnd+0.045);box(trim,AW,0.16,0.2,0,AH-0.08,aEnd+0.1);

  // --- light: sun from high on the left, so the right wall is the bright one ---
  root.add(new THREE.AmbientLight(lin(0xffffff),0.5*LEG));
  root.add(new THREE.HemisphereLight(lin(0xffffff),lin(0x8a7458),0.26*LEG));
  var sun=new THREE.DirectionalLight(lin(0xfff1dc),0.42*LEG);sun.position.set(-9,10,4);root.add(sun);
  [12,-4].forEach(function(z){var p=new THREE.PointLight(lin(0xfff3dd),0.12*PT,30,PDECAY);p.position.set(0,H+1.2,z);root.add(p);});
  var dl=new THREE.PointLight(lin(0xfff0d6),0.25*PT,9,PDECAY);dl.position.set(-W/2+1.2,2.2,DOORZ);root.add(dl);
  var ap=new THREE.PointLight(lin(0xffffff),0.4*PT,16,PDECAY);ap.position.set(-1,4.6,az);root.add(ap);
  scene.add(root);
  return root;
}
