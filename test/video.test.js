import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordCanvas, videoFormat, videoSize } from '../src/video.js';

function browser(t,supported) {
  class MediaRecorder {
    static isTypeSupported=type=>supported(type);
    state='inactive';
    constructor(stream,options) { Object.assign(this,{stream,options}); MediaRecorder.latest=this; }
    start() { this.state='recording'; }
    stop() {
      this.state='inactive';
      this.ondataavailable({data:new Blob(['frames'])});
      this.onstop();
    }
  }
  class MediaStream { constructor(tracks) { this.tracks=tracks; } }
  Object.assign(globalThis,{MediaRecorder,MediaStream});
  t.after(()=>{delete globalThis.MediaRecorder;delete globalThis.MediaStream;});
  return MediaRecorder;
}

test('video prefers MP4, falls back to WebM and reports browsers that cannot record',t=>{
  assert.equal(videoFormat(false),null);
  let supported=()=>true;
  browser(t,type=>supported(type));
  assert.deepEqual(videoFormat(true),{extension:'mp4',mimeType:'video/mp4;codecs=avc1.640033,mp4a.40.2'});
  supported=type=>type.includes('webm');
  assert.equal(videoFormat(false).extension,'webm');
  supported=()=>false;
  assert.equal(videoFormat(false),null);
});

test('video frames have the chosen shape and even dimensions',()=>{
  assert.deepEqual(videoSize('landscape',800,900),[1920,1080]);
  assert.deepEqual(videoSize('portrait',800,900),[1080,1920]);
  assert.ok(videoSize('view',833,907).every(value=>value%2===0));
});

test('stopping early keeps the recording and releases the canvas',async t=>{
  const Recorder=browser(t,()=>true);
  const track={stop() { this.stopped=true; }};
  const call={};
  const canvas={width:1920,height:1080,captureStream:()=>({getVideoTracks:()=>[track],getTracks:()=>[track]})};
  const recording=recordCanvas(canvas,{seconds:60,sound:{getAudioTracks:()=>[call]}});
  assert.deepEqual(Recorder.latest.stream.tracks,[track,call]);
  recording.stop();
  recording.stop();
  const blob=await recording.finished;
  assert.equal(blob.type,'video/mp4');
  assert.ok(blob.size>0 && track.stopped);
});
