// Visual gate is 960 x 540 with extra background for the camera.
const cinemaData=/*CINEMA*/;
const films=Object.entries(cinemaData.effects).map(([id,m])=>({id,...m,group:id.startsWith('CAM')?'Камера':'Переходы'}));
const makeCanvas=(w=960,h=540)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const art={},scratch=makeCanvas(),mixing=makeCanvas(),layerA=makeCanvas(),layerB=makeCanvas();
let loaded=false,customMask=null;
const ready=Promise.all(Object.entries(cinemaData.images).map(async ([name,url])=>{
 const img=new Image();img.src=url;await img.decode();art[name]=img
})).then(()=>{loaded=true;draw()});
const limit=v=>Math.max(0,Math.min(1,v)),smooth=t=>t*t*(3-2*t),PI=Math.PI;
function flight(t){return [480+195*(2*t-1),259-37*Math.sin(2*PI*t),-.49*Math.cos(2*PI*t)]}
function cam(key,u,s,d){
 const v=smooth(u);let z=1,x=0,y=0,r=0;
 switch(key){
 case 'CAM-01':case 'CAM-02':z+=1.12*s*(key==='CAM-01'?v:1-v);y=115*(z-1);break;
 case 'CAM-04':x=(1-2*v)*200*s;break;
 case 'CAM-05':z+=s*v*(.13+.95*d);y=(z-1)*42;break;
 case 'CAM-06':{
 const f=limit((u-.16)/.84),m=Math.sin(PI*f**.45)**2*s;
 x=m*(21*Math.sin(87*f)+7*Math.sin(229*f));y=m*13*Math.cos(127*f);break}
 case 'CAM-07':x=(1-2*v)*220*d*s;break;
 case 'CAM-08':{const [a,b]=flight(u);z+=.26*s;x=z*(480-a)*s;y=z*(270-b)*s;break}
 case 'CAM-09':r=Math.abs(d-.72)*21*s;z+=v*.12;break;
 case 'CAM-10':r=Math.abs(d-(.1+.9*v))*14*s;break
 }
 return [z,x,y,r]
}
function polygon(c,pts,col){
 c.beginPath();for(let pt of pts)c.lineTo(...pt);c.closePath();
 if(col){c.fillStyle=col;c.fill()}
}
function plane(c,u,tr){
 const [x,y,a]=flight(u),[z,dx,dy]=tr;
 c.save();c.translate(480+dx+(x-480)*z,270+dy+(y-270)*z);c.scale(z,z);c.rotate(a);
 for(let [pts,col] of cinemaData.plane)polygon(c,pts,col);
 c.restore()
}
function world(c,scene,poses,u=null){
 poses.forEach(([z,x,y,r],j)=>{
  c.save();
  if(r>.1)c.filter='blur('+r+'px)';
  c.drawImage(art[scene+'-'+j],480+x-720*z,270+y-405*z,1440*z,810*z);
  c.restore()
 });
 if(u===null)return;
 const [z,dx,dy]=poses[1];
 c.save();c.translate(480+dx,270+dy);c.scale(z,z);c.translate(-480,-270);
 for(let i=0;i<28;i++){
  let f=.5+.5*Math.sin(2*PI*(2*u+i*.381)),x=480+Math.sin(i*155)*51,y=371+i*3.1;
  line(c,[[x,y],[x+26*f,y]],scene==='bay'?'#ffefa9':'#b5ebff',1.5)
 }
 if(scene==='bay'){
  for(let i=0;i<3;i++){
   let x=587+115*u+i*18,y=123+13*Math.sin(u*PI*1.4)+i*6,dy=5*Math.cos(u*13+i);
   line(c,[[x-8,y+dy],[x,y],[x+7,y+dy]],'#672643',2)
  }
 }else{
  const x=852-u*245;
  polygon(c,[[x,426],[x+72,426],[x+63,437],[x+9,437]],'#161c43');
  c.fillStyle='#cdf2fe';c.fillRect(x+13,416,50,10);
  c.fillStyle='#585693';for(let i=0;i<6;i++)c.fillRect(x+16+i*8,418,4,5);
  line(c,[[x+54,437],[x+130,437]],'#83c1ec')
 }
 c.restore()
}
function shot(c,id,scene,u,s){
 if(id==='CAM-03'){
  for(let i=0;i<3;i++){
   const z=10**(u%1-i),dy=(270-1280/9)*(z-1);
   c.save();
   if(i){c.beginPath();c.arc(480,270+dy,z*(385+400*smooth(limit((z-.78)/.22))),0,PI*2);c.clip()}
   world(c,scene,Array(4).fill([z,0,dy,0]));c.restore()
  }
 }else{
  world(c,scene,cinemaData.depth.map(d=>cam(id,u,s,d)),u);
  if(id==='CAM-08')plane(c,u,cam(id,u,s,1))
 }
}
function maskImage(c,b,v){
 const mask=mixing.getContext('2d');
 const data=mask.createImageData(160,90);
 for(let i=0;i<customMask.length;i++)data.data[i*4+3]=255*limit((v*1.16-(1-customMask[i]/255))/.16);
 mask.clearRect(0,0,960,540);mask.putImageData(data,0,0);
 const t=layerA.getContext('2d');
 t.clearRect(0,0,960,540);t.drawImage(mixing,0,0,160,90,0,0,960,540);
 t.globalCompositeOperation='source-in';t.drawImage(b,0,0);t.globalCompositeOperation='source-over';c.drawImage(layerA,0,0)
}
function cut(c,id,scene,u,s){
 const a=layerA,b=layerB,v=smooth(u),peak=Math.sin(PI*u)**2;
 const base=Array(4).fill([1,0,0,0]);
 world(a.getContext('2d'),scene,base,u);
 world(b.getContext('2d'),scene==='bay'?'city':'bay',base,u);
 function paint(img,alpha=1,z=1,anchor=270){
  c.save();c.globalAlpha=alpha;c.drawImage(img,480*(1-z),anchor*(1-z),960*z,540*z);c.restore()
 }
 const current=u<.5?a:b;
 if((u===0||u===1)&&id!=='TR-12'){paint(current);return}
 if(id==='TR-01'){c.fillStyle='#000';c.fillRect(0,0,960,540);paint(current,Math.abs(2*v-1))}
 if(id==='TR-02'){paint(a);paint(b,v)}
 if(['TR-03','TR-04','TR-05','TR-12'].includes(id)){
  paint(a);c.save();
  if(id==='TR-03'||id==='TR-12'){
   let x=1132.8*(id==='TR-03'?v:smooth(limit((u-.2)/.6)));
   polygon(c,[[0,0],[x,0],[x-172.8,540],[0,540]])
  }else{
   const r=Math.hypot(480,385)*v;c.beginPath();
   if(id==='TR-04')c.arc(480,155,r,0,PI*2);
   else if($('shape').value==='custom'&&customMask){maskImage(c,b,v);c.restore();return}
   else{
    const pts=cinemaData.masks[$('shape').value];
    const inner=Math.min(...pts.map(([A,B],j)=>{let [C,D]=pts[(j+1)%pts.length];return Math.abs(A*D-B*C)/Math.hypot(C-A,D-B)}));
    polygon(c,pts.map(([x,y])=>[480+x*r/inner,155+y*r/inner]))
   }
  }
  c.clip();paint(b);c.restore();
  if(id==='TR-12')plane(c,u,base[0])
 }
 if(id==='TR-06'){
  const p=smooth(limit((u-.25)*2));
  for(let j=0;j<(p>0&&p<1&&s?13:1);j++){
   const x=Math.round(960*limit(p+(j?(.16*j/12-.085)*s*Math.sin(PI*p):0)));
   c.globalAlpha=1/(j+1);c.drawImage(a,-x,0);c.drawImage(b,960-x,0)
  }
  c.globalAlpha=1
 }
 if(id==='TR-07')paint(current,1,1+.65*s*peak,155);
 if(id==='TR-08'){
  paint(a);paint(b,v);c.globalAlpha=peak;
  polygon(c,Array.from({length:64},(_,j)=>{
   const a=j*PI/32-PI/2,r=60*(1+.92*Math.max(0,Math.cos(j*PI/8))**4*peak**2);
   return [480+Math.cos(a)*r,155+Math.sin(a)*r]
  }),'#fff6bd');c.globalAlpha=1
 }
 if(id==='TR-09'){paint(current);c.globalAlpha=s*peak**7;c.fillStyle='#fffbec';c.fillRect(0,0,960,540);c.globalAlpha=1}
 if(id==='TR-10'){
  const m=mixing.getContext('2d');m.drawImage(a,0,0);m.globalAlpha=smooth(limit((u-.37)/.26));m.drawImage(b,0,0);m.globalAlpha=1;
  c.drawImage(mixing,0,0);c.filter='blur('+25*s*peak+'px)';c.drawImage(mixing,0,0);c.filter='none'
 }
 if(id==='TR-11'){paint(a,1,1+1.7*s*v);paint(b,smooth(limit((u-.32)/.36)),1+.42*s*(1-v))}
}
function cinemaDraw(g,w,h,pair,u,s){
 if(!loaded)return;
 const horizontal=pair.length>1&&w>h, rw=horizontal?w/2:w,rh=horizontal?h:h/pair.length;
 pair.forEach((i,j)=>{
  let C=scratch.getContext('2d'),e=all[i],scene=$('scene').value;
  if(e.id.startsWith('CAM'))shot(C,e.id,scene,u,s);else cut(C,e.id,scene,u,s);
  const k=Math.min((rw-4)/960,(rh-4)/540),x=(horizontal?j*rw:0)+(rw-960*k)/2,y=(horizontal?0:j*rh)+(rh-540*k)/2;
  g.drawImage(scratch,x,y,960*k,540*k);
  if(pair.length===2){g.fillStyle='#101422d8';g.fillRect(x+8,y+8,146,24);g.fillStyle='#fff';g.font='bold 12px Arial';g.fillText(e.title,x+16,y+24)}
 })
}
