import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { perchBranch, stoneLedge } from './portrait.js';
import { species, habitats, continents, filterSpecies, worldwideFlock } from './species.js';
import { makeBird, poseBird } from './bird.js';
import { makeWorld } from './world.js';
import { Flock } from './flock.js';
import { BirdAudio } from './bird-audio.js';
import { prepareInspection, fitInspectionCamera } from './inspection.js';
import { recordCanvas, videoFormat, videoSize } from './video.js';
import { Quality } from './quality.js';
import './style.css';

const byId=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const requestedSpecies=params.get('species');
let selected=Object.hasOwn(species,requestedSpecies)?species[requestedSpecies]:species['rose-ringed-parakeet'];
let view=params.get('view')==='bird'?'bird':'habitat';
let filter='All';
const priorityAsia=['house-crow','rose-ringed-parakeet','common-myna','rock-pigeon','spotted-dove','black-drongo',
  'red-vented-bulbul','white-throated-kingfisher','little-egret','black-kite','house-sparrow','yellow-billed-babbler'];
const asiaRoster=[...new Set([...priorityAsia.map(id=>species[id]),...filterSpecies({continent:'Asia'})])];
const mobile=matchMedia('(max-width:735px), (pointer:coarse)').matches;
const quality={bird:new Quality(mobile),habitat:new Quality(mobile)};
byId('quality').value=quality.habitat.mode;
if(mobile) byId('reflection').checked=false;
const viewport=byId('viewport');
const scene=new T.Scene();
const inspectScene=new T.Scene();
inspectScene.background=new T.Color('#a9b6a4');
inspectScene.add(new T.HemisphereLight('#e8f1ff','#7b7062',1.48));
const key=new T.DirectionalLight('#fff0ce',2.8);
key.position.set(3,4,1.2);
const rim=new T.DirectionalLight('#ffedc9',2.15);
rim.position.set(-4,2,-3);
inspectScene.add(key,rim);
key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
key.shadow.normalBias=.004;
key.shadow.radius=5;
Object.assign(key.shadow.camera,{left:-1.1,right:1.1,top:1.1,bottom:-1.1,near:2,far:9});
const floor=stoneLedge();
inspectScene.add(floor);
const branch=perchBranch();
const studioColor=inspectScene.background;
let forest;
inspectScene.add(branch);
const world=makeWorld(scene);
const flock=new Flock(world.perches);
scene.add(flock.root);
let inspection;
let inspectionBounds;
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let last=0;
let previewTime=0;
// Small parts such as eyes and claws add little to a shadow.
const shadowParts=/Body|Head|Neck|Wing|Hand|Tail|Train/;
let renderer;
let controls;
let recording=null;
const camera=new T.PerspectiveCamera(43,1,.06,205);
camera.layers.enable(1);
const birdAudio=new BirdAudio(()=>({inspection:view==='bird'?selected:null,birds:flock.birds,camera}),()=>{
  soundStatus.textContent='Bird sounds were interrupted. Turn sound on to try again.';
  soundStatus.hidden=false;
  updateSoundButton();
});
const soundButton=byId('bird-sound');
const soundStatus=byId('sound-status');

function updateSoundButton() {
  soundButton.textContent=birdAudio.enabled?'Sound on':'Sound off';
  soundButton.setAttribute('aria-pressed',birdAudio.enabled);
}


