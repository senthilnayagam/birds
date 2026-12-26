import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawable, relief } from './plumage.js';

const smooth=T.MathUtils.smoothstep;
const mix=T.MathUtils.lerp;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const wrap=(value,period)=>((value%period)+period)%period;

function hash(x,y,z) {
  let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}

// Smooth value noise from 0 to 1. A period makes it repeat for tiled textures.
export function noise(x,y,z=0,period=0) {
  const [ix,iy,iz]=[Math.floor(x),Math.floor(y),Math.floor(z)];
  const [fx,fy,fz]=[x-ix,y-iy,z-iz].map(f=>f*f*(3-2*f));
  const at=(a,b,c)=>period?hash(wrap(ix+a,period),wrap(iy+b,period),iz+c):hash(ix+a,iy+b,iz+c);
  const layer=c=>mix(mix(at(0,0,c),at(1,0,c),fx),mix(at(0,1,c),at(1,1,c),fx),fy);
  return mix(layer(0),layer(1),fz);
}

export function fractal(x,y,z=0,octaves=4,period=0) {
  let total=0,weight=.5,sum=0;
  for (let i=0;i<octaves;i++) {
    total+=noise(x,y,z+i*7,period)*weight;
    sum+=weight;
    x*=2; y*=2; z*=2; period*=2; weight*=.5;
  }
  return total/sum;
}

export const wind={value:0};
const sunDirection={value:V(0,1,0)};
const sunGlow={value:new T.Color()};

export function aimSun(direction,color,intensity) {
  sunDirection.value.copy(direction).normalize();
  sunGlow.value.copy(color).multiplyScalar(intensity);
}

// Leaves and blades keep their given normals on both sides, let light through and sway.
function foliageMaterial(options,sway,glow) {
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9,...options});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{wind,sunDirection,sunGlow});
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+sway);
    shader.fragmentShader='uniform vec3 sunDirection;\nuniform vec3 sunGlow;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_begin>','float faceDirection=1.;\nvec3 normal=normalize(vNormal);\nvec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>',`
        vec3 towardSun=normalize((viewMatrix*vec4(sunDirection,0.)).xyz);
        float through=max(0.,dot(-normal,towardSun))*.5+pow(max(0.,dot(-normalize(vViewPosition),towardSun)),6.)*.5;
        totalEmissiveRadiance+=diffuseColor.rgb*sunGlow*through*${glow.toFixed(2)};`);
  };
  material.customProgramCacheKey=()=>sway+glow;
  return material;
}

