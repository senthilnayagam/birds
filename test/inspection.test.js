import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { makeBird, poseBird, wingbeatDuration } from '../src/bird.js';
import { prepareInspection, fitInspectionCamera } from '../src/inspection.js';
import { species } from '../src/species.js';

function assertVisible(bird,camera) {
  camera.updateMatrixWorld();
  bird.root.updateMatrixWorld(true);
  const vertex=new Vector3();
  bird.root.traverse(mesh=>{
    if (!mesh.isMesh) return;
    const positions=mesh.geometry.attributes.position;
    for (let i=0;i<positions.count;i++) {
      vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).project(camera);
      assert.ok(Math.abs(vertex.x)<1 && Math.abs(vertex.y)<1 && Math.abs(vertex.z)<1,
        bird.spec.id+' '+mesh.name+' stays inside the camera frustum');
    }
  });
}

test('all species and poses fit desktop, narrow desktop and mobile inspection views throughout animation',()=>{
  const camera=new PerspectiveCamera(43,1,.06,205);
  const target=new Vector3();
  for (const spec of Object.values(species)) for (const flight of [false,true]) {
    const bird=makeBird(spec,{flight});
    const bounds=prepareInspection(bird);
    for (const aspect of [1098/1000,480/1000,390/565]) {
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      fitInspectionCamera(camera,bounds,target,true);
      for (const fraction of [0,.125,.25,.375,.5,.75]) {
        poseBird(bird,fraction*(flight?wingbeatDuration(spec):12));
        assertVisible(bird,camera);
      }
    }
  }
});

test('inspection refits after resize while preserving orbit direction and zooming out',()=>{
  const bird=makeBird(species['common-kingfisher']);
  const bounds=prepareInspection(bird);
  const camera=new PerspectiveCamera(43,1098/1000,.06,205);
  const target=new Vector3();
  fitInspectionCamera(camera,bounds,target,true);
  camera.position.copy(target).add(new Vector3(-1,.4,-2));
  const direction=camera.position.clone().sub(target).normalize();
  camera.aspect=480/1000;
  camera.updateProjectionMatrix();
  fitInspectionCamera(camera,bounds,target);
  assert.ok(camera.position.clone().sub(target).normalize().distanceTo(direction)<1e-9);
  assertVisible(bird,camera);
  const distance=camera.position.distanceTo(target);
  camera.aspect=2;
  camera.updateProjectionMatrix();
  fitInspectionCamera(camera,bounds,target);
  assert.ok(Math.abs(camera.position.distanceTo(target)-distance)<1e-9,'preserves a wider zoom');
});
