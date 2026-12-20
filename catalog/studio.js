// The inspector and the timeline edit the same serializable document.
const Studio=(()=>{
 const P=Project,el=id=>$('d'+id),click=(id,f)=>el(id).onclick=f;
 const range=(x,a,b)=>Math.min(b,Math.max(a,x)),fmt=v=>+v.toFixed(4);
 const make=(parent,cls,tag='div',text='')=>{
  const node=document.createElement(tag);node.className=cls;node.textContent=text;parent.append(node);return node
 };
 const opts=(node,list)=>node.replaceChildren(...list.map(v=>new Option(v.title,v.id)));
 let p=P.example(),at=0,id='OB-01',frame=48,layout=P.layout(p),zoom=1;
 let ac,src,pcm,history=[],future=[],generation=0,adding=false;
 const scene=()=>p.scenes[at],clip=()=>layout.clips[at],len=()=>scene().mix.duration;
 const lane=(k=id)=>scene().tracks[k]||P.lane(len());
 const local=()=>range((frame-clip().start)/p.fps,0,len());
 const round=t=>Math.round(t*p.fps),keyFrame=t=>range(round(t),0,clip().n-1),existing=()=>lane().keys.findIndex(k=>keyFrame(k.time)===frame-clip().start);
 const stamp=n=>[Math.floor(n/p.fps/60),Math.floor(n/p.fps)%60,n%p.fps].map(v=>String(v).padStart(2,'0')).join(':');
 const onDesk=()=>document.body.classList.contains('workbench');
 const sound=()=>pcm??=P.audio(p);
 function message(s){
  $('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4300)
 }
 function stop(){
  generation++;if(src){src.stop();src.disconnect();src=null}
  el('Play').textContent='▶︎'
 }
 async function play(){
  if(src){stop();return}
  const token=++generation;
  try{
   ac??=new AudioContext();await ac.resume();if(token!==generation)return;
   const {left,right}=sound(),buf=ac.createBuffer(2,left.length,Sound.rate);
   buf.copyToChannel(left,0);buf.copyToChannel(right,1);
   src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);
   if(frame===layout.frames-1)seek(0);
   const offset=frame/p.fps,start=ac.currentTime;
   src.start(start,offset);el('Play').textContent='Ⅱ';
   function step(){
    if(token!==generation)return;
    const f=Math.floor((ac.currentTime-start+offset)*p.fps);
    if(f!==frame)seek(f);
    if(f>=layout.frames)stop();else requestAnimationFrame(step)
   }
   step()
  }catch(e){stop();message(e.message)}
 }
 function pick(){
  if(!scene().mix.layers.some(l=>l.id===id))id=Object.keys(scene().tracks)[0]||scene().mix.layers.at(-1)?.id
 }
 function seek(f,follow=true){
  frame=range(Math.round(f),0,layout.frames-1);
  if(follow&&(frame<clip().start||frame>=clip().end)){
   at=layout.clips.find(a=>a.end>frame).i;id=null;pick();inspect();timeline()
  }
  draw()
 }
 function draw(){
  const image=P.render(p,frame),canvas=el('Frame');
  if(canvas.width!==image.width){canvas.width=image.width;canvas.height=image.height}
  canvas.getContext('2d').drawImage(image,0,0);fit();
  el('Seek').value=frame;el('Time').textContent=stamp(frame)+' / '+stamp(layout.frames);
  el('Local').textContent='+'+local().toFixed(2)+' с';
  const cursor=el('Head'),scroll=el('Scroll');
  cursor.style.left=(gutter()+frame*unit())+'px';
  if(src&&(cursor.offsetLeft>scroll.scrollLeft+scroll.clientWidth-3||cursor.offsetLeft<scroll.scrollLeft+gutter()))scroll.scrollLeft=cursor.offsetLeft-gutter();
  for(const g of el('Grid').querySelectorAll('.dGem'))g.classList.toggle('dHot',+g.dataset.f===frame);
  fields()
 }
 function fit(){
  const box=el('Screen'),canvas=el('Frame'),q=Math.min(box.clientWidth/canvas.width,box.clientHeight/canvas.height);
  canvas.style.width=q*canvas.width+'px';canvas.style.height=q*canvas.height+'px'
 }
 function cards(){
  el('Cards').replaceChildren();
  layout.clips.forEach(a=>{
   const s=p.scenes[a.i],b=make(el('Cards'),'','button');
   b.draggable=true;b.title=s.name+' · Перетащите для перестановки';b.onclick=()=>select(a.i);
   b.ondragstart=e=>e.dataTransfer.setData('application/x-scene',a.i);
   b.ondragover=e=>e.preventDefault();b.ondrop=e=>{
    e.preventDefault();const v=e.dataTransfer.getData('application/x-scene');if(v!=='')move(+v,a.i)
   };
   const img=P.render(p,a.start+Math.floor(a.n*.56)),thumb=makeCanvas(img.width/3,img.height/3);
   thumb.getContext('2d').drawImage(img,0,0,thumb.width,thumb.height);b.append(thumb);
   const info=make(b,'','span',String(a.i+1).padStart(2,'0')+'  '+s.name);
   make(info,'','small',(a.start/p.fps).toFixed(2)+' с  ·  '+s.mix.duration+' с')
  })
 }
 function inspect(){
  const s=scene(),m=s.mix,tr=s.transition;
  [...el('Cards').children].forEach((b,i)=>b.classList.toggle('dOn',i===at));
  el('Up').disabled=!at;el('Down').disabled=at===p.scenes.length-1;el('Del').disabled=p.scenes.length===1;
  el('Name').value=s.name;el('Length').value=m.duration;
  el('Camera').value=m.camera;el('Camera').disabled=m.scene==='studio';
  el('Cut').value=tr.id;el('Cut').disabled=el('Down').disabled;
  el('Overlap').disabled=el('Cut').disabled||tr.id==='none';el('Overlap').value=tr.duration;
  el('Overlap').title='Фактически '+clip().overlap+' кадр. Не больше половины короткой сцены';
  opts(el('Layer'),m.layers.slice().reverse().map(l=>({id:l.id,title:l.id+' · '+FX.byId.get(l.id).title})));
  el('Params').hidden=!id;el('Layer').disabled=!id;
  el('Keys').textContent=id?lane().keys.length+' ◆':'Нет слоёв';
  if(!id)return;
  el('Layer').value=id;el('In').value=fmt(lane().start);el('Out').value=fmt(lane().end)
 }
 const props={X:['x',1],Y:['y',1],Scale:['scale',100],Angle:['angle',1],Opacity:['opacity',100],Ease:['ease',1]};
 function fields(){
  if(!id)return;
  const j=existing(),k=lane().keys[j]||P.transform(lane().keys,local());
  for(const [name,[field,q]] of Object.entries(props)){
   el(name).value=name==='Ease'?k.ease:+(k[field]*q).toFixed(2)
  }
  el('Drop').disabled=j<0;el('Key').textContent=j<0?'＋ Ключ':'◆ Ключ'
 }
 const snapshot=()=>({data:JSON.stringify(p),at,id,frame});
 function load(s){p=JSON.parse(s.data);at=s.at;id=s.id;frame=s.frame;refresh()}
 function undo(a,b){if(a.length){stop();b.push(snapshot());load(a.pop())}}
 function commit(fn,focus=false){
  stop();const before=snapshot();
  try{
   fn();p=P.validate(p);
   if(focus){const c=P.layout(p).clips[at];frame=c.start+Math.floor(c.n*.5)}
   refresh();
   if(before.data!==JSON.stringify(p)){
    future=[];history.push(before);
    let n=0;
    for(let j=history.length-1;j>=0;j--){
     n+=history[j].data.length;
     if(history.length-j>50||n>32000000&&j<history.length-1){history.splice(0,j+1);break}
    }
   }
   actions();return true
  }catch(e){load(before);message(e.message);return false}
 }
 function actions(){el('Undo').disabled=!history.length;el('Redo').disabled=!future.length}
 function refresh(){
  layout=P.layout(p);pcm=null;pick();frame=range(frame,clip().start,clip().end-1);
  el('Title').value=p.title;el('Rate').value=p.fps;el('Size').value=p.vertical?'v':'h';
  el('Seek').max=layout.frames-1;el('Count').textContent=p.scenes.length;
  el('Info').textContent=layout.frames+' кадров  ·  '+layout.duration.toFixed(2)+' с  ·  '+p.fps+' fps';
  cards();inspect();timeline();draw();actions()
 }
 function select(i,k,f){
  stop();at=i;id=k;pick();inspect();timeline();seek(f??clip().start+Math.floor(clip().n/2),false);
  el('Cards').children[at].scrollIntoView({block:'nearest',inline:'nearest'});
  const x=el('Head').offsetLeft,scroll=el('Scroll');
  if(x<scroll.scrollLeft+gutter()||x>=scroll.scrollLeft+scroll.clientWidth)scroll.scrollLeft=x-scroll.clientWidth*.5
 }
 function move(i,j){
  if(i===j||!p.scenes[i]||!p.scenes[j])return;
  commit(()=>{p.scenes.splice(j,0,p.scenes.splice(i,1)[0]);at=j;id=null},true)
 }
 function insert(s){p.scenes.splice(++at,0,s);id=null}
 function fromRecipe(i){
  return i<0?P.scene({...FX.recipe(3),scene:'studio',camera:'none',layers:[]},'Новая сцена'):P.scene(FX.recipe(i),FX.recipes[i][0])
 }
 function replaceMix(m){
  const old=len(),d=m.duration,s=scene();
  if(m.layers.some(l=>(l.delay||0)+(l.cues?.at(-1)||0)>=d))throw Error('Длительность должна включать задержки слоёв и отметки слов.');
  for(const [name,a] of Object.entries(s.tracks)){
   if(!m.layers.some(l=>l.id===name)){delete s.tracks[name];continue}
   if(d!==old){
    const q=d/old;a.start*=q;a.end=Math.min(d,a.end*q);
    for(const k of a.keys)k.time=Math.min(d,k.time*q)
   }
  }
  s.mix=m
 }
 function put(changes={}){
  if(!id)throw Error('Выберите слой');
  const j=existing(),t=local(),a=lane(),k=a.keys[j]||P.transform(a.keys,t);
  Object.assign(k,{time:t},changes);
  if(j<0)a.keys.push(k);
  a.keys.sort((a,b)=>a.time-b.time);scene().tracks[id]=a
 }
 for(const [name,[field,q]] of Object.entries(props)){
  el(name).onchange=e=>commit(()=>put({[field]:name==='Ease'?e.target.value:e.target.valueAsNumber/q}))
 }
 el('Title').onchange=e=>commit(()=>p.title=e.target.value);
 el('Name').onchange=e=>commit(()=>scene().name=e.target.value);
 el('Length').onchange=e=>commit(()=>replaceMix({...scene().mix,duration:e.target.valueAsNumber}));
 el('Camera').onchange=e=>commit(()=>{scene().mix.camera=e.target.value;if(!scene().mix.cameraStrength)scene().mix.cameraStrength=1});
 el('Cut').onchange=e=>commit(()=>scene().transition.id=e.target.value);
 el('Overlap').onchange=e=>commit(()=>scene().transition.duration=e.target.valueAsNumber);
 el('Layer').onchange=e=>select(at,e.target.value,frame);
 for(const [n,k] of [['In','start'],['Out','end']])el(n).onchange=e=>commit(()=>scene().tracks[id]={...lane(),[k]:e.target.valueAsNumber});
 el('Size').onchange=e=>commit(()=>p.vertical=e.target.value==='v');
 el('Rate').onchange=e=>commit(()=>{frame=Math.round(frame*+e.target.value/p.fps);p.fps=+e.target.value});
 click('Add',()=>commit(()=>insert(fromRecipe(+el('Recipes').value)),true));
 click('Copy',()=>commit(()=>insert(structuredClone(scene())),true));
 click('Del',()=>commit(()=>{p.scenes.splice(at,1);at=Math.min(at,p.scenes.length-1);id=null},true));
 click('Up',()=>move(at,at-1));click('Down',()=>move(at,at+1));
 click('Undo',()=>undo(history,future));click('Redo',()=>undo(future,history));
 click('Key',()=>commit(()=>put()));click('Drop',()=>commit(()=>lane().keys.splice(existing(),1)));
 const jump=f=>{stop();seek(f)};
 click('Prev',()=>jump(frame-1));click('Next',()=>jump(frame+1));click('Home',()=>jump(0));click('Play',play);
 el('Seek').oninput=e=>jump(+e.target.value);
 window.addEventListener('keydown',e=>{
  if(!onDesk()||el('Progress').open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(e.code==='Space')play();
  else if(e.code==='ArrowLeft'||e.code==='ArrowRight')jump(frame+(e.code==='ArrowLeft'?-1:1));
  else if(e.code==='KeyZ'&&(e.metaKey||e.ctrlKey))el(e.shiftKey?'Redo':'Undo').click();
  else return;e.preventDefault()
 });
 const gutter=()=>parseFloat(getComputedStyle(el('Scroll')).getPropertyValue('--gutter'));
 let extent=0;
 const unit=()=>extent/layout.frames;
 function drag(e,update,finish){
  if(e.button!==0)return;
  stop();e.preventDefault();e.stopPropagation();
  const dx=a=>update(a.clientX-e.clientX,a.clientY-e.clientY);
  function up(a){
   window.removeEventListener('pointermove',dx);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);
   if(a.type==='pointercancel'){timeline();draw();return}
   finish?.(a.clientX-e.clientX,a.clientY-e.clientY)
  }
  window.addEventListener('pointermove',dx);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up)
 }
 el('Frame').onpointerdown=e=>{
  if(!id)return;
  const canvas=el('Frame'),k=P.transform(lane().keys,local());
  const shift=(x,y)=>({x:range(Math.round(k.x+x*960/canvas.clientWidth),-1920,1920),y:range(Math.round(k.y+y*540/canvas.clientHeight),-1080,1080)});
  drag(e,(x,y)=>{
   const s=scene(),old=s.tracks;
   try{s.tracks={...old,[id]:structuredClone(lane())};put(shift(x,y));draw()}finally{s.tracks=old}
  },(x,y)=>{if(x||y)commit(()=>put(shift(x,y)));else draw()})
 };
 function timeline(){
  const grid=el('Grid'),sc=el('Scroll'),left=sc.scrollLeft,top=sc.scrollTop;
  grid.replaceChildren();
  extent=Math.round(Math.max(100,sc.clientWidth-gutter()-5)*zoom);
  grid.style.width=gutter()+extent+'px';
  const sec=unit()*p.fps,step=[.1,.25,.5,1,2,5,10,20,30,60].find(n=>n*sec>=46)||60;
  function row(title,k){
   const r=make(grid,'dTrack'),b=make(r,'dLabel'+(k&&k===id?' dOn':''),k?'button':'div',title);
   b.title=title;if(k)b.onclick=()=>select(at,k,frame);
   const rail=make(r,'dRail');rail.style.backgroundSize=sec*step+'px 100%';
   rail.onpointerdown=e=>{
    const base=e.clientX-rail.getBoundingClientRect().left;
    const scrub=dx=>seek((base+dx)/unit());
    drag(e,scrub);scrub(0)
   };
   return rail
  }
  const ruler=row('Время  /  с');
  for(let n=0;n*step*sec<extent-20;n++)make(ruler,'','span',fmt(n*step)).style.left=n*step*sec+'px';
  const video=[row('Видео  1'),row('Видео  2')];
  function place(b,x,n){b.style.left=x*unit()+'px';b.style.width=Math.max(1,n*unit())+'px'}
  for(const a of layout.clips){
   const s=p.scenes[a.i],b=make(video[a.i%2],'dBlock dClip'+(a.i===at?' dOn':''));
   place(b,a.start,a.n);make(b,'','b',(a.i+1)+'  '+s.name);
   if(a.overlap){make(b,'','em').style.width=100*a.overlap/a.n+'%';b.title=s.transition.id+' · '+a.overlap+' кадр.'}
   const edge=make(b,'','i');edge.style.right=0;edge.title='Длительность сцены';
   edge.onpointerdown=e=>{
    const seconds=dx=>range((a.n+Math.round(dx/unit()))/p.fps,.5,12);
    drag(e,dx=>{
     const d=seconds(dx);place(b,a.start,d*p.fps);b.firstChild.textContent=d.toFixed(2)+' с'
    },dx=>{
     if(!dx){timeline();draw();return}
     commit(()=>{at=a.i;id=null;replaceMix({...s.mix,duration:seconds(dx)})},true)
    })
   };
   b.onpointerdown=e=>{
    const base=e.clientX-b.getBoundingClientRect().left;
    drag(e,dx=>seek(a.start+(base+dx)/unit()));
    select(a.i,null,range(a.start+Math.round(base/unit()),a.start,a.end-1))
   }
  }
  const wave=make(row('Звук  /  стерео'),'','canvas'),audio=sound();
  wave.width=Math.min(8192,extent);wave.height=60;
  const ctx=wave.getContext('2d');ctx.fillStyle='#5dd4bf';
  for(let x=0;x<wave.width;x++){
   const n=audio.left.length/wave.width;let peak=0;
   for(let j=Math.floor(x*n);j<(x+1)*n&&j<audio.left.length;j+=Math.max(1,Math.floor(n/70)))peak=Math.max(peak,Math.abs(audio.left[j]),Math.abs(audio.right[j]));
   const h=30*Math.sqrt(peak);ctx.fillRect(x,30-h,1,Math.max(1,h*2))
  }
  const a=clip();
  for(const l of scene().mix.layers.slice().reverse()){
   const k=l.id,t=lane(k),r=row(FX.byId.get(k).title,k),block=make(r,'dBlock'+(id===k?' dOn':''));
   const drawBar=(x,y)=>place(block,a.start+x*p.fps,(y-x)*p.fps);
   drawBar(t.start,t.end);block.title='Перетащите слой или потяните за края';
   for(const side of ['left','right']){const grip=make(block,'','i');grip.dataset.side=side;grip.style[side]=0}
   const gems=t.keys.map((key,j)=>{
    const g=make(r,'dGem'),f=range(round(key.time),0,a.n-1);
    g.dataset.f=a.start+f;g.style.left=(a.start+f)*unit()+'px';
    g.title=k+' · '+key.time.toFixed(3)+' с · '+key.ease;
    const target=dx=>range(f+Math.round(dx/unit()),0,a.n-1);
    g.onpointerdown=e=>drag(e,dx=>g.style.left=(a.start+target(dx))*unit()+'px',dx=>{
     id=k;frame=a.start+target(dx);
     if(target(dx)===f){select(at,k,frame);return}
     commit(()=>{
      if(t.keys.some((v,i)=>i!==j&&keyFrame(v.time)===target(dx)))throw Error('В этом кадре уже есть ключ.');
      t.keys[j].time=target(dx)/p.fps;t.keys.sort((x,y)=>x.time-y.time)
     })
    });
    return g
   });
   block.onpointerdown=e=>{
    const edge=e.target.dataset.side,base=e.clientX-r.getBoundingClientRect().left;
    function change(dx){
     const seconds=Math.round(dx/unit())/p.fps,one=Math.min(t.end-t.start,1/p.fps);
     if(edge==='left')return [range(t.start+seconds,0,t.end-one),t.end,0];
     if(edge==='right')return [t.start,range(t.end+seconds,t.start+one,len()),0];
     const delta=range(seconds,-Math.min(t.start,t.keys[0]?.time??Infinity),len()-Math.max(t.end,t.keys.at(-1)?.time||0));
     return [t.start+delta,Math.min(len(),t.end+delta),delta]
    }
    drag(e,dx=>{
     const [x,y,delta]=change(dx);drawBar(x,y);
     gems.forEach(g=>g.style.left=(+g.dataset.f+delta*p.fps)*unit()+'px')
    },dx=>{
     if(Math.abs(dx)<3){select(at,k,range(Math.round(base/unit()),a.start,a.end-1));return}
     id=k;commit(()=>{
      const [start,end,delta]=change(dx);
      scene().tracks[k]={start,end,keys:t.keys.map(key=>({...key,time:range(key.time+delta,0,len())}))}
     })
    })
   }
  }
  const s=scene(),m=s.mix,mixdown=m.audio||Sound.auto(m);
  mixdown.tracks.forEach((tr,i)=>{
   const title=Sound.find(mixdown,tr.sound).title,r=row((tr.mute?'× ':'♫ ')+title);
   const label=r.previousElementSibling;
   label.title='Включить или выключить · '+title;label.style.cursor='pointer';
   const write=values=>commit(()=>{
    m.audio??=mixdown;Object.assign(m.audio.tracks[i],values)
   });
   label.onclick=()=>write({mute:!tr.mute});
   const muted=tr.mute||(!tr.solo&&mixdown.tracks.some(v=>v.solo));
   const regions=Sound.spans({...m,_tracks:s.tracks},mixdown,tr);
   const parts=regions.map(({start,length})=>{
    const b=make(r,'dBlock dSound');
    b.title=title+' · '+tr.source+' · '+tr.event+' · '+tr.offset+' с';
    b.style.opacity=muted?.28:1;
    const x=Math.max(0,start);
    place(b,a.start+x*p.fps,(start+length-x)*p.fps);
    b.onpointerdown=e=>drag(e,dx=>{
     for(const part of parts)part.style.transform='translateX('+dx+'px)'
    },dx=>{
     if(Math.abs(dx)<3){timeline();jump(a.start+round(x));return}
     write({offset:range(tr.offset+Math.round(dx/unit())/p.fps,-12,12)})
    });
    return b
   })
  })
  make(grid,'').id='dHead';sc.scrollLeft=left;sc.scrollTop=top
 }
 
 for(const [n,q] of [['Fit',0],['Plus',1.6],['Minus',1/1.6]])click(n,()=>{
  zoom=range(zoom*q,1,32);timeline();draw();el('Scroll').scrollLeft=frame*unit()-el('Scroll').clientWidth/2
 });
 function catalog(add,soundOnly=false){
  adding=add;stop();document.body.classList.remove('workbench');
  el('Target').textContent=add?'Каталог эффектов':scene().name;
  const caption=()=>el('Apply').textContent=tab<3?['Записать ключ','Применить камеру','Применить переход'][tab]:add?'Добавить в проект':'Применить к сцене';
  $('tabs').onclick=caption;
  if(!add){
   setMix(structuredClone(scene().mix));selected=id;
   const group=FX.byId.get(id)?.group;
   switchTab(soundOnly?10:3+Math.max(0,['Свет','Частицы','Среда','Текст','Графика','Объекты','Персонажи'].indexOf(group)))
  }else switchTab(10);
  caption();window.scrollTo(0,0);update()
 }
 function back(){
  audioUI.switchTo(10);active=false;document.body.classList.add('workbench');
  window.scrollTo(0,0);timeline();draw()
 }
 $('openCatalog').onclick=()=>catalog(true);$('editScene').onclick=()=>catalog(false);$('editSound').onclick=()=>catalog(false,true);
 click('Back',back);
 click('Apply',()=>{
  try{if(!canExport())return}catch(e){message(e.message);return}
  const v=preset();
  if(commit(()=>{
   const s=scene();
   if(tab>=3){
    if(adding)insert(P.scene(validateMix(v),'Из каталога'));
    else replaceMix(validateMix(v));
    id=selected
   }else if(tab===2){
    s.transition={...P.defaultCut(),...v,duration:Math.min(3,v.duration)};
    if(at===p.scenes.length-1)message('Переход появится при добавлении следующей сцены.')
   }else if(tab===1){
    if(s.mix.scene==='studio')s.mix.scene=v.scene;
    s.mix.camera=v.id;s.mix.cameraStrength=v.strength??1
   }else put({ease:v.id})
  },adding&&tab>=3))back()
 });
 const fileName=()=>p.title.replace(/[^\p{L}\p{N} ._-]/gu,'_');
 function save(blob,ext){
  const a=document.createElement('a');a.download=fileName()+ext;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function open(raw){return commit(()=>{p=P.validate(raw);frame=at=0;id=null;zoom=1})}
 click('New',()=>open({id:'MDP',version:1,title:'Новый проект',vertical:p.vertical,fps:p.fps,scenes:[fromRecipe(-1)]}));
 click('Save',()=>save(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'.mdp.json'));
 click('Wav',()=>save(new Blob([Sound.wav(sound())],{type:'audio/wav'}),'.wav'));
 click('Open',()=>el('File').click());
 el('File').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  try{open(JSON.parse(await file.text()))}catch(err){message('Ожидается проект MDP или сцена MIX в формате JSON.')}
 };
 click('Cancel',()=>el('Progress').close());
 click('Movie',async()=>{
  stop();const modal=el('Progress');modal.showModal();el('Meter').value=0;
  const token=generation;
  try{
   const movie=await Movie.encode(p,sound(),v=>{
    if(!modal.open||token!==generation)throw Error('Экспорт отменён');
    el('Meter').value=v
   });
   if(modal.open&&token===generation)save(movie,'.mp4')
  }catch(e){message(e.message)}finally{if(token===generation)modal.close()}
 });
 FX.recipes.forEach(([title],i)=>el('Recipes').add(new Option(title,i)));
 for(const n of [24,25,30,50,60])el('Rate').add(new Option(n+' fps',n));
 for(const f of films)el(f.id.startsWith('TR')?'Cut':'Camera').add(new Option(f.title,f.id));
 opts(el('Ease'),[...motion,{id:'hold',title:'Удержание'}]);
 active=false;
 const drawCatalog=window.draw;
 window.onresize=()=>{if(!onDesk())drawCatalog();else if(loaded){timeline();draw()}};
 ready.then(refresh);
 return {open,get project(){return structuredClone(p)},get frame(){return frame},seek:jump,stop}
})();