// One leafy sprig on a transparent square, light enough to be tinted by vertex color.
function sprigTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const context=canvas.getContext('2d');
  context.translate(128,250);
  context.strokeStyle='#8d8473';
  context.lineWidth=4;
  context.beginPath();
  context.moveTo(0,0);
  context.quadraticCurveTo(10,-110,-4,-215);
  context.stroke();
  for (let i=0;i<19;i++) {
    const f=i/18;
    const side=i%2?1:-1;
    const length=(66-f*20)*(.85+hash(i,3,1)*.3);
    const width=length*.27;
    context.save();
    context.translate(Math.sin(f*3)*7,-26-f*190);
    context.rotate(i===18?0:side*(1.25-f*.55+hash(i,8,2)*.3));
    const shade=Math.round(185+hash(i,5,4)*70);
    context.fillStyle=`rgb(${shade},${shade},${Math.round(shade*.94)})`;
    context.beginPath();
    context.moveTo(0,0);
    context.bezierCurveTo(-width,-length*.32,-width*.72,-length*.76,0,-length);
    context.bezierCurveTo(width*.72,-length*.76,width,-length*.32,0,0);
    context.fill();
    context.strokeStyle='rgba(255,255,240,.45)';
    context.lineWidth=1.6;
    context.beginPath();
    context.moveTo(0,0);
    context.lineTo(0,-length*.9);
    context.stroke();
    context.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

const soil=(u,v)=>{
  const broad=fractal(u*6,v*6,1,5,6);
  const grit=noise(u*90,v*90,2,90);
  const pebble=smooth(noise(u*38,v*38,8,38),.72,.92);
  return [broad*.22+grit*.34+pebble*.42,.66+broad*.24+grit*.16+pebble*.08];
};
const stone=(u,v)=>{
  const broad=fractal(u*5,v*5,4,5,5);
  const pit=smooth(noise(u*34,v*34,6,34),.70,.95);
  return [broad*1.2-pit*.35,.66+broad*.38-pit*.16];
};
const bark=(u,v)=>{
  const warp=fractal(u*4,v*4,9,3,4)*.55;
  const ridge=fractal(u*18+warp*4,v*3,3,4,18);
  const fissure=1-smooth(ridge,.25,.48);
  const flake=noise(u*20,v*9,3,0)*smooth(Math.min(u,1-u,v,1-v),0,.06);
  return [ridge*.75+flake*.36-fissure*.24,.62+ridge*.35+flake*.17-fissure*.22];
};
const ripple=(u,v)=>[fractal(u*7,v*7,2,4,7)*2,1];

const textured=(surface,strength)=>drawable?relief(256,strength,surface):{};
const waves=textured(ripple,5);
export const waterNormals=waves.normalMap;

export const surfaces={
  land:new T.MeshStandardMaterial({vertexColors:true,roughness:1,...textured(soil,2.6)}),
  stone:new T.MeshStandardMaterial({vertexColors:true,roughness:.94,...textured(stone,3)}),
  bark:new T.MeshStandardMaterial({vertexColors:true,roughness:.96,...textured(bark,2.4)}),
  leaves:foliageMaterial(drawable?{map:sprigTexture(),alphaTest:.42,alphaToCoverage:true}:{},
    'transformed+=vec3(sin(wind*1.4+position.x*.9+position.z*.6),sin(wind*2.1+position.x*2.3)*.4,cos(wind*1.1+position.z*.8))*.018;',.55),
  blades:foliageMaterial({},'transformed.x+=sin(wind*1.3+position.x*.8+position.z)*.010;',.45),
  grass:foliageMaterial({},`
    float gust=sin(wind*1.5+instanceMatrix[3].x*.55+instanceMatrix[3].z*.35)*.6+sin(wind*3.1+instanceMatrix[3].z*1.7)*.25;
    transformed.xz+=vec2(gust,gust*.4)*position.y*position.y*.34;`,.40)
};

// Give each face a UV from the plane it faces most, in metres.
export function boxProject(geometry,scale) {
  const result=geometry.index?geometry.toNonIndexed():geometry;
  const {position,normal}=result.attributes;
  const uv=new Float32Array(position.count*2);
  for (let i=0;i<position.count;i+=3) {
    const n=[0,1,2].map(axis=>Math.abs(normal.getComponent(i,axis)+normal.getComponent(i+1,axis)+normal.getComponent(i+2,axis)));
    const [a,b]=n[1]>=n[0] && n[1]>=n[2]?[0,2]:n[0]>n[2]?[2,1]:[0,1];
    for (let j=i;j<i+3;j++) {
      uv[j*2]=position.getComponent(j,a)*scale;
      uv[j*2+1]=position.getComponent(j,b)*scale;
    }
  }
  result.setAttribute('uv',new T.BufferAttribute(uv,2));
  return result;
}

export function paint(geometry,shade) {
  const {position,normal}=geometry.attributes;
  const colors=new Float32Array(position.count*3);
  const color=new T.Color(),point=V(0,0,0),facing=V(0,0,0);
  for (let i=0;i<position.count;i++) {
    shade(color,point.fromBufferAttribute(position,i),facing.fromBufferAttribute(normal,i));
    color.toArray(colors,i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  return geometry;
}

const moss=new T.Color('#5d6b38');
export function stonePaint(color) {
  const base=new T.Color(color);
  return (out,p,n)=>{
    const patch=fractal(p.x*1.7,p.y*1.7,p.z*1.7,3);
    out.copy(base).multiplyScalar(.80+patch*.40);
    // Moss gathers low down and on faces that hold water.
    out.lerp(moss,smooth(patch+n.y*.10-p.y*.09,.52,.74)*.55);
    out.multiplyScalar(mix(.62,1,smooth(p.y,-.05,.22)));
  };
}

const lump=new T.IcosahedronGeometry(1,3);
// The highest point stays at y+height, so a bird can stand on it.
export function rock(x,y,z,sx,height,sz,color,seed) {
  const geometry=lump.clone();
  const {position}=geometry.attributes;
  const p=V(0,0,0);
  for (let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i);
    const dent=(fractal(p.x*1.3+seed*9,p.y*1.3,p.z*1.3,3)-.25)*.62;
    p.multiplyScalar(1-Math.max(0,dent)*(1-Math.max(0,p.y)**6));
    position.setXYZ(i,...p);
  }
  geometry.rotateY(seed*6.28).scale(sx,height,sz).translate(x,y,z);
  geometry.computeVertexNormals();
  return paint(boxProject(geometry,.9),stonePaint(color));
}

// A tapering limb through a list of points. Returns its curve so perches can sit on it.
export function limb(points,radii,color,{rings=points.length*5,sides=9,flare=0,rough=.10}={}) {
  const curve=new T.CatmullRomCurve3(points);
  const radiusAt=t=>{
    const at=t*(radii.length-1),i=Math.min(Math.floor(at),radii.length-2);
    return mix(radii[i],radii[i+1],at-i);
  };
  const positions=[],uv=[],index=[];
  const tangent=V(0,0,0),across=V(0,0,0),out=V(0,0,0),point=V(0,0,0);
  const reference=Math.abs(points[0].clone().sub(points.at(-1)).normalize().y)>.8?V(1,0,0):V(0,1,0);
  const length=curve.getLength();
  for (let ring=0;ring<=rings;ring++) {
    const t=ring/rings;
    curve.getPoint(t,point);
    curve.getTangent(t,tangent);
    across.crossVectors(reference,tangent).normalize();
    out.crossVectors(tangent,across);
    for (let side=0;side<=sides;side++) {
      const angle=side/sides*Math.PI*2;
      const wobble=1-rough*noise(Math.cos(angle)*1.6+5,Math.sin(angle)*1.6+5,t*length*2);
      // Roots spread where a trunk meets the ground.
      const root=1+flare*Math.max(0,1-t*rings/3)**2*(1+.45*Math.sin(angle*5));
      const r=radiusAt(t)*wobble*root;
      positions.push(point.x+(across.x*Math.cos(angle)+out.x*Math.sin(angle))*r,
        point.y+(across.y*Math.cos(angle)+out.y*Math.sin(angle))*r,
        point.z+(across.z*Math.cos(angle)+out.z*Math.sin(angle))*r);
      uv.push(side/sides*Math.max(1,Math.round(radii[0]*7)),t*length*.8);
      if (ring<rings && side<sides) {
        const a=ring*(sides+1)+side,b=a+sides+1;
        index.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const base=new T.Color(color);
  paint(geometry,(tint,p)=>tint.copy(base).multiplyScalar((.82+fractal(p.x*2,p.y*2,p.z*2,2)*.36)*mix(.7,1,smooth(p.y,0,.5))));
  return {geometry:geometry.toNonIndexed(),curve,radiusAt};
}

// Collects leaf cards and flat blades into one geometry with hand-set normals.
export class Foliage {
  positions=[]; normals=[]; uv=[]; colors=[];

  corner(p,n,u,v,color,shade) {
    this.positions.push(p.x,p.y,p.z);
    this.normals.push(n.x,n.y,n.z);
    this.uv.push(u,v);
    this.colors.push(color.r*shade,color.g*shade,color.b*shade);
  }

  card(center,along,across,normal,color,shade) {
    const at=(u,v)=>center.clone().addScaledVector(across,u-.5).addScaledVector(along,v-.5);
    for (const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) this.corner(at(u,v),normal,u,v,color,shade*(.82+v*.18));
  }

  // Leaves share the rounded normals of the clump, which shades it as one soft mass.
  clump(random,center,[rx,ry,rz],count,size,color) {
    const tint=new T.Color(color);
    const out=V(0,0,0),along=V(0,0,0),across=V(0,0,0),normal=V(0,0,0),leaf=new T.Color();
    for (let i=0;i<count;i++) {
      const y=1-(i+.5)/count*1.85;
      const angle=i*2.39996+random()*.6;
      const ring=Math.sqrt(Math.max(0,1-y*y));
      out.set(Math.cos(angle)*ring,y,Math.sin(angle)*ring);
      const depth=.62+random()*.42;
      const point=center.clone().add(V(out.x*rx*depth,out.y*ry*depth,out.z*rz*depth));
      along.set(out.x+random()-.5,out.y*.6+random()*.9-.25,out.z+random()-.5).normalize();
      across.set(random()-.5,random()-.5,random()-.5).cross(along).normalize();
      normal.copy(out).add(V(0,.45,0)).normalize();
      const scale=size*(.75+random()*.5);
      leaf.copy(tint).offsetHSL((random()-.5)*.035,(random()-.5)*.08,(random()-.5)*.05);
      this.card(point,along.clone().multiplyScalar(scale),across.clone().multiplyScalar(scale*.86),normal,leaf,
        mix(.46,1.08,smooth(out.y*.6+depth*.55,-.25,1.0)));
    }
  }

  // A tapered strip that bends from base to tip.
  blade(base,middle,tip,width,normal,color,shade=1) {
    const across=tip.clone().sub(base).cross(normal).normalize().multiplyScalar(width/2);
    const tint=new T.Color(color);
    const [a,b]=[base.clone().addScaledVector(across,-.6),base.clone().addScaledVector(across,.6)];
    const [c,d]=[middle.clone().sub(across),middle.clone().add(across)];
    const row=[[a,.72],[b,.72],[d,.92],[a,.72],[d,.92],[c,.92],[c,.92],[d,.92],[tip,1.12]];
    for (const [p,light] of row) this.corner(p,normal,0,0,tint,light*shade);
  }

  finish() {
    const geometry=new T.BufferGeometry();
    for (const [name,values,size] of [['position',this.positions,3],['normal',this.normals,3],['uv',this.uv,2],['color',this.colors,3]]) {
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,size));
    }
    return geometry;
  }
}

export function solid(geometries,material,{cast=true}={}) {
  const mesh=new T.Mesh(mergeGeometries(geometries),material);
  mesh.castShadow=cast;
  mesh.receiveShadow=true;
  return mesh;
}
