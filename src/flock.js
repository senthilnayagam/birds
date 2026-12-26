import * as T from 'three';
import { makeBird, poseBird } from './bird.js';
import { seeded } from './world.js';
import { bounding, cormorantSwim, excursionFor, excursionPosition, FlightPath, groundMotion, naturalPerching, wingPower } from './movement.js';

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
  dusk = false;
  root = new T.Group();

  constructor(perches) {
    this.perches = perches;
  }

  rebuild(specs,count,lifeSize=false) {
    this.root.clear();
    const random = seeded(242);
    const rotateOffsets = new Map();
    const taken = new Set();
    this.birds = Array.from({length:count},(_,i)=>{
      const spec = specs[i%specs.length];
      const type = spec.preferred[i%spec.preferred.length];
      const priority = [...new Set([type,...spec.preferred,'wall','tree','ground'])];
      let perch;
      for (const location of priority) {
        const available = this.perches.filter(p=>p.type===location);
        if (!available.length) continue;
        const offset = (rotateOffsets.get(location)??0)%available.length;
        rotateOffsets.set(location,offset+1);
        perch = [...available.slice(offset),...available.slice(0,offset)].find(p=>!taken.has(p));
        if (perch) break;
      }
      taken.add(perch);
      const settings = { detailed:false, cinematicScale: lifeSize?1:perch.type==='tree'?1.75:1.9 };
      const flying = makeBird(spec,settings);
      const sitting = makeBird(spec,{...settings,flight:false});
      const drying=spec.excursion==='swim'?makeBird(spec,{...settings,flight:false,spread:true}):null;
      const loop = new T.Group();
      loop.add(flying.root,sitting.root);
      if (drying) loop.add(drying.root);
      this.root.add(loop);
      const bird={spec, flying, sitting, drying, loop, perch, excursion:excursionFor(spec), action:{}, state:'flight', since:this.time, phase:random()*tau,
        delay:random()*2.4, side:(random()-.5)*8.1, back:(random()-.5)*8.4,
        altitude:random()*3.6, initialOffset:random()*tau,
        start:new T.Vector3(), land:new T.Vector3(), heading:0, pitch:0, bank:0, settling:false, settledAt:this.time, power:.8, tuck:0, landing:0};
      bird.path=new FlightPath(bird);
      return bird;
    });
    for (const bird of this.birds) {
      bird.home=bird.perch;
      const shifting=['shrub','canopy','cover'].includes(bird.spec.excursion);
      const roost=bird.spec.form==='peafowl' && bird.perch.type==='ground';
      if (!shifting && !roost) continue;
      const type=roost?'tree':bird.perch.type;
      const range=roost?Infinity:2.2;
      let distance=range;
      for (const perch of this.perches) {
        if (perch.type!==type || taken.has(perch)) continue;
        const gap=perch.position.distanceTo(bird.perch.position);
        if (gap>.24 && gap<distance) {
          distance=gap;
          bird.alternate=perch;
        }
      }
      if (bird.alternate) taken.add(bird.alternate);
    }
    this.birds.forEach(bird=>{
      if (this.dusk && this.behavior==='natural' && bird.spec.form==='peafowl') bird.perch=bird.alternate??bird.home;
      if (this.behavior==='perch' || (this.behavior==='natural' && naturalPerching(bird,this.time))) {
        this.landPosition(bird);
        bird.loop.position.copy(bird.land);
        bird.state='perched';
        bird.heading=bird.perch.yaw;
      } else {
        bird.path.atTime(this.time,bird.loop.position);
        bird.path.atTime(this.time+.016,lead);
        tangent.subVectors(lead,bird.loop.position);
        bird.heading=Math.atan2(tangent.x,tangent.z);
      }
    });
    this.update(0);
  }

  landPosition(bird) {
    bird.land.copy(bird.perch.position);
    bird.land.y += bird.sitting.root.userData.groundClearance*(bird.perch.upsideDown?-1:1);
  }

  cruise(bird,out) {
    bird.path.atTime(this.time,out);
    out.y+=bounding(bird,this.time,bird.action);
    return out;
  }

  desired(bird) {
    if (this.behavior==='perch') return true;
    if (this.behavior==='flight') return false;
    return (this.dusk && bird.spec.form==='peafowl') || naturalPerching(bird,this.time);
  }

  move(bird, seconds) {
    const age=this.time-bird.since;
    const wantsPerch=this.desired(bird);
    const interrupted=bird.state==='excursion' || bird.state==='relocating'
      || (bird.state==='landing' && !wantsPerch) || (bird.state==='takeoff' && wantsPerch);
    if (this.behavior!=='natural' && interrupted) {
      bird.start.copy(bird.loop.position);
      if (wantsPerch) this.landPosition(bird);
      bird.state=wantsPerch?'landing':'takeoff';
      bird.since=this.time;
    }
    if (bird.state==='perched' && this.behavior==='natural' && bird.spec.form==='peafowl') {
      const destination=this.dusk?bird.alternate??bird.home:bird.home;
      if (destination!==bird.perch) this.relocate(bird,destination);
    }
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
    if (bird.state==='perched' && this.behavior==='natural' && bird.excursion && age>bird.excursion.pause+bird.delay*1.5) {
      if (bird.alternate) {
        const origin=bird.perch;
        this.relocate(bird,bird.alternate);
        bird.alternate=origin;
      } else if (bird.loop.position.distanceTo(bird.land)<.01) {
        // Excursions start from the perch, so let a walking bird return first.
        bird.state='excursion';
        bird.since=this.time;
      }
    }
    const transition=this.time-bird.since;
    previous.copy(bird.loop.position);
    const resting=bird.state==='perched';
    const incoming=bird.state==='landing';
    const relocating=bird.state==='relocating';
    const leaving=bird.state==='takeoff';
    let landing=0;
    bird.action.gait=null;
    bird.action.tuck=0;
    bird.action.feed=0;
    bird.action.display=0;
    bird.action.submerged=false;
    bird.action.swimming=false;
    bird.action.neck=0;
    bird.action.yaw=bird.perch.yaw;
    if (resting) {
      if (this.behavior!=='natural') bird.settling=true;
      if (bird.settling) this.settle(bird,seconds);
      else {
        bird.loop.position.copy(bird.land);
        groundMotion(bird,this.time,bird.loop.position,bird.action);
      }
    } else if (bird.state==='excursion') {
      const t=Math.min(transition/bird.excursion.duration,1);
      if (bird.drying) cormorantSwim(bird,t,bird.loop.position,bird.action);
      else {
        excursionPosition(bird,t,bird.loop.position);
        bird.action.submerged=bird.spec.excursion==='plunge' && bird.loop.position.y<-.075;
      }
      landing=Math.max(0,1-t/.16,(t-.80)*5);
      if (t===1) {
        bird.state='perched';
        bird.since=this.time;
      }
    } else if (relocating) {
      const t=Math.min(transition/(bird.spec.train?1.8:.83),1);
      bird.loop.position.copy(bird.start).lerp(bird.land,ease(t));
      bird.loop.position.y+=Math.sin(t*Math.PI)*(bird.spec.train?.87:.38);
      landing=Math.max(0,1-t/.22,(t-.73)/.27);
      if (t===1) {
        bird.state='perched';
        bird.since=this.time;
      }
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
      this.cruise(bird,target);
      bird.action.tuck*=ease(t);
      intermediate.copy(bird.start).addScaledVector(lift,Math.sin(t*Math.PI)*2.35);
      bird.loop.position.copy(intermediate).lerp(target,ease(t));
      landing=(1-t)**3;
      if (t===1) {
        bird.state='flight';
        bird.since=this.time;
      }
    } else {
      this.cruise(bird,bird.loop.position);
    }

    tangent.subVectors(bird.loop.position,previous);
    let desiredYaw=bird.heading;
    let desiredPitch=0;
    if (tangent.lengthSq()>1e-8) {
      desiredYaw=Math.atan2(tangent.x,tangent.z);
      desiredPitch=-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z))*.49;
      desiredPitch=T.MathUtils.clamp(desiredPitch,-.42,.32);
    }
    if (incoming || relocating || resting) {
      const blend=resting?1:landing;
      desiredYaw+=Math.atan2(Math.sin(bird.action.yaw-desiredYaw),Math.cos(bird.action.yaw-desiredYaw))*blend;
      desiredPitch*=1-blend;
    }
    const angle=Math.atan2(Math.sin(desiredYaw-bird.heading),Math.cos(desiredYaw-bird.heading));
    const damping=1-Math.exp(-seconds*6);
    bird.heading+=angle*damping;
    bird.pitch=T.MathUtils.lerp(bird.pitch,desiredPitch,damping);
    bird.bank=T.MathUtils.lerp(bird.bank,resting?0:T.MathUtils.clamp(angle*.63,-.55,.55)*(1-landing),damping);
    const clingRoll=bird.perch.upsideDown?(bird.state==='perched'?Math.PI:landing*Math.PI):0;
    bird.loop.rotation.set(bird.pitch,bird.heading,bird.bank+clingRoll,'YXZ');

    const perched=bird.state==='perched';
    const restingInWater=bird.action.swimming;
    const drying=bird.drying && perched && this.behavior==='natural' && transition>1.15 && transition<4.9;
    const visible=!bird.action.submerged;
    const active=drying?bird.drying:perched||restingInWater?bird.sitting:bird.flying;
    bird.flying.root.visible=active===bird.flying && visible;
    bird.sitting.root.visible=active===bird.sitting && visible;
    if (bird.drying) bird.drying.root.visible=active===bird.drying && visible;
    // Ease between flapping and gliding, and open the wings again if a bound is cut short.
    bird.power=T.MathUtils.lerp(bird.power,Math.max(wingPower(bird,this.time),landing*.69),1-Math.exp(-seconds*7));
    bird.tuck=Math.max(bird.action.tuck,bird.tuck-seconds*8);
    bird.action.tuck=bird.tuck;
    // A reversed landing or takeoff restarts its progress, so limit how fast the pose can follow.
    bird.landing=perched?1:bird.landing+T.MathUtils.clamp(landing-bird.landing,-seconds*6,seconds*6);
    poseBird(active,this.time,bird.phase,bird.power,bird.landing,bird.action);
    bird.flying.root.position.y=bird.flying.heave*bird.flying.root.scale.x*(1-bird.landing);
    if (restingInWater) return 'swimming';
    return perched?'perched':'flying';
  }

  // Walk back to the perch before holding still or starting a new ground cycle.
  settle(bird,seconds) {
    bird.loop.position.lerp(bird.land,1-Math.exp(-seconds*5));
    const distance=bird.loop.position.distanceTo(bird.land);
    if (distance>.03) {
      bird.action.gait=bird.spec.ground;
      bird.action.step=this.time*13+bird.phase;
    }
    bird.settledAt=this.time;
    if (this.behavior==='natural' && distance<.01) bird.settling=false;
  }

  relocate(bird,destination) {
    bird.start.copy(bird.loop.position);
    bird.perch=destination;
    this.landPosition(bird);
    bird.state='relocating';
    bird.since=this.time;
  }

  update(dt) {
    this.time+=dt;
    const activity={perched:0,flying:0,swimming:0};
    for(const bird of this.birds) activity[this.move(bird,dt)]++;
    return activity;
  }
}
