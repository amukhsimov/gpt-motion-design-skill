// Project times are in seconds. Only the edit list is quantized to video frames.
const Project=(()=>{
 const rates=[24,25,30,50,60],version=1;
 const cuts=films.filter(f=>f.id.startsWith('TR'));
 const defaultCut=(id='TR-02',duration=.5)=>({id,duration,strength:1,shape:'star'});
 const scene=(mix,name='Сцена')=>({name,mix,tracks:{},transition:defaultCut()});
 const key=(time,x=0,y=0,scale=1,angle=0,opacity=1,ease='MD-04')=>({time,x,y,scale,angle,opacity,ease});
 const lane=(d,keys=[])=>({start:0,end:d,keys});
 function example(){
  const scenes=[scene(FX.recipe(19),'Сигнал'),scene(FX.recipe(12),'Ночной город'),scene(FX.recipe(7),'Побережье'),scene(FX.recipe(14),'До встречи')];
  const [one,two,three,four]=scenes;
  one.tracks['OB-01']=lane(4,[key(0,0,32,.45,-28,0,'MD-06'),key(1,0,0,1,0,1),key(3.95,0,0,1.13,15,1)]);
  one.transition=defaultCut('TR-11',.75);
  two.transition=defaultCut('TR-10',.67);
  three.transition=defaultCut('TR-04',.75);
  three.mix.layers.find(l=>l.id==='TX-06').text='К морю';
  three.mix.layers.find(l=>l.id==='TX-06').subtitle='Северная бухта';
  four.mix.layers.find(l=>l.id==='TX-04').text='ДО ВСТРЕЧИ!';
  four.tracks['CH-06']=lane(4,[key(0,110,0,.6,12,0,'MD-07'),key(1.3),key(3.9,-14,0,1.06,-4,1)]);
  four.transition=defaultCut('none');
  return validate({id:'MDP',version,title:'От орбиты до моря',fps:24,vertical:false,scenes})
 }
 function check(value,msg='Проверьте структуру проекта MDP.'){if(!value)throw Error(msg)}
 function number(v,min,max){check(Number.isFinite(v)&&v>=min&&v<=max);return v}
 function label(s){check(typeof s==='string'&&s.trim()&&s.length<=90);return s.trim()}
 function validate(raw){
  if(raw?.id==='MIX')raw={id:'MDP',version,title:'Моя сцена',fps:30,vertical:!!raw.vertical,scenes:[scene(raw)]};
  check(raw?.id==='MDP'&&raw.version===version&&rates.includes(raw.fps)&&typeof raw.vertical==='boolean');
  check(Array.isArray(raw.scenes)&&raw.scenes.length>0&&raw.scenes.length<=24,'В проекте может быть от 1 до 24 сцен.');
  const scenes=raw.scenes.map(s=>{
   const m=validateMix(s.mix),d=m.duration,tr=s.transition;
   if(raw.vertical)m.vertical=true;else delete m.vertical;
   check(tr.id==='none'||cuts.some(f=>f.id===tr.id));
   check(['star','diamond','hexagon','custom'].includes(tr.shape));
   const transition={id:tr.id,duration:number(tr.duration,.05,3),strength:number(tr.strength,0,1),shape:tr.shape};
   if(tr.shape==='custom'){
    check(Array.isArray(tr.mask)&&tr.mask.length===14400&&tr.mask.every(v=>Number.isInteger(v)&&v>=0&&v<=255));
    transition.mask=tr.mask.slice()
   }
   const tracks={};
   for(const [id,a] of Object.entries(s.tracks)){
    check(m.layers.some(l=>l.id===id)&&Array.isArray(a.keys)&&a.keys.length<=100);
    const start=number(a.start,0,d),end=number(a.end,start,d);check(end>start);
    const keys=a.keys.map((k,i)=>{
     check((!i||k.time>a.keys[i-1].time)&&(['hold'].includes(k.ease)||motion.some(v=>v.id===k.ease)));
     return key(number(k.time,0,d),number(k.x,-1920,1920),number(k.y,-1080,1080),number(k.scale,.01,5),number(k.angle,-1080,1080),number(k.opacity,0,1),k.ease)
    });
    tracks[id]={start,end,keys}
   }
   return {name:label(s.name),mix:m,tracks,transition}
  });
  const p={id:'MDP',version,title:label(raw.title),fps:raw.fps,vertical:raw.vertical,scenes};
  check(layout(p).duration<=120,'Общая длительность проекта ограничена 120 секундами.');
  return p
 }
 function layout(p){
  const fps=p.fps,frames=p.scenes.map(s=>Math.round(s.mix.duration*fps));
  let total=0;
  const clips=p.scenes.map((s,i)=>{
   const n=frames[i],tr=s.transition;
   const overlap=i===frames.length-1||tr.id==='none'?0:Math.max(1,Math.min(Math.round(fps*tr.duration),Math.floor(Math.min(n,frames[i+1])/2)));
   const start=total;total+=n-overlap;
   return {i,start,n,overlap,end:start+n}
  });
  return {clips,frames:total,duration:total/fps}
 }
 function transform(keys,t){
  if(!keys?.length)return key(t);
  if(t<=keys[0].time)return {...keys[0],time:t};
  const j=keys.findIndex(k=>k.time>t);
  if(j<0)return {...keys.at(-1),time:t};
  const a=keys[j-1],b=keys[j],u=limit((t-a.time)/(b.time-a.time));
  if(!u||a.ease==='hold')return {...a,time:t};
  const n=Number(a.ease.slice(3)),arr=motion[n-1].points;
  const f=u*600,i=Math.min(599,Math.floor(f));
  const [x,y,r,sx,sy,dx,dy]=arr[i].map((v,k)=>v+(arr[i+1][k]-v)*(f-i));
  const q=(x+240)/480,value=k=>a[k]+(b[k]-a[k])*q;
  const out=key(t,value('x'),value('y'),Math.max(.01,value('scale')),value('angle'),limit(value('opacity')),a.ease);
  if(n===11)out.x+=(dx+70)*.6;
  if(n===12){out.sx=sx;out.sy=sy}
  if(n===13){out.y+=y;out.angle+=r*180/PI}
  if(n===14||n===15){
   const ax=b.x-a.x,ay=b.y-a.y;
   out.x-=ay*y/480;out.y+=ax*y/480;
   if(n===15)out.angle+=(r+Math.atan2(ay,ax))*180/PI*Math.min(1,u*12,(1-u)*12)
  }
  if(n===16){out.x+=dx;out.y+=dy+102;out.angle+=r*180/PI}
  if(n===17)out.trail=true;
  return out
 }
 function matrix(layer,k,w,h){
  const fx=!FX.byId.get(layer.id).kind,port=w<h;
  const x=layer.x??480,y=layer.y??270;
  const ax=port&&fx?w/2:x*w/960,ay=y*h/540;
  return new DOMMatrix().translate(ax+k.x*w/960,ay+k.y*h/540).rotate(k.angle).scale(k.scale*(k.sx||1),k.scale*(k.sy||1)).translate(-ax,-ay)
 }
 function paintLayers(c,p,t,mask,tracks){
  const {width:w,height:h}=c.canvas,port=w<h;
  const info=new Map();
  for(const l of p.layers){
   const a=tracks[l.id]||lane(p.duration),time=t-a.start;
   const k=transform(a.keys,t),mat=matrix(l,k,w,h);
   info.set(l.id,{a,time,k,mat,duration:a.end-a.start,visible:l.enabled&&l.strength>0&&time>=0&&(t<a.end||a.end===p.duration)})
  }
  for(const original of p.layers){
   let l=original;
   const {a,k,mat,time,duration,visible}=info.get(l.id);
   if(!visible||!k.opacity)continue;
   if(l.bind){
    const src=p.layers.find(v=>v.id===l.bind.id),parent=info.get(l.bind.id);
    if(!parent.visible||!parent.k.opacity||parent.time<src.delay)continue;
    const point=Assets.pose(src,parent.time,parent.duration,w,h).anchor(l.bind.point);
    const xy=parent.mat.transformPoint({x:point[0],y:point[1]});
    l={...l,attachedTo:src.id,x:port&&l.id!=='TX-07'?cropLeft(p)+xy.x*303.75/w:xy.x*960/w,y:xy.y*540/h}
   }
   const fx=!FX.byId.get(l.id).kind;
   function drawAt(m,alpha){
    const ctx=port&&fx?cover.getContext('2d'):c;
    if(port&&fx)ctx.drawImage(c.canvas,cropLeft(p),0,303.75,540);
    ctx.save();
    if(port&&fx){
     const t=new DOMMatrix().translate(cropLeft(p),0).scale(303.75/w,540/h);
     ctx.setTransform(t.multiply(m).multiply(t.inverse()))
    }else ctx.setTransform(m);
    FX.renderLayers(ctx,[{...l,strength:l.strength*alpha}],time,mask,duration);ctx.restore();
    if(port&&fx)c.drawImage(cover,cropLeft(p),0,303.75,540,0,0,w,h)
   }
   if(k.trail)for(let j=5;j>0;j--)drawAt(matrix(l,transform(a.keys,t-j*.009),w,h),k.opacity*.095);
   drawAt(mat,k.opacity)
  }
 }
 const A=makeCanvas(),B=makeCanvas(),result=makeCanvas(),tmp=makeCanvas(),maskSmall=makeCanvas(160,90);
 function transition(c,a,b,tr,u){
  const {width:w,height:h}=a,v=smooth(limit(u)),id=tr.id,s=tr.strength,peak=sin2(u);
  const paint=(img,alpha=1,z=1)=>{c.save();c.globalAlpha=alpha;c.drawImage(img,w*(1-z)/2,h*(1-z)/2,w*z,h*z);c.restore()};
  const current=u<.5?a:b;
  if(u<=0||u>=1||id==='none'){paint(current);return}
  switch(id){
   case 'TR-01':c.fillStyle='#000';c.fillRect(0,0,w,h);paint(current,Math.abs(2*v-1));break;
   case 'TR-02':paint(a);paint(b,v);break;
   case 'TR-03':case 'TR-04':case 'TR-05':case 'TR-12':{
    paint(a);c.save();c.beginPath();
    if(id==='TR-04')c.arc(w/2,h/2,Math.hypot(w,h)*.5*v,0,2*PI);
    else if(id==='TR-05'){
     if(tr.shape==='custom'){
      const m=maskSmall.getContext('2d'),pixels=m.createImageData(160,90);
      tr.mask.forEach((g,j)=>pixels.data[j*4+3]=255*limit((v*1.16-(1-g/255))/.16));
      m.putImageData(pixels,0,0);
      const buffer=tmp.getContext('2d');buffer.save();buffer.clearRect(0,0,w,h);
      buffer.drawImage(maskSmall,0,0,w,h);buffer.globalCompositeOperation='source-in';buffer.drawImage(b,0,0);
      buffer.restore();c.drawImage(tmp,0,0);c.restore();return
     }
     const pts=cinemaData.masks[tr.shape],r=Math.hypot(w,h)*.5*v;
     const inner=Math.min(...pts.map(([x,y],i)=>{const [X,Y]=pts[(i+1)%pts.length];return Math.abs(x*Y-y*X)/Math.hypot(X-x,Y-y)}));
     polygon(c,pts.map(([x,y])=>[w/2+x*r/inner,h/2+y*r/inner]))
    }else{
     const x=w*1.18*v;polygon(c,[[0,0],[x,0],[x-w*.18,h],[0,h]])
    }
    c.clip();paint(b);c.restore();
    if(id==='TR-12'){c.save();c.translate(w*(1.3*v-.15)-480,h*.5-270);plane(c,.5,[1,0,0]);c.restore()}
    break
   }
   case 'TR-06':{
    const count=s?9:1;
    for(let i=0;i<count;i++){
     const x=Math.round(w*limit(v+(i/count-.45)*.13*s*peak));
     c.globalAlpha=1/(i+1);c.drawImage(a,-x,0);c.drawImage(b,w-x,0)
    }
    c.globalAlpha=1;break
   }
   case 'TR-07':paint(current,1,1+.65*s*peak);break;
   case 'TR-08':paint(a);paint(b,v);c.globalAlpha=peak;
    polygon(c,Array.from({length:64},(_,j)=>{
     const q=j*PI/32-PI/2,r=60*(1+.92*Math.max(0,Math.cos(j*PI/8))**4*peak**2);
     return [w/2+Math.cos(q)*r,h/2+Math.sin(q)*r]
    }),'#fff6bd');c.globalAlpha=1;break;
   case 'TR-09':paint(current);c.globalAlpha=s*peak**7;c.fillStyle='#fffbec';c.fillRect(0,0,w,h);c.globalAlpha=1;break;
   case 'TR-10':{
    const m=tmp.getContext('2d');m.drawImage(a,0,0);m.globalAlpha=smooth(limit((u-.37)/.26));m.drawImage(b,0,0);m.globalAlpha=1;
    paint(tmp);c.filter='blur('+24*s*peak+'px)';paint(tmp);c.filter='none';break
   }
   case 'TR-11':paint(a,1,1+1.7*s*v);paint(b,smooth(limit((u-.32)/.36)),1+.42*s*(1-v));break
  }
 }
 function sin2(t){return Math.sin(PI*t)**2}
 function render(p,frame){
  const {frames,clips}=layout(p),f=Math.min(frames-1,Math.max(0,Math.round(frame)));
  const w=p.vertical?540:960,h=p.vertical?960:540;
  for(const el of [A,B,result,tmp])if(el.width!==w){el.width=w;el.height=h}
  const clip=clips.find(a=>f<a.end),s=p.scenes[clip.i];
  function paint(canvas,a){
   const item=p.scenes[a.i],t=(f-a.start)/p.fps;
   renderMix(canvas.getContext('2d'),item.mix,t,false,item.tracks)
  }
  paint(A,clip);
  if(!clip.overlap||f<clip.end-clip.overlap)return A;
  const next=clips[clip.i+1];paint(B,next);
  transition(result.getContext('2d'),A,B,s.transition,(f-next.start+1)/(clip.overlap+1));
  return result
 }
 function audio(p){
  const {clips,frames}=layout(p),N=Math.round(frames*Sound.rate/p.fps);
  const left=new Float32Array(N),right=new Float32Array(N);
  let peak=0;
  for(const a of clips){
   const scene=p.scenes[a.i],src=Sound.render({...scene.mix,_tracks:scene.tracks});
   const sample=f=>Math.round(f*Sound.rate/p.fps),start=sample(a.start),end=sample(a.end);
   const intro=a.i?sample(clips[a.i-1].overlap):0,outro=sample(a.overlap);
   for(let j=0;j<end-start&&j<src.left.length;j++){
    const g=Math.min(1,(j+1)/Math.max(1,intro),(end-start-j)/Math.max(1,outro));
    left[start+j]+=g*src.left[j];right[start+j]+=g*src.right[j];
    peak=Math.max(peak,Math.abs(left[start+j]),Math.abs(right[start+j]))
   }
  }
  return {left,right,peak}
 }
 return {scene,key,lane,layout,validate,render,audio,transform,paintLayers,transition,cuts,example,defaultCut}
})();
