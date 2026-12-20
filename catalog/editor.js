const inputs={titleInput:'text',subInput:'subtitle',valueInput:'value',unitInput:'unit',cueInput:'cues',dataInput:'rows'};
function showWarning(message=''){
 $('warning').textContent=message;$('warning').hidden=!message
}
function loadEditor(l){
 showWarning();
 $('aspect').value=mix.vertical?'tall':'wide';
 document.body.classList.toggle('portrait',!!mix.vertical);
 $('editor').hidden=!l||Assets.byId.has(l.id)||!FX.byId.get(l.id).kind;
 if($('editor').hidden)return;
 for(const [id,key] of Object.entries(inputs)){
  const field=$(id);field.parentElement.hidden=!(key in l);
  if(key in l)field.value=key==='rows'?l.rows.map(row=>row.join(' | ')).join('\n'):key==='cues'?l.cues.join(' '):l[key]
 }
 $('rowLabel').textContent=Graphics.steps(l.id)?'Этап | событие · 2–6 строк':'Подпись | значение · 2–6 строк';
 $('zoomInput').value=l.scale*100;$('delayInput').value=l.delay;
 showNumbers(l)
}
function showNumbers(l){
 $('zoomText').value=Math.round(l.scale*100)+'%';$('delayText').value=l.delay.toFixed(2)+' с'
}
function parseDecimal(v){
 return /^[+-]?(?:\d+[.,]?\d{0,3}|[.,]\d{1,3})$/.test(v.trim())?Number(v.replace(',','.')):NaN
}
function editGraphics(){
 const l=current(),draft={...l,scale:+$('zoomInput').value/100,delay:+$('delayInput').value};
 showNumbers(draft);
 try{
  for(const [id,key] of Object.entries(inputs)){
   if(!(key in l))continue;
   const v=$(id).value.trim();
   if(key==='rows')draft.rows=v.split(/\n/).map(line=>{
    const parts=line.split('|').map(s=>s.trim());
    if(parts.length!==2)throw Error('В каждой строке нужен один разделитель |');
    return [parts[0],Graphics.steps(l.id)?parts[1]:parseDecimal(parts[1])]
   });
   else if(key==='cues')draft.cues=v?v.split(/\s+/).map(parseDecimal):[];
   else draft[key]=key==='value'?parseDecimal(v):v
  }
  const updates=Graphics.validate(draft);
  if(draft.delay+(draft.cues?.at(-1)||0)>=mix.duration)throw Error('Отметки слов с учётом задержки должны попадать в сцену.');
  Object.assign(l,updates);showWarning();changed();refreshValues()
 }catch(e){showWarning(e.message+' На экране последняя корректная версия.')}
}
for(const id of [...Object.keys(inputs),'zoomInput','delayInput'])$(id).oninput=editGraphics;
$('aspect').onchange=()=>{
 if($('aspect').value==='tall')mix.vertical=true;else delete mix.vertical;
 document.body.classList.toggle('portrait',!!mix.vertical);changed();refreshValues()
};
function canExport(){
 if(tab<3)return true;
 if(tab===10){validateMix(mix);return true}
 if(!$('editor').hidden&&!$('warning').hidden)editGraphics();
 if(!$('warning').hidden){$('warning').scrollIntoView({block:'center'});return false}
 validateMix(mix);return true
}
