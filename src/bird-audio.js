import { Vector3 } from 'three';
import { renderBirdCall } from './bird-calls.js';

const right=new Vector3();
const relative=new Vector3();

export class BirdAudio {
  enabled=false;
  generation=0;
  buffers=new Map();

  constructor(scene, onError=()=>{}) {
    this.scene=scene;
    this.onError=onError;
  }

  async setEnabled(enable) {
    this.enabled=enable;
    this.stop();
    const generation=++this.generation;
    if (!enable) return;
    try {
      if (!this.context || this.context.state==='closed') {
        this.context=new AudioContext();
        this.context.onstatechange=()=>this.refresh();
        this.output=this.context.createGain();
        this.output.gain.value=.40;
        this.output.connect(this.context.destination);
      }
      await this.resume();
      if (generation===this.generation) await this.refresh();
    } catch (error) {
      if (generation!==this.generation) return;
      this.enabled=false;
      throw error;
    }
  }

  // A copy of the bird calls for a video. Call release() when the recording ends.
  capture() {
    if (!this.enabled || this.context?.state!=='running') return null;
    const target=this.context.createMediaStreamDestination();
    this.output.connect(target);
    return {stream:target.stream,release:()=>this.output.disconnect(target)};
  }

  stop() {
    clearTimeout(this.timer);
    this.timer=undefined;
    if (!this.voice) return;
    this.voice.stop();
    this.voice=null;
  }

  resume() {
    this.recovery??=this.context.resume().finally(()=>{this.recovery=null;});
    return this.recovery;
  }

  async refresh() {
    this.stop();
    if (!this.enabled || document.hidden || !this.context) return;
    const generation=this.generation;
    try {
      if (this.context.state!=='running') await this.resume();
      if (generation!==this.generation || !this.enabled || document.hidden) return;
      if (this.context.state!=='running') throw new Error('Bird audio could not resume.');
      this.stop();
      this.schedule(this.scene().inspection?.id?0:450);
    } catch (error) {
      if (generation!==this.generation || !this.enabled || document.hidden) return;
      this.enabled=false;
      this.stop();
      this.onError(error);
    }
  }

  schedule(delay) {
    this.timer=setTimeout(()=>this.play(),delay);
  }

  getBuffer(id) {
    if (this.buffers.has(id)) return this.buffers.get(id);
    const samples=renderBirdCall(id,this.context.sampleRate);
    const buffer=this.context.createBuffer(1,samples.length,this.context.sampleRate);
    buffer.copyToChannel(samples,0);
    this.buffers.set(id,buffer);
    return buffer;
  }

  play() {
    if (!this.enabled || document.hidden || this.context.state!=='running') return;
    const {inspection,birds,camera}=this.scene();
    const callers=inspection?[]:birds.filter(bird=>!bird.action.submerged && !bird.action.swimming);
    const perched=callers.filter(bird=>bird.state==='perched');
    const candidates=perched.length && Math.random()<.75?perched:callers;
    const bird=candidates[Math.floor(Math.random()*candidates.length)];
    const spec=inspection??bird?.spec;
    if (!spec) {
      this.schedule(2200);
      return;
    }

    const voice=this.context.createBufferSource();
    voice.buffer=this.getBuffer(spec.id);
    voice.playbackRate.value=.968+Math.random()*.065;
    const gain=this.context.createGain();
    const pan=this.context.createStereoPanner();
    if (bird) {
      relative.subVectors(bird.loop.position,camera.position);
      right.set(1,0,0).applyQuaternion(camera.quaternion);
      const distance=Math.max(1,relative.length());
      pan.pan.value=Math.min(.83,Math.max(-.83,relative.dot(right)/distance));
      gain.gain.value=.71/(1+distance*.030);
    } else {
      gain.gain.value=.85;
    }
    voice.connect(gain);
    gain.connect(pan);
    pan.connect(this.output);
    this.voice=voice;
    voice.onended=()=>{
      voice.disconnect();
      gain.disconnect();
      pan.disconnect();
      if (this.voice===voice) this.voice=null;
    };
    voice.start();
    const gap=inspection?4800:Math.max(1800,3250-callers.length*45);
    this.schedule(voice.buffer.duration*1000/voice.playbackRate.value+gap+Math.random()*1600);
  }
}
