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

test('audio recovers from interruptions, reports blocked recovery, and respects mute during recovery',async t=>{
  class AudioContext {
    state='suspended';
    destination={};
    resumeCalls=0;
    async resume() {
      this.resumeCalls++;
      if (this.blocked) throw new Error('User interaction required');
      if (this.pending) await this.pending;
      this.state='running';
    }
    createGain() { return {gain:{value:1},connect(){}}; }
  }
  const page={hidden:false};
  Object.assign(globalThis,{AudioContext,document:page});
  t.after(()=>{delete globalThis.AudioContext;delete globalThis.document;});
  const failures=[];
  const scheduled=[];
  const audio=new BirdAudio(()=>({inspection:species['house-crow']}),error=>failures.push(error));
  audio.schedule=delay=>scheduled.push(delay);
  await audio.setEnabled(true);
  const context=audio.context;

  context.state='suspended';
  await context.onstatechange();
  assert.equal(context.state,'running');
  assert.equal(context.resumeCalls,2);
  assert.equal(audio.enabled,true);
  assert.equal(scheduled.length,2);

  page.hidden=true;
  context.state='suspended';
  await context.onstatechange();
  assert.equal(context.resumeCalls,2);
  page.hidden=false;
  await audio.refresh();
  assert.equal(context.state,'running');
  assert.equal(scheduled.length,3);

  context.blocked=true;
  context.state='suspended';
  await context.onstatechange();
  assert.equal(audio.enabled,false);
  assert.equal(failures.length,1);
  assert.match(failures[0].message,/User interaction/);
  assert.equal(scheduled.length,3);

  context.blocked=false;
  await audio.setEnabled(true);
  assert.equal(audio.enabled,true);
  let release;
  context.pending=new Promise(resolve=>{release=resolve;});
  context.state='suspended';
  const first=audio.refresh();
  const calls=context.resumeCalls;
  const second=audio.refresh();
  assert.equal(context.resumeCalls,calls,'concurrent refreshes share a recovery');
  const beforeMute=scheduled.length;
  await audio.setEnabled(false);
  release();
  await Promise.all([first,second]);
  assert.equal(audio.enabled,false);
  assert.equal(scheduled.length,beforeMute,'a completed recovery must not restart muted audio');
  assert.equal(failures.length,1);
});
