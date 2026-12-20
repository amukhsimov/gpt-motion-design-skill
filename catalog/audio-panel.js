// One audio clock drives both the video playhead and the stereo buffer.
const audioUI=(()=>{
 let context,voice,preview,muted=true,origin=0,playRate=1,focus=0,lastTake=null;
 const status=s=>$('soundStatus').textContent=s;
 const audio=()=>mix.audio||Sound.auto(mix);
 const chosen=()=>audio().tracks[focus];
 const allSounds=()=>[...Sound.defs,...(mix.audio?.files||[])];
 const clipName=t=>Sound.find(audio(),t.sound).title;
 const editable=()=>mix.audio??=Sound.auto(mix);
 function seconds(){return voice?(context.currentTime-origin)*playRate%mix.duration:null}
 function stop(){
  if(voice){voice.stop();voice.disconnect();voice=null}
 }
 function stopPreview(){
  if(preview){preview.onended=null;preview.stop();preview.disconnect();preview=null}
  document.querySelectorAll('.sfxPlay').forEach(b=>b.setAttribute('aria-pressed','false'));
  $('cuePreview').textContent=$('trySound').textContent='▶︎ Проба'
 }
 function unlock(){
  if(!context)context=new AudioContext({sampleRate:Sound.rate});
  if(context.state==='suspended')context.resume().catch(()=>status('Браузер заблокировал звук. Нажмите кнопку воспроизведения.'));
 }
 function node(samples){
  const b=context.createBuffer(2,samples.left.length,Sound.rate);
  b.copyToChannel(samples.left,0);b.copyToChannel(samples.right,1);
  const n=context.createBufferSource();n.buffer=b;n.connect(context.destination);return n
 }
 function monitorLabel(){
  $('monitor').setAttribute('aria-pressed',!muted);
  $('monitor').textContent=muted?'Вкл. звук':'Со звуком';
  $('monitor').title=muted?'Включить прослушивание микса':'Выключить звук предпросмотра'
 }
 function sync(){
  stop();monitorLabel();
  if(tab<3||!active||muted||!context)return;
  stopPreview();
  const data=Sound.render(mix);stats(data);
  playRate=+$('rate').value;
  voice=node(data);voice.loop=true;voice.playbackRate.value=playRate;
  const offset=pos>=1?0:pos*mix.duration;
  origin=context.currentTime-offset/playRate;
  voice.start(0,offset)
 }
 function trigger(reset=false){
  if(tab>=3){unlock();stopPreview();if(!contextStarted){muted=false;contextStarted=true}}
  active=reset||!active;if(reset||pos>=1)pos=0;last=0;sync();update()
 }
 let contextStarted=false;
 $('monitor').onclick=()=>{
  unlock();stopPreview();contextStarted=true;muted=!muted;
  if(!muted&&!active){if(pos>=1)pos=0;active=true;last=0}
  sync();update()
 };
 $('rate').onchange=sync;
 function audition(id,element,configured=false){
  unlock();const was=preview&&lastTake===element;
  stopPreview();if(was)return;
  active=false;stop();update();
  const a=audio(),d=Sound.find(a,id),s=Sound.sample(d);
  let data;
  if(configured){
   const tr={...chosen(),offset:0,source:'scene',event:'start',mute:false,solo:false};
   data=Sound.render({duration:Math.min(12,tr.length||s.length/Sound.rate/(2**(tr.pitch/12))),layers:[]},{...a,tracks:[tr]})
  }else{const sample=Float32Array.from(s,x=>.5*x);data={left:sample,right:sample}}
  lastTake=element;preview=node(data);
  if(element.classList.contains('sfxPlay'))element.setAttribute('aria-pressed','true');else element.textContent='■ Стоп';
  preview.onended=()=>{preview=null;stopPreview()};preview.start()
 }
 function library(){
  const list=allSounds(),term=$('search').value.trim().toLowerCase();
  $('items').replaceChildren();const m=$('soundChoice'),lastId=m.value;m.replaceChildren();
  let count=0,group='';
  for(const d of list){
   m.add(new Option(d.title+' · '+d.id,d.id));
   if(![d.title,d.id,d.group].join(' ').toLowerCase().includes(term))continue;
   if(group!==d.group){group=d.group;const h=document.createElement('h3');h.textContent=group;$('items').append(h)}
   const row=document.createElement('div');row.className='sfxEntry';
   const listen=button('','Прослушать · '+d.title,()=>audition(d.id,listen));
   listen.className='sfxPlay';listen.setAttribute('aria-pressed','false');
   const icon=document.createElement('span');icon.className='playMark';icon.textContent='▶︎';
   const name=document.createElement('span'),info=document.createElement('span');name.textContent=d.title;
   info.className='small';info.textContent=d.id+' · '+d.duration.toFixed(2)+' с';
   name.append(info);listen.append(icon,name);
   const plus=button('＋','Добавить · '+d.title,()=>add(d.id));plus.className='addClip';row.append(listen,plus);
   if(d.pcm){
    const del=button('Забыть файл','Убрать из библиотеки',()=>removeFile(d));del.className='removeFile';row.append(del)
   }
   $('items').append(row);count++
  }
  if(list.some(d=>d.id===lastId))m.value=lastId;
  $('forgetMobile').hidden=!m.value.startsWith('USER-');
  $('total').textContent=count+' / '+list.length;
  if(!count)$('items').textContent='Нет совпадений'
 }
 function commit(rebuild=true){
  stopPreview();changed();status('');if(rebuild)redraw();else{waves();labels()}
  sync()
 }
 function add(id){
  const a=editable();
  if(a.tracks.length>=24){status('В сцене уже 24 дорожки.');return}
  a.tracks.push(Sound.track(id,{offset:active?0:Math.round(Math.min(pos,.95)*mix.duration*100)/100}));
  focus=a.tracks.length-1;commit();$('audioRows').scrollTop=$('audioRows').scrollHeight
 }
 function removeFile(d){
  const a=editable();
  if(a.tracks.some(t=>t.sound===d.id)){status('Сначала удалите дорожки с этой записью.');return}
  a.files=a.files.filter(f=>f!==d);library();commit()
 }
 $('soundFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const project=mix;e.target.value='';
  try{
   const files=audio().files;
   if(files.length>=4)throw Error('В проекте уже четыре файла.');
   if(file.size>12*1024*1024)throw Error('Выберите аудиофайл до 12 МБ.');
   unlock();
   const decoded=await context.decodeAudioData(await file.arrayBuffer());
   if(project!==mix||tab!==10)return;
   if(decoded.duration>12.00001||decoded.duration<.03)throw Error('Длина записи должна быть от 0,03 до 12 секунд.');
   const offline=new OfflineAudioContext(1,Math.round(decoded.duration*Sound.rate),Sound.rate),src=offline.createBufferSource();
   src.buffer=decoded;src.connect(offline.destination);src.start();
   const result=await offline.startRendering();
   if(project!==mix||tab!==10)return;
   const a=editable(),id=[1,2,3,4].map(i=>'USER-'+i).find(v=>!Sound.find(a,v));
   if(!id)throw Error('В проекте уже четыре файла.');
   a.files.push({id,title:file.name.slice(0,55),group:'Мои звуки',duration:result.duration,pcm:Sound.encode(result.getChannelData(0))});
   library();$('soundChoice').value=id;$('forgetMobile').hidden=false;add(id);
   status('Запись встроена в проект. При передаче JSON получатель получит и звук.')
  }catch(err){status(err.name==='Error'?err.message:'Браузер не прочитал запись. Попробуйте WAV или MP3.')}
 };
 $('importSound').onclick=()=>$('soundFile').click();
 $('soundChoice').onchange=e=>{$('forgetMobile').hidden=!e.target.value.startsWith('USER-')};
 $('forgetMobile').onclick=()=>removeFile(Sound.find(audio(),$('soundChoice').value));
 $('trySound').onclick=()=>audition($('soundChoice').value,$('trySound'));
 $('addSound').onclick=()=>add($('soundChoice').value);
 $('loadMix').onclick=()=>$('inputMix').click();
 $('autoSound').onclick=()=>{
  if(mix.audio?.tracks.length&&!confirm('Заменить текущие дорожки автоматической подборкой? Импортированные файлы сохранятся.'))return;
  const files=audio().files;mix.audio=Sound.auto(mix);mix.audio.files=files;focus=0;commit()
 };
 $('clearAudio').onclick=()=>{const a=editable();a.tracks=[];focus=0;commit()};
 $('saveAudio').onclick=()=>saveWav(audio(),'motion-design-mix.wav');
 $('saveStem').onclick=()=>{
  const tr=chosen();
  saveWav({...audio(),tracks:[{...tr,mute:false,solo:false}]},tr.sound+'-solo.wav')
 };
 function saveWav(a,name){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([Sound.wav(Sound.render(mix,a))],{type:'audio/wav'}));
  link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
 };
 $('audioFormat').onchange=()=>{$('aspect').value=$('audioFormat').value;$('aspect').onchange();redraw()};
 $('audioLength').onchange=e=>{
  const dur=Number(e.target.value);
  if(!Number.isFinite(dur)||dur<.5||dur>12||mix.layers.some(l=>(l.delay||0)+(l.cues?.at(-1)||0)>=dur)){
   status('Длительность 0,5–12 с должна включать задержки слоёв и отметки слов.');e.target.value=mix.duration;return
  }
  mix.duration=dur;$('length').value=dur;commit();update()
 };
 $('bus').oninput=e=>{editable().master=+e.target.value;commit(false)};
 $('cuePreview').onclick=()=>audition(chosen().sound,$('cuePreview'),true);
 $('duplicate').onclick=()=>{
  const a=editable();if(a.tracks.length>=24){status('В сцене уже 24 дорожки.');return}
  const tr=a.tracks[focus];a.tracks.splice(++focus,0,{...tr});commit()
 };
 $('dropTrack').onclick=()=>{editable().tracks.splice(focus,1);commit()};
 $('sourceAudio').onchange=e=>{
  const tr=editable().tracks[focus];tr.source=e.target.value;tr.event='start';tr.offset=0;commit()
 };
 $('eventAudio').onchange=e=>{
  const tr=editable().tracks[focus];tr.event=e.target.value;tr.offset=tr.event==='end'?-.3:0;commit()
 };
 $('repeatAudio').onchange=e=>{editable().tracks[focus].loop=e.target.checked;commit()};
 for(const [id,key] of [['offsetAudio','offset'],['trimAudio','length']]){
  $(id).onchange=e=>{
   const v=Math.min(12,Math.max(+e.target.min,Number(e.target.value)||0));
   editable().tracks[focus][key]=+v.toFixed(3);commit()
  }
 }
 const sliders=[
  ['volume','Громкость',-60,6,1,v=>v+' дБ'],['pan','Панорама',-1,1,.01,v=>v===0?'Центр':(v<0?'Л ':'П ')+Math.round(Math.abs(v)*100)],
  ['pitch','Высота',-12,12,1,v=>v+' пт'],['fadeIn','Нарастание',0,3,.01,v=>v.toFixed(2)+' с'],['fadeOut','Затухание',0,3,.01,v=>v.toFixed(2)+' с']
 ];
 for(const [key,name,min,max,step] of sliders){
  const label=document.createElement('label');label.className='field';label.textContent=name;
  const slider=document.createElement('input');Object.assign(slider,{type:'range',min,max,step,id:'snd-'+key});
  const out=document.createElement('output');out.id='snd-'+key+'-value';
  slider.oninput=()=>{editable().tracks[focus][key]=+slider.value;commit(false)};
  label.append(slider,out);$('audioSliders').append(label)
 }
 function stats(data){
  $('peak').textContent=(data.peak?(20*Math.log10(data.peak)).toFixed(1):'−∞')+' dBFS'+(data.limited?' · защита':'')
 }
 function labels(){
  const a=audio(),tr=a.tracks[focus];$('busVal').value=a.master+' дБ';
  $('soundMode').textContent=mix.audio?'Ручной микс':'Автоподбор';
  if(!voice)stats(Sound.render(mix,a));
  if(!tr)return;
  for(const [key,,,,,fmt] of sliders)$('snd-'+key+'-value').value=fmt(tr[key]);
  const spans=Sound.spans(mix,a,tr);
  $('audioTimes').textContent=spans.length?'Старт в секундах  '+spans.map(s=>s.start.toFixed(3)).join(' · '):'Нет звука в пределах сцены. Проверьте слой, событие и сдвиг.'
 }
 function inspector(){
  const tr=chosen();$('clipPanel').hidden=!tr;
  if(!tr)return;
  $('clipName').textContent=clipName(tr)+' · '+tr.sound;
  $('sourceAudio').replaceChildren(new Option('Сцена','scene'));
  for(const l of mix.layers)$('sourceAudio').add(new Option(l.id+' · '+FX.byId.get(l.id).title,l.id));
  $('sourceAudio').value=tr.source;
  const choices=Sound.events(mix,tr.source);
  $('eventAudio').replaceChildren();
  for(const [key,[name]] of Object.entries(choices))$('eventAudio').add(new Option(name,key));
  if(!choices[tr.event])$('eventAudio').add(new Option('Событие недоступно',tr.event));
  $('eventAudio').value=tr.event;
  $('repeatAudio').checked=tr.loop;
  $('trimAudio').value=tr.length;$('offsetAudio').value=tr.offset;
  for(const [key] of sliders)$('snd-'+key).value=tr[key]
 }
 const palette9=['#6de2c8','#ac9bff','#f9c677','#7ec8f6','#ff978a'];
 function waves(){
  const a=audio(),D=mix.duration;
  $('audioRows').querySelectorAll('canvas').forEach((canvas,i)=>{
   const tr=a.tracks[i],d=Sound.find(a,tr.sound),c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
   c.clearRect(0,0,W,H);c.fillStyle='#263340';
   for(let k=1;k<8;k++)c.fillRect(W*k/8,0,1,H);
   const col=palette9[i%palette9.length],pcm=Sound.sample(d),unit=d.duration/2**(tr.pitch/12);
   for(const span of Sound.spans(mix,a,tr)){
    const x=span.start*W/D,w=span.length*W/D;
    c.fillStyle=col+(focus===i?'42':'20');c.fillRect(x,0,w,H);
    c.fillStyle=col;c.fillRect(x,0,3,H);
    for(let j=Math.max(0,Math.floor(x));j<x+w&&j<W;j+=2){
     const t=Math.max(0,(j-x)*D/W),idx=Math.floor(t%unit/unit*pcm.length);
     let peak=0;for(let r=0;r<50;r+=3)peak=Math.max(peak,Math.abs(pcm[(idx+r)%pcm.length]));
     const env=Math.min(1,t/(tr.fadeIn||.001),(span.length-t)/(tr.fadeOut||.001));
     const h=Math.max(1,Math.min(H*.47,peak*env*H*.86*10**(tr.volume/40)));
     c.fillRect(j,H*.5-h,1.6,2*h)
    }
   }
  })
 }
 function redraw(){
  if(tab!==10)return;
  const a=audio(),tracks=a.tracks;
  focus=Math.max(0,Math.min(focus,tracks.length-1));
  $('id').textContent=chosen()?.sound||'MIX';
  $('trackCount').textContent=tracks.length+' / 24';$('audioLength').value=mix.duration;
  $('audioFormat').value=mix.vertical?'tall':'wide';$('bus').value=a.master;
  const root=$('audioRows'),scroll=root.scrollTop;root.replaceChildren();
  const header=document.createElement('div');header.className='soundRow';
  const desc=document.createElement('span');desc.className='small';desc.textContent='Время · с';
  const ruler=document.createElement('div');ruler.id='audioRuler';
  for(let i=0;i<=4;i++){const s=document.createElement('span');s.textContent=(mix.duration*i/4).toFixed(2);ruler.append(s)}
  ruler.onclick=e=>{active=false;stop();pos=limit((e.clientX-ruler.getBoundingClientRect().left)/ruler.clientWidth);update()};
  header.append(desc,ruler);root.append(header);
  if(!tracks.length)desc.textContent='Добавьте звук кнопкой ＋';
  const solos=tracks.some(tr=>tr.solo);
  tracks.forEach((tr,i)=>{
   const row=document.createElement('div');
   row.className='soundRow'+(focus===i?' selected':'')+(tr.mute||solos&&!tr.solo?' quiet':'');
   const name=document.createElement('div');name.className='audioName';
   const d=Sound.find(a,tr.sound);
   const pick=button(d.title,'Выбрать · '+d.title,()=>{focus=i;redraw()});
   const small=document.createElement('span');small.className='small';small.textContent=tr.source==='scene'?tr.sound:tr.source;
   pick.append(small);name.append(pick);
   for(const [label,key,hint] of [['M','mute','Выключить'],['S','solo','Соло']]){
    const b=button(label,hint+' · '+d.title,()=>{editable().tracks[i][key]=!tr[key];focus=i;commit()});
    b.setAttribute('aria-pressed',tr[key]);name.append(b)
   }
   const lane=document.createElement('div');lane.className='lane';
   lane.append(makeCanvas(1200,84));lane.title='Выбрать или сдвинуть дорожку';
   lane.onpointerdown=e=>{
    if(e.button!==0)return;
    const x=e.clientX,initial=tr.offset;let moved=false;focus=i;lane.setPointerCapture(e.pointerId);
    lane.onpointermove=ev=>{
     const change=ev.clientX-x;if(Math.abs(change)<3&&!moved)return;
     if(!moved){active=false;stop();update();moved=true}
     const offset=Math.max(-12,Math.min(12,initial+change/lane.clientWidth*mix.duration));
     editable().tracks[i].offset=+offset.toFixed(3);changed();waves();$('offsetAudio').value=offset.toFixed(3)
    };
    lane.onlostpointercapture=()=>{lane.onpointermove=null;redraw()}
   };
   row.append(name,lane);root.append(row)
  });
  root.scrollTop=scroll;inspector();waves();labels()
 }
 function open(){
  all=Sound.defs;index=0;solo=false;bypass=false;
  $('title').textContent='Звуковой монтаж';$('note').textContent='Нажмите на название для прослушивания. Кнопка ＋ добавит звук с начала сцены или в точку паузы.';
  $('view').style.cursor='default';$('scene').value=mix.scene;$('mixCamera').value=mix.camera;
  $('mixCamera').disabled=mix.scene==='studio';$('aspect').value=mix.vertical?'tall':'wide';
  document.body.classList.toggle('portrait',!!mix.vertical);showWarning();status('');library();redraw();update()
 }
 function switchTo(n){
  stop();stopPreview();document.body.classList.toggle('soundMode',n===10);
  if(n===10){active=false;pos=0;last=0;focus=0}
 }
 function remove(id){
  if(mix.audio)mix.audio.tracks=mix.audio.tracks.filter(t=>t.source!==id)
 }
 return {seconds,stop,sync,trigger,library,open,switchTo,remove,redraw}
})();
