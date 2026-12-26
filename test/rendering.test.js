import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quality } from '../src/quality.js';
import { makeBird } from '../src/bird.js';
import { species } from '../src/species.js';

test('adaptive quality responds to sustained load, ignores stalls and respects manual settings',()=>{
  const q=new Quality(false);
  const run=(fps,n)=>{for(let i=0;i<n;i++) q.sample(1/fps);};
  assert.equal(q.ratio(2),1.65);
  run(1,3);
  assert.equal(q.scale,1);
  run(30,180);
  assert.equal(q.scale,.65);
  run(60,185);
  assert.equal(q.scale,.65);
  run(60,210);
  assert.ok(q.scale>.65);
  q.mode='high';
  run(20,180);
  assert.equal(q.ratio(3),2);
  assert.equal(new Quality(true).ratio(3),1);
});

test('detailed perching feet wrap the branch without changing the flat-footed model',()=>{
  const spec=species['rose-ringed-parakeet'];
  const portrait=makeBird(spec,{flight:false});
  const {foot,grip}=portrait.limbs[0];
  assert.ok(grip.attributes.position.array.every(Number.isFinite));
  grip.computeBoundingBox();
  assert.ok(grip.boundingBox.min.y<-.04);
  assert.ok(grip.boundingBox.min.z<-.04 && grip.boundingBox.max.z>.04);
  foot.geometry=grip;
  assert.notEqual(makeBird(spec,{flight:false}).limbs[0].foot.geometry,grip);
  assert.equal(makeBird(spec,{flight:false,detailed:false}).limbs[0].grip,null);
});
