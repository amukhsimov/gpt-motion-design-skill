// ISO BMFF: one contiguous chunk per track. Baseline AVC has no B frames.
// The 48 kHz clock represents every supported frame rate exactly.
const Movie=(()=>{
 const text=s=>new TextEncoder().encode(s),zeros=n=>new Uint8Array(n);
 function ints(size,values){
  const a=zeros(values.length*size),d=new DataView(a.buffer);
  values.forEach((v,i)=>d['setUint'+8*size](i*size,v));return a
 }
 const u16=(...v)=>ints(2,v),u32=(...v)=>ints(4,v);
 function box(type,...parts){
  const len=8+parts.reduce((n,a)=>n+a.byteLength,0),b=zeros(len);
  b.set(u32(len));b.set(text(type),4);let pos=8;
  for(const a of parts){b.set(a,pos);pos+=a.length}
  return b
 }
 const full=(name,flags,...args)=>box(name,u32(flags),...args);
 const rate=48000,unity=65536,matrix=u32(unity,0,0,0,unity,0,0,0,1<<30);
 function mux(v,a,w,h,fps){
  const ftyp=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'));
  const duration=v.sizes.length*rate/fps;
  const mvhd=full('mvhd',0,u32(0,0,rate,duration,unity),u16(256),zeros(10),matrix,zeros(24),u32(3));
  function track(t,video,offset){
   const n=t.sizes.length,step=video?rate/fps:960;
   const tkhd=full('tkhd',7,u32(0,0,video?1:2,0,duration),zeros(8),u16(0,0,video?0:256,0),matrix,u32(video?w*unity:0,video?h*unity:0));
   const mdhd=full('mdhd',0,u32(0,0,rate,n*step),u16(0x55c4,0));
   const hdlr=full('hdlr',0,u32(0),text(video?'vide':'soun'),zeros(13));
   const media=video?full('vmhd',1,zeros(8)):full('smhd',0,zeros(4));
   const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
   const desc=video?
    box('avc1',zeros(6),u16(1),zeros(16),u16(w,h),u32(0x480000,0x480000,0),u16(1),zeros(32),u16(24,65535),box('avcC',v.config)):
    box('Opus',zeros(6),u16(1),zeros(8),u16(2,16,0,0),u32(rate*unity),
     box('dOps',Uint8Array.of(0,2),u16(a.skip),u32(rate),zeros(3)));
   const stbl=box('stbl',full('stsd',0,u32(1),desc),full('stts',0,u32(1,n,step)),
    full('stsc',0,u32(1,1,n,1)),full('stsz',0,u32(0,n),ints(4,t.sizes)),full('stco',0,u32(1,offset)),
    video?full('stss',0,u32(t.keys.length),ints(4,t.keys)):zeros(0));
   const edit=video?zeros(0):box('edts',full('elst',0,u32(1,duration,a.skip,unity)));
   return box('trak',tkhd,edit,box('mdia',mdhd,hdlr,box('minf',media,dinf,stbl)))
  }
  const offset=ftyp.length+8;
  const moov=box('moov',mvhd,track(v,true,offset),track(a,false,offset+v.length));
  return new Blob([ftyp,u32(8+v.length+a.length),text('mdat'),...v.parts,...a.parts,moov],{type:'video/mp4'})
 }
 function stream(){
  const data={length:0,sizes:[],parts:[],keys:[],skip:312};
  data.output=(chunk,meta)=>{
   const bytes=zeros(chunk.byteLength);chunk.copyTo(bytes);
   data.length+=bytes.length;data.parts.push(bytes);data.sizes.push(bytes.length);
   if(chunk.type==='key')data.keys.push(data.sizes.length);
   if(meta?.decoderConfig?.description)data.config=new Uint8Array(meta.decoderConfig.description)
  };
  return data
 }
 async function encode(p,pcm,progress=()=>{}){
  const unavailable='Для MP4 нужен Chromium с WebCodecs H.264 и Opus. Сохраните проект и используйте render_project.py с FFmpeg.';
  if(!window.VideoEncoder||!window.AudioEncoder)throw Error(unavailable);
  const {frames}=Project.layout(p),fps=p.fps,width=p.vertical?540:960,height=p.vertical?960:540;
  const video={codec:fps>30?'avc1.420020':'avc1.42001f',width,height,framerate:fps,bitrate:fps>30?6200000:4200000,
   latencyMode:'realtime',avc:{format:'avc'}};
  const audio={codec:'opus',numberOfChannels:2,sampleRate:rate,bitrate:160000,opus:{frameDuration:20000}};
  if(!(await VideoEncoder.isConfigSupported(video)).supported||!(await AudioEncoder.isConfigSupported(audio)).supported)throw Error(unavailable);
  const v=stream(),a=stream();let failure;
  const error=e=>failure=e,va=new VideoEncoder({output:v.output,error}),aa=new AudioEncoder({output:a.output,error});
  try{
   va.configure(video);aa.configure(audio);
   for(let i=0;i<frames;i++){
    if(failure)throw failure;
    const time=j=>Math.round(j*1e6/fps);
    const frame=new VideoFrame(Project.render(p,i),{timestamp:time(i),duration:time(i+1)-time(i)});
    try{va.encode(frame,{keyFrame:i%(2*fps)===0})}finally{frame.close()}
    if(i%4===0||va.encodeQueueSize>4){
     progress(.95*i/frames);
     do{await new Promise(ok=>setTimeout(ok,1))}while(va.encodeQueueSize>4&&!failure)
    }
   }
   await va.flush();
   if(v.sizes.length!==frames||!v.config)throw Error('Кодировщик пропустил кадр. Для этого проекта используйте render_project.py.');
   const n=pcm.left.length;
   for(let j=0;j<n;j+=960){
    if(failure)throw failure;
    const block=new Float32Array(1920);
    block.set(pcm.left.subarray(j,j+960));block.set(pcm.right.subarray(j,j+960),960);
    const data=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:960,numberOfChannels:2,timestamp:j*1e6/rate,data:block});
    try{aa.encode(data)}finally{data.close()}
    if(j%96000===0){progress(.95+.05*j/n);await new Promise(ok=>setTimeout(ok,0))}
   }
   await aa.flush();
   if(a.config?.length>=12)a.skip=new DataView(a.config.buffer).getUint16(10,true);
   if(a.sizes.length*960<n+a.skip)throw Error('Неполная звуковая дорожка.');
   progress(1);return mux(v,a,width,height,fps)
  }finally{
   if(va.state!=='closed')va.close();
   if(aa.state!=='closed')aa.close()
  }
 }
 return {encode}
})();
