import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { makeBird, poseBird, wingbeatDuration } from './bird.js';

export function exportBird(spec, flight) {
  const bird=makeBird(spec,{flight});
  const duration=flight?wingbeatDuration(spec):12;
  const steps=flight?24:120;
  const samples=Array.from({length:steps+1},(_,i)=>i*duration/steps);
  const parts=flight?[...bird.wings,...bird.hands,bird.torso,bird.head,bird.tail,bird.legs]:[bird.head,bird.tail];
  if (flight && bird.neck) parts.push(bird.neck);
  if (bird.train) parts.push(bird.train);
  const rotations=parts.map(()=>[]);
  const trainScale=[];
  const power=flight?.85:1;

  for (const time of samples) {
    poseBird(bird,time,0,power);
    if (bird.train && !flight) trainScale.push(...bird.train.scale.toArray());
    parts.forEach((part,i)=>rotations[i].push(...part.quaternion.toArray()));
  }
  const tracks=parts.map((part,i)=>new T.QuaternionKeyframeTrack(part.name+'.quaternion',samples,rotations[i]));
  if (trainScale.length) tracks.push(new T.VectorKeyframeTrack(bird.train.name+'.scale',samples,trainScale));
  poseBird(bird,0,0,power);
  const clip=new T.AnimationClip(flight?'Wingbeat':'Perched idle',duration,tracks);
  const stage=new T.Scene();
  stage.add(bird.root);
  return new GLTFExporter().parseAsync(stage,{binary:true,animations:[clip]});
}
