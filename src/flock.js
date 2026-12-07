import * as T from 'three';
import { makeBird, poseBird } from './bird.js';
import { seeded } from './world.js';

const lead = new T.Vector3();
const previous = new T.Vector3();
const target = new T.Vector3();
const tangent = new T.Vector3();
const intermediate = new T.Vector3();
const lift = new T.Vector3(0,1,0);
const tau = Math.PI * 2;
const ease = x => x*x*(3-2*x);

export class Flock {
  birds = [];
  time = 0;
  behavior = 'natural';
  root = new T.Group();

  constructor(perches) {
    this.perches = perches;
  }

  rebuild(specs,count) {
    this.root.clear();
    const random = seeded(242);
    const rotateOffsets = {tree:0,wall:0,ground:0};
    const taken = new Set();
    this.birds = Array.from({length:count},(_,i)=>{
      const spec = specs[i%specs.length];
      const type = spec.preferred[i%spec.preferred.length];
      const priority = [...new Set([type,...spec.preferred,'wall','tree','ground'])];
      let perch;
      for (const location of priority) {
        const available = this.perches.filter(p=>p.type===location);
        if (!available.length) continue;
        const offset = (rotateOffsets[location]++)%available.length;
        perch = [...available.slice(offset),...available.slice(0,offset)].find(p=>!taken.has(p));
        if (perch) break;
      }
      taken.add(perch);
      const settings = { cinematicScale: perch.type==='tree'?1.75:1.9 };
      const flying = makeBird(spec,settings);
      const sitting = makeBird(spec,{...settings,flight:false});
      const loop = new T.Group();
      loop.add(flying.root,sitting.root);
      this.root.add(loop);
      return {spec, flying, sitting, loop, perch, state:'flight', since:this.time, phase:random()*tau,
        delay:random()*2.4, side:(random()-.5)*8.1, back:(random()-.5)*8.4,
        altitude:random()*3.6, initialOffset:random()*tau,
        start:new T.Vector3(), land:new T.Vector3(), heading:0, pitch:0, bank:0};
    });
    this.birds.forEach((bird,i)=>{
      if (this.behavior==='perch' || (this.behavior==='natural' && (i%4===0 || i%7===3))) {
        this.landPosition(bird);
        bird.loop.position.copy(bird.land);
        bird.state='perched';
        bird.heading=bird.perch.yaw;
      } else {
        this.flightPosition(bird,this.time,bird.loop.position);
        this.flightPosition(bird,this.time+.016,lead);
        tangent.subVectors(lead,bird.loop.position);
        bird.heading=Math.atan2(tangent.x,tangent.z);
      }
    });
    this.update(0);
  }

  flightPosition(bird,t,out) {
    const soaring = bird.spec.form==='raptor';
    const angle = t*(soaring?.29:.43)+(soaring?.95:0);
    const direction = angle+.35;
    const x = Math.cos(angle)*(10+(soaring?2.9:0));
    const z = Math.sin(angle)*7.4-1.5;
    const y = (soaring?9.2:4.9)+bird.altitude+Math.sin(angle*2)*.64;
    return out.set(x+Math.cos(direction)*bird.side-Math.sin(direction)*bird.back+Math.sin(t*1.4+bird.phase)*.49,
      y+Math.sin(t*1.67+bird.phase)*.33,
      z+Math.sin(direction)*bird.side+Math.cos(direction)*bird.back+Math.sin(t*.83+bird.phase)*.58);
  }

  landPosition(bird) {
    bird.land.copy(bird.perch.position);
    bird.land.y += bird.sitting.root.userData.groundClearance;
  }

  desired(bird) {
    if (this.behavior==='perch') return true;
    if (this.behavior==='flight') return false;
    const fraction = ((this.time+bird.initialOffset*3.8)%27)/27;
    return fraction>=bird.spec.air;
  }

  move(bird, seconds) {
    const age=this.time-bird.since;
    const wantsPerch=this.desired(bird);
    if (bird.state==='flight' && wantsPerch && age>bird.delay) {
      this.landPosition(bird);
      bird.start.copy(bird.loop.position);
      bird.state='landing';
      bird.since=this.time;
    }
    if (bird.state==='perched' && !wantsPerch && age>bird.delay) {
      bird.start.copy(bird.loop.position);
      bird.state='takeoff';
      bird.since=this.time;
    }
    const transition=this.time-bird.since;
    previous.copy(bird.loop.position);
    const resting=bird.state==='perched';
    const incoming=bird.state==='landing';
    const leaving=bird.state==='takeoff';
    let landing=0;
    if (resting) {
      bird.loop.position.copy(bird.land);
    } else if (incoming) {
      const t=Math.min(transition/2.15,1);
      const offset=Math.max(.48,bird.flying.root.scale.x*.65);
      target.set(bird.land.x-Math.sin(bird.perch.yaw)*offset,bird.land.y+.32,bird.land.z-Math.cos(bird.perch.yaw)*offset);
      intermediate.copy(bird.start).lerp(target,ease(t));
      intermediate.y+=Math.sin(t*Math.PI)*1.12;
      bird.loop.position.copy(intermediate).lerp(bird.land,t**3);
      landing=t**2;
      if (t===1) {
        bird.state='perched';
        bird.since=this.time;
      }
    } else if (leaving) {
      const t=Math.min(transition/2.45,1);
      this.flightPosition(bird,this.time,target);
      intermediate.copy(bird.start).addScaledVector(lift,Math.sin(t*Math.PI)*2.35);
      bird.loop.position.copy(intermediate).lerp(target,ease(t));
      landing=(1-t)**3;
      if (t===1) {
        bird.state='flight';
        bird.since=this.time;
      }
    } else {
      this.flightPosition(bird,this.time,bird.loop.position);
    }

    tangent.subVectors(bird.loop.position,previous);
    let desiredYaw=bird.heading;
    let desiredPitch=0;
    if (tangent.lengthSq()>1e-8) {
      desiredYaw=Math.atan2(tangent.x,tangent.z);
      desiredPitch=-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z))*.49;
      desiredPitch=T.MathUtils.clamp(desiredPitch,-.42,.32);
    }
    if (incoming || resting) {
      const blend=resting?1:landing;
      desiredYaw+=Math.atan2(Math.sin(bird.perch.yaw-desiredYaw),Math.cos(bird.perch.yaw-desiredYaw))*blend;
      desiredPitch*=1-blend;
    }
    const angle=Math.atan2(Math.sin(desiredYaw-bird.heading),Math.cos(desiredYaw-bird.heading));
    const damping=1-Math.exp(-seconds*6);
    bird.heading+=angle*damping;
    bird.pitch=T.MathUtils.lerp(bird.pitch,desiredPitch,damping);
    bird.bank=T.MathUtils.lerp(bird.bank,resting?0:T.MathUtils.clamp(angle*.63,-.55,.55)*(1-landing),damping);
    bird.loop.rotation.set(bird.pitch,bird.heading,bird.bank,'YXZ');

    const perched=bird.state==='perched';
    bird.flying.root.visible=!perched;
    bird.sitting.root.visible=perched;
    const swoop=Math.sin(this.time*2.5+bird.phase);
    const wings=bird.spec.form==='raptor'?(swoop>.62?.49:.11):(.77+swoop*.19);
    poseBird(perched?bird.sitting:bird.flying,this.time,bird.phase,Math.max(wings,landing*.69),landing);
    return perched;
  }

  update(dt) {
    this.time+=dt;
    let perched=0;
    for(const bird of this.birds) perched+=this.move(bird,dt);
    return {perched, flying:this.birds.length-perched};
  }
}
