// MP4 opens in most players and editors. WebM is the fallback for browsers that cannot record it.
const containers=[
  {extension:'mp4',video:'avc1.640033',audio:'mp4a.40.2'},
  {extension:'mp4',video:'avc1.640033',audio:'opus'},
  {extension:'webm',video:'vp9',audio:'opus'},
  {extension:'webm',video:'vp8',audio:'opus'}
];

export function videoFormat(withSound) {
  if (typeof MediaRecorder==='undefined') return null;
  for (const {extension,video,audio} of containers) {
    const mimeType=`video/${extension};codecs=${withSound?video+','+audio:video}`;
    if (MediaRecorder.isTypeSupported(mimeType)) return {extension,mimeType};
  }
  return null;
}

// Video encoders need even dimensions.
export function videoSize(shape,width,height) {
  const fixed={landscape:[1920,1080],portrait:[1080,1920],square:[1080,1080]}[shape];
  return fixed ?? [width,height].map(value=>Math.max(2,Math.round(value/2)*2));
}

// Record what the canvas shows. stop() ends early and keeps what was recorded.
export function recordCanvas(canvas,{seconds,sound}) {
  const format=videoFormat(Boolean(sound));
  if (!format) throw new Error('This browser cannot record video.');
  const picture=canvas.captureStream(60);
  const stream=new MediaStream([...picture.getVideoTracks(),...(sound?.getAudioTracks()??[])]);
  const recorder=new MediaRecorder(stream,{mimeType:format.mimeType,
    videoBitsPerSecond:Math.round(Math.max(8e6,canvas.width*canvas.height*9)),audioBitsPerSecond:192000});
  const chunks=[];
  let timer;
  const stop=()=>{if (recorder.state!=='inactive') recorder.stop();};
  const finished=new Promise((resolve,reject)=>{
    recorder.ondataavailable=({data})=>{if (data.size) chunks.push(data);};
    recorder.onerror=event=>reject(event.error??new Error('Recording failed.'));
    recorder.onstop=()=>{
      if (chunks.length) resolve(new Blob(chunks,{type:format.mimeType.split(';')[0]}));
      else reject(new Error('Nothing was recorded.'));
    };
  }).finally(()=>{
    clearTimeout(timer);
    stop();
    picture.getTracks().forEach(track=>track.stop());
  });
  recorder.start(1000);
  timer=setTimeout(stop,seconds*1000);
  return {finished,stop,extension:format.extension};
}
