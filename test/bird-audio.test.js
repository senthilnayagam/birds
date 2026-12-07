import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { Vector3, Quaternion } from 'three';
import { renderBirdCall } from '../src/bird-calls.js';
import { BirdAudio } from '../src/bird-audio.js';
import { species } from '../src/species.js';

test('every catalog species has a distinct, audible synthesized call',()=>{
  const signatures=new Set();
  for (const {id} of Object.values(species)) {
    const samples=renderBirdCall(id,44100);
    assert.ok(samples.length>9000 && samples.length<90000,id);
    assert.equal(samples[0],0,id);
    assert.equal(samples.at(-1),0,id);
    let peak=0;
    for (const value of samples) {
      assert.ok(Number.isFinite(value),id);
      peak=Math.max(peak,Math.abs(value));
    }
    assert.ok(peak>.10 && peak<1,id+' peak '+peak);
    signatures.add(createHash('sha256').update(Buffer.from(samples.buffer)).digest('hex'));
  }
  assert.equal(signatures.size,Object.keys(species).length);
});

test('audio starts only when enabled, follows inspection, and stops when muted or hidden',async t=>{
  const played=[];
  class AudioNode {
    connect(destination) { this.destination=destination; }
    disconnect() {}
  }
  class AudioContext {
    sampleRate=44100;
    state='suspended';
    destination={};
    async resume() { this.state='running'; }
    createGain() { return Object.assign(new AudioNode(),{gain:{value:1}}); }
    createStereoPanner() { return Object.assign(new AudioNode(),{pan:{value:0}}); }
    createBuffer(channels,length,rate) {
      return {duration:length/rate,copyToChannel(samples) { this.samples=samples; }};
    }
    createBufferSource() {
      const voice=Object.assign(new AudioNode(),{playbackRate:{value:1}});
      voice.start=()=>played.push(voice);
      voice.stop=()=>{
        voice.stopped=true;
        voice.onended();
      };
      return voice;
    }
  }
  const page={hidden:false};
  Object.assign(globalThis,{AudioContext,document:page});
  t.after(()=>{delete globalThis.AudioContext;delete globalThis.document;});
  const state={inspection:species['house-crow'],birds:[],camera:{position:new Vector3(),quaternion:new Quaternion()}};
  const audio=new BirdAudio(()=>state);
  let scheduled;
  audio.schedule=delay=>{scheduled=delay;};

  audio.refresh();
  assert.equal(scheduled,undefined);
  assert.equal(audio.context,undefined);
  await audio.setEnabled(true);
  assert.equal(scheduled,0);
  audio.play();
  assert.equal(played[0].buffer,audio.getBuffer('house-crow'));

  state.inspection=species['asian-koel'];
  audio.refresh();
  assert.ok(played[0].stopped);
  audio.play();
  assert.equal(played[1].buffer,audio.getBuffer('asian-koel'));

  state.inspection=null;
  state.birds=[{spec:species['rock-pigeon'],state:'perched',action:{},loop:{position:new Vector3(8,0,1)}}];
  audio.refresh();
  assert.ok(played[1].stopped);
  audio.play();
  assert.equal(played[2].buffer,audio.getBuffer('rock-pigeon'));
  assert.ok(played[2].destination.destination.pan.value>0);
  page.hidden=true;
  audio.refresh();
  assert.ok(played[2].stopped);
  audio.play();
  assert.equal(played.length,3);

  page.hidden=false;
  audio.play();
  await audio.setEnabled(false);
  assert.ok(played[3].stopped);
  audio.play();
  assert.equal(played.length,4);
});
