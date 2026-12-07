import { MathUtils, Vector3 } from 'three';

const tau=Math.PI*2;
const offset=new Vector3();

export function groundMotion(bird, time, position, action) {
  const gait=bird.spec.ground;
  if (bird.perch.type!=='ground' || !gait) return false;

  const age=(time+bird.delay*.43)%6;
  const moving=age<3.8;
  const outward=age<1.9;
  const stride=age%1.9/1.9;
  const travel=outward?stride:1-stride;
  const distance=moving?MathUtils.smoothstep(travel,0,1)*.32:0;
  const step=time*(gait==='hop'?13:17)+bird.phase;
  const height=moving?(gait==='hop'?Math.max(0,Math.sin(step))*.10:Math.abs(Math.sin(step))*.022):0;
  const yaw=bird.perch.yaw;
  offset.set(Math.sin(yaw)*distance,height,Math.cos(yaw)*distance);
  position.add(offset);
  action.gait=moving?gait:null;
  action.step=step;
  action.feed=0;
  action.yaw=moving && !outward?yaw+Math.PI:yaw;
  return true;
}

export function flightEnvelope(spec) {
  if (spec.flightStyle==='cover') return {speed:.78,range:.46,height:1.65,spread:.32,wave:.52};
  if (spec.form==='raptor') return {speed:.29,range:1.29,height:9.2,spread:1,wave:.64};
  return {speed:.43,range:1,height:4.9,spread:1,wave:.64};
}

export function flightPosition(bird, t, out) {
  const {speed,range,height,spread,wave}=bird.envelope;
  const angle=t*speed+(bird.spec.form==='raptor'?.95:0);
  const direction=angle+.35;
  const cohesion=bird.spec.formation??1;
  const side=bird.side*spread*cohesion;
  const back=bird.back*spread*cohesion;
  return out.set(
    Math.cos(angle)*10*range+Math.cos(direction)*side-Math.sin(direction)*back+Math.sin(t*1.4+bird.phase)*.49*spread,
    height+bird.altitude*spread+Math.sin(angle*2)*wave+Math.sin(t*1.67+bird.phase)*.33*spread,
    Math.sin(angle)*7.4*range-1.5+Math.sin(direction)*side+Math.cos(direction)*back+Math.sin(t*.83+bird.phase)*.58*spread
  );
}

export function naturalPerching(bird,time) {
  const cycle=bird.spec.flightStyle==='cover'?13:27;
  return ((time+bird.initialOffset/tau*cycle)%cycle)/cycle>=bird.spec.air;
}
