import { Curve, MathUtils, Vector3 } from 'three';

const tau=Math.PI*2;
const offset=new Vector3();

// Each cycle starts at the perch, so count from touchdown or the last return to it.
function groundTime(bird,time,stagger) {
  return time-Math.max(bird.since,bird.settledAt)-bird.delay*stagger;
}

export function groundMotion(bird, time, position, action) {
  const gait=bird.spec.ground;
  if (!gait || !['ground','wade'].includes(bird.perch.type)) return;
  if (bird.perch.type==='wade') return wadingMotion(bird,time,position,action);

  const elapsed=groundTime(bird,time,.43);
  if (elapsed<0) return;
  const age=elapsed%6;
  const progress=age%1.9/1.9;
  const sprint=gait==='dash';
  const moving=age<3.8 && (!sprint || progress<.44);
  const outward=age<1.9;
  const stride=sprint?Math.min(progress/.44,1):progress;
  const travel=outward?stride:1-stride;
  const distance=age<3.8?MathUtils.smoothstep(travel,0,1)*.32*(bird.spec.footStride??1)*(sprint?1.26:1):0;
  const step=time*(gait==='hop'?13:sprint?30:17)+bird.phase;
  const height=moving?(gait==='hop'?Math.max(0,Math.sin(step))*.10:Math.abs(Math.sin(step))*.022):0;
  const yaw=bird.perch.yaw;
  offset.set(Math.sin(yaw)*distance,height,Math.cos(yaw)*distance);
  position.add(offset);
  action.gait=moving?gait:null;
  action.step=step;
  action.feed=moving?0:Math.max(0,Math.sin(time*4+bird.phase))**5*.42;
  action.display=gait==='walk' && !moving ? Math.sin((age-3.8)/2.2*Math.PI)**2 : 0;
  action.yaw=moving && !outward?yaw+Math.PI:yaw;
  return true;
}

function wadingMotion(bird,time,position,action) {
  const gait=bird.spec.ground;
  const profile={
    stalk:{rate:1,length:.37,angle:.93,walk:.65},
    wait:{rate:.46,length:.13,angle:.72,walk:.29},
    probe:{rate:1.28,length:.30,angle:1.38,walk:.82},
    filter:{rate:.71,length:.31,angle:2.28,walk:.68}
  }[gait];
  if (!profile) return;
  const elapsed=groundTime(bird,time,.30);
  if (elapsed<0) return;
  const age=elapsed*profile.rate%6;
  const outward=age<3;
  const phase=(age%3)/3;
  const progress=Math.min(1,phase/profile.walk);
  const stride=MathUtils.smoothstep(outward?progress:1-progress,0,1);
  const yaw=bird.perch.yaw;
  position.x+=Math.sin(yaw)*stride*profile.length;
  position.z+=Math.cos(yaw)*stride*profile.length;
  action.gait=phase<profile.walk?'walk':null;
  action.step=time*profile.rate*9+bird.phase;
  action.yaw=outward?yaw:yaw+Math.PI;
  const dip=MathUtils.smoothstep(phase,profile.walk,Math.min(.92,profile.walk+.13));
  const recovery=1-MathUtils.smoothstep(phase,.90,1);
  action.neck=dip*recovery*profile.angle*(.88+Math.sin(time*5+bird.phase)*.11);
}

function flightEnvelope(spec) {
  if (spec.flightStyle==='ocean') return {range:.99,height:1.3,spread:.38,wave:.50,x:-7,z:-11};
  if (spec.flightStyle==='hover') return {range:.41,height:1.7,spread:.21,wave:.40};
  if (spec.flightStyle==='flamingo') return {range:1.13,height:3.50,spread:.45,wave:.29,x:-6,z:-8};
  if (spec.flightStyle==='water-dart') return {range:.83,height:.52,spread:.17,wave:.25,x:-8,z:-12};
  if (spec.flightStyle==='swift') return {range:.98,height:5.6,spread:.66,wave:1.10};
  if (spec.flightStyle==='swallow') return {range:1.08,height:.60,spread:.21,wave:.35,x:-5,z:-8};
  if (spec.flightStyle==='thermal') return {range:1.29,height:9.2,spread:.65,wave:1.55};
  if (spec.flightStyle==='water-soar') return {range:.88,height:5.25,spread:.70,wave:1.18,x:-6,z:-7};
  if (spec.flightStyle==='hawk') return {range:.68,height:3.45,spread:.40,wave:.75};
  if (spec.flightStyle==='direct') return {range:.92,height:4.9,spread:.56,wave:.24};
  if (spec.flightStyle==='roost') return {range:.55,height:2.25,spread:.45,wave:.60};
  if (spec.flightStyle==='cover') return {range:.46,height:1.65,spread:.32,wave:.52};
  if (spec.form==='raptor') return {range:1.29,height:9.2,spread:1,wave:.64};
  return {range:1,height:4.9,spread:1,wave:.64};
}

export class FlightPath extends Curve {
  constructor(bird) {
    super();
    const {range,height,spread,wave,x=0,z=-1.5}=flightEnvelope(bird.spec);
    const cohesion=bird.spec.formation??1;
    this.side=bird.side*spread*cohesion;
    this.back=bird.back*spread*cohesion;
    this.phase=bird.phase;
    this.offsetX=x;
    this.offsetZ=z;
    this.radiusX=10*range;
    this.radiusZ=(bird.spec.flightStyle==='direct'?4.4:7.4)*range;
    this.height=height+bird.altitude*spread;
    this.wave=wave;
    this.dart=bird.spec.flightStyle==='swallow'||bird.spec.flightStyle==='swift';
    this.start=['raptor','condor'].includes(bird.spec.form)?.15:0;
    this.speed=bird.spec.cruiseSpeed;
    this.length=this.getLength();
  }

