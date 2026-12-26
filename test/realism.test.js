import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { makeBird, poseBird, wingbeatDuration } from '../src/bird.js';
import { createBill } from '../src/bill.js';
import { exportBird } from '../src/export-bird.js';
import { Flock } from '../src/flock.js';
import { continents, filterSpecies, species, worldwideFlock } from '../src/species.js';
import { makeWorld } from '../src/world.js';

const scenery=new T.Scene();
const {perches}=makeWorld(scenery);
const catalog=Object.values(species);

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer();
    this.onloadend();
  }
};

function advance(flock,seconds,observe=()=>{}) {
  for (let i=0;i<seconds*30;i++) {
    flock.update(1/30);
    observe(flock.birds);
  }
  return flock.update(0);
}

function simulate(id,count=1) {
  const flock=new Flock(perches);
  flock.rebuild([species[id]],count);
  return flock;
}

test('all catalog species have finite geometry and seamless export poses',async()=>{
  assert.equal(catalog.length,61);
  for (const spec of catalog) for (const flight of [false,true]) {
    const bird=makeBird(spec,{flight});
    const bounds=new T.Box3().setFromObject(bird.root);
    assert.ok(!bounds.isEmpty() && [...bounds.min,...bounds.max].every(Number.isFinite),spec.id);
    poseBird(bird,0);
    const parts=[bird.head,bird.tail,bird.neck,bird.train,...bird.wings].filter(Boolean);
    const initial=parts.map(p=>p.quaternion.clone());
    poseBird(bird,flight?wingbeatDuration(spec):12);
    parts.forEach((part,index)=>assert.ok(part.quaternion.angleTo(initial[index])<1e-6,spec.id));

    const glb=Buffer.from(await exportBird(spec,flight));
    assert.equal(glb.toString('ascii',0,4),'glTF');
    assert.equal(glb.readUInt32LE(8),glb.length);
    const json=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    const tracks=json.animations[0].channels.map(c=>[json.nodes[c.target.node].name,c.target.path]);
    assert.ok(json.nodes.some(node=>node.extras?.scientificName===spec.scientific && node.extras?.continent===spec.continent));
    const head=json.nodes.find(node=>node.name==='Head');
    assert.ok(head.children.some(index=>json.nodes[index].name==='Bill'),spec.id);
    assert.ok(tracks.some(([name,path])=>name==='Head' && path==='rotation'));
    if (flight) {
      const shin=json.nodes.find(node=>node.name==='LeftShin');
      assert.ok(shin.rotation && Math.abs(shin.rotation[0])>.1,spec.id);
    }
    if (flight) for (const joint of ['LeftWing','RightWing','LeftHand','RightHand']) {
      assert.ok(tracks.some(([name,path])=>name===joint && path==='rotation'),spec.id+' '+joint);
    }
    if (flight && bird.neck) assert.ok(tracks.some(([name])=>name==='Neck'));
    if (!flight && bird.train) assert.ok(tracks.some(([name,path])=>name==='Train' && path==='scale'));
  }
});

test('lighter habitat models have finite geometry',()=>{
  for (const spec of catalog) for (const flight of [false,true]) {
    makeBird(spec,{flight,detailed:false}).root.traverse(({geometry,name})=>{
      if (!geometry) return;
      for (const attribute of ['position','normal','color']) {
        assert.ok(geometry.attributes[attribute].array.every(Number.isFinite),spec.id+' '+name+' '+attribute);
      }
    });
  }
});

