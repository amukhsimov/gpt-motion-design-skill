// Parametric vector artwork. Local coordinates share a 360-unit design area.
const Assets=(()=>{
 const {PI:pi,sin,cos,sqrt,abs}=Math,T=pi*2;
 const ink='#142443',deep='#243960',ice='#d9f4ff',white='#fffefa',gold='#ffca54',
  red='#ff735c',sky='#5abeff',mint='#5ae2bd',purple='#9289ff';
 const categories=['Наука','Экономика','Техника','Транспорт','Карты','Интерфейсы'];
 const objects=[
  ['Земля','Earth',sky,mint,'Вращающийся глобус с условными очертаниями материков.'],
  ['Вода H₂O','Water',red,ice,'Схема молекулы с углом H–O–H 104,5°. Размеры условные.'],
  ['Атом гелия','Helium',mint,red,'Условная модель гелия-4. Траектории электронов схематичны.'],
  ['Монета','Coin',gold,'#ee8e24','Вращение ребристой монеты.'],
  ['Банк','Bank',sky,gold,'Фасад с колоннами и подсветкой.'],
  ['Кошелёк','Wallet',purple,mint,'Карта поднимается из кармана.'],
  ['Шестерни','Gears',mint,gold,'Связанные шестерни вращаются в противоположные стороны.'],
  ['Процессор','CPU',purple,mint,'Импульсы проходят по дорожкам микросхемы.'],
  ['Ветрогенератор','Wind turbine',ice,mint,'Три лопасти вращаются вокруг общей оси.'],
  ['Электромобиль','Electric car',mint,sky,'Колёса вращаются, кузов движется на подвеске.'],
  ['Поезд','Train',ice,red,'Скоростной поезд с бегущими отражениями в окнах.'],
  ['Самолёт','Airplane',white,red,'Пассажирский самолёт с лёгким покачиванием.'],
  ['Маршрут','Route',mint,red,'Условная карта с движущейся точкой.'],
  ['Компас','Compass',sky,red,'Стрелка плавно возвращается к северу.'],
  ['Геометка','Location pin',red,gold,'Метка над расходящимися кольцами.'],
  ['Смартфон','Mobile',sky,mint,'Экран с анимированными виджетами.'],
  ['Сообщения','Messages',mint,purple,'Облачка чата и индикатор набора.'],
  ['Окно браузера','Browser',purple,mint,'Макет страницы с движущимся указателем.']
 ];
 const characters=[
  ['Ведущая','Host','#ff785e','#e49b6e','Ведущая с микрофоном на воротнике.'],
  ['Исследователь','Scientist','#5bd8d3','#aa6447','Исследователь в халате и очках.'],
  ['Курьер','Courier','#ffb935','#edac83','Курьер в кепке с рюкзаком.'],
  ['Инженер','Engineer','#729aff','#965538','Инженер в каске и рабочем жилете.'],
  ['Робот','Robot',mint,ice,'Робот с подвижными захватами и дисплеем.'],
  ['Кот','Cat',gold,'#fff2ce','Кот с подвижными лапами, глазами и хвостом.']
 ];
 const defs=[...objects,...characters].map(([title,en,color,accent,note],i)=>{
  const hero=i>=18,idx=hero?i-17:i+1;
  return {id:(hero?'CH':'OB')+'-'+String(idx).padStart(2,'0'),kind:'asset',group:hero?'Персонажи':'Объекты',
   category:hero?'Персонажи':categories[Math.floor(i/3)],title,en,color,accent,note,x:480,y:270}
 });
 const byId=new Map(defs.map(d=>[d.id,d]));
 const actions={idle:'Покой',wave:'Приветствие',point:'Указание',walk:'Шаг'};
 const human=id=>id.startsWith('CH');
 const modes=id=>!human(id)?{animate:'Анимация',still:'Статика'}:id==='CH-06'?{idle:'Покой',wave:'Лапа',point:'Потянуться',walk:'Шаг'}:actions;
 function defaults(id){
  const d=byId.get(id);
  return {ground:false,scale:1,delay:0,angle:0,flip:false,accent:d.accent,
   action:human(id)?['wave','point','walk','idle','wave','idle'][+id.slice(3)-1]:'animate',path:'fixed',endX:750,endY:270}
 }
 function validate(l,check,number){
  check(Object.hasOwn(modes(l.id),l.action)&&['fixed','line','arc'].includes(l.path)&&typeof l.flip==='boolean');
  check(typeof l.accent==='string'&&/^#[0-9a-f]{6}$/i.test(l.accent));
  check(typeof l.ground==='boolean'&&(!l.ground||['OB-09','OB-10'].includes(l.id)));
  return {ground:l.ground,action:l.action,flip:l.flip,path:l.path,accent:l.accent,scale:number(l.scale,.2,1.6),angle:number(l.angle,-180,180),
   delay:number(l.delay,0,12),endX:number(l.endX,0,960),endY:number(l.endY,0,540)}
 }
 const targets={'OB-02':'Водород','OB-03':'Электрон','OB-09':'Ступица','OB-10':'Фара','OB-11':'Кабина',
  'OB-12':'Нос','OB-13':'Путевая точка','OB-14':'Стрелка','OB-15':'Остриё','OB-18':'Курсор'};
 const sockets=id=>({center:'Центр',top:'Верх',bottom:'Основание',...(human(id)?{tip:id==='CH-06'?'Лапа':'Кисть',head:'Голова'}:targets[id]?{tip:targets[id]}:{})});
 const bindable=id=>['TX-07','LT-01','LT-07','PT-01','PT-02','PT-04','ENV-04','ENV-05'].includes(id);
 // Vector drawing primitives. All artists use a local transform stack.
 let c,mirrored;
 function box(x,y,w,h,col,r=0){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()}
 function oval(x,y,w,h,col,angle=0){c.beginPath();c.ellipse(x,y,w,h,angle,0,T);c.fillStyle=col;c.fill()}
 const disk=(x,y,r,col)=>oval(x,y,r,r,col);
 function stroke(points,col,w=3){line(c,points,col,w)}
 function poly(pts,col){polygon(c,pts,col)}
 function shape(d,col,w=0){
  const p=new Path2D(d);
  if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}else{c.fillStyle=col;c.fill(p)}
 }
 function move(x,y,r,fn){c.save();c.translate(x,y);c.rotate(r);fn();c.restore()}
 function ring(x,y,r,col,w=3,start=0,end=T){
  c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function fade(x,y,u,v,a,b){
  const g=c.createLinearGradient(x,y,u,v);g.addColorStop(0,a);g.addColorStop(1,b);return g
 }
 function ball(x,y,r,col){
  const g=c.createRadialGradient(x-r*.4,y-r*.5,0,x,y,r);
  g.addColorStop(0,white);g.addColorStop(.42,col);g.addColorStop(1,ink);
  disk(x,y,r,g);ring(x,y,r-1,'#ffffff55',2)
 }
 function shadow(x,y,w){oval(x,y,w,9,'#030e265c')}
 function label(s,x,y,size,col){
  c.font='bold '+size+'px Arial,sans-serif';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.save();c.translate(x,y);if(mirrored)c.scale(-1,1);c.fillText(s,0,0);c.restore()
 }
 const land=[
  [[-168,66],[-135,70],[-98,74],[-75,65],[-57,52],[-75,40],[-81,25],[-96,28],[-87,16],[-78,9],[-91,13],[-111,25],[-124,43],[-126,55],[-155,60]],
  [[-80,8],[-62,12],[-49,1],[-35,-6],[-42,-21],[-53,-34],[-66,-54],[-73,-49],[-70,-29],[-81,-5]],
  [[-72,78],[-32,83],[-20,73],[-44,61],[-55,65]],
  [[-17,15],[-10,32],[10,37],[34,30],[43,13],[52,11],[41,-7],[35,-23],[20,-35],[13,-26],[9,-3],[-5,5]],
  [[-9,36],[-10,44],[1,48],[11,56],[5,60],[24,71],[40,67],[65,72],[103,77],[137,70],[177,66],[153,56],[145,46],[127,40],[120,23],[108,15],[101,4],[89,21],[79,8],[67,23],[54,26],[48,14],[37,30],[28,40],[18,45],[15,39],[6,45]],
  [[112,-22],[131,-12],[140,-17],[146,-12],[154,-28],[145,-39],[128,-33],[114,-35]],
  [[95,6],[111,-5],[127,-5],[117,2]],[[130,31],[143,45],[142,36]],[[43,-12],[51,-16],[46,-26]]
 ];
 // Rasterize a longitude/latitude texture once. Reproject each meridian onto a sphere.
 let texture,landColor,pixels;
 const sphere=makeCanvas(280,280),surface=sphere.getContext('2d'),frame=surface.createImageData(280,280);
 const uv=new Int32Array(280*280).fill(-1);
 for(let y=0;y<280;y++)for(let x=0;x<280;x++){
  const v=(y-139.5)/140,h=(x-139.5)/140;
  if(v*v+h*h>1)continue;
  uv[280*y+x]=1080*Math.floor(270+540*Math.asin(v)/pi)+Math.floor(540+540*Math.asin(h/sqrt(1-v*v))/pi)
 }
 function earth(t,a,b){
  if(landColor!==b){
   texture=makeCanvas(1080,540);landColor=b;
   const ctx=texture.getContext('2d');
   for(const pts of land)polygon(ctx,pts.map(([x,y])=>[540+x*3,270-y*3]),b);
   for(let i=0;i<28;i++){
    ctx.fillStyle='#ffffffa6';ctx.beginPath();ctx.ellipse((i*431)%1080,85+(i*217)%360,22+(i%4)*11,4+i%5,.1*sin(i),0,T);ctx.fill()
   }
  }
  if(!pixels||pixels.color!==b){
   pixels=new Uint32Array(texture.getContext('2d').getImageData(0,0,1080,540).data.buffer);pixels.color=b
  }
  const offset=Math.floor(96*t)%1080,out=new Uint32Array(frame.data.buffer);
  for(let j=0;j<uv.length;j++){
   const pos=uv[j];
   if(pos>=0)out[j]=pixels[pos+offset-(pos%1080+offset>=1080?1080:0)]
  }
  surface.putImageData(frame,0,0);
  const r=140;
  ring(0,0,153,a+'44',2);ring(0,0,144,a+'4f',6);
  move(0,0,-.21,()=>{
   disk(0,0,r,a);c.save();c.clip();
   c.drawImage(sphere,-140,-140);
   const g=c.createRadialGradient(-58,-53,18,0,0,r);
   g.addColorStop(0,'#fffadd44');g.addColorStop(.53,'#06153000');g.addColorStop(1,'#08173aab');
   disk(0,0,r,g);c.restore();ring(0,0,r,'#b6f7ffcf',3)
  })
 }
 function electron(t,i=0){
  const r=i?.8:-.8,f=t*2.3+i*pi;
  return [142*cos(f)*cos(r)-48*sin(f)*sin(r),142*cos(f)*sin(r)+48*sin(f)*cos(r)]
 }
 function hydro(t){
  const f=52.25*pi/180,r=137+3*sin(t*3);return [r*sin(f),r*cos(f)-44]
 }
 function gear(x,y,n,r,col,t){
  move(x,y,t,()=>{
   const pts=[];for(let j=0;j<n;j++)for(const [u,h] of [[-.5,-8],[-.32,-8],[-.18,8],[.18,8],[.32,-8]]){
    const f=T*(j+u)/n;pts.push([(r+h)*cos(f),(r+h)*sin(f)])
   }
   poly(pts,col);disk(0,0,r*.65,ink);
   for(let j=0;j<6;j++)move(0,0,j*T/6,()=>box(0,-6,r*.72,12,col,4));
   disk(0,0,r*.36,col);disk(0,0,r*.18,deep);ring(0,0,r*.83,'#ffffff60',3)
  })
 }
 function wheel(x,y,r,t){
  disk(x,y,r,ink);disk(x,y,r*.69,ice);disk(x,y,r*.51,deep);
  for(let j=0;j<5;j++)move(x,y,t+T*j/5,()=>box(0,-2,r*.61,4,ice));
  disk(x,y,r*.19,sky)
 }
 const route=[[-125,67],[-78,40],[-28,54],[25,-30],[87,-20],[124,-64]];
 function waypoint(t){
  const u=(.5-.5*cos(t*1.5))*4.99999,i=Math.floor(u),a=route[i],b=route[i+1];
  return a.map((v,j)=>v+(u-i)*(b[j]-v))
 }
 function pin(x,y,s,col){
  move(x,y,0,()=>{c.scale(s,s);shape('M0 0 C-21 -33 -71 -88 -71 -133 A71 71 0 1 1 71 -133 C71 -88 25 -32 0 0',col);disk(0,-132,30,white);disk(0,-132,21,ink)})
 }
 const needle=t=>.63*sin(t*2)*cos(t*.75);
 const pointer=t=>[65+41*sin(t*2.1),50+14*cos(t*2.1)];
 function object(l,t){
  const a=l.color,b=l.accent,i=+l.id.slice(3),u=sin(t*3);
  switch(i){
   case 1:earth(t,a,b);break;
   case 2:{
    const [x,y]=hydro(t);
    for(const s of [-1,1]){stroke([[0,-44],[s*x,y]],'#7795ac',20);stroke([[0,-47],[s*x,y-3]],white,7)}
    ball(0,-44,76,a);label('O',0,-44,42,ink);
    for(const s of [-1,1]){ball(s*x,y,43,b);label('H',s*x,y,29,ink)}
    ring(0,-44,104,white,2,37.75*pi/180,142.25*pi/180);label('104,5°',0,104,22,white);break
   }
   case 3:
    for(const r of [-.8,.8]){
     c.beginPath();c.ellipse(0,0,142,48,r,0,T);c.strokeStyle=a;c.lineWidth=3;c.stroke()
    }
    for(const [x,y,col] of [[-16,-14,b],[14,-14,ice],[-14,16,ice],[17,14,b]])ball(x,y,22,col);
    for(let j=0;j<2;j++)ball(...electron(t,j),13,a);
    break;
   case 4:{
    const w=abs(cos(t*2)),r=119*w+5;
    shadow(0,140,46+r*.48);oval(0,0,r+13,127,b);
    for(let j=-110;j<116;j+=9){const k=sqrt(1-(j/127)**2)*(r+13);stroke([[-k,j],[k,j]],'#51301770',3)}
    c.scale((r+1)/125,1);disk(0,0,125,a);ring(0,0,104,b,7);ring(0,0,115,'#fff7cb',3,.9*pi,1.65*pi);
    label('$',0,9,157,b);label('$',-3,4,157,white);break
   }
   case 5:
    box(-129,-65,258,178,deep);box(-130,-60,260,32,ink);
    for(let j=0;j<5;j++){
     const x=j*54-108;
     box(x-14,-55,28,162,fade(x-14,0,x+14,0,ice,a),4);
     for(const y of [-57,89])box(x-20,y,40,13,ice,4);
    }
    poly([[-164,-64],[0,-147],[164,-64]],a);poly([[-112,-77],[0,-132],[112,-77]],deep);
    disk(0,-100,18,b);ring(0,-100,22+u*3,b,2);
    for(let j=0;j<3;j++)box(-133-j*10,102+13*j,266+j*20,14,j%2?a:ice,3);
    break;
   case 6:
    box(-143,-86,280,181,ink,21);
    move(5,-29-27*u,-.18,()=>{box(-97,-73,210,125,b,13);box(-97,-52,210,19,deep);box(-78,-18,39,24,gold,6)});
    box(-143,-48,289,173,a,25);c.setLineDash([5,7]);c.lineWidth=2;c.strokeStyle=white;c.stroke();c.setLineDash([]);
    box(43,5,115,65,deep,19);disk(78,37,13,gold);ring(78,37,7,white,2);break;
   case 7:gear(-55,32,16,83,a,t*.72);gear(61,-55,12,62,b,Math.atan2(87,-116)*28/12+pi/12-t*.96);break;
   case 8:
    for(let j=0;j<4;j++)move(0,0,j*pi/2,()=>{
     for(let k=-3;k<=3;k++){
      const y=k*23;stroke([[76,y],[118,y],[148,y*1.4]],a,5);disk(148,y*1.4,6,b);
      disk(81+((t*62+k*10+1000)%37),y,4,white)
     }
    });
    box(-96,-96,192,192,ink,18);box(-84,-84,168,168,a,13);box(-64,-64,128,128,deep,9);
    for(let j=0;j<16;j++)box(-49+25*(j%4),-49+25*Math.floor(j/4),21,21,sin(t*3+j)>.3?b:a,4);
    break;
   case 9:
    shadow(0,146,85);poly([[-16,144],[-6,-29],[6,-29],[16,144]],a);
    for(let j=0;j<3;j++)move(0,-31,t*1.65+j*T/3,()=>{
     shape('M0 0 Q-19 -23 -11 -61 L0 -132 Q7 -131 10 -49 L6 0Z',a);
     poly([[-4,-108],[5,-108],[0,-132]],b)
    });
    disk(0,-31,20,deep);disk(0,-31,14,b);break;
   case 10:
    shadow(0,69,153);
    move(0,1.7*u,0,()=>{
     shape('M-158 30 L-153 -20 Q-149 -30 -111 -33 L-76 -67 Q-65 -75 -9 -75 Q35 -74 85 -29 L138 -15 Q165 -7 164 29 L146 42 L-131 42Z',a);
     shape('M-103 -30 L-67 -62 L-28 -64 L-28 -30Z M-17 -64 Q25 -66 68 -30 L-17 -30Z',deep);
     stroke([[-155,25],[157,25]],deep,9);box(-9,-17,24,5,deep,2);
     box(129,-9,28,12,white,6);box(-154,-12,15,17,red,4);box(131,8,31,6,b,3);
     poly([[15,-5],[1,10],[12,10],[9,20],[26,3],[15,3]],white)
    });
    for(let x of [-97,97])wheel(x,37,32,t*5);break;
   case 11:
    for(let x=-125;x<130;x+=46)wheel(x,40,17,t*7);
    shape('M-170 -72 H55 Q86 -71 131 -24 L164 8 Q192 45 127 44 H-170Z',a);
    poly([[57,-61],[87,-57],[130,-12],[93,-12]],deep);
    for(let j=0;j<5;j++){
     const x=-155+j*41;box(x,-44,32,35,deep,7);box(x+4+(j*8+t*45)%21,-41,4,28,sky,2)
    }
    box(-170,9,334,10,b,5);box(-179,60,358,6,ice,3);box(137,0,19,6,gold,3);break;
   case 12:
    move(0,4*u,0,()=>{
     poly([[-143,0],[-171,-79],[-144,-79],[-83,-12]],b);
     poly([[-30,-10],[-98,-108],[-70,-107],[64,1]],ice);
     shape('M-171 -14 H94 Q134 -14 169 15 Q181 35 99 35 H-102 Q-137 31 -171 -14',a);
     for(let x=-99;x<100;x+=21)box(x,-4,10,14,deep,4);
     poly([[109,-7],[131,-5],[150,8],[121,8]],deep);
     poly([[-14,17],[-103,119],[-71,119],[72,17]],b);box(-25,51,49,19,ice,9);box(15,51,12,19,deep,5)
    });break;
   case 13:
    for(let k=0;k<3;k++){
     const x=-165+110*k,h=k%2?23:-8,j=k%2?-8:23;
     poly([[x,-111+h],[x+110,-111+j],[x+110,99+j],[x,99+h]],k===1?a:ice)
    }
    stroke([[-165,-42],[-98,-18],[-44,-45],[35,38],[92,27],[165,65]],sky,15);
    stroke([[-123,-88],[-92,20],[54,51],[74,112]],white,10);
    stroke(route,ink,7);c.setLineDash([6,8]);stroke(route,white,2);c.setLineDash([]);
    pin(124,-64,.37,b);disk(-125,67,9,ink);disk(...waypoint(t),12,b);ring(...waypoint(t),13,white,3);break;
   case 14:
    disk(0,0,144,a);disk(0,0,131,ink);
    for(let j=0;j<60;j++)move(0,0,j*T/60,()=>box(-1,-123,3,j%5?6:13,ice,2));
    ['N','E','S','W'].forEach((s,j)=>label(s,94*sin(j*pi/2),-94*cos(j*pi/2),20,white));
    move(0,0,needle(t),()=>{poly([[-20,0],[0,-83],[20,0]],b);poly([[-20,0],[0,83],[20,0]],ice)});
    disk(0,0,12,a);disk(0,0,6,ink);break;
   case 15:
    for(let j=0;j<3;j++){
     const q=(t*.57+j/3)%1;c.save();c.globalAlpha*=1-q;
     c.beginPath();c.ellipse(0,108,32+110*q,9+30*q,0,0,T);c.strokeStyle=b;c.lineWidth=4;c.stroke();c.restore()
    }
    pin(0,83+15*u,1,a);break;
   case 16:
    box(-89,-164,178,328,ink,30);box(-80,-155,160,310,white,25);box(-29,-147,58,12,ink,6);
    box(-68,-110,136,104,a,15);
    for(let j=0;j<5;j++){const h=39+23*sin(t*2+j);box(-53+j*23,-20-h,14,h,ice,5)}
    for(let j=0;j<3;j++){disk(-53,26+j*38,13,j%2?a:b);box(-27,17+j*38,83,7,deep,4);box(-27,30+j*38,51,6,sky,3)}
    box(-25,140,50,5,ink,3);break;
   case 17:
    move(-27,-50+4*u,0,()=>{
     box(-131,-60,256,109,a,29);poly([[-104,28],[-112,76],[-57,41]],a);
     box(-104,-28,169,11,ink,5);box(-104,-4,120,11,ink,5)
    });
    move(57,59-5*u,0,()=>{
     box(-91,-49,192,91,b,29);poly([[39,36],[89,63],[82,22]],b);
     for(let i=0;i<3;i++)disk(-34+i*39,-2+6*sin(t*6-i),10,white)
    });break;
   case 18:
    box(-164,-116,328,233,a,17);box(-164,-77,328,194,white,12);
    [red,gold,mint].forEach((v,i)=>disk(-143+i*20,-96,6,v));
    box(-62,-103,201,15,ice,8);box(-146,-56,114,151,deep,11);
    for(let i=0;i<5;i++)box(-127,-34+i*25,60+i%2*20,8,ice,4);
    box(-8,-55,139,14,ink,6);box(-8,-25,112,10,a,4);box(-8,0,132,10,a,4);box(-8,39,137,43,b,13);
    move(...pointer(t),-.28,()=>{poly([[0,0],[0,49],[13,34],[26,53],[36,47],[25,29],[45,29]],ink);disk(0,0,4,white)});break
  }
 }
 // The elbow and knee solver preserves segment lengths during hand and foot motion.
 function joint(a,b,bend){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
  const k=bend*sqrt(Math.max(0,56*56-d*d/4))/d;
  return [(a[0]+b[0])/2-dy*k,(a[1]+b[1])/2+dx*k]
 }
 function gait(l,t,travel){
  const walk=l.action==='walk',phase=walk?(l.path==='fixed'?t*6.2:travel*T/135):0;
  const rise=walk?-6*sin(phase)**2:2*sin(t*2.6);
  const head=[0,-105+rise],wave=l.action==='wave',point=l.action==='point';
  let hand=wave?[99+16*sin(t*6),-103+7*cos(t*6)]:point?[143,-51+5*sin(3*t)]:[69-38*cos(phase)*Number(walk),51+rise-11*abs(sin(phase))];
  if(l.id==='CH-06')hand=wave?[98+14*sin(t*6),-31+6*cos(t*6)]:point?[135,46+4*sin(t*4)]:[43+25*cos(phase)*Number(walk),106-15*Math.max(0,sin(phase))];
  return {head,hand,phase,rise,walk,wave,point}
 }
 function eyes(t,robot=false,w=21){
  const blink=1-.97*Math.pow(Math.max(0,cos(2.05*t+1)),120);
  for(const s of [-1,1]){
   oval(w*s,0,robot?7:4.8,(robot?12:7)*blink,robot?mint:ink);
   if(blink>.5&&!robot)disk(w*s+1.2,-2,1.5,white)
  }
 }
 function person(l,t,g){
  const n=+l.id.slice(3),a=l.color,b=l.accent,bot=n===5,coat=n===2,jacket=coat?ice:a;
  const {head,hand,phase,rise,walk,wave,point}=g;
  shadow(0,155,87);
  for(const s of [-1,1]){
   const u=phase+(s<0?pi:0);
   const foot=[s*(walk?13:27)+(walk?34*cos(u):0),143-(walk?23*Math.max(0,sin(u)):0)];
   const hip=[s*21,42+rise],knee=joint(hip,foot,-1);
   if(!walk)knee[0]=s*25;
   const col=s===-1?'#1f3055':'#304970';
   stroke([hip,knee,foot],bot?'#738bb0':col,31);if(bot){disk(...knee,17,ink);disk(...knee,10,b)}
   move(...foot,walk?-.18*Math.max(0,sin(u)):0,()=>{
    box(-17,-11,45,23,bot?a:ice,10);box(-17,6,47,7,deep,3);box(-9,-12,17,6,a,3)
   })
  }
  if(n===3){box(-67,-46,86,103,'#d17028',12);box(-67,-28,77,7,gold,2);box(-71,1,22,40,a,5)}
  function arm(s){
   const shoulder=[s*39,-37+rise];
   const end=s===1?hand:[-65+(walk?34*cos(phase):0),50+rise-8*sin(t*2)];
   const elbow=joint(shoulder,end,s);
   const col=bot?'#6689a3':jacket;
   stroke([shoulder,elbow,end],ink,29);stroke([shoulder,elbow,end],col,25);
   if(bot){disk(...elbow,16,b);disk(...elbow,8,deep);ring(...end,13,a,9,.4,5.7)}
   else{
    const f=Math.atan2(end[1]-elbow[1],end[0]-elbow[0]);
    move(...end,f,()=>{
     box(-22,-13,10,26,coat?a:white,3);oval(1,0,15,12,b);
     if(s===1&&point)box(4,-9,25,9,b,5);
     if(s===1&&wave)for(let i=-1;i<2;i++)box(4,-3+7*i,18-abs(i)*3,6,b,4);
     disk(0,-10,5,b)
    })
   }
  }
  arm(-1);
  if(n===1)oval(-9,-73+rise,59,71,ink);
  move(0,rise,0,()=>{
   box(-47,-56,94,117,jacket,bot?34:24);
   if(bot){
    box(-34,-34,68,52,ink,16);ring(0,-8,14,b,4);
    ring(0,-8,14,gold,4,t*3,t*3+2);box(-20,33,40,6,deep,3)
   }else{
    box(-16,-76,32,37,b,12);
    if(coat){
     poly([[-23,-52],[23,-52],[0,11]],a);poly([[-23,-54],[-35,-14],[0,11]],white);
     poly([[23,-54],[35,-14],[0,11]],white);
     box(-1,7,2,49,'#a3bfde');box(8,4,27,19,white,3);box(11,7,21,4,sky,2);
     for(let i=0;i<3;i++)disk(-6,10+16*i,3,deep)
    }else if(n===4){
     box(-44,19,88,11,gold,2);for(let s of [-1,1])box(24*s-5,-46,11,99,ice,4);
     box(-9,-43,18,94,deep,2)
    }else if(n===3){
     stroke([[-30,-42],[27,50]],deep,13);box(-21,5,41,31,red,6);box(-18,12,35,4,white,2)
    }else{
     shape('M-15 -43 Q0 -15 15 -43',white,4);disk(17,-29,6,deep);disk(18,-31,2,white);
     box(-41,35,82,7,'#a7384580',3)
    }
   }
  });
  arm(1);
  move(...head,.04*sin(t*2)+(wave?.09:0),()=>{
   if(bot){
    stroke([[0,-29],[0,-65]],a,5);disk(0,-66,9,gold);
    box(-73,-20,146,45,a,13);box(-62,-49,124,104,b,35);box(-50,-36,100,73,ink,24);
    eyes(t,true);shape('M-10 16 Q0 26 10 16',mint,3);return
   }
   if(n===1)disk(-35,-39,31,ink);
   for(let s of [-1,1])disk(48*s,5,12,b);
   box(-49,-53,98,109,b,44);
   if(n===1){
    shape('M-48 18 Q-78 -47 -23 -60 Q50 -83 55 -11 Q34 -15 14 -39 Q-9 -14 -42 -9Z',ink);
    disk(-51,15,6,gold);disk(52,15,6,gold)
   }else if(coat){
    for(let j=0;j<6;j++)disk(-40+j*16,-32-13*sin(j*.6),17,ink);
    for(const s of [-1,1]){disk(s*22,4,18,'#d5f3ff50');ring(s*22,4,18,deep,4)}
    stroke([[-4,3],[4,3]],deep,3);
    shape('M-44 20 Q0 68 44 20 Q37 65 0 60 Q-37 65 -44 20',ink)
   }else if(n===3){
    box(-52,-61,105,45,a,21);box(-53,-30,127,12,red,6);disk(7,-42,9,white)
   }else{
    shape('M-53 -18 Q-49 -66 0 -66 Q49 -66 53 -18Z',gold);
    box(-11,-69,22,46,'#ffe689',5);box(-62,-28,124,13,'#ffa333',7)
   }
   move(3,4,0,()=>eyes(t,false,21));
   if(!coat)for(let x of [-21,21])stroke([[x-6,-12],[x+6,-12+sin(t*3)]],ink,3);
   stroke([[3,8],[0,16],[6,16]],'#8b3e324f',3);
   shape('M-10 25 Q2 36 16 24',ink,3)
  })
 }
 function cat(l,t,g){
  const a=l.color,b=l.accent,{rise,phase,walk,hand}=g;
  shadow(0,124,90);
  c.beginPath();c.moveTo(-37,84);c.bezierCurveTo(-140,123,-145,-1,-111+22*sin(t*3),-6+13*cos(t*3));c.lineWidth=28;c.strokeStyle=a;c.stroke();
  disk(-111+22*sin(t*3),-6+13*cos(t*3),14,b);
  oval(0,45+rise,73,79,a);oval(6,58+rise,44,60,b);
  stroke([[37,40+rise],hand],a,32);oval(...hand,22,16,b);
  const left=[-41-(walk?23*cos(phase):0),109-(walk?16*Math.max(0,-sin(phase)):0)];
  stroke([[-35,45+rise],left],a,29);oval(...left,24,15,b);
  move(0,-51+rise,.06*sin(t*2.4),()=>{
   for(let s of [-1,1]){
    poly([[s*78,-5],[s*70,-88],[s*18,-48]],a);
    poly([[s*66,-26],[s*63,-70],[s*35,-42]],'#ee897a')
   }
   oval(0,0,83,66,a);move(1,1,0,()=>eyes(t,false,33));
   for(let s of [-1,1]){
    oval(s*14,24,21,17,b);
    for(let j=0;j<3;j++)stroke([[s*50,16+j*6],[s*99,7+j*16]],white,2)
   }
   for(let i=-1;i<=1;i++)box(i*15-4,-59,8,17+(1-abs(i))*9,'#943a2d66',4);
   poly([[-10,11],[10,11],[0,22]],ink);shape('M-15 29 Q-4 34 0 22 Q4 34 15 29',ink,3)
  });
  box(-41,11+rise,83,11,red,5);disk(0,26+rise,12,gold)
 }
 // Evaluate transforms once per time sample, shared by artwork and attachments.
 function pose(l,time,duration,W,H){
  const sec=Math.max(0,time-l.delay),t=l.action==='still'?0:sec*l.speed;
  const z=l.scale*(W<H?.92:1),u=l.path==='fixed'?0:limit(sec/Math.max(.001,duration-l.delay));
  const dx=(l.endX-l.x)*W/960,dy=(l.endY-l.y)*H/540;
  const x=l.x*W/960+dx*u,y=l.y*H/540+dy*u-(l.path==='arc'?sin(u*pi)*H*.14:0);
  const angle=l.angle*pi/180,g=gait(l,t,Math.hypot(dx,dy)*u/z);
  const local={center:[0,0],top:[0,-145],bottom:[0,145]};
  if(human(l.id)){
   local.tip=g.hand;local.head=l.id==='CH-06'?[0,-51+g.rise]:g.head
  }else{
   switch(l.id){
    case 'OB-02':local.tip=hydro(t);break;
    case 'OB-03':local.tip=electron(t);break;
    case 'OB-09':local.tip=[0,-31];break;
    case 'OB-10':local.tip=[143,-3+1.7*sin(t*3)];break;
    case 'OB-11':local.tip=[106,-22];break;
    case 'OB-12':local.tip=[169,15+4*sin(t*3)];break;
    case 'OB-13':local.tip=waypoint(t);break;
    case 'OB-14':local.tip=[83*sin(needle(t)),-83*cos(needle(t))];break;
    case 'OB-15':local.tip=[0,83+15*sin(t*3)];break;
    case 'OB-18':local.tip=pointer(t);break
   }
  }
  function anchor(key){
   const [h,v]=local[key],k=l.flip?-h:h;
   return [x+z*(k*cos(angle)-v*sin(angle)),y+z*(k*sin(angle)+v*cos(angle))]
  }
  return {x,y,z,angle,g,t,anchor}
 }
 const plate=makeCanvas(),tallPlate=makeCanvas(540,960);
 function draw(ctx,l,time,duration=4){
  if(!l.enabled||!l.strength||time<l.delay)return;
  if(l.strength===1)return paint(ctx,l,time,duration);
  const off=ctx.canvas.width===540?tallPlate:plate,aux=off.getContext('2d');
  aux.clearRect(0,0,off.width,off.height);paint(aux,l,time,duration);
  ctx.save();ctx.globalAlpha*=l.strength;ctx.drawImage(off,0,0);ctx.restore()
 }
 function paint(ctx,l,time,duration){

  if(!l.enabled||!l.strength||time<l.delay)return;
  c=ctx;mirrored=l.flip;
  const p=pose(l,time,duration,c.canvas.width,c.canvas.height);
  if(l.ground){
   const {width:w,height:h}=c.canvas;
   if(l.id==='OB-10'){
    const y=p.y+69*p.z;
    box(0,y-27,w,h,fade(0,y-27,0,h,'#30345e','#111a36'));
    for(let x=-24;x<w+24;x+=58)box(x,y-56,7,32,deep);
    box(0,y-59,w,8,ink);box(0,y-60,w,2,sky);
    box(0,y-25,w,3,'#8476af');box(0,y+30,w,3,white)
   }else{
    const y=p.y+145*p.z;
    box(0,y-16,w,h,fade(0,y-16,0,h,'#426554','#173641'));
    for(let x=0;x<w+32;x+=23)oval(x,y-14,29,5+6*abs(sin(x)), '#426554')
   }
  }
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(l.flip?-p.z:p.z,p.z);
  c.lineCap='round';c.lineJoin='round';
  if(human(l.id)){
   if(l.id==='CH-06')cat(l,p.t,p.g);else person(l,p.t,p.g)
  }else object(l,p.t);
  c.restore()
 }
 function resolve(p,time,W,H){
  return p.layers.map(l=>{
   if(!l.bind)return l;
   const target=p.layers.find(v=>v.id===l.bind.id);
   if(!target||!target.enabled||!target.strength||time<target.delay)return {...l,enabled:false};
   const [x,y]=pose(target,time,p.duration,W,H).anchor(l.bind.point);
   const canvasSpace=W<H&&l.id!=='TX-07';
   return {...l,attachedTo:target.id,x:canvasSpace?cropLeft(p)+x*303.75/W:x*960/W,y:y*540/H}
  })
 }
 const tiles=new Map();
 function thumbnail(e){
  if(!tiles.has(e.id)){
   const canvas=makeCanvas(108,108),ctx=canvas.getContext('2d');
   draw(ctx,{...FX.layer(e.id),scale:.29},.5);
   tiles.set(e.id,canvas)
  }
  return tiles.get(e.id)
 }
 const recipes=[
  ['На орбите','studio','none',0,[['PT-05',.8],['OB-01',1,{x:502,y:223,scale:1.03}],['TX-06',1,{text:'Планета Земля',subtitle:'Вращение вокруг оси',y:464}],['CH-05',1,{action:'wave',x:216,y:296,scale:.64}]]],
  ['Молекула воды','studio','none',0,[['OB-02',1,{y:244}],['TX-04',1,{text:'МОЛЕКУЛА ВОДЫ',y:74,scale:.53}],['TX-07',1,{text:'Водород',subtitle:'Один из двух атомов H',bind:{id:'OB-02',point:'tip'}}]]],
  ['Дорога домой','city','CAM-01',.13,[['LT-02',.55],['OB-10',1,{x:216,y:427,endX:744,endY:427,path:'line',ground:true,scale:.72}],['LT-01',.7,{bind:{id:'OB-10',point:'tip'}}],['ENV-01',.58]]],
  ['Маршрут','studio','none',0,[['OB-13',1,{scale:1.15,y:221}],['LT-07',.44,{bind:{id:'OB-13',point:'tip'}}],['TX-06',1,{text:'Маршрут прогулки',subtitle:'От площади до набережной',y:459}]]],
  ['Приветствие','studio','none',0,[['CH-01',1,{x:265,y:270,action:'wave',scale:.85}],['CH-06',1,{x:698,y:313,action:'wave',scale:.74}],['TX-04',1,{text:'ПРИВЕТ!',scale:.64,y:73}]]],
  ['Энергия ветра','bay','none',0,[['OB-09',1,{x:668,y:252,scale:1.04,ground:true}],['CH-04',1,{x:265,y:304,scale:.87,action:'point'}],['TX-07',1,{text:'Ступица',subtitle:'Ось вращения лопастей',bind:{id:'OB-09',point:'tip'}}]]]
 ];
 return {defs,byId,defaults,modes,sockets,validate,bindable,pose,resolve,draw,thumbnail,recipes}
})();
