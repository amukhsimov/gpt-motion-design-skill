function loadAssetEditor(l){
 $('assetEditor').hidden=!Assets.byId.has(l?.id);
 $('attachment').hidden=!l||!Assets.bindable(l.id);
 if(!$('attachment').hidden){
  $('bindLayer').replaceChildren(new Option('Свободно',''));
  for(const a of mix.layers)if(Assets.byId.has(a.id))$('bindLayer').add(new Option(FX.byId.get(a.id).title,a.id));
  $('bindLayer').value=l.bind?.id||'';
  $('bindPoint').replaceChildren();$('bindPoint').disabled=!l.bind;
  if(l.bind){
   for(const [id,title] of Object.entries(Assets.sockets(l.bind.id)))$('bindPoint').add(new Option(title,id));
   $('bindPoint').value=l.bind.point;
   $('layerNote').textContent=FX.byId.get(l.id).note+' Слой следует за точкой. Нажатие в кадре снимает привязку.'
  }
 }
 if($('assetEditor').hidden)return;
 $('actionSelect').replaceChildren();
 for(const [id,title] of Object.entries(Assets.modes(l.id)))$('actionSelect').add(new Option(title,id));
 $('actionSelect').value=l.action;$('pathSelect').value=l.path;
 $('pointRow').hidden=l.path==='fixed';$('positionMode').value='start';
 $('groundRow').hidden=!['OB-09','OB-10'].includes(l.id);
 $('groundInput').checked=l.ground;
 $('accentInput').value=l.accent;$('flipInput').checked=l.flip;
 $('accentLabel').textContent=/^CH-0[1-4]$/.test(l.id)?'Тон кожи':'Второй цвет';
 $('assetScale').value=l.scale*100;$('assetAngle').value=l.angle;$('assetDelay').value=l.delay;
 $('assetDelay').max=Math.max(0,mix.duration-.05).toFixed(2);
 $('callout').textContent=mix.layers.some(a=>a.id==='TX-07')?'Привязать выноску сюда':'＋ Выноска с привязкой';
 assetValues(l)
}
function assetValues(l){
 $('assetScaleOut').value=Math.round(l.scale*100)+'%';
 $('assetAngleOut').value=l.angle+'°';
 $('assetDelayOut').value=l.delay.toFixed(2)+' с'
}
for(const [id,key,k] of [['assetScale','scale',100],['assetAngle','angle',1],['assetDelay','delay',1],['accentInput','accent'],['actionSelect','action'],['pathSelect','path'],['flipInput','flip'],['groundInput','ground']]){
 $(id).oninput=e=>{
  const l=current();
  if(!Assets.byId.has(l?.id))return;
  l[key]=k?Number(e.target.value)/k:(key==='flip'||key==='ground')?e.target.checked:e.target.value;
  if(key==='path'){
   $('pointRow').hidden=l.path==='fixed';$('positionMode').value='end';
   if(l.path!=='fixed'&&Math.abs(l.endX-l.x)<100)l.endX=l.x>480?180:780
  }
  if(key==='delay')l.delay=Math.min(l.delay,mix.duration-.05);
  showWarning();assetValues(l);changed();refreshValues()
 }
}
$('bindLayer').onchange=e=>{
 const l=current(),id=e.target.value;
 if(id)l.bind={id,point:Assets.sockets(id).tip?'tip':'center'};else delete l.bind;
 changed();refreshMix()
};
$('bindPoint').onchange=e=>{current().bind.point=e.target.value;changed();refreshValues()};
$('callout').onclick=()=>{
 const id=selected;let l=mix.layers.find(a=>a.id==='TX-07');
 if(!l)l={...FX.layer('TX-07'),text:FX.byId.get(id).title,subtitle:FX.byId.get(id).category};
 else mix.layers.splice(mix.layers.indexOf(l),1);
 l.bind={id,point:Assets.sockets(id).tip?'tip':'top'};l.enabled=true;mix.layers.push(l);
 selected=l.id;solo=false;changed();refreshMix()
};