  getPoint(fraction,out=new Vector3()) {
    const angle=fraction*tau;
    const direction=angle+.35;
    const turn=this.dart?Math.sin(angle*5+this.phase)*.64:0;
    return out.set(
      this.offsetX+Math.cos(angle)*this.radiusX+turn+Math.cos(direction)*this.side-Math.sin(direction)*this.back,
      this.height+Math.sin(angle*2)*this.wave+Math.sin(angle*3+this.phase)*.27,
      this.offsetZ+Math.sin(angle)*this.radiusZ+Math.sin(direction)*this.side+Math.cos(direction)*this.back
    );
  }

  atTime(time,out) {
    // Arc-length sampling gives each species its own pace on straight and curved sections.
    const lap=this.start+time*this.speed/this.length;
    return this.getPointAt(lap-Math.floor(lap),out);
  }
}

export function naturalPerching(bird,time) {
  if (bird.spec.excursion) return true;
  const cycle=bird.spec.flightStyle==='cover'?13:27;
  return ((time+bird.initialOffset/tau*cycle)%cycle)/cycle>=bird.spec.air;
}

const excursions={
  shrub:{duration:1.9,reach:.48,height:.46,width:.36,pause:3},
  canopy:{duration:2.9,reach:1.25,height:.56,width:.70,pause:8},
  sally:{duration:2.2,reach:1.75,height:.96,width:.84,pause:4},
  hover:{duration:2.1,reach:.69,height:.31,width:.13,pause:2.2},
  flower:{duration:1.7,reach:.22,height:.13,width:.22,pause:2.1},
  cover:{duration:1.85,reach:1.3,height:.38,width:.54,pause:11},
  pounce:{duration:2.4,reach:1.32,height:-.72,width:.58,pause:5},
  hawk:{duration:2.25,reach:2.25,height:-.72,width:1.15,pause:7},
  kingfisher:{duration:2.1,reach:1.32,height:-.48,width:.35,pause:6},
  plunge:{duration:2.35,reach:1.83,height:-.66,width:.36,pause:6},
  bee:{duration:1.65,reach:1.28,height:.74,width:.51,pause:3.8},
  swim:{duration:8.4,reach:2.45,height:0,width:.43,pause:8}
};

export function excursionFor(spec) {
  return excursions[spec.excursion];
}

export function excursionPosition(bird,t,out) {
  const {reach,height,width}=bird.excursion;
  const outbound=bird.spec.excursion==='hover'?MathUtils.smoothstep(t,0,.24)*MathUtils.smoothstep(1-t,0,.24):Math.sin(Math.PI*t)**2;
  const sideways=Math.sin(t*tau)*Math.sin(Math.PI*t)*width;
  const yaw=bird.perch.yaw;
  const plunge=bird.spec.excursion==='plunge';
  const drop=plunge?Math.max(0,1-Math.abs(t-.48)/.23)**1.4:outbound;
  const y=plunge?MathUtils.lerp(bird.land.y,-.22,drop):height<0?Math.max(.13,bird.land.y+height*outbound):bird.land.y+height*outbound;
  return out.set(bird.land.x+Math.sin(yaw)*reach*outbound+Math.cos(yaw)*sideways,
    y,bird.land.z+Math.cos(yaw)*reach*outbound-Math.sin(yaw)*sideways);
}

export function cormorantSwim(bird,t,out,action) {
  if (t<.22 || t>.78) {
    const progress=t<.22?t/.22:(1-t)/.22;
    const eased=MathUtils.smoothstep(progress,0,1);
    const distance=eased*1.03;
    out.copy(bird.land);
    out.x+=Math.sin(bird.perch.yaw)*distance;
    out.z+=Math.cos(bird.perch.yaw)*distance;
    out.y=MathUtils.lerp(bird.land.y,.026,eased)+Math.sin(eased*Math.PI)*.48;
    return;
  }
  const progress=(t-.22)/.56;
  const distance=1.03+Math.sin(progress*Math.PI)*1.75;
  const lateral=Math.sin(progress*tau)*.42;
  out.copy(bird.land);
  out.x+=Math.sin(bird.perch.yaw)*distance+Math.cos(bird.perch.yaw)*lateral;
  out.z+=Math.cos(bird.perch.yaw)*distance-Math.sin(bird.perch.yaw)*lateral;
  const dip=Math.max(0,Math.sin((progress-.19)*Math.PI/.62))**8;
  out.y=.026-dip*.66;
  action.swimming=true;
  action.submerged=out.y<-.13;
  action.neck=dip*.85;
}

// Small songbirds flap in bursts, then close their wings and drop a little.
const boundPeriod=1.05;
export function bounding(bird,time,action) {
  action.tuck=0;
  if (bird.spec.form!=='songbird') return 0;
  const cycle=(time+bird.phase)%boundPeriod/boundPeriod;
  action.tuck=MathUtils.smoothstep(cycle,.64,.76)*(1-MathUtils.smoothstep(cycle,.88,1));
  return Math.cos((cycle-.72)*tau)*.08;
}

export function wingPower(bird,time) {
  const phase=time+bird.phase;
  if (bird.spec.flightStyle==='hawk') return phase%1.35<.76?.93:.065;
  if (bird.spec.form==='condor') return Math.sin(phase*1.05)>.89?.38:.045;
  if (bird.spec.form==='raptor') return Math.sin(phase*1.8)>.77?.61:.07;
  if (bird.spec.flightStyle==='swift' || bird.spec.flightStyle==='swallow') return Math.sin(phase*2.1)>.40?.86:.22;
  return .81+Math.sin(phase*2.5)*.17;
}
