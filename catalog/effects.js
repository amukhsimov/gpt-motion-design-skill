// Motion Design 0.6. Canvas 2D compositor. Geometry uses a 960 by 540 gate.
// renderLayers accepts any CanvasRenderingContext2D with its current frame.
const FX = (() => {
 const groups = [
 ['LT','Свет',[
 ['Свечение','Glow','Мягкий ореол вокруг выбранного источника.','#ffc365',480,155],
 ['Блум','Bloom','Рассеивание ярких областей кадра.','#ffe0a1'],
 ['Блики объектива','Lens flare','Оптические диски и вытянутый блик вдоль оси света.','#ffb278',255,114],
 ['Световые лучи','Light rays','Веер лучей с медленным изменением ширины.','#ffe6ae',322,20],
 ['Динамические тени','Moving shadows','Тени от ближнего плана смещаются вместе с источником света.','#120f32'],
 ['Контровой свет','Rim light','Узкая светлая кромка силуэтов на переднем плане.','#62e5ff'],
 ['Пульсация','Pulse','Пульсирующая подсветка с мягким центром.','#ff5795',480,155],
 ['Отражения','Reflection','Зеркальное отражение над береговой линией с мелкой рябью.','#8ad6ff',480,358],
 ['Градиентный свет','Gradient light','Движущийся градиент и цветовой контраст.','#ff8943']]],
 ['PT','Частицы',[
 ['Искры','Sparks','Раскалённые частицы поднимаются и постепенно гаснут.','#ff9b38',485,445],
 ['Взрыв частиц','Burst','Радиальный выброс с сопротивлением воздуха и гравитацией.','#ffc86c',480,234],
 ['Пыль','Dust','Пылинки на нескольких планах в рассеянном свете.','#ffe3a7'],
 ['Энергетические волны','Energy waves','Расширяющиеся световые фронты из общей точки.','#79f6ff',480,265],
 ['Звёздное поле','Star field','Мерцание звёзд и редкие пролёты в верхней части кадра.','#d1e6ff'],
 ['Электрическая дуга','Electric arc','Светящийся разряд между двумя точками с ветвлением.','#57dcff',480,260],
 ['Световые следы','Light trails','Три движущиеся точки с затухающими следами.','#64eaff',480,270],
 ['Конфетти','Confetti','Бумажные ленты вращаются и планируют вниз.','#ff5587'],
 ['Пузырьки','Bubbles','Прозрачные сферы с бликами поднимаются вверх.','#9bf3ff']]],
 ['ENV','Среда',[
 ['Дождь','Rain','Косые капли разной длины и круги на воде.','#bbdeff'],
 ['Снег','Snow','Медленное падение с вихрями и ближними хлопьями.','#effaff'],
 ['Туман','Fog','Полосы тумана с разной скоростью дрейфа.','#b2c7fa',480,340],
 ['Дым','Smoke','Извилистый столб с расширяющимися клубами.','#c4c5d8',480,460],
 ['Огонь','Fire','Языки пламени, горячее ядро и тлеющие искры.','#ff701d',480,472],
 ['Ветер','Wind','Порывы по волнистым траекториям и летящие листья.','#c4fbb4'],
 ['Облака','Clouds','Два слоя облаков на разной высоте.','#ffe4da'],
 ['Волны на воде','Water waves','Смещение полос воды и движущиеся гребни.','#88d7ff',480,358],
 ['Молния','Lightning','Разветвлённая молния с локальной подсветкой неба.','#c6bcff',686,309]]]
 ];
 const defs=groups.flatMap(([prefix,group,rows])=>rows.map(([title,en,note,color,x,y],i)=>
  ({id:prefix+'-0'+(i+1),title,en,group,note,color,x,y})));
 defs.push(...Graphics.defs,...Assets.defs);
 const byId=new Map(defs.map(e=>[e.id,e]));
 const {sin,cos,PI,exp,abs,pow}=Math,TAU=PI*2;
 const frac=n=>n-Math.floor(n),clamp=n=>Math.max(0,Math.min(1,n));
 function layer(id,strength=byId.get(id)?.kind?1:.88){
  const d=byId.get(id);
  if(!d)throw Error('Неизвестный эффект');
  return {...(d.kind==='asset'?Assets.defaults(id):d.kind?Graphics.defaults(id):{}),id,enabled:true,strength,speed:1,color:d.color,...(d.x!==undefined?{x:d.x,y:d.y}:{})}
 }
 const recipes=[
  ['Ночной дождь','city','CAM-01',.2,[['LT-02',.86],['ENV-03',.42],['ENV-01',.84]]],
  ['Золотой час','bay','CAM-07',.35,[['LT-04',.64],['LT-03',.72],['PT-03',.86]]],
  ['Первый снег','city','CAM-05',.21,[['LT-06',.69],['ENV-02',1]]],
  ['Пламя','city','none',0,[['ENV-04',.82],['ENV-05',1],['PT-01',.85]]],
  ['Гроза','city','none',0,[['ENV-09',.85],['LT-08',.76],['ENV-08',.8],['ENV-01',.8]]]
 ];
 recipes.push(...Graphics.recipes,...Assets.recipes,...audioScenes);
 function recipe(i){
  const [,scene,camera,cameraStrength,items]=recipes[i];
  return {...(i>=16?{audio:sceneAudio(i-16)}:{}),id:'MIX',duration:4,scene,camera,cameraStrength,layers:items.map(([key,v,options])=>({...layer(key,v),...options}))}
 }
 function rng(seed){
  let v=seed>>>0;
  return ()=>((v=(Math.imul(1664525,v)+1013904223)>>>0)/4294967296)
 }
 function canvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c
 }
 const work=canvas(960,540), aux=canvas(960,540), matte=canvas(960,540);
 const cx=work.getContext('2d'), ax=aux.getContext('2d'), mx=matte.getContext('2d');
 const bright=canvas(320,180),bc=bright.getContext('2d',{willReadFrequently:true});
 const clear=c=>c.clearRect(0,0,960,540);
 function disc(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
 }
 function glow(c,x,y,r,col,opacity=1,stretch=1){
  c.save();c.translate(x,y);c.scale(1,stretch);c.globalAlpha*=clamp(opacity);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,col);g.addColorStop(.18,col+'a0');g.addColorStop(.54,col+'35');g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
 }
 function path(c,pts,col,w){
  c.beginPath();c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';
  for(const [x,y] of pts)c.lineTo(x,y);
  c.stroke()
 }
 function ellipse(c,x,y,w,h,col,lw){
  c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);
  c.strokeStyle=col;c.lineWidth=lw;c.stroke()
 }
 function blur(c,img,r,alpha=1,dx=0,dy=0){
  c.save();c.globalAlpha*=alpha;c.filter='blur('+r+'px)';
  c.drawImage(img,dx,dy,960,540);c.restore()
 }
 // Generate a stable, seamless multiscale noise tile once per document.
 let mist;
 function noise(){
  if(mist)return mist;
  mist=canvas(512,256);
  const g=mist.getContext('2d'),src=g.createImageData(512,256),random=rng(731);
  const field=new Float32Array(512*256);
  for(let n=4;n<=128;n*=2){
   const values=Array.from({length:n*n/2},()=>random()-.5);
   const value=(x,y)=>values[(y%(n/2))*n+x%n];
   for(let y=0;y<256;y++)for(let x=0;x<512;x++){
    const X=x*n/512,Y=y*n/512,i=Math.floor(X),j=Math.floor(Y);
    const a=frac(X)**2*(3-2*frac(X)),b=frac(Y)**2*(3-2*frac(Y));
    field[y*512+x]+=((1-b)*(value(i,j)*(1-a)+a*value(i+1,j))+b*(value(i,j+1)*(1-a)+a*value(i+1,j+1)))*Math.sqrt(4/n)
   }
  }
  field.forEach((v,i)=>{src.data[4*i+3]=255*clamp(.4+v*.78)**1.65});
  g.putImageData(src,0,0);return mist
 }
 function bolt(c,x1,y1,x2,y2,col,t,vertical){
  const seed=Math.floor(t*(vertical?2:12)),r=rng(13542+seed),pts=[[x1,y1]];
  const N=vertical?22:38;
  for(let j=1;j<N;j++){
   const f=j/N,q=sin(f*PI),k=(r()-.5)*42*q;
   let x=x1+(x2-x1)*f,y=y1+(y2-y1)*f;
   if(vertical)x+=k+q*25*sin(f*11);else y+=k+q*37*sin(f*16+t*5);
   pts.push([x,y]);
   if(j%6===3){
    const branch=[[x,y]],sign=r()>.5?1:-1;
    for(let n=0;n<7;n++){
     x+=vertical?sign*r()*20:10+r()*5;y+=vertical?6+18*r():sign*(r()*18-1);
     branch.push([x,y])
    }
    path(c,branch,col+'b0',1.6)
   }
  }
  pts.push([x2,y2]);
  path(c,pts,col+'42',10);path(c,pts,col,4);path(c,pts,'#ffffff',1.6);
  glow(c,x2,y2,55,col,.86);if(!vertical)glow(c,x1,y1,55,col,.86)
 }
 function renderLayer(c,frame,L,seconds,foreground){
  const id=L.id,C=L.color,x=L.x??480,y=L.y??270,t=seconds*L.speed;
  let r=rng(1643+Number(id.slice(-2))*2345);
  let mode='source-over';
  c.save();clear(c);clear(ax);
  if(id.startsWith('LT')&&id!=='LT-05'&&id!=='LT-08')mode='screen';
  switch(id){
   case 'LT-01':{
    let R=145+14*sin(t*2.2);
    glow(c,x,y,R*1.65,C,.83);glow(c,x,y,R*.6,C);
    glow(c,x,y,R*.32,'#fff4d0',.95);break
   }
   case 'LT-02':{
    bc.drawImage(frame,0,0,320,180);
    const buffer=bc.getImageData(0,0,320,180),p=buffer.data;
    const rgb=[1,3,5].map(j=>parseInt(C.slice(j,j+2),16)/255);
    for(let i=0;i<p.length;i+=4){
     const k=clamp((Math.max(p[i],p[i+1],p[i+2])-164)/68)**2;
     for(let j=0;j<3;j++)p[i+j]*=k*(.5+rgb[j])
    }
    bc.putImageData(buffer,0,0);c.globalCompositeOperation='lighter';
    blur(c,bright,5,.82);blur(c,bright,20,.94);blur(c,bright,41,.62);break
   }
   case 'LT-03':{
    const a=x+39*sin(.84*t),b=y+15*cos(1.2*t);
    glow(c,a,b,198,C);glow(c,a,b,57,'#ffefd3');glow(c,a,b,331,C,1,.025);
    for(let j=0;j<9;j++){
     const f=.19+j*.243+r()*.16,X=a+(480-a)*f,Y=b+(270-b)*f,R=4+49*r()**2;
     disc(c,X,Y,R,(j%2?'#6eeaff':C)+'39');ellipse(c,X,Y,R,R,C+'63',1.5)
    }break
   }
   case 'LT-04':{
    for(let j=0;j<13;j++){
     const a=1.54+(r()-.5)*1.9+.1*sin(t*.8+j),w=.016+.12*r();
     const g=ax.createRadialGradient(x,y,2,x,y,655);
     g.addColorStop(0,C+'bd');g.addColorStop(1,C+'00');ax.fillStyle=g;
     ax.beginPath();ax.moveTo(x,y);ax.arc(x,y,680,a-w,a+w);ax.fill()
    }
    blur(c,aux,9,.86);glow(c,x,y,170,C);break
   }
   case 'LT-05':
   case 'LT-06':{
    const rim=id==='LT-06';
    c.drawImage(foreground||frame,0,0,960,540);
    if(!foreground){
     const p=c.getImageData(0,0,960,540);
     for(let i=0;i<p.data.length;i+=4)p.data[i+3]=255*clamp((99-p.data[i+1])/40);
     c.putImageData(p,0,0)
    }
    ax.drawImage(work,0,0);
    c.globalCompositeOperation='source-in';c.fillStyle=C;c.fillRect(0,0,960,540);
    mx.clearRect(0,0,960,540);mx.drawImage(work,0,0);clear(c);
    c.globalCompositeOperation='source-over';const f=sin(t*1.6);
    c.drawImage(matte,(rim?7:55)*f,rim?-5:-31+11*f);
    c.globalCompositeOperation='destination-out';c.drawImage(aux,0,0);
    clear(ax);ax.drawImage(work,0,0);c.globalCompositeOperation='source-over';
    if(!rim)clear(c);
    blur(c,aux,rim?9:12,rim?.93:.82);break
   }
   case 'LT-07':{
    const q=.5-.5*cos(t*4.6);
    glow(c,x,y,75+187*q,C,.7+.3*q);glow(c,x,y,81*q+15,'#fffde4',q);
    ellipse(c,x,y,38+q*72,38+q*72,C+'72',3);break
   }
   case 'LT-08':{
    for(let h=y;h<540;h+=2){
     let off=(h-y),dx=(1+off*.085)*sin(off*.49+t*4.7)+sin(off*1.4+t)*3;
     c.drawImage(frame,0,Math.max(0,y-off*1.18),960,2,dx,h,960,2)
    }
    c.globalCompositeOperation='source-atop';c.fillStyle=C+'44';c.fillRect(0,y,960,540-y);
    c.globalCompositeOperation='destination-in';const g=c.createLinearGradient(0,y,0,540);
    g.addColorStop(0,'#ffffffed');g.addColorStop(1,'#ffffff35');c.fillStyle=g;c.fillRect(0,0,960,540);break
   }
   case 'LT-09':{
    const f=sin(t*.95),g=c.createLinearGradient(180*f,40,920+150*f,430);
    g.addColorStop(0,C+'e8');g.addColorStop(.54,C+'18');g.addColorStop(1,'#6953dfae');
    c.fillStyle=g;c.fillRect(0,0,960,540);break
   }
   case 'PT-01':{
    mode='lighter';
    for(let i=0;i<144;i++){
     const a=frac(r()+t*(.33+.66*r())),j=r()*2-1,X=x+j*(66+a*198)+17*sin(t*3+i),Y=y-a*(160+270*r());
     c.globalAlpha=sin(PI*a);path(c,[[X,Y],[X+j*6,Y-3-r()*12]],C,1+2*r());
     glow(c,X,Y,12,C,.78)
    }break
   }
   case 'PT-02':{
    mode='lighter';const u=frac(t/2.1);
    glow(c,x,y,15+300*u,C,exp(-u*10));
    for(let j=0;j<160;j++){
     const a=r()*TAU,v=r()*270+67,w=r()*4+1;
     const point=q=>[x+cos(a)*v*(1-exp(-q*4)),y+sin(a)*v*(1-exp(-q*4))+185*q*q];
     c.globalAlpha=clamp(1-u*u*1.2);
     path(c,[point(Math.max(u-.065,0)),point(u)],j%3?C:'#fff3db',w);
     glow(c,...point(u),12,C,.52)
    }break
   }
   case 'PT-03':{
    mode='screen';
    for(let i=0;i<189;i++){
     const z=r(),X=frac(r()+t*(.008+.046*z))*1000-20,Y=r()*560+18*cos(t*.87+i);
     c.globalAlpha=.23+.55*(1+cos(i+t*1.65))*.5;
     if(z>.84)glow(c,X,Y,7+z*8,C);else disc(c,X,Y,1+2*z,C)
    }break
   }
   case 'PT-04':{
    mode='lighter';
    for(let i=0;i<4;i++){
     const q=frac(t*.41+i/4),R=12+q*454;
     c.globalAlpha=(1-q)**2;
     for(let [width,col] of [[28,C+'22'],[9,C+'70'],[3,C]])ellipse(c,x,y,R,R,col,width)
    }
    glow(c,x,y,87,C,.43);break
   }
   case 'PT-05':{
    mode='screen';
    for(let j=0;j<310;j++){
     const X=frac(r()+t*.002)*960,Y=r()*237,R=r()**4*2.2+.42;
     c.globalAlpha=(.48+.5*cos(t*3.2+j))**2*clamp((245-Y)/80);
     disc(c,X,Y,R,C);
     if(R>1.72){
      path(c,[[X-R*3,Y],[X+R*3,Y]],C,1);path(c,[[X,Y-R*3],[X,Y+R*3]],C,1);
      glow(c,X,Y,R*7,C)
     }
    }
    const q=frac(t/3.6);
    c.globalAlpha=sin(q*PI)**4;path(c,[[840-q*650,237*q],[710-q*650,237*q+49]],C,2);
    glow(c,710-q*650,237*q+49,17,C);break
   }
   case 'PT-06':{
    mode='screen';bolt(c,x-241,y+22,x+241,y-22,C,t,false);
    clear(ax);ax.drawImage(work,0,0);blur(c,aux,12);break
   }
   case 'PT-07':{
    mode='lighter';
    for(let i=0;i<3;i++){
     const pt=a=>[x+305*sin(a),y+92*sin(a*2+i*.6)+i*25-25];
     const q=t*1.72+i*.8;
     for(let j=75;j>0;j--){
      c.globalAlpha=(1-j/76)**2;
      path(c,[pt(q-j*.023),pt(q-(j-1)*.023)],C,6-j*.055)
     }
     glow(c,...pt(q),29,C);disc(c,...pt(q),4,'#fff7e9')
    }break
   }
   case 'PT-08':
   case 'ENV-02':
   case 'PT-09':{
    const bubbles=id==='PT-09',snow=id==='ENV-02';
    for(let i=0;i<(bubbles?55:snow?205:125);i++){
     const depth=.22+.78*r(),speed=(.45+depth)*(snow?.17:bubbles?-.13:.32);
     const X=frac(r()+.035*sin(t*1.5+i)+t*(bubbles?.001:.037))*1060-50,Y=frac(r()+speed*t)*650-55;
     c.save();c.translate(X,Y);c.globalAlpha=.42+.58*depth;
     if(bubbles){
      const R=4+26*depth**3;
      const g=c.createRadialGradient(0,0,R*.42,0,0,R);
      g.addColorStop(0,C+'00');g.addColorStop(.9,C+'55');g.addColorStop(1,C+'b5');
      disc(c,0,0,R,g);ellipse(c,0,0,R,R,C,1.25);
      c.beginPath();c.arc(0,0,R*.8,3.68,4.54);c.strokeStyle='white';c.lineWidth=2;c.stroke()
     }else if(snow){
      if(depth>.89)glow(c,0,0,10,C,.95);else disc(c,0,0,depth*3,C)
     }else{
      c.rotate(i+t*3);c.scale(depth,depth*cos(i+6*t));c.fillStyle=[C,'#fada61','#78fac8','#faf2e3','#a08bff'][i%5];c.fillRect(-6,-11,12,22)
     }c.restore()
    }break
   }
   case 'ENV-01':{
    for(let j=0;j<385;j++){
     let z=.23+.77*r(),X=frac(r()-t*.24*z)*1010-25,Y=frac(r()+t*1.52*z)*620-45;
     c.globalAlpha=.12+z*.46;path(c,[[X,Y],[X-z*10,Y+z*39]],C,z*1.62)
    }
    for(let j=0;j<52;j++){
     const q=frac(r()+t*1.34);c.globalAlpha=(1-q)*.62;
     ellipse(c,157+654*r(),365+119*r(),2+q*17,.6+q*3,C,1)
    }break
   }
   case 'ENV-03':
   case 'ENV-07':
   case 'ENV-04':{
    let smoke=id==='ENV-04',fog=id==='ENV-03';
    if(smoke){
     for(let j=0;j<75;j++){
      const a=frac(t*.26+j/75),R=25+98*a;
      const X=x+80*a*a+sin(10*a+t*2)*32*a+sin(47*a+t)*14;
      c.globalAlpha=sin(PI*a)**.75;
      glow(c,X,y-362*a,R,'#eeeeee',.48,1.4)
     }
     // Tile vertically so the rising texture wraps without jumping.
     const top=y-468-(t*44%384);
     ax.fillStyle='#ffffff51';ax.fillRect(0,0,960,540);
     for(let i=0;i<3;i++)ax.drawImage(noise(),x-225,top+i*384,540,385);
     c.globalAlpha=1;c.globalCompositeOperation='destination-in';
     c.drawImage(aux,0,0);
    }else{
     for(let j=0;j<3;j++){
      const W=770+j*174,H=fog?144+j*31:212+j*39,Y=fog?y-H*.5+46*(j-1):-90+j*49;
      const off=frac(t*(.026+.016*j)+j*.41)*W;
      for(let i=-1;i<3;i++)c.drawImage(noise(),off+W*i,Y,W+1,H);
     }
     const g=c.createLinearGradient(0,fog?y-142:0,0,fog?y+154:295);
     g.addColorStop(0,fog?'transparent':'#ffffffde');g.addColorStop(.45,'white');g.addColorStop(1,'transparent');
     c.globalCompositeOperation='destination-in';c.fillStyle=g;c.fillRect(0,0,960,540)
    }
    c.globalCompositeOperation='source-in';
    c.fillStyle=C;c.fillRect(0,0,960,540);break
   }
   case 'ENV-05':{
    glow(c,x,y-81,211,C,.92,1.15);
    for(let k=0;k<3;k++){
     for(let i=0;i<23;i++){
      const a=(i/22-.5)*2,b=101*(1-k*.26),X=x+a*b;
      const H=(54+156*(1-a*a))*(1-.25*k)*(.8+.19*sin(i*13+t*7)+.16*cos(i*42+t*11));
      c.fillStyle=[C+'db','#ffb127da','#fff6aacc'][k];
      const sway=24*sin(5*t+i*.2);
      c.beginPath();c.moveTo(X-15,y);c.bezierCurveTo(X-37,y-.34*H,X+31,y-.6*H,X+sway-a*29,y-H);
      c.bezierCurveTo(X-2,y-H*.54,X+40,y-H*.36,X+14,y);c.fill()
     }
    }
    glow(c,x,y,138,'#ffdb72',.77,.23);break
   }
   case 'ENV-06':{
    for(let j=0;j<18;j++){
     const Y=65+399*r(),v=frac(r()+t*(.39+.36*r())),X=v*1450-175;
     const pts=Array.from({length:30},(_,i)=>[X-i*6,Y+21*sin(4*v-i*.114+j)+8*sin(t*2)]);
     c.globalAlpha=.27+.57*sin(PI*v);
     path(c,pts,C+'a3',1.7);
     c.save();c.translate(...pts[0]);c.rotate(6*v+j);c.fillStyle=j%3?C:'#ffb454';
     c.beginPath();c.ellipse(0,0,9,3.5,0,0,TAU);c.fill();c.restore()
    }break
   }
   case 'ENV-08':{
    for(let j=y;j<540;j+=2){
     const f=(j-y)/Math.max(540-y,1),q=sin(j*.29+t*3)+.45*sin(j*.9+t*6);
     const dx=12*q*f,dy=4*sin(j*.16-t*4)*f;
     c.drawImage(frame,0,j+dy,960,2,dx,j,960,2)
    }
    for(let j=0;j<100;j++){
     const X=r()*960,Y=y+frac(r()+t*.075)*(540-y);
     c.globalAlpha=.55*abs(sin(t*3+j));path(c,[[X,Y],[X+12+27*r(),Y+1]],C,1.5)
    }break
   }
   case 'ENV-09':{
    mode='screen';const q=frac(t/2.9+.035),a=exp(-((q-.32)**2)/.012);
    c.globalAlpha=a;
    bolt(c,x-143,-18,x,y,C,Math.floor(t/2.9+.035),true);
    glow(c,x-143,0,342,C,.84);
    glow(c,x,y,121,C,.64);break
   }
  }
  c.restore();return mode
 }
 function renderLayers(target,layers,seconds,foreground=null,duration=4){
  for(const L of layers){
   if(!L.enabled||L.strength===0)continue;
   if(Assets.byId.has(L.id)){Assets.draw(target,L,seconds,duration);continue}
   if(byId.get(L.id).kind){Graphics.draw(target,L,seconds);continue}
   const mode=renderLayer(cx,target.canvas,L,seconds,foreground);
   target.save();target.globalCompositeOperation=mode;target.globalAlpha=L.strength;
   target.drawImage(work,0,0,960,540);target.restore()
  }
 }
 return {defs,byId,layer,recipes,recipe,renderLayers}
})();

