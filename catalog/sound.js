// Deterministic 48 kHz PCM. Preview, WAV download and FFmpeg share this renderer.
const Sound=(()=>{
 const rate=48000, tau=2*Math.PI, {sin,cos,exp,abs,pow}=Math;
 const groups=[
  ['Удары',['Басовый удар','Деревянный стук','Хлопок','Металлический звон','Мягкий толчок'],[1.1,.25,.34,1.6,.42]],
  ['Движение',['Пролёт','Резкий взмах','Подъём','Погружение','Обратный акцент'],[.84,.4,1.8,1.32,1.1]],
  ['Интерфейс',['Щелчок','Переключатель','Уведомление','Подтверждение','Ошибка'],[.11,.24,.85,1.08,.63]],
  ['Механика',['Шаг','Затвор','Шестерни','Мотор','Печатная клавиша'],[.32,.54,1.8,3,.18]],
  ['Энергия',['Электрическая дуга','Импульс','Искры','Сканирование','Звёздная пыль'],[1.25,.74,1.06,1.45,2.2]],
  ['Атмосфера',['Дождь','Ветер','Прибой','Костёр','Гром'],[5,5,5,5,3.2]]
 ];
 const defs=groups.flatMap(([group,names,durations],i)=>names.map((title,j)=>({
  id:'SFX-'+String(i*5+j+1).padStart(2,'0'),title,group,duration:durations[j]
 })));
 const bank=new Map(defs.map(d=>[d.id,d])),cache=new Map(),userCache=new WeakMap();
 function synth(d){
  const k=Number(d.id.slice(-2)),N=Math.round(rate*d.duration),data=new Float32Array(N);
  let seed=98371+k*899;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Short transients and resonant layers, with a separate attack on every partial.
  function strike(at,hz,dur,level,ratio=1,noise=0){
   const n=Math.round(at*rate),len=Math.min(N-n,Math.round(dur*rate));
   let p=0;
   for(let j=0;j<len;j++){
    const x=j/len;
    p+=tau*hz/rate*(1+(ratio-1)*exp(-11*x));
    data[n+j]+=level*Math.min(j/48,1)*exp(-6*x)*(sin(p)+noise*(rand()*2-1))
   }
  }
  const chord=(notes,spacing,decay)=>notes.forEach((f,j)=>{
   strike(j*spacing,f,decay,.68);strike(j*spacing,f*2.003,decay*.58,.17)
  });
  let low=0,slow=0,mid=0,phase=0,crackle=0;
  for(let i=0;i<N;i++){
   const t=i/rate,x=i/N,n=rand()*2-1;
   low+=.031*(n-low);slow+=.009*(low-slow);mid+=.24*(n-mid);
   const air=mid-low,rumble=slow*16,breeze=low*8;
   let s=0;
   switch(k){
    case 3:s=(air+.19*n)*(exp(-24*t)+.9*exp(-210*abs(t-.024))+.7*exp(-175*abs(t-.048)));break;
    case 6:s=(breeze*.54+air*1.4)*sin(x*Math.PI)**3;break;
    case 7:s=(n-mid+.45*breeze)*exp(-((x-.37)**2)/.018);break;
    case 8:phase+=tau*(74+965*x*x)/rate;s=x*x*(breeze*.42+sin(phase)*.43+.18*sin(phase*1.5));break;
    case 9:phase+=tau*(50+405*exp(-4*x))/rate;s=(1-x)**2*(.35*breeze+sin(phase));break;
    case 10:s=(air+sin(765*t)*.28+sin(1230*t)*.16)*x**4;break;
    case 16:s=(breeze+mid)*exp(-24*t)+air*.4*exp(-50*abs(t-.078));break;
    case 18:s=.14*breeze+sin(t*510)*(.08+.04*cos(t*76));break;
    case 19:phase+=tau*(49+16*sin(t*tau/3))/rate;s=sin(phase)+.55*sin(phase*2)+.2*sin(phase*5)+.45*rumble;break;
    case 21:s=(sin(t*755)*.32+(n-mid)*.61)*(.6+.32*sin(135*t)+.18*cos(51*t))*sin(x*Math.PI)**.45;break;
    case 22:s=sin(500*t+5*sin(48*t))*exp(-5*t)+.31*breeze*exp(-10*t);break;
    case 24:phase+=tau*(300+1650*sin(x*Math.PI)**2)/rate;s=(sin(phase)+.24*sin(phase*2))*sin(x*Math.PI)**2*(.62+.38*sin(t*89));break;
    case 26:s=.65*mid+.17*n+.04*breeze;break;
    case 27:s=(rumble+.36*breeze)*(.55-.28*cos(t*tau/5)+.14*sin(4*t));break;
    case 28:s=(.66*breeze+mid*1.3)*(.18+.8*sin(x*Math.PI)**2)+.23*rumble;break;
    case 29:crackle=rand()<.0008?.5+rand():crackle*.988;s=.18*low+air*(.03+crackle*.45);break;
    case 30:s=(rumble+.4*breeze+air*exp(-5*t))*(.6*exp(-1.2*t)+.58*exp(-4*abs(t-.44))+.29*exp(-2*abs(t-1.45)));break
   }
   data[i]=s
  }
  switch(k){
   case 1:strike(0,49,1.1,1,4.6);strike(0,185,.15,.35,2,.7);break;
   case 2:strike(0,263,.18,1,1.05,.24);strike(.006,637,.12,.52);break;
   case 4:[492,1288,2352,3914].forEach((f,j)=>strike(0,f,1.6-j*.25,.66/(j+1)));break;
   case 5:strike(0,91,.38,.93,1.72,.08);break;
   case 11:strike(0,1275,.082,.7,1.2,.55);break;
   case 12:strike(0,782,.108,.72,1,.29);strike(.062,460,.16,.7,1,.28);break;
   case 13:chord([784,1174.66],.104,.68);break;
   case 14:chord([523.25,659.25,783.99,1046.5],.092,.81);break;
   case 15:chord([370,277.18],.162,.4);break;
   case 16:strike(.006,92,.26,.9,1.4);break;
   case 17:[0,.05,.19,.233].forEach((v,i)=>strike(v,i%2?336:727,.18,1,1.2,1));break;
   case 18:for(let i=0;i<18;i++)strike(i*.1,i%2?410:525,.078,.84,1.1,.43);break;
   case 20:strike(0,310,.089,.92,1.32,1);strike(.053,630,.083,.43,1,.64);break;
   case 23:for(let i=0;i<34;i++)strike(rand()*.92,1220+rand()*3700,.031+rand()*.071,rand(),1.6,.68);break;
   case 25:for(let i=0;i<21;i++)strike(i*.058,[880,1108.73,1318.51,1760,2217.46][Math.floor(5*rand())],.93,.35+rand()*.5);break;
   case 26:for(let i=0;i<105;i++)strike(rand()*4.95,600+rand()*1900,.035,rand()*.18,1.6,.6);break;
   case 30:strike(.026,41,1.7,.55,3);break
  }
  let peak=1e-6;
  for(let i=0;i<N;i++){
   data[i]*=Math.min(1,i/90,(N-i)/(rate*(k>=26?.09:.009)));
   peak=Math.max(peak,abs(data[i]))
  }
  for(let i=0;i<N;i++)data[i]*=.86/peak;
  return data
 }
 function bytes64(bytes){
  let s='';for(let i=0;i<bytes.length;i+=24576)s+=String.fromCharCode(...bytes.subarray(i,i+24576));
  return btoa(s)
 }
 function encode(data){
  const a=new Int16Array(data.length);
  for(let i=0;i<a.length;i++)a[i]=Math.round(32767*Math.max(-1,Math.min(1,data[i])));
  return bytes64(new Uint8Array(a.buffer))
 }
 function sample(d){
  if(bank.has(d.id)){
   if(!cache.has(d.id))cache.set(d.id,synth(bank.get(d.id)));
   return cache.get(d.id)
  }
  if(!userCache.has(d)){
   const b=atob(d.pcm),buf=new Uint8Array(b.length);
   for(let i=0;i<b.length;i++)buf[i]=b.charCodeAt(i);
   userCache.set(d,Float32Array.from(new Int16Array(buf.buffer),v=>v/32767))
  }
  return userCache.get(d)
 }
 const find=(audio,id)=>bank.get(id)||audio.files.find(d=>d.id===id);
 const gain=db=>10**(db/20);
 function track(id,opts={}){
  return {sound:id,source:'scene',event:'start',offset:0,volume:-6,pan:0,pitch:0,fadeIn:0,fadeOut:.025,length:0,loop:false,mute:false,solo:false,...opts}
 }
 const fresh=()=>({master:0,files:[],tracks:[]});
 function marks(l,duration,vertical){
  const id=l.id,s=l.speed,start=l.delay||0,repeat=(first,period)=>{
   const a=[];for(let t=first/s+start;t<duration;t+=period/s)a.push(t);return a
  };
  if(id==='ENV-09')return repeat(.285*2.9,2.9);
  if(id==='PT-02')return repeat(0,2.1);
  if(id==='LT-07')return repeat(Math.PI/4.6,tau/4.6);
  if(id==='TX-02'||id==='TX-09')return Graphics.timings(l).map(x=>start+x);
  if(id==='TX-03')return Array.from(l.text.trim(),(_,i)=>start+(i+1)*2.1/s/Array.from(l.text.trim()).length);
  if(id.startsWith('DG-'))return l.rows.map((_,i)=>start+([1,9,7,8].includes(+id.at(-1))?.19+1.98*i/(l.rows.length-1):.22+i*1.28/l.rows.length)/s);
  if(id==='TX-08')return [start+2.35/s];
  if(l.action==='walk'){
   if(l.path==='fixed')return repeat(0,Math.PI/6.2);
   const end=Assets.pose(l,duration,duration,vertical?540:960,vertical?960:540);
   const cycles=end.g.phase/Math.PI;
   return cycles>0?Array.from({length:Math.ceil(cycles)},(_,i)=>start+i*(duration-start)/cycles):[]
  }
  if(l.action==='wave')return repeat(Math.PI/12,tau/6);
  return []
 }
 function events(p,source){
  const l=p.layers.find(x=>x.id===source),start=l?.delay||0;
  const a={start:['Начало',[start]],middle:['Середина',[(start+p.duration)/2]],end:['Конец',[p.duration]]};
  if(source==='scene'&&p.camera==='CAM-06')a.shake=['Толчок камеры',[.16*p.duration]];
  if(source==='scene'&&p.camera==='CAM-10')a.focus=['Смена фокуса',[.5*p.duration]];
  if(l){
   const times=marks(l,p.duration,p.vertical);
   if(times.length){
    const type=({'ENV-09':'Молния','PT-02':'Взрыв','LT-07':'Пульс','TX-02':'Слово','TX-09':'Слово','TX-03':'Буква','TX-08':'Итог'})[l.id]||(l.action==='walk'?'Шаг':l.action==='wave'?'Взмах':'Точка');
    a.marks=['Все отметки · '+type.toLowerCase(),times];
    times.forEach((t,i)=>a['at'+i]=[type+' '+(i+1)+' · '+t.toFixed(2)+' с',[t]])
   }
  }
  return a
 }
 function starts(p,tr){
  const l=p.layers.find(x=>x.id===tr.source);
  if(tr.source!=='scene'&&(!l?.enabled||!l.strength))return [];
  const parent=l?.bind&&p.layers.find(x=>x.id===l.bind.id);
  if(parent&&(!parent.enabled||!parent.strength))return [];
  const lane=p._tracks?.[tr.source],start=lane?.start||0,end=lane?.end??p.duration;
  const base=events(lane?{...p,duration:end-start}:p,tr.source)[tr.event]?.[1]||[];
  const anchor=parent?p._tracks?.[parent.id]:null;
  return base.map(v=>v+start).filter(v=>v>=(anchor?.start||0)+(parent?.delay||0)&&v<=Math.min(end,anchor?.end??end))
   .map(v=>v+tr.offset).filter(v=>v<end)
 }
 function auto(p){
  const a=fresh();
  if(p.camera==='CAM-06')add(1,'scene','shake',-7);
  function add(n,source='scene',event='start',volume=-9,options={}){
   if(a.tracks.length<24)a.tracks.push(track(defs[n-1].id,{source,event,volume,...options}))
  }
  const beds={'ENV-01':26,'ENV-04':27,'ENV-05':29,'ENV-06':27,'ENV-08':28,'OB-09':27,'OB-10':19,'OB-11':19,'PT-06':21,'OB-07':18};
  for(const l of p.layers){
   const k=l.id;
   if(!l.enabled||!l.strength)continue;
   if(beds[k])add(beds[k],k,'start',-12,{loop:true,fadeIn:.09,fadeOut:.22});
   else if(k==='ENV-09')add(30,k,'marks',-4,{offset:.08});
   else if(k==='LT-07')add(22,k,'marks');
   else if(k==='PT-02')add(1,k,'marks',-4);
   else if(k==='PT-01')add(23,k);
   else if(k==='PT-05'||k==='ENV-02')add(25,k,'start',-14);
   else if(k.startsWith('DG-')||k==='TX-02'||k==='TX-09')add(11,k,'marks',-7);
   else if(k==='TX-03')add(20,k,'marks',-12);
   else if(k==='TX-08')add(14,k,'marks');
   else if(k.startsWith('TX-'))add(k==='TX-07'?13:6,k);
   else if(l.action==='wave'||l.action==='walk')add(l.action==='walk'?16:7,k,'marks',-12);
   else if(k.startsWith('OB-')||k.startsWith('CH-'))add(6,k,'start',-13);
  }
  if(a.tracks.length===0&&p.layers.some(l=>l.enabled&&l.strength))add(6);
  return a
 }
 function validate(a,p){
  function check(ok){if(!ok)throw Error('Проверьте параметры звуковых дорожек.')}
  function num(x,lo,hi){check(Number.isFinite(x)&&x>=lo&&x<=hi);return x}
  check(a&&Array.isArray(a.files)&&a.files.length<=4&&Array.isArray(a.tracks)&&a.tracks.length<=24);
  const result={master:num(a.master,-60,6),files:[],tracks:[]};
  for(const f of a.files){
   check(typeof f?.id==='string'&&/^USER-[1-4]$/.test(f.id)&&!find(result,f.id));
   check(typeof f.title==='string'&&f.title.length>0&&f.title.length<=55&&typeof f.pcm==='string'&&f.pcm.length<=1536000);
   const n=atob(f.pcm).length;
   check(n>0&&n%2===0&&n<=rate*24);
   result.files.push({id:f.id,title:f.title,group:'Мои звуки',pcm:f.pcm,duration:n/(rate*2)})
  }
  for(const tr of a.tracks){
   check(typeof tr?.sound==='string'&&find(result,tr.sound));
   check(tr.source==='scene'||p.layers.some(l=>l.id===tr.source));
   check(['start','middle','end','marks','shake','focus'].includes(tr.event)||typeof tr.event==='string'&&/^at\d{1,2}$/.test(tr.event));
   check(['loop','mute','solo'].every(k=>typeof tr[k]==='boolean'));
   result.tracks.push(track(tr.sound,{source:tr.source,event:tr.event,volume:num(tr.volume,-60,6),pan:num(tr.pan,-1,1),pitch:num(tr.pitch,-12,12),
    offset:num(tr.offset,-12,12),fadeIn:num(tr.fadeIn,0,3),fadeOut:num(tr.fadeOut,0,3),length:num(tr.length,0,12),mute:tr.mute,solo:tr.solo,loop:tr.loop}))
  }
  return result
 }
 const speed=tr=>2**(tr.pitch/12);
 function spans(p,a,tr){
  const size=find(a,tr.sound).duration/speed(tr);
  return starts(p,tr).map(start=>{
   const length=Math.min(tr.length||Infinity,tr.loop?Infinity:size,(p._tracks?.[tr.source]?.end??p.duration)-start);
   return {start,length}
  }).filter(s=>s.start+s.length>0)
 }
 function render(p,a=p.audio||auto(p)){
  const N=Math.round(p.duration*rate),left=new Float32Array(N),right=new Float32Array(N);
  const solos=a.tracks.some(t=>t.solo);
  for(const tr of a.tracks){
   if(tr.mute||(solos&&!tr.solo))continue;
   const pcm=sample(find(a,tr.sound)),step=speed(tr);
   const pan=(tr.pan+1)*Math.PI/4,L=tr.pan===1?0:cos(pan)*gain(tr.volume),R=sin(pan)*gain(tr.volume);
   for(const {start,length} of spans(p,a,tr)){
    const offset=Math.round(start*rate),n=Math.min(N-offset,Math.round(length*rate));
    const attack=Math.max(42,tr.fadeIn*rate),release=Math.max(90,tr.fadeOut*rate);
    for(let j=Math.max(0,-offset);j<n;j++){
     const x=j*step%pcm.length,k=Math.floor(x),q=x-k;
     const f=Math.min(1,j/attack,(n-j)/release);
     const v=f*(pcm[k]*(1-q)+pcm[Math.min(k+1,pcm.length-1)]*q);
     left[j+offset]+=v*L;right[j+offset]+=v*R
    }
   }
  }
  let peak=0;const volume=gain(a.master);
  for(let i=0;i<N;i++)peak=Math.max(peak,abs(left[i]),abs(right[i]));
  const factor=Math.min(volume,.89125/(peak||1e-8));
  for(let i=0;i<N;i++){left[i]*=factor;right[i]*=factor}
  return {left,right,peak:peak*factor,limited:factor<volume}
 }
 function wav({left,right}){
  const n=left.length,b=new ArrayBuffer(44+4*n),v=new DataView(b);
  const str=(j,s)=>[...s].forEach((c,i)=>v.setUint8(j+i,c.charCodeAt(0)));
  const u=(j,x)=>v.setUint32(j,x,true),h=(j,x)=>v.setUint16(j,x,true);
  str(0,'RIFF');u(4,36+4*n);str(8,'WAVEfmt ');u(16,16);h(20,1);h(22,2);u(24,rate);u(28,rate*4);h(32,4);h(34,16);
  str(36,'data');u(40,n*4);
  for(let j=0;j<n;j++){v.setInt16(44+j*4,Math.round(left[j]*32767),true);v.setInt16(46+j*4,Math.round(right[j]*32767),true)}
  return new Uint8Array(b)
 }
 return {defs,bank,auto,fresh,track,validate,find,events,starts,spans,render,sample,wav,encode,bytes64,rate}
})();

