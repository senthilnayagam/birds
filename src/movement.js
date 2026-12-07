import { MathUtils, Vector3 } from 'three';

const tau=Math.PI*2;
const offset=new Vector3();

export function groundMotion(bird, time, position, action) {
  const gait=bird.spec.ground;
  if (bird.perch.type!=='ground' || !gait) return false;

  const age=(time+bird.delay*.43)%6;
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

export function flightEnvelope(spec) {
  if (spec.flightStyle==='water-dart') return {speed:.88,range:.83,height:.52,spread:.17,wave:.25,x:-8,z:-12};
  if (spec.flightStyle==='swift') return {speed:.83,range:.98,height:5.6,spread:.66,wave:1.10};
  if (spec.flightStyle==='swallow') return {speed:.91,range:1.08,height:.60,spread:.21,wave:.35,x:-5,z:-8};
  if (spec.flightStyle==='thermal') return {speed:.31,range:1.29,height:9.2,spread:.65,wave:1.55};
  if (spec.flightStyle==='water-soar') return {speed:.34,range:.88,height:5.25,spread:.70,wave:1.18,x:-6,z:-7};
  if (spec.flightStyle==='hawk') return {speed:.63,range:.68,height:3.45,spread:.40,wave:.75};
  if (spec.flightStyle==='direct') return {speed:.64,range:.92,height:4.9,spread:.56,wave:.24};
  if (spec.flightStyle==='roost') return {speed:.66,range:.55,height:2.25,spread:.45,wave:.60};
  if (spec.flightStyle==='cover') return {speed:.78,range:.46,height:1.65,spread:.32,wave:.52};
  if (spec.form==='raptor') return {speed:.29,range:1.29,height:9.2,spread:1,wave:.64};
  return {speed:.43,range:1,height:4.9,spread:1,wave:.64};
}

export function flightPosition(bird, t, out) {
  const {speed,range,height,spread,wave,x=0,z=-1.5}=bird.envelope;
  const angle=t*speed+(bird.spec.form==='raptor'?.95:0);
  const direction=angle+.35;
  const direct=bird.spec.flightStyle==='direct';
  const dart=bird.spec.flightStyle==='swallow' || bird.spec.flightStyle==='swift';
  const turn=dart?Math.sin(t*2.9+bird.phase)*.9:0;
  const cohesion=bird.spec.formation??1;
  const side=bird.side*spread*cohesion;
  const back=bird.back*spread*cohesion;
  return out.set(
    x+Math.cos(angle)*10*range+turn+Math.cos(direction)*side-Math.sin(direction)*back+Math.sin(t*1.4+bird.phase)*.49*spread,
    height+bird.altitude*spread+Math.sin(angle*2)*wave+Math.sin(t*1.67+bird.phase)*.33*spread,
    Math.sin(angle)*(direct?4.4:7.4)*range+z+Math.sin(direction)*side+Math.cos(direction)*back+Math.sin(t*.83+bird.phase)*.58*spread
  );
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
  flower:{duration:1.7,reach:.22,height:.13,width:.22,pause:2.1},
  cover:{duration:1.85,reach:1.3,height:.38,width:.54,pause:11},
  pounce:{duration:2.4,reach:1.32,height:-.72,width:.58,pause:5},
  hawk:{duration:2.25,reach:2.25,height:-.72,width:1.15,pause:7},
  kingfisher:{duration:2.1,reach:1.32,height:-.48,width:.35,pause:6},
  plunge:{duration:2.35,reach:1.83,height:-.66,width:.36,pause:6},
  bee:{duration:1.65,reach:1.28,height:.74,width:.51,pause:3.8}
};

export function excursionFor(spec) {
  return excursions[spec.excursion];
}

export function excursionPosition(bird,t,out) {
  const {reach,height,width}=bird.excursion;
  const outbound=Math.sin(Math.PI*t)**2;
  const sideways=Math.sin(t*tau)*Math.sin(Math.PI*t)*width;
  const yaw=bird.perch.yaw;
  const plunge=bird.spec.excursion==='plunge';
  const drop=plunge?Math.max(0,1-Math.abs(t-.48)/.23)**1.4:outbound;
  const y=plunge?MathUtils.lerp(bird.land.y,-.22,drop):height<0?Math.max(.13,bird.land.y+height*outbound):bird.land.y+height*outbound;
  return out.set(bird.land.x+Math.sin(yaw)*reach*outbound+Math.cos(yaw)*sideways,
    y,bird.land.z+Math.cos(yaw)*reach*outbound-Math.sin(yaw)*sideways);
}

export function wingPower(bird,time) {
  const phase=time+bird.phase;
  if (bird.spec.flightStyle==='hawk') return phase%1.35<.76?.93:.065;
  if (bird.spec.form==='raptor') return Math.sin(phase*1.8)>.77?.61:.07;
  if (bird.spec.flightStyle==='swift' || bird.spec.flightStyle==='swallow') return Math.sin(phase*2.1)>.40?.86:.22;
  return .81+Math.sin(phase*2.5)*.17;
}