// Shared by the interactive player and the headless renderer.
const front=makeCanvas(),portrait=makeCanvas(540,960),cover=makeCanvas();
function mixFrame(p,t,bypass=false){
 const canvas=p.vertical?portrait:scratch;
 renderMix(canvas.getContext('2d'),p,t,bypass);return canvas
}
function cropLeft(p){
 // Keep the lighthouse visible in the portrait guide composition.
 return p.scene==='bay'&&p.layers.some(l=>l.id==='TX-07')?140:328.125
}
function renderMix(c,p,t,bypass=false,tracks=null){
 const u=limit(t/p.duration);
 const vert=c.canvas.width<c.canvas.height;
 const src=vert?cover.getContext('2d'):c;
 src.clearRect(0,0,960,540);
 if(p.scene==='studio')Graphics.studio(src,960,540,t);
 else shot(src,p.camera,p.scene,u,p.cameraStrength);
 const crop=()=>c.drawImage(cover,cropLeft(p),0,303.75,540,0,0,540,960);
 if(vert)crop();
 if(bypass)return;
 let mask=null;
 if(p.scene!=='studio'&&p.camera!=='CAM-03'&&p.layers.some(l=>l.enabled&&['LT-05','LT-06'].includes(l.id))){
  const m=front.getContext('2d'),[z,x,y]=cam(p.camera,u,p.cameraStrength,cinemaData.depth[3]);
  m.clearRect(0,0,960,540);
  m.drawImage(art[p.scene+'-3'],480+x-720*z,270+y-405*z,1440*z,810*z);
  mask=front
 }
 if(tracks)return Project.paintLayers(c,p,t,mask,tracks);
 const layers=Assets.resolve(p,t,c.canvas.width,c.canvas.height);
 if(!vert){FX.renderLayers(c,layers,t,mask,p.duration);return}
 // Reflow vector labels and charts at portrait resolution. Crop landscape artwork only.
 for(const l of layers){
  if(!l.enabled||!l.strength)continue;
  if(Assets.byId.has(l.id)){Assets.draw(c,l,t,p.duration);continue}
  if(FX.byId.get(l.id).kind){Graphics.draw(c,l,t);continue}
  src.drawImage(c.canvas,cropLeft(p),0,303.75,540);
  FX.renderLayers(src,[l],t,mask);crop()
 }
}
function validateMix(p){
 function check(ok){if(!ok)throw Error('Проверьте формат MIX, идентификаторы и диапазоны параметров.')}
 function number(v,min=0,max=1){check(Number.isFinite(v)&&v>=min&&v<=max);return v}
 check(p?.id==='MIX'&&['bay','city','studio'].includes(p.scene));
 check(p.camera==='none'||films.some(f=>f.group==='Камера'&&f.id===p.camera));
 check(p.vertical===undefined||typeof p.vertical==='boolean');
 check(p.scene!=='studio'||p.camera==='none');
 check(Array.isArray(p.layers)&&p.layers.length<=FX.defs.length);
 const seen=new Set();
 const layers=p.layers.map(l=>{
  check(FX.byId.has(l?.id)&&!seen.has(l.id));seen.add(l.id);
  check(typeof l.enabled==='boolean'&&typeof l.color==='string'&&/^#[0-9a-f]{6}$/i.test(l.color));
  const a=FX.layer(l.id,number(l.strength));
  a.speed=number(l.speed,.25,2);a.enabled=l.enabled;a.color=l.color;
  if('x' in a){a.x=number(l.x,0,960);a.y=number(l.y,0,540)}
  if(FX.byId.get(l.id).kind){
   Object.assign(a,Assets.byId.has(l.id)?Assets.validate(l,check,number):Graphics.validate(l));
   check(a.delay<p.duration&&(!a.cues?.length||a.delay+a.cues.at(-1)<p.duration))
  }
  if(l.bind!==undefined){
   const b=l.bind;
   check(Assets.bindable(l.id)&&Assets.byId.has(b?.id)&&typeof b.point==='string'&&Object.hasOwn(Assets.sockets(b.id),b.point));
   a.bind={id:b.id,point:b.point}
  }
  return a
 });
 check(layers.every(l=>!l.bind||seen.has(l.bind.id)));
 return {...(p.audio!==undefined?{audio:Sound.validate(p.audio,p)}:{}),...(p.vertical?{vertical:true}:{}),id:'MIX',duration:number(p.duration,.5,12),scene:p.scene,camera:p.camera,cameraStrength:number(p.cameraStrength),layers}
}