function initRenderer() {
  try {
    renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  } catch {
    const error=byId('render-error');
    error.textContent='The 3D scene requires WebGL 2 in your browser.';
    error.hidden=false;
    return;
  }
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  inspectScene.environmentIntensity=.48;
  inspectScene.backgroundBlurriness=.155;
  inspectScene.backgroundIntensity=.83;
  inspectScene.backgroundRotation.y=1.3;
  inspectScene.environmentRotation.copy(inspectScene.backgroundRotation);
  scene.environmentIntensity=.22;
  new HDRLoader().load(import.meta.env.BASE_URL+'forest_slope_1k.hdr',texture=>{
    texture.mapping=T.EquirectangularReflectionMapping;
    forest=texture;
    applyEffects();
  },undefined,()=>{byId('hdr-status').textContent='Forest lighting unavailable. Using sky and sun.';});
  renderer.domElement.setAttribute('aria-label','3D viewport');
  viewport.append(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  controls.dampingFactor=.09;
  controls.maxPolarAngle=Math.PI*.49;
  new ResizeObserver(resizeView).observe(viewport);
  resizeView();
  renderer.setAnimationLoop(draw);
}

function applyEffects() {
  inspectScene.background=forest && byId('background').checked?forest:studioColor;
  inspectScene.environment=scene.environment=byId('ibl').checked?forest??null:null;
  key.castShadow=renderer.shadowMap.enabled=byId('shadows').checked;
  renderer.toneMapping=byId('filmic').checked?T.ACESFilmicToneMapping:T.LinearToneMapping;
  renderer.toneMappingExposure=Number(byId('exposure').value);
  world.effects({
    mist:byId('mist').checked,sway:byId('wind').checked,reflections:byId('reflection').checked,
    particles:byId('pollen').checked,ripples:byId('ripples').checked,shadows:key.castShadow
  });
}

function resizeView() {
  const {clientWidth:width,clientHeight:height}=viewport;
  // A recording keeps its own size, whatever happens to the window.
  if (!width || !height || recording) return;
  const ratio=quality[view].ratio(devicePixelRatio);
  if(renderer.getPixelRatio()!==ratio) renderer.setPixelRatio(ratio);
  setFrame(width,height);
}

function setFrame(width,height) {
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  if (view==='bird') fitInspectionView();
}

function resetView() {
  if (!controls) return;
  if (view==='habitat') {
    const narrow=viewport.clientWidth<620;
    camera.position.set(narrow?10:11,narrow?7.1:6.25,narrow?24:17.8);
    controls.target.set(-.1,4.15,-1.8);
    controls.minDistance=4;
    controls.maxDistance=45;
    controls.maxPolarAngle=Math.PI*.49;
  } else {
    controls.minDistance=.83;
    controls.maxPolarAngle=Math.PI*.90;
    fitInspectionView(true);
  }
  controls.update();
}

function fitInspectionView(reset=false) {
  if (!controls || !inspectionBounds) return;
  const distance=fitInspectionCamera(camera,inspectionBounds,controls.target,reset);
  if(reset && inspection.flight) camera.position.set(1.18,.96,1.45).setLength(distance).add(controls.target);
  controls.maxDistance=Math.max(5,distance*2);
  controls.update();
}

function rebuildInspection() {
  if (inspection) inspectScene.remove(inspection.root);
  inspection=makeBird(selected,{flight:byId('pose').value==='flight'});
  inspectionBounds=prepareInspection(inspection,previewTime);
  inspection.root.traverse(part=>{part.castShadow=part.receiveShadow=part.isMesh===true;});
  // Tails that hang below the feet need a branch rather than the floor.
  inspection.root.updateMatrixWorld(true);
  const feet=new T.Box3();
  for (const {foot} of inspection.limbs) feet.union(new T.Box3().setFromObject(foot));
  const hanging=feet.min.y-inspectionBounds.min.y>.03;
  const perches=hanging || ['songbird','myna','parrot','kingfisher','crow','sunbird','toucan','hummingbird','raptor'].includes(selected.form);
  floor.visible=!inspection.flight && !perches;
  feet.getCenter(floor.position).setY(feet.min.y+.003);
  branch.visible=!inspection.flight && perches;
  if (branch.visible) {
    const scale=inspection.root.scale.x;
    branch.scale.setScalar(scale);
    branch.position.set(0,0,0);
    for(const {foot,grip} of inspection.limbs) {
      foot.geometry=grip;
      branch.position.add(foot.getWorldPosition(new T.Vector3()));
    }
    branch.position.multiplyScalar(.5).y-=scale*.045;
  }
  inspectScene.add(inspection.root);
  if (view==='bird') fitInspectionView();
}

function setView(next) {
  view=next;
  if(renderer) resizeView();
  document.body.dataset.view=view;
  byId('habitat-view').setAttribute('aria-pressed',view==='habitat');
  byId('bird-view').setAttribute('aria-pressed',view==='bird');
  byId('habitat-controls').hidden=view!=='habitat';
  byId('inspect-controls').hidden=view!=='bird';
  if(view==='bird') rebuildInspection();
  resetView();
  updateUrl();
  birdAudio.refresh();
}

function updateUrl() {
  params.set('species',selected.id);
  if (view==='bird') params.set('view',view);
  else params.delete('view');
  history.replaceState(null,'',location.pathname+'?'+params+location.hash);
}

function updateStats({flying,perched,swimming}) {
  if (byId('flying').textContent!==String(flying)) byId('flying').textContent=flying;
  if (byId('perched').textContent!==String(perched)) byId('perched').textContent=perched;
  if (byId('swimming').textContent!==String(swimming)) byId('swimming').textContent=swimming;
  byId('swimming-stat').hidden=swimming===0;
}

function rebuildFlock() {
  const count=Number(byId('bird-count').value);
  byId('count-value').value=count;
  const mode=byId('composition').value;
  const regional=selected.continent==='Asia'?asiaRoster:filterSpecies({continent:selected.continent});
  const others=mode==='world'?worldwideFlock(selected):mode==='mixed'?regional:[];
  flock.rebuild([selected,...others.filter(bird=>bird!==selected)],count,byId('life-size').checked);
  flock.root.traverse(part=>{part.castShadow=shadowParts.test(part.name);});
  updateStats(flock.update(0));
  if (view==='habitat') birdAudio.refresh();
}

function draw(ms) {
  const elapsed=last?(ms-last)/1000:0;
  const dt=Math.min(.05,elapsed);
  if(!recording && !document.hidden && quality[view].sample(elapsed)) resizeView();
  last=ms;
  if(!paused) {
    if (view==='habitat') {
      world.update(dt);
      updateStats(flock.update(dt));
    }
    else {
      previewTime+=dt;
      poseBird(inspection,previewTime,0,inspection.spec.form==='raptor'?.68:1);
    }
  }
  controls.update();
  if(view==='habitat') {
    world.wakes(flock.birds);
    world.detail(camera,quality.habitat.mode==='low'?.36:quality.habitat.scale);
  }
  renderer.render(view==='bird'?inspectScene:scene,camera);
  if (recording?.started) showProgress();
}

function listSpecies() {
  const matches=filterSpecies({continent:byId('continent').value,habitat:filter==='All'?'':filter,search:byId('species-search').value});
  byId('catalog-count').textContent=matches.length+(matches.length===1?' bird':' birds');
  const list=byId('species-list');
  const focused=document.activeElement?.dataset?.species;
  list.replaceChildren(...matches.map(item=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='species-row';
    button.dataset.species=item.id;
    button.setAttribute('aria-pressed',item===selected);
    const swatch=document.createElement('span');
    swatch.className='plumage';
    swatch.setAttribute('aria-hidden','true');
    swatch.style.setProperty('--color-one',item.colors[1]);
    swatch.style.setProperty('--color-two',item.colors[0]);
    swatch.style.setProperty('--color-three',item.colors[2]);
    const name=document.createElement('span');
    name.textContent=item.name;
    const category=document.createElement('small');
    category.textContent=item.habitat;
    button.append(swatch,name,category);
    button.addEventListener('click',()=>{
      selected=item;
      updateSelected();
      if(view==='bird') {
        rebuildInspection();
        birdAudio.refresh();
      }
      rebuildFlock();
      listSpecies();
      updateUrl();
    });
    return button;
  }));
  if (!matches.length) {
    const empty=document.createElement('p');
    empty.className='empty';
    empty.textContent='No matching birds.';
    list.append(empty);
  }
  if (focused) list.querySelector('[data-species="'+focused+'"]')?.focus({preventScroll:true});
}

