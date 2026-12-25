import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { species, habitats, continents, filterSpecies, worldwideFlock } from './species.js';
import { makeBird, poseBird } from './bird.js';
import { makeWorld } from './world.js';
import { Flock } from './flock.js';
import { BirdAudio } from './bird-audio.js';
import { prepareInspection, fitInspectionCamera } from './inspection.js';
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
const viewport=byId('viewport');
const scene=new T.Scene();
const inspectScene=new T.Scene();
inspectScene.background=new T.Color('#a9b6a4');
inspectScene.add(new T.HemisphereLight('#e8f1ff','#7b7062',2.05));
const key=new T.DirectionalLight('#fff0ce',2.8);
key.position.set(2,4,3);
const rim=new T.DirectionalLight('#d9e7ff',1.1);
rim.position.set(-4,2,-3);
inspectScene.add(key,rim);
const world=makeWorld(scene);
const flock=new Flock(world.perches);
scene.add(flock.root);
let inspection;
let inspectionBounds;
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let last=0;
let previewTime=0;
let renderer;
let controls;
const camera=new T.PerspectiveCamera(43,1,.06,205);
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
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1;
  renderer.domElement.setAttribute('aria-label','3D viewport');
  viewport.append(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  controls.dampingFactor=.09;
  controls.maxPolarAngle=Math.PI*.49;
  const resize=()=>{
    const {clientWidth:width,clientHeight:height}=viewport;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    if (view==='bird') fitInspectionView();
  };
  new ResizeObserver(resize).observe(viewport);
  resize();
  renderer.setAnimationLoop(draw);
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
  controls.maxDistance=Math.max(5,distance*2);
  controls.update();
}

function rebuildInspection() {
  if (inspection) inspectScene.remove(inspection.root);
  inspection=makeBird(selected,{flight:byId('pose').value==='flight'});
  inspectionBounds=prepareInspection(inspection,previewTime);
  inspectScene.add(inspection.root);
  if (view==='bird') fitInspectionView();
}

function setView(next) {
  view=next;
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
  flock.rebuild([selected,...others.filter(bird=>bird!==selected)],count);
  updateStats(flock.update(0));
  if (view==='habitat') birdAudio.refresh();
}

function draw(ms) {
  const dt=last ? Math.min(.05,(ms-last)/1000) : 0;
  last=ms;
  if(!paused) {
    if (view==='habitat') updateStats(flock.update(dt));
    else {
      previewTime+=dt;
      poseBird(inspection,previewTime,0,inspection.spec.form==='raptor'?.68:1);
    }
  }
  controls.update();
  renderer.render(view==='bird'?inspectScene:scene,camera);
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

async function exportSelected() {
  const button=byId('export');
  const status=byId('export-status');
  button.disabled=true;
  const spec=selected;
  const flying=view==='habitat' || byId('pose').value==='flight';
  try {
    const { exportBird }=await import('./export-bird.js');
    const binary=await exportBird(spec,flying);
    const url=URL.createObjectURL(new Blob([binary],{type:'model/gltf-binary'}));
    const anchor=document.createElement('a');
    anchor.href=url;
    anchor.download=spec.id+(flying?'-flight':'-perched')+'.glb';
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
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
byId('composition').addEventListener('change',rebuildFlock);
byId('bird-count').addEventListener('input',rebuildFlock);
byId('behavior').addEventListener('change',event=>{flock.behavior=event.target.value;});
byId('pose').addEventListener('change',rebuildInspection);
byId('light').addEventListener('change',event=>{
  world.setLight(event.target.value);
  flock.dusk=event.target.value==='dusk';
  inspectScene.background.set({dawn:'#a9b6a4',day:'#a1bac5',dusk:'#ad8e90'}[event.target.value]);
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
document.addEventListener('visibilitychange',()=>birdAudio.refresh());

byId('export').addEventListener('click',exportSelected);
updateSelected();
listSpecies();
rebuildFlock();
initRenderer();
setView(view);
setPause();
