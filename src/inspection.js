import { Box3, MathUtils, Vector3 } from 'three';
import { poseBird, wingbeatDuration } from './bird.js';

export function prepareInspection(bird, time=0) {
  // Include the whole wingbeat or idle display so the camera also fits moving parts.
  const bounds=new Box3();
  const duration=bird.flight?wingbeatDuration(bird.spec):12;
  for (let frame=0;frame<=48;frame++) {
    poseBird(bird,frame*duration/48);
    bounds.union(new Box3().setFromObject(bird.root));
  }
  const center=bounds.getCenter(new Vector3());
  const dimensions=bounds.getSize(new Vector3());
  const multiplier=1.25/Math.max(...dimensions);
  bird.root.scale.multiplyScalar(multiplier);
  bird.root.position.multiplyScalar(multiplier).sub(center.clone().multiplyScalar(multiplier));
  bounds.min.sub(center).multiplyScalar(multiplier);
  bounds.max.sub(center).multiplyScalar(multiplier);
  poseBird(bird,time);
  return bounds;
}

export function fitInspectionCamera(camera, bounds, target, reset=false) {
  const direction=reset?new Vector3(2.1,.33,1.01):camera.position.clone().sub(target);
  const previousDistance=direction.length();
  if (!previousDistance) direction.set(2.1,.33,1.01);
  direction.normalize();
  const radius=bounds.getSize(new Vector3()).length()/2;
  const vertical=MathUtils.degToRad(camera.getEffectiveFOV())/2;
  const horizontal=Math.atan(Math.tan(vertical)*camera.aspect);
  const distance=Math.max(.83,radius/Math.sin(Math.min(vertical,horizontal))*1.02);
  bounds.getCenter(target);
  camera.position.copy(target).addScaledVector(direction,reset?distance:Math.max(distance,previousDistance));
  camera.lookAt(target);
  return distance;
}