function updateSelected() {
  byId('habitat-label').textContent=selected.continent+' · '+selected.habitat;
  byId('name').textContent=selected.name;
  byId('scientific').textContent=selected.scientific;
  byId('field-mark').textContent=selected.detail;
  byId('length').textContent='About '+selected.length+' cm';
  byId('export-status').textContent='';
}

function setPause() {
  byId('pause').textContent=paused?'Play':'Pause';
  byId('pause').setAttribute('aria-pressed',paused);
}

function download(blob,name) {
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=name;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}

function showProgress() {
  const elapsed=Math.min(recording.seconds,Math.floor((performance.now()-recording.started)/1000));
  const label=`Stop and save · ${elapsed} of ${recording.seconds} s`;
  if (byId('export-video').textContent!==label) byId('export-video').textContent=label;
}

async function exportVideo() {
  if (recording) {
    recording.stop?.();
    return;
  }
  const button=byId('export-video');
  const status=byId('video-status');
  const options=[byId('video-shape'),byId('video-length')];
  const seconds=Number(byId('video-length').value);
  const name=selected.id+(view==='bird'?'-close-up':'-habitat');
  const wasPaused=paused;
  const {width,height}=renderer.domElement;
  let sound=null;
  recording={seconds};
  status.textContent='';
  button.setAttribute('aria-pressed',true);
  document.body.dataset.recording='';
  options.forEach(option=>{option.disabled=true;});
  paused=false;
  setPause();
  try {
    renderer.setPixelRatio(1);
    setFrame(...videoSize(byId('video-shape').value,width,height));
    // Draw the first frame at the new size before recording starts.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    sound=birdAudio.capture();
    const {finished,stop,extension}=recordCanvas(renderer.domElement,{seconds,sound:sound?.stream});
    Object.assign(recording,{stop,started:performance.now()});
    const blob=await finished;
    download(blob,name+'.'+extension);
    status.textContent=recording.hidden?'The page was hidden, so the video stopped early. Saved what was recorded.'
      :`Saved ${name}.${extension} (${(blob.size/1e6).toFixed(1)} MB${sound?', with bird calls':''}).`;
  } catch(error) {
    status.textContent='Video export failed. Try again.';
    console.error(error);
  } finally {
    sound?.release();
    recording=null;
    delete document.body.dataset.recording;
    options.forEach(option=>{option.disabled=false;});
    button.textContent='Export video';
    button.setAttribute('aria-pressed',false);
    if (wasPaused) {
      paused=true;
      setPause();
    }
    resizeView();
  }
}