test('diagnostic bill shapes have the intended proportions and contact points',()=>{
  const material=new T.MeshBasicMaterial({side:T.DoubleSide});
  function profile(id) {
    return new T.Mesh(createBill(species[id],1),material);
  }
  function section(mesh,z) {
    const ray=new T.Raycaster(new T.Vector3(0,2,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(mesh).map(hit=>hit.point.y);
  }
  const openbill=profile('asian-openbill');
  const gap=new T.Raycaster(new T.Vector3(2,-.14,1.87),new T.Vector3(-1,0,0));
  assert.equal(gap.intersectObject(openbill).length,0);
  assert.ok(section(openbill,1.87).length>=4);
  assert.ok(section(openbill,3.21).length>=2);

  const flamingo=profile('greater-flamingo');
  const middle=section(flamingo,1.49);
  const bend=section(flamingo,2.05);
  assert.ok(Math.max(...middle)-Math.min(...middle)>.70);
  assert.ok(Math.max(...middle)-Math.max(...bend)>.70);

  const sparrow=section(profile('house-sparrow'),1.12);
  const wagtail=section(profile('white-wagtail'),1.12);
  assert.ok(Math.max(...sparrow)-Math.min(...sparrow)>2*(Math.max(...wagtail)-Math.min(...wagtail)));

  const redThroat=section(profile('white-throated-kingfisher'),1.65);
  const common=section(profile('common-kingfisher'),1.65);
  assert.ok(Math.max(...redThroat)-Math.min(...redThroat)>Math.max(...common)-Math.min(...common));
  material.dispose();
});

test('the catalog filters by continent, habitat, and name, and the worldwide flock spans every continent',()=>{
  assert.deepEqual(continents,['Asia','Africa','Europe','North America','South America','Oceania','Antarctica']);
  assert.equal(filterSpecies({continent:'Asia'}).length,37);
  for (const continent of continents.slice(1)) assert.equal(filterSpecies({continent}).length,4);
  assert.deepEqual(filterSpecies({continent:'Oceania',search:'  DACelo '}).map(bird=>bird.id),['laughing-kookaburra']);
  assert.equal(filterSpecies({continent:'Antarctica',habitat:'Woodland'}).length,0);
  assert.equal(filterSpecies({continent:'Antarctica',habitat:'Water'}).length,4);
  const roster=worldwideFlock();
  assert.equal(new Set(roster).size,catalog.length);
  assert.deepEqual(roster.slice(0,7).map(bird=>bird.continent),continents);
  const selectedRoster=worldwideFlock(species['cape-petrel']);
  assert.equal(selectedRoster[0].id,'cape-petrel');
  assert.equal(new Set(selectedRoster.slice(0,7).map(bird=>bird.continent)).size,7);
});

test('every species flies at its configured cruise speed across mixed flocks',()=>{
  const speeds=[];
  for (let start=0;start<catalog.length;start+=48) {
    const flock=new Flock(perches);
    flock.behavior='flight';
    const group=worldwideFlock().slice(start,start+48);
    flock.rebuild(group,group.length);
    const previous=flock.birds.map(bird=>bird.loop.position.clone());
    const distances=flock.birds.map(()=>0);
    advance(flock,8,birds=>birds.forEach((bird,i)=>{
      distances[i]+=bird.loop.position.distanceTo(previous[i]);
      previous[i].copy(bird.loop.position);
    }));
    flock.birds.forEach((bird,i)=>{
      const measured=distances[i]/8;
      assert.ok(Math.abs(measured-bird.spec.cruiseSpeed)<.18,bird.spec.id+' measured '+measured);
      speeds.push(measured);
    });
  }
  assert.ok(Math.max(...speeds)>2.8*Math.min(...speeds));
});

test('legs fold or trail in cruise and reach the perch at touchdown',()=>{
  for (const spec of catalog) {
    const bird=makeBird(spec);
    const sitting=makeBird(spec,{flight:false});
    bird.root.updateMatrixWorld(true);
    sitting.root.updateMatrixWorld(true);
    const body=new T.Box3().setFromObject(bird.root.getObjectByName('Body'),true);
    const cruise=new T.Box3().setFromObject(bird.legs,true);
    const standing=new T.Box3().setFromObject(sitting.legs,true);
    assert.ok(cruise.min.y>standing.min.y,spec.id);
    if (bird.trailingLegs) {
      for (const {foot} of bird.limbs) {
        const toe=foot.getWorldPosition(new T.Vector3());
        const hip=bird.legs.getWorldPosition(new T.Vector3());
        assert.ok(hip.z-toe.z>bird.root.scale.x*.19,spec.id);
        assert.ok(Math.abs(toe.y-hip.y)<bird.root.scale.x*.04,spec.id);
      }
    } else {
      assert.ok(cruise.min.y>body.min.y,spec.id);
      assert.ok(cruise.min.z>body.min.z && cruise.max.z<body.max.z,spec.id);
    }
    poseBird(bird,0,0,1,1);
    bird.root.updateMatrixWorld(true);
    const touchdown=new T.Box3().setFromObject(bird.legs,true);
    assert.ok(touchdown.min.distanceTo(standing.min)<1e-8,spec.id);
  }

  const flock=simulate('rock-pigeon');
  flock.behavior='perch';
  advance(flock,6);
  flock.behavior='flight';
  const takeoff=[];
  advance(flock,5,([bird])=>{
    if (bird.state==='takeoff') takeoff.push(bird.flying.legs.rotation.x);
  });
  assert.ok(takeoff[0]<.01 && takeoff.at(-1)>1);
  flock.behavior='perch';
  const landing=[];
  advance(flock,5,([bird])=>{
    if (bird.state==='landing') landing.push(bird.flying.legs.rotation.x);
  });
  assert.ok(landing[0]>1 && landing.at(-1)<.01);
});

test('full flocks have unique perches and respond to takeoff and land commands',()=>{
  for (const group of [worldwideFlock(),...catalog.map(spec=>[spec])]) {
    const flock=new Flock(perches);
    flock.rebuild(group,48);
    assert.equal(new Set(flock.birds.map(b=>b.perch)).size,48,group[0].id);
    if (group.length===1 && ['asian-palm-swift','common-kingfisher','greater-flamingo','little-cormorant'].includes(group[0].id)) {
      assert.ok(flock.birds.every(b=>b.perch.type===group[0].preferred[0]),group[0].id);
    }
    for (const [behavior,perched] of [['perch',48],['flight',0],['perch',48]]) {
      flock.behavior=behavior;
      const result=advance(flock,6);
      assert.deepEqual(result,{perched,flying:48-perched,swimming:0},group[0].id);
      assert.ok(flock.birds.every(b=>[...b.loop.position,...b.loop.quaternion].every(Number.isFinite)));
    }
  }
});

test('species use ground gaits, shrub hops, and branch roosts',()=>{
  const myna=simulate('common-myna');
  let walked=false;
  advance(myna,12,([bird])=>{walked ||= bird.action.gait==='walk';});
  assert.ok(walked);

  const bulbul=simulate('red-whiskered-bulbul');
  const [bird]=bulbul.birds;
  assert.ok(bird.alternate && bird.perch.type==='low');
  const branch=bird.perch;
  const visited=new Set();
  advance(bulbul,14,([active])=>{if(active.state==='perched') visited.add(active.perch);});
  assert.ok([...visited].some(perch=>perch!==branch));

  const flock=simulate('indian-peafowl');
  const [peacock]=flock.birds;
  let displayed=false;
  advance(flock,8,([bird])=>{displayed ||= bird.sitting.train.scale.x>.65;});
  assert.equal(peacock.home.type,'ground');
  assert.ok(displayed);
  flock.dusk=true;
  advance(flock,10);
  assert.equal(peacock.perch.type,'tree');
  assert.equal(peacock.state,'perched');
  flock.dusk=false;
  advance(flock,7);
  assert.equal(peacock.perch,peacock.home);
});

test('palm swifts cling, kingfishers plunge, and cormorants swim and dry',()=>{
  const swift=simulate('asian-palm-swift');
  swift.behavior='perch';
  advance(swift,8);
  const [clinging]=swift.birds;
  assert.ok(clinging.perch.upsideDown && clinging.land.y<clinging.perch.position.y);
  assert.ok(Math.abs(clinging.loop.rotation.z)>3);

  const kingfisher=simulate('common-kingfisher');
  let plunged=false;
  advance(kingfisher,20,([bird])=>{plunged ||= bird.action.submerged && !bird.flying.root.visible;});
  assert.ok(plunged);
  const cormorant=simulate('little-cormorant');
  const observed=new Set();
  advance(cormorant,26,([bird])=>{
    if (bird.action.swimming) observed.add('swim');
    if (bird.action.submerged) observed.add('dive');
    if (bird.drying.root.visible) observed.add('dry');
  });
  assert.deepEqual(observed,new Set(['dry','swim','dive']));

  const flamingo=simulate('greater-flamingo');
  let filtered=false;
  advance(flamingo,20,([bird])=>{filtered ||= bird.action.neck>1.75;});
  assert.ok(filtered);
  const [model]=flamingo.birds;
  assert.ok(model.flying.head.position.z>model.sitting.head.position.z+.35);
});

test('land and takeoff commands interrupt excursions and relocations without teleporting',()=>{
  for (const id of ['little-cormorant','common-kingfisher','ruby-throated-hummingbird','red-whiskered-bulbul']) {
    for (const behavior of ['flight','perch']) for (const progress of [.05,.5,.95]) {
      const flock=simulate(id);
      const bird=flock.birds[0];
      let steps=0;
      while (!['excursion','relocating'].includes(bird.state) && steps++<900) flock.update(1/30);
      assert.ok(steps<900,id+' starts an excursion');
      const duration=bird.state==='excursion'?bird.excursion.duration:.83;
      advance(flock,duration*progress);
      const previous=bird.loop.position.clone();
      flock.behavior=behavior;
      flock.update(0);
      assert.equal(bird.state,behavior==='flight'?'takeoff':'landing',id);
      assert.ok(bird.loop.position.distanceTo(previous)<1e-9,id+' preserves position');
      const result=advance(flock,3);
      assert.deepEqual(result,{perched:behavior==='perch'?1:0,flying:behavior==='flight'?1:0,swimming:0},id);
      assert.ok([...bird.loop.position,...bird.loop.quaternion].every(Number.isFinite));
    }
  }
});

test('flock commands can reverse an unfinished landing or takeoff',()=>{
  for (const [first,second,transition] of [['flight','perch','landing'],['perch','flight','takeoff']]) {
    const flock=simulate('rock-pigeon');
    flock.behavior=second;
    advance(flock,6);
    const [bird]=flock.birds;
    flock.behavior=first;
    const initialTransition=first==='flight'?'takeoff':'landing';
    let steps=0;
    while (bird.state!==initialTransition && steps++<180) flock.update(1/30);
    assert.equal(bird.state,initialTransition);
    advance(flock,.5);
    flock.behavior=second;
    const previous=bird.loop.position.clone();
    flock.update(0);
    assert.equal(bird.state,transition);
    assert.ok(bird.loop.position.distanceTo(previous)<1e-9);
    advance(flock,3);
    assert.equal(bird.state,second==='flight'?'flight':'perched');
  }
});

test('ground and wading birds never jump at touchdown or when natural motion stops and resumes',()=>{
  for (const spec of catalog.filter(bird=>bird.ground)) {
    const flock=simulate(spec.id,48);
    const previous=flock.birds.map(bird=>({position:bird.loop.position.clone(),state:bird.state}));
    const run=(behavior,seconds)=>{
      flock.behavior=behavior;
      for (let i=0;i<seconds*60;i++) {
        flock.update(1/60);
        flock.birds.forEach((bird,index)=>{
          const before=previous[index];
          const {x,z}=bird.loop.position;
          const moved=Math.hypot(x-before.position.x,z-before.position.z);
          if (before.state==='perched') assert.ok(moved<.05,spec.id+' '+behavior+' '+bird.state+' moved '+moved);
          before.position.copy(bird.loop.position);
          before.state=bird.state;
        });
      }
    };
    run('natural',40);
    // Short holds interrupt the walk at different points, including before it has settled.
    for (const hold of [.1,.4,2,.2,1]) {
      run('perch',hold);
      run('natural',1.7);
    }
    run('perch',6);
    flock.birds.forEach(bird=>assert.ok(bird.loop.position.distanceTo(bird.land)<1e-3,spec.id+' settles on its perch'));
  }
});

test('every model has finite geometry and ground birds keep their tails above the ground',()=>{
  for (const spec of Object.values(species)) {
    for (const flight of [true,false]) {
      makeBird(spec,{flight}).root.traverse(object=>{
        if (object.isMesh) assert.ok(object.geometry.attributes.position.array.every(Number.isFinite),`${spec.id} ${object.name}`);
      });
    }
    if (!spec.ground) continue;
    const bird=makeBird(spec,{flight:false});
    for (let time=0;time<12;time+=.25) {
      poseBird(bird,time);
      bird.root.updateMatrixWorld(true);
      const lowest=new T.Box3().setFromObject(bird.tail,true).min.y+bird.root.userData.groundClearance;
      assert.ok(lowest>0,`${spec.id} tail is ${lowest} m from the ground`);
    }
  }
});

test('wrists fold on the upstroke and stay open on the downstroke',()=>{
  const reach=bird=>{
    bird.root.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(bird.hands[1],true);
    const shoulder=bird.wings[1].getWorldPosition(new T.Vector3());
    return new T.Vector2(box.max.x-shoulder.x,Math.max(Math.abs(box.max.y-shoulder.y),Math.abs(box.min.y-shoulder.y))).length();
  };
  for (const spec of catalog) {
    const bird=makeBird(spec);
    // Puffins, swifts and hummingbirds beat nearly stiff wings.
    if (bird.beat.flex<.3) continue;
    const beat=wingbeatDuration(spec);
    poseBird(bird,0);
    const upstroke=reach(bird);
    poseBird(bird,beat/2);
    assert.ok(upstroke<reach(bird)*.98,spec.id);
  }
});

test('wings and body move without snapping through glides, bounds and interrupted landings',()=>{
  const step=1/240;
  for (const id of ['black-kite','andean-condor','shikra','barn-swallow','house-sparrow','rock-pigeon','little-egret','green-bee-eater']) {
    const flock=simulate(id,4);
    const limit=wingbeatDuration(species[id]);
    const poses=new Map();
    for (let i=0;i<240*24;i++) {
      if (i>240*12 && i%200===0) flock.behavior=flock.behavior==='perch'?'flight':'perch';
      flock.update(step);
      for (const bird of flock.birds) {
        const {root,torso,wings,hands}=bird.flying;
        const joints=[torso,wings[1],hands[1]];
        const last=poses.get(bird);
        if (last && root.visible) joints.forEach((joint,n)=>{
          const speed=joint.quaternion.angleTo(last[n])/step;
          assert.ok(speed<12/limit+20,`${id} ${joint.name} turns at ${speed} rad/s while ${bird.state}`);
        });
        if (root.visible) poses.set(bird,joints.map(joint=>joint.quaternion.clone()));
        else poses.delete(bird);
      }
    }
  }
});

test('every solid perch has scenery directly under the feet',()=>{
  const reach=.06;
  const meshes=[];
  scenery.updateMatrixWorld(true);
  scenery.traverse(object=>{if (object.isMesh && object.castShadow || object.receiveShadow && !object.isInstancedMesh) meshes.push(object);});
  const ray=new T.Raycaster();
  // Index triangles by column so 400 rays stay quick.
  const cells=new Map();
  const corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  for (const mesh of meshes) {
    const {position}=mesh.geometry.attributes,index=mesh.geometry.index;
    const total=index?index.count:position.count;
    for (let i=0;i<total;i+=3) {
      corners.forEach((corner,n)=>corner.fromBufferAttribute(position,index?index.getX(i+n):i+n));
      const [ax,bx]=[Math.min(...corners.map(c=>c.x)),Math.max(...corners.map(c=>c.x))].map(Math.floor);
      const [az,bz]=[Math.min(...corners.map(c=>c.z)),Math.max(...corners.map(c=>c.z))].map(Math.floor);
      if (bx-ax>4 || bz-az>4) continue;
      const triangle=corners.map(c=>c.clone());
      for (let x=ax;x<=bx;x++) for (let z=az;z<=bz;z++) {
        const key=x+','+z;
        if (!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(triangle);
      }
    }
  }
  const hit=new T.Vector3();
  for (const {type,position:p} of perches) {
    if (['palm','flower','low','shore'].includes(type)) continue;
    ray.set(p.clone().add(new T.Vector3(.004,reach,.003)),new T.Vector3(0,-1,0));
    const found=(cells.get(Math.floor(p.x)+','+Math.floor(p.z))??[]).some(triangle=>
      ray.ray.intersectTriangle(...triangle,false,hit) && Math.abs(hit.y-p.y)<=reach);
    assert.ok(found,`${type} perch at ${p.toArray().map(n=>n.toFixed(2))} has nothing under it`);
  }
});
