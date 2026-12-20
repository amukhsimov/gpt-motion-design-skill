// The serialized stack is in paint order. The UI presents the topmost layer first.
let mix=FX.recipe(16),selected=mix.layers.at(-1).id,bypass=false,solo=false;
function previewMix(){
 if(!solo||!current())return mix;
 const l=current(),parent=mix.layers.find(a=>a.id===l.bind?.id);
 return {...mix,layers:[...(parent?[parent]:[]),{...l,enabled:true}]}
}
const current=()=>mix.layers.find(l=>l.id===selected);
FX.recipes.forEach(([name],i)=>$('recipes').add(new Option(name,i)));
$('recipes').value='16';
for(const f of films.filter(e=>e.group==='Камера'))$('mixCamera').add(new Option(f.id+' · '+f.title,f.id));

function openMixer(n){
 all=FX.defs.filter(e=>e.group===['Свет','Частицы','Среда','Текст','Графика','Объекты','Персонажи'][n-3]);index=0;
 $('mobile').add(new Option('＋ Добавить эффект · '+all[0].group,'',true));
 $('mobile').firstChild.disabled=true;
 all.forEach((e,i)=>$('mobile').add(new Option(e.id+' · '+e.title,i)));
 $('title').textContent='Композиция';
 $('note').textContent=n>=8?'Выберите рисунок, затем нажмите в кадре, чтобы задать положение. Настройки движения находятся под кадром.':'Нажмите на эффект, чтобы добавить слой. Измените текст и данные под кадром.';
 $('view').setAttribute('aria-label','Предпросмотр композиции');
 refreshMix()
}
function addEffect(id){
 selected=id;
 if(active&&FX.byId.get(id).kind){pos=0;last=0}
 if(!current()){
  const l=FX.layer(id);
  if(Assets.byId.has(id)&&mix.layers.some(a=>Assets.byId.has(a.id)&&a.enabled)){
   const candidates=[[726,272],[216,267],[484,259],[700,400],[250,400]];
   const free=candidates.find(([x,y])=>!mix.layers.some(a=>Assets.byId.has(a.id)&&Math.hypot(x-a.x,y-a.y)<208));
   if(free){[l.x,l.y]=free;l.scale=.67}
  }
  mix.layers.push(l);changed();if(!active)pos=.78
 }
 refreshMix()
}
function changed(){
 $('recipes').value='';bypass=false
}
function setMix(p,key=''){
 mix=validateMix(p);solo=false;selected=mix.layers.at(-1)?.id;bypass=false;pos=mix.layers.some(l=>FX.byId.get(l.id).kind)?.78:.2;last=0;
 $('recipes').value=key;switchTab(tab===10?10:3+Math.max(0,['Свет','Частицы','Среда','Текст','Графика','Объекты','Персонажи'].indexOf(FX.byId.get(selected)?.group||'Среда')))
}
function button(label,title,callback,disabled=false){
 const b=document.createElement('button');
 b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=callback;b.disabled=disabled;return b
}
function refreshMix(){
 if(tab===10){audioUI.open();audioUI.sync();return}
 $('scene').value=mix.scene;$('mixCamera').value=mix.camera;
 $('mobile').value='';$('stack').replaceChildren();
 $('layerCount').textContent=mix.layers.length;
 $('clear').disabled=$('bypass').disabled=!mix.layers.length;
 for(let i=mix.layers.length-1;i>=0;i--){
  const l=mix.layers[i],d=FX.byId.get(l.id);
  const row=document.createElement('div');
  row.className='layer'+(l.id===selected?' active':'')+(l.enabled?'':' off');
  const eye=document.createElement('input');eye.type='checkbox';eye.checked=l.enabled;
  eye.setAttribute('aria-label','Показать · '+d.title);
  eye.onchange=()=>{l.enabled=eye.checked;solo=false;changed();refreshMix()};
  const name=button(d.title,l.id+' · '+d.title,()=>{selected=l.id;refreshMix()});
  name.className='pick';
  function move(j){
   [mix.layers[i],mix.layers[j]]=[mix.layers[j],l];selected=l.id;changed();refreshMix()
  }
  row.append(eye,name,button('↑','Выше · '+d.title,()=>move(i+1),i===mix.layers.length-1),
   button('↓','Ниже · '+d.title,()=>move(i-1),i===0),
   button('×','Удалить · '+d.title,()=>{
    mix.layers.splice(i,1);audioUI.remove(l.id);
    for(const child of mix.layers)if(child.bind?.id===l.id)delete child.bind;
    if(!current())selected=(mix.layers[i]||mix.layers.at(-1))?.id;
    changed();refreshMix()
   }));
  $('stack').append(row)
 }
 const L=current();
 $('layerControls').hidden=!L;$('id').textContent=selected||'MIX';
 $('view').style.cursor=L&&'x' in L?'crosshair':'default';
 if(L){
  const d=FX.byId.get(selected);
  $('layerName').textContent=d.title;
  const yOnly=['LT-08','ENV-08','ENV-03'].includes(selected);
  $('layerNote').textContent=d.note+('x' in L?(d.kind?' Нажмите в кадре, чтобы переместить слой.':yOnly?' Щёлкните в кадре, чтобы задать высоту.':' Щёлкните в кадре, чтобы переместить источник.'):'');
  $('opacity').value=L.strength*100;$('speed').value=L.speed*100;$('layerColor').value=L.color
 }
 $('length').value=mix.duration;$('camAmount').value=mix.cameraStrength*100;
 $('mixCamera').disabled=mix.scene==='studio';
 $('camRow').hidden=['none','CAM-03'].includes(mix.camera);
 loadEditor(L);loadAssetEditor(L);list();refreshValues()
}
function refreshValues(){
 if(!current())solo=false;
 $('solo').disabled=!current();
 $('solo').setAttribute('aria-pressed',solo);
 $('solo').textContent=solo?'Все слои':'Соло';
 $('bypass').setAttribute('aria-pressed',bypass);
 $('bypass').textContent=bypass?'Вернуть эффекты':'До / после';
 $('opacityText').value=$('opacity').value+'%';
 $('speedText').value=(+$('speed').value/100).toFixed(2)+'×';
 $('lengthText').value=mix.duration.toFixed(1)+' с';
 $('camText').value=$('camAmount').value+'%';audioUI.sync();update()
}
$('recipes').onchange=e=>{if(e.target.value!=='')setMix(FX.recipe(+e.target.value),e.target.value)};
$('scene').onchange=()=>{if(tab>=3){mix.scene=$('scene').value;if(mix.scene==='studio')mix.camera='none';changed();refreshMix()}else update()};
$('mixCamera').onchange=e=>{
 mix.camera=e.target.value;
 if(!mix.cameraStrength)mix.cameraStrength=.3;
 changed();refreshMix()
};
$('view').onclick=e=>{
 const l=current();if(tab===10||tab<3||!l||!('x' in l))return;
 const r=$('view').getBoundingClientRect();
 if(l.bind){delete l.bind;loadAssetEditor(l)}
 if(Assets.byId.has(l.id)){
  const end=l.path!=='fixed'&&$('positionMode').value==='end';
  l[end?'endX':'x']=Math.round(limit((e.clientX-r.left)/r.width)*960);
  l[end?'endY':'y']=Math.round(limit((e.clientY-r.top)/r.height)*540);
  if(l.path!=='fixed'){active=false;pos=end?1:l.delay/mix.duration}
  changed();refreshValues();return
 }
 if(!['LT-08','ENV-08','ENV-03'].includes(selected)){
  const f=limit((e.clientX-r.left)/r.width);
  l.x=Math.round(mix.vertical&&!FX.byId.get(l.id).kind?cropLeft(mix)+303.75*f:960*f)
 }
 l.y=Math.round(limit((e.clientY-r.top)/r.height)*540);changed();refreshValues()
};
$('clear').onclick=()=>{for(const l of mix.layers)audioUI.remove(l.id);mix.layers=[];selected=null;changed();refreshMix()};
$('restore').onclick=()=>{delete current().bind;Object.assign(current(),FX.layer(selected));changed();refreshMix()};
$('solo').onclick=()=>{solo=!solo;bypass=false;refreshValues()};
$('bypass').onclick=()=>{solo=false;bypass=!bypass;refreshValues()};
for(const [id,key,div] of [['opacity','strength',100],['speed','speed',100],['layerColor','color',0],['length','duration',1],['camAmount','cameraStrength',100]]){
 $(id).oninput=e=>{
  const obj=['length','camAmount'].includes(id)?mix:current();
  const value=div?+e.target.value/div:e.target.value;
  if(id==='length'&&mix.layers.some(l=>(l.delay||0)+(l.cues?.at(-1)||0)>=value)){
   e.target.value=mix.duration;showWarning('Длительность должна включать все задержки и отметки слов.');return
  }
  obj[key]=value;changed();refreshValues()
 }
}
$('load').onclick=()=>$('inputMix').click();
$('inputMix').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>6400000)throw Error('Файл слишком большой');
  setMix(JSON.parse(await file.text()))
 }catch{alert('Не удалось прочитать композицию. Выберите JSON формата MIX из каталога 0.6–0.9.')}
 e.target.value=''
}