async function exportSelected() {
  const button=byId('export');
  const status=byId('export-status');
  button.disabled=true;
  const spec=selected;
  const flying=view==='habitat' || byId('pose').value==='flight';
  try {
    const { exportBird }=await import('./export-bird.js');
    const binary=await exportBird(spec,flying);
    download(new Blob([binary],{type:'model/gltf-binary'}),spec.id+(flying?'-flight':'-perched')+'.glb');
    status.textContent='Exported '+spec.name+'.';
  } catch(error) {
    status.textContent='Export failed. Try again.';
    console.error(error);
  } finally {
    button.disabled=false;
  }
}

for (const habitat of ['All',...habitats]) {
  const button=document.createElement('button');
  button.type='button';
  button.textContent=habitat;
  button.setAttribute('aria-pressed',habitat===filter);
  button.addEventListener('click',()=>{
    filter=habitat;
    for(const option of byId('filters').children) option.setAttribute('aria-pressed',option===button);
    listSpecies();
  });
  byId('filters').append(button);
}

for (const continent of continents) {
  byId('continent').add(new Option(continent,continent));
}
byId('continent').addEventListener('change',listSpecies);
byId('species-search').addEventListener('input',listSpecies);
byId('life-size').addEventListener('change',rebuildFlock);
byId('composition').addEventListener('change',rebuildFlock);
byId('bird-count').addEventListener('input',rebuildFlock);
byId('behavior').addEventListener('change',event=>{flock.behavior=event.target.value;});
byId('pose').addEventListener('change',()=>{rebuildInspection();resetView();});
byId('light').addEventListener('change',event=>{
  world.setLight(event.target.value);
  flock.dusk=event.target.value==='dusk';
  inspectScene.backgroundIntensity={dawn:.83,day:1,dusk:.39}[event.target.value];
  rim.color.set({dawn:'#ffedc9',day:'#edf6ff',dusk:'#ffb56d'}[event.target.value]);
  studioColor.set({dawn:'#a9b6a4',day:'#a1bac5',dusk:'#ad8e90'}[event.target.value]);
  key.color.set({dawn:'#fff0ce',day:'#fff6e1',dusk:'#ffd0aa'}[event.target.value]);
});
byId('habitat-view').addEventListener('click',()=>setView('habitat'));
byId('bird-view').addEventListener('click',()=>setView('bird'));
byId('pause').addEventListener('click',()=>{paused=!paused;setPause();});
byId('reset-view').addEventListener('click',resetView);
soundButton.addEventListener('click',async()=>{
  soundStatus.hidden=true;
  const changing=birdAudio.setEnabled(!birdAudio.enabled);
  updateSoundButton();
  try {
    await changing;
  } catch {
    soundStatus.textContent='Bird sounds are unavailable in this browser.';
    soundStatus.hidden=false;
    updateSoundButton();
  }
});
document.addEventListener('visibilitychange',()=>{
  birdAudio.refresh();
  // Browsers stop drawing hidden pages, so end the video instead of recording a frozen frame.
  if (document.hidden && recording?.stop) {
    recording.hidden=true;
    recording.stop();
  }
});

byId('export').addEventListener('click',exportSelected);
byId('export-video').addEventListener('click',exportVideo);
updateSelected();
listSpecies();
rebuildFlock();
initRenderer();
if(renderer) {
  byId('quality').addEventListener('input',event=>{
    for(const profile of Object.values(quality)) {
      profile.mode=event.target.value;
      profile.reset();
    }
    resizeView();
  });
  byId('effects').addEventListener('input',applyEffects);
  applyEffects();
}
setView(view);
setPause();
if (!renderer || !videoFormat(false)) {
  byId('export-video').disabled=true;
  byId('video-status').textContent='This browser cannot record video.';
}
