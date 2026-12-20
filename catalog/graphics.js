// Text and data layers. Content is always drawn as text, never as HTML.
const Graphics=(()=>{
 const mint='#9ef9cf',gold='#ffcf73',blue='#88bcff',ink='#0b1521',white='#f5f8ff',sub='#b2bfd0';
 const demos=[['Янв',22],['Фев',34],['Мар',27],['Апр',61],['Май',53],['Июн',85]];
 const parts=[['Поиск',48],['Переходы',28],['Рассылка',16],['Другие',8]];
 const names=[
 ['По буквам','Letter cascade','Высота и прозрачность каждой буквы меняются с задержкой.','ДВИЖЕНИЕ'],
 ['Кинетика слов','Kinetic type','Слова сменяют друг друга. Можно указать время каждого акцента.','Идея Ритм Движение'],
 ['Печатная машинка','Typewriter','Посимвольный набор с мигающим курсором.','Сигнал получен'],
 ['Маска строки','Masked reveal','Строка поднимается из-за движущейся линии.','Город просыпается'],
 ['Разрядка','Tracking','Интервалы между буквами плавно сокращаются.','ГОРИЗОНТ'],
 ['Нижний титр','Lower third','Плашка с именем и второй строкой.','Анна Орлова','Архитектор'],
 ['Выноска','Callout','Линия соединяет подпись с точкой, выбранной в кадре.','Маяк','Северная бухта'],
 ['Счётчик','Count up','Анимированное число с единицей измерения.','Выполнение плана'],
 ['Подсветка слов','Word highlight','Фраза остаётся в кадре, акцент переходит от слова к слову.','Всё начинается с идеи']
 ];
 const charts=[
 ['Линейный график','Line chart','Линия проходит через значения без сглаживания.','Заказы','шт.',demos],
 ['Столбцы','Column chart','Столбцы растут от нуля с небольшой задержкой.','Баланс','тыс. ₽',[['Пн',-16],['Вт',12],['Ср',32],['Чт',-9],['Пт',45]]],
 ['Рейтинг','Horizontal bars','Длина полос пропорциональна значениям. Порядок задают строки.','Источники трафика','%',parts],
 ['Круговая диаграмма','Pie chart','Доли вычисляются от суммы всех значений.','Бюджет','тыс. ₽',[['Дизайн',60],['Разработка',115],['Продвижение',42],['Резерв',23]]],
 ['Кольцо','Donut chart','Сумма в центре и легенда с исходными значениями.','Источники трафика','%',parts],
 ['Таблица','Data table','Последовательное открытие строк с числами.','Продажи','тыс. ₽',[['Север',150],['Юг',106],['Запад',125],['Восток',97]]],
 ['Шкала времени','Timeline','Последовательность событий с подписями. Шаги равноудалены.','Календарь запуска','',[['03 мая','Идея'],['11 мая','Дизайн'],['14 мая','Тест'],['30 мая','Запуск']]],
 ['Этапы','Process flow','Линейная схема процесса со стрелками.','Производство','',[['01','Сценарий'],['02','Графика'],['03','Монтаж'],['04','Звук']]],
 ['Область','Area chart','Заливка между линией и нулевой отметкой.','Посещения','тыс.',demos]
 ];
 const defs=[...names,...charts].map(([title,en,note],i)=>({
  id:(i<9?'TX':'DG')+'-0'+(i%9+1),group:i<9?'Текст':'Графика',title,en,note,
  x:i===6?205:480,y:i===6?181:i===5||i===8?420:270,color:[mint,gold,blue][i%3],kind:i<9?'text':'data'
 }));
 function defaults(id){
  const i=+id.at(-1)-1,a={scale:1,delay:0};
  if(id.startsWith('TX')){
   a.text=names[i][3];
   if(i===5||i===6)a.subtitle=names[i][4];
   if(i===7)Object.assign(a,{value:87.5,unit:'%'});
   if(i===1||i===8)a.cues=[];
  }else{
   const [,,,text,unit,rows]=charts[i];
   Object.assign(a,{text,unit,rows:rows.map(r=>r.slice())})
  }
  return a
 }
 const steps=id=>['DG-07','DG-08'].includes(id);
 function validate(l){
  const a=defaults(l.id);
  function check(ok,msg){if(!ok)throw Error(msg)}
  const valid=(s,n,empty=false)=>typeof s==='string'&&s.length<=n&&(empty||s.trim().length>0)&&!/[\u0000-\u001f]/.test(s);
  const num=x=>Number.isFinite(x)&&Math.abs(x)<=99999999&&Math.abs(x*1000-Math.round(x*1000))<.00002;
  check(valid(l.text,70),'Введите текст до 70 символов.');
  check(Number.isFinite(l.scale)&&l.scale>=.4&&l.scale<=1.4,'Масштаб от 40 до 140%.');
  check(Number.isFinite(l.delay)&&l.delay>=0&&l.delay<=12,'Задержка от 0 до 12 с.');
  if('subtitle' in a)check(valid(l.subtitle,55,true),'Вторая строка до 55 символов.');
  if('unit' in a)check(valid(l.unit,10,true),'Единица до 10 символов.');
  if('value' in a)check(num(l.value),'Введите число до 99 999 999 с точностью до тысячных.');
  if('cues' in a)check(Array.isArray(l.cues)&&(!l.cues.length||l.cues.length===l.text.trim().split(/\s+/).length)&&l.cues.every((v,i)=>Number.isFinite(v)&&v>=0&&v<12&&(!i||v>l.cues[i-1])),
    'Укажите по одной возрастающей отметке на слово в секундах или оставьте поле пустым.');
  if('rows' in a){
   check(Array.isArray(l.rows)&&l.rows.length>=2&&l.rows.length<=6,'Нужно от 2 до 6 строк.');
   for(const r of l.rows){
    check(Array.isArray(r)&&r.length===2&&valid(r[0],22),'Подпись от 1 до 22 символов.');
    check(steps(l.id)?valid(r[1],25):num(r[1]),steps(l.id)?'Введите событие до 25 символов.':'Введите число до 99 999 999 с точностью до тысячных.');
   }
   if(['DG-04','DG-05'].includes(l.id))check(l.rows.every(r=>r[1]>=0)&&l.rows.some(r=>r[1]>0),'Для долей нужны неотрицательные значения и сумма больше нуля.');
  }
  return Object.fromEntries(Object.keys(a).map(k=>[k,l[k]]))
 }
 const recipes=[
  ['Динамика заказов','studio','none',0,[['TX-04',1,{text:'ПЕРВОЕ ПОЛУГОДИЕ',scale:.61,y:62,color:mint}],['DG-01',1,{y:309,delay:.25}]]],
  ['В ритме города','city','CAM-07',.3,[['ENV-01',.43],['TX-02',1,{text:'Ночь Огни Город',cues:[0,1.1,2.32],color:gold}],['TX-06',1,{text:'После заката',subtitle:'Эпизод 01',delay:1.5}]]],
  ['Путеводитель','bay','none',0,[['LT-04',.5],['TX-07',1,{x:205,y:181}],['TX-06',1,{text:'На краю земли',subtitle:'Маршрут вдоль побережья',delay:.45}]]],
  ['Источники трафика','studio','none',0,[['DG-05',1,{color:mint}]]],
  ['План запуска','studio','none',0,[['DG-07',1,{color:gold}]]]
 ];
 const ease=x=>1-(1-limit(x))**3;
 const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
 const font=(c,size,weight=700)=>{c.font=weight+' '+size+'px Arial, sans-serif'};
 function text(c,s,x,y,size,col=white,align='center',max=900,weight=700){
  font(c,size,weight);c.textBaseline='middle';c.textAlign=align;c.fillStyle=col;
  c.fillText(s,x,y,Math.max(1,max))
 }
 function box(c,x,y,w,h,color,r=12){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
 }
 function studio(c,w,h,t){
  c.fillStyle='#0b1220';c.fillRect(0,0,w,h);
  for(const [x,y,col] of [[.88,.1,'#165665'],[.06,.92,'#383468']]){
   const g=c.createRadialGradient(w*x,h*y,0,w*x,h*y,w*.75);
   g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(0,0,w,h)
  }
  for(let i=0;i<19;i++){
   const pts=Array.from({length:85},(_,j)=>[w*j/84,h*(.83+i*.023+.16*Math.sin(j*.065+i*.054+t*.3))]);
   line(c,pts,'#acf4ee24',1)
  }
  for(let i=18;i<w;i+=28)for(let j=18;j<h;j+=28)dot(c,i,j,.9,'#e3fff91e')
 }
 function timings(l){
  const n=l.text.trim().split(/\s+/).length;
  return l.cues?.length?l.cues:Array.from({length:n},(_,i)=>i*2.45/n/l.speed)
 }
 function type(c,l,t,W,H){
  const k=+l.id.at(-1),s=l.text.trim(),a=l.color,vert=W<H;
  const x=l.x*W/960,y=l.y*H/540,sec=t*l.speed,p=ease(sec/1.05);
  if(k===7){
   const water=l.attachedTo==='OB-02',wind=l.attachedTo==='OB-09';
   const side=water?1:x>W/2?-1:1,bw=Math.min(310*l.scale,W*.45),h=76*l.scale;
   const end=Math.max(10,Math.min(W-bw-10,x+side*112-(side<0?bw:0)));
   const Y=Math.max(h/2+10,Math.min(H-h/2-10,y+(water?162:wind?(vert?-195:-132):y>H/2?-86:86)));
   dot(c,x,y,12*p,a+'55');dot(c,x,y,5*p,a);
   const X=side>0?end:end+bw;
   line(c,[[x,y],[x+(X-x)*.55*p,y+(Y-y)*p],[x+(X-x)*p,y+(Y-y)*p]],white,2);
   c.globalAlpha*=ease((sec-.28)/.6);box(c,end,Y-h/2,bw,h,ink+'f8');
   text(c,s,end+16,Y-10*l.scale,23*l.scale,white,'left',bw-32);
   text(c,l.subtitle,end+16,Y+15*l.scale,16*l.scale,a,'left',bw-32,500);return
  }
  const large=k===2||k===8,small=k===6||k===9;
  const bw=k===6?598:840,bh=k===8?184:small?104:large?150:118;
  const z=Math.min(l.scale*(vert?(small?.75:.85):1),(W-44)/bw);
  c.translate(Math.max(14+bw*z/2,Math.min(W-14-bw*z/2,x)),Math.max(12+bh*z/2,Math.min(H-12-bh*z/2,y)));c.scale(z,z);
  c.shadowColor='#01081da6';c.shadowBlur=12;c.shadowOffsetY=3;
  if(k===1||k===5){
   const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ru').segment(s),v=>v.segment):Array.from(s);
   font(c,85);const widths=chars.map(v=>c.measureText(v).width),gap=k===5?3+32*(1-ease(sec/1.85)):0;
   const w=widths.reduce((a,b)=>a+b,0)+gap*(chars.length-1);
   const scale=Math.min(1,816/Math.max(1,w));c.scale(scale,scale);
   let cur=-w/2;
   chars.forEach((ch,i)=>{
    const f=k===1?ease((sec-i/chars.length*1.16)/.62):p;
    c.save();c.globalAlpha*=f;text(c,ch,cur,(1-f)*62,85,a,'left');c.restore();cur+=gap+widths[i]
   })
  }else if(k===2||k===9){
   const words=s.split(/\s+/),cues=timings(l),i=cues.findLastIndex(v=>v<=t);
   if(i<0)return;
   const f=ease((t-cues[i])*l.speed/.3);
   if(k===2){
    c.globalAlpha*=f;c.scale(.82+.18*f,.82+.18*f);text(c,words[i],0,8,123,a,'center',810)
   }else{
    font(c,47);const spans=words.map(w=>c.measureText(w).width+30);
    const width=spans.reduce((a,b)=>a+b,0),q=Math.min(1,806/width);c.scale(q,q);
    let cur=-width/2;
    box(c,cur-12,-42,width+24,84,ink+'ed',18);c.shadowBlur=0;c.shadowOffsetY=0;
    words.forEach((word,j)=>{
     if(i===j)box(c,cur,-31,spans[j],62,a,10);
     text(c,word,cur+spans[j]/2,2,47,i===j?ink:white);cur+=spans[j]
    })
   }
  }else if(k===3){
   font(c,67);const w=c.measureText(s).width,q=Math.min(1,790/w);
   c.scale(q,q);const chars=Array.from(s),v=chars.slice(0,Math.floor(chars.length*limit(sec/2.1))).join('');
   text(c,v,-w/2,0,67,white,'left');
   if(sec<2.25||sec%1<.55)box(c,-w/2+c.measureText(v).width+6,-35,5,66,a,2)
  }else if(k===4){
   c.beginPath();c.rect(-420,-57,840,111);c.clip();
   text(c,s,0,104*(1-p),75,white,'center',812);box(c,-405*p,46,810*p,5,a,2)
  }else if(k===6){
   c.beginPath();c.rect(-299,-52,598*p,104);c.clip();box(c,-299,-52,598,104,ink+'f3',10);
   box(c,-299,-52,9,104,a,4);c.shadowBlur=0;
   text(c,s,-265,-14,34,white,'left',535);text(c,l.subtitle,-265,23,21,a,'left',535,500)
  }else if(k===8){
   const v=l.value,f=ease(sec/2.35),digits=(String(v).split('.')[1]||'').length;
   const n=f===1?v:Number((v*f).toFixed(digits));
   text(c,fmt(n)+(l.unit?' '+l.unit:''),0,-17,125,a,'center',813);
   text(c,s,0,66,29,white,'center',808)
  }
 }
 function domain(values){
  const lo=Math.min(...values,0),hi=Math.max(...values,0);
  return [lo,hi===lo?1:hi]
 }
 function chart(c,l,t,W,H){
  const k=+l.id.at(-1),vert=H>W,w=vert?484:788,h=vert?654:374;
  const z=Math.min(l.scale,(W-28)/w,(H-28)/h);
  const x=Math.max(14,Math.min(W-14-w*z,l.x*W/960-w*z/2));
  const y=Math.max(14,Math.min(H-14-h*z,l.y*H/540-h*z/2));
  const a=l.color,rows=l.rows,n=rows.length,values=rows.map(r=>r[1]),sec=t*l.speed;
  const f=ease(sec/.56),q=limit((sec-.19)/1.98);
  const progress=i=>ease((sec-.22-i*1.28/n)/.75);
  c.translate(x,y+12*(1-f));c.scale(z,z);c.globalAlpha*=f;
  box(c,0,0,w,h,'#0d192af5',23);
  c.strokeStyle='#c7edff30';c.lineWidth=1;c.stroke();
  box(c,27,27,6,26,a,3);
  text(c,l.text,48,41,27,white,'left',w-220);
  text(c,l.unit,w-30,42,19,a,'right',132,500);
  line(c,[[28,75],[w-28,75]],'#394555');
  const colors=[a,...['#9896ff','#ff9a86','#76d6f4','#f5db81','#e58dda','#9ef9cf'].filter(col=>col!==a.toLowerCase())];
  if([1,2,9].includes(k)){
   const [low,high]=domain(values);
   const left=vert?78:95,right=w-52,top=115,base=h-74;
   const Y=v=>base-(v-low)/(high-low)*(base-top),zero=Y(0);
   const dx=(right-left)/(k===2?n:n-1),X=i=>left+dx*(i+(k===2?.5:0));
   for(const v of [low,high,...(low<0&&high>0?[0]:[])]){
    const b=Y(v);line(c,[[left-6,b],[right+6,b]],v===0?'#8092a6':'#314257',1.3);
    if(v===0||Math.abs(b-zero)>20)text(c,fmt(v),left-14,b,15,sub,'right',left-20,500)
   }
   for(let i=1;i<=3;i++){
    const b=base-(base-top)*i/4;
    if(Math.abs(b-zero)>10){c.setLineDash([4,6]);line(c,[[left,b],[right,b]],'#314257');c.setLineDash([])}
   }
   const width=Math.min(124,dx*.88);
   for(let i=0;i<n;i++)text(c,rows[i][0],X(i),h-25,17,sub,'center',Math.min(width,(w-X(i)-6)*2),500);
   if(k===2){
    values.forEach((v,i)=>{
     const g=progress(i),b=zero+(Y(v)-zero)*g,r=Math.min(dx*.61,76);
     if(v)box(c,X(i)-r/2,Math.min(zero,b),r,Math.abs(zero-b),v<0?'#ff9481':a,5);
     c.save();c.globalAlpha*=g;text(c,fmt(v),X(i),b+(v<0?17:-17),18,white,'center',width);c.restore()
    })
   }else{
    const pts=values.map((v,i)=>[X(i),Y(v)]),m=q*(n-1),end=Math.floor(m);
    const points=pts.slice(0,end+1);
    if(end<n-1)points.push([X(m),Y(values[end]+(values[end+1]-values[end])*(m-end))]);
    if(k===9){
     const g=c.createLinearGradient(0,top,0,base);g.addColorStop(0,a+'98');g.addColorStop(1,a+'18');
     polygon(c,[[left,zero],...points,[X(m),zero]],g)
    }
    c.lineJoin='round';line(c,points,a,4);
    if(q<1)dot(c,...points.at(-1),11,a+'56');
    pts.forEach(([x,b],i)=>{
     if(i>m)return;
     dot(c,x,b,7,a);dot(c,x,b,3,ink);
     text(c,fmt(values[i]),x,b-20,18,white,'center',Math.min(width,(w-x-6)*2))
    })
   }
  }else if(k===3||k===6){
   const [lo,hi]=domain(values),left=vert?142:212,right=w-(vert?98:138);
   const X=v=>left+(v-lo)/(hi-lo)*(right-left),dy=(h-109)/n;
   rows.forEach(([key,v],i)=>{
    const g=progress(i),b=92+(i+.5)*dy;
    c.save();c.globalAlpha*=g;
    if(k===6){
     if(i%2===0)box(c,19,b-dy/2+2,w-38,dy-4,'#caffff0b',7);
     text(c,key,35+18*(1-g),b,20,white,'left',w*.56,500)
    }else{
     text(c,key,28,b,18,white,'left',left-42,500);
     box(c,left,b-7,right-left,14,'#29374d',7);
     if(v)box(c,X(0)+Math.min(0,X(v)-X(0))*g,b-7,Math.abs(X(v)-X(0))*g,14,v<0?'#ff9584':a,7);
     line(c,[[X(0),b-13],[X(0),b+13]],sub,1.5)
    }
    text(c,fmt(v),w-29,b,20,a,'right',k===6?w*.33:w-right-37);c.restore()
   })
  }else if(k===4||k===5){
   const total=values.reduce((a,b)=>a+b,0),cx=vert?w/2:186,cy=vert?222:222,R=120,TAU=2*Math.PI;
   let start=-Math.PI/2;
   rows.forEach(([name,v],i)=>{
    const u=v/total*TAU,angle=u*smooth(q);
    if(angle>0){
     c.beginPath();c.arc(cx,cy,R,start,start+angle);
     if(k===5)c.arc(cx,cy,83,start+angle,start,true);else c.lineTo(cx,cy);
     c.closePath();c.fillStyle=colors[i];c.fill()
    }
    start+=angle;
    const x=vert?36:373,b=(vert?368:96)+(i+.5)*(vert?255:245)/n;
    c.save();c.globalAlpha*=progress(i);dot(c,x,b,6,colors[i]);
    text(c,name,x+21,b,18,white,'left',w-x-180,500);
    text(c,fmt(v),w-32,b,19,colors[i],'right',120);c.restore()
   });
   if(k===5){
    text(c,'ИТОГО',cx,cy-17,14,sub,'center',134);
    text(c,fmt(total),cx,cy+13,33,white,'center',140)
   }
  }else{
   const dx=vert?0:(w-154)/(n-1),dy=vert?(h-178)/(n-1):0;
   const X=i=>vert?57:77+dx*i,Y=i=>vert?126+dy*i:213;
   const r=k===7?10:18;
   line(c,[[X(0),Y(0)],[X(n-1),Y(n-1)]],'#34445a',3);
   line(c,[[X(0),Y(0)],[X(q*(n-1)),Y(q*(n-1))]],a,3);
   rows.forEach(([key,v],i)=>{
    const g=ease((q*(n-1)-i+.24)/.24),x=X(i),b=Y(i);
    if(!g)return;
    c.save();c.globalAlpha*=g;
    if(k===8&&i){
     const tx=x-(vert?0:dx/2),ty=b-(vert?dy/2:0);
     c.save();c.translate(tx,ty);if(vert)c.rotate(Math.PI/2);
     line(c,[[-6,-7],[1,0],[-6,7]],a,3);c.restore()
    }
    dot(c,x,b,r+7,a+'32');dot(c,x,b,r,a);
    if(k===8)text(c,String(i+1),x,b+1,17,ink);
    const max=vert?w-138:Math.min(140,dx-7);
    text(c,key,vert?101:x,vert?b-15:b-55,18,a,vert?'left':'center',max);
    text(c,v,vert?101:x,vert?b+16:b+55,21,white,vert?'left':'center',max);c.restore()
   })
  }
 }
 function draw(c,l,seconds){
  const t=seconds-l.delay;if(t<0||!l.strength||!l.enabled)return;
  c.save();c.globalAlpha*=l.strength;
  (l.id.startsWith('TX')?type:chart)(c,l,t,c.canvas.width,c.canvas.height);
  c.restore()
 }
 return {defs,defaults,validate,steps,recipes,studio,draw,domain,timings}
})();