// Additional recipes are ordinary MIX documents. All controls remain editable.
const audioScenes=[
 ['Шторм у моста','city','none',0,[['ENV-09',1],['ENV-08',.78],['ENV-01',.9],['TX-06',1,{text:'Ночная гроза',subtitle:'Дождь, волны и раскаты грома',delay:.3}]]],
 ['Слова в ритме','studio','none',0,[['PT-03',.45],['TX-02',1,{text:'Точка Линия Движение',cues:[.22,1.3,2.52]}],['TX-09',1,{text:'Точка Линия Движение',cues:[.22,1.3,2.52]}]]],
 ['Пульс данных','studio','none',0,[['TX-04',1,{text:'ДИНАМИКА ЗАКАЗОВ',scale:.56,y:61}],['DG-09',1,{text:'Заказы',unit:'шт.',delay:.63,y:316}]]],
 ['Сигнал с орбиты','studio','none',0,[['PT-05',.9],['OB-01',1,{y:212,scale:.83}],['LT-07',.55,{x:483,y:210}],['TX-06',1,{text:'Сигнал получен',subtitle:'Канал связи открыт',delay:1.5,y:451}]]],
 ['Огни фестиваля','city','CAM-01',.12,[['PT-02',1,{x:435,y:190}],['PT-08',.78],['TX-04',1,{text:'ФЕСТИВАЛЬ',y:354,delay:1.1,scale:.82}]]]
];
function sceneAudio(index){
 const a=Sound.fresh();
 const add=(id,source,event,volume,offset=0,opts={})=>a.tracks.push(Sound.track(Sound.defs[id-1].id,{source,event,volume,offset,...opts}));
 const bg={loop:true,fadeIn:.18,fadeOut:.32};
 switch(index){
  case 0:
   add(26,'ENV-01','start',-10,0,{...bg,pan:-.28});add(28,'ENV-08','start',-15,0,{...bg,pan:.4});
   add(30,'ENV-09','marks',-2,.09,{pan:.12});add(6,'TX-06','start',-10);break;
  case 1:
   add(11,'TX-09','marks',-5);add(5,'TX-02','at0',-6,0,{pan:-.45});
   add(7,'TX-02','at1',-5,-.11);add(14,'TX-02','at2',-6,0,{pan:.4});break;
  case 2:
   add(6,'TX-04','start',-7);add(2,'DG-09','marks',-8);add(8,'DG-09','start',-13,.08);
   add(13,'DG-09','at5',-6);break;
  case 3:
   add(25,'PT-05','start',-13,0,bg);add(22,'LT-07','marks',-8);
   add(24,'OB-01','start',-12,0,{pan:-.4});add(13,'TX-06','start',-7);break;
  case 4:
   add(1,'PT-02','marks',-3);add(23,'PT-02','marks',-6,.06,{pan:.37});
   add(10,'TX-04','start',-8,-1.08);add(4,'TX-04','start',-9,0,{pan:-.3});break
 }
 return a
}
