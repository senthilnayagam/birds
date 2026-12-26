import * as T from 'three';
import { limb, solid, surfaces, fractal } from './scenery.js';

// A level section for the toes, with taper, knots and split twigs beyond the grip.
export function perchBranch() {
  const pieces=[];
  function grow(points,radii) {
    const {geometry}=limb(points.map(p=>new T.Vector3(...p)),radii,'#ffffff',
      {rings:points.length*10,sides:24,rough:.13});
    const {position,normal,uv,color}=geometry.attributes;
    for (let i=0;i<position.count;i++) {
      const u=uv.getX(i),v=uv.getY(i);
      const ridge=fractal(u*9,v*4,2,3,9)*2-1;
      const depth=ridge*.002;
      position.setXYZ(i,position.getX(i)+normal.getX(i)*depth,position.getY(i)+normal.getY(i)*depth,position.getZ(i)+normal.getZ(i)*depth);
      const shade=1+ridge*.23;
      color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
      uv.setXY(i,u,v*3.1);
    }

    pieces.push(geometry);
  }
  grow([[-6,-.72,.45],[-1.4,-.27,.12],[-.75,-.09,.08],[-.35,-.023,0],[-.13,0,0],[0,0,0],[.13,0,0],[.4,.022,-.06],[.72,.012,-.14],[2.7,.38,-.46]],
    [.17,.086,.064,.048,.041,.041,.041,.036,.031,.019]);
  grow([[-.57,-.06,.04],[-.68,-.035,.065],[-.76,.018,.11],[-.88,.06,.18],[-.89,.06,.18]],[.035,.031,.017,.012,.001]);
  grow([[.54,.018,-.10],[.65,.06,-.16],[.70,.12,-.23],[.78,.15,-.26],[.783,.15,-.26]],[.027,.021,.014,.008,.001]);
  const material=surfaces.bark.clone();
  const loader=new T.TextureLoader();
  function load(channel,properties) {
    loader.load(import.meta.env.BASE_URL+'willow_'+channel+'.jpg',texture=>{
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=8;
      if(channel==='diff') texture.colorSpace=T.SRGBColorSpace;
      for(const property of properties) material[property]=texture;
      material.needsUpdate=true;
    });
  }
  load('diff',['map']);
  load('nor_gl',['normalMap']);
  load('arm',['aoMap','roughnessMap']);
  return solid(pieces,material);
}

// A flat landing patch with broken, mossy edges for birds that stand on land.
export function stoneLedge() {
  const stone=new T.SphereGeometry(1,112,52);
  const {position,uv}=stone.attributes;
  const p=new T.Vector3(),colors=[];
  for(let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i);
    const n=fractal(5*p.x,5*p.y,5*p.z,5);
    const edge=T.MathUtils.smoothstep(Math.hypot(p.x,p.z),.24,.96);
    const width=1+(n-.5)*edge*.36;
    const height=Math.min(0,p.y-.87)*.52+(n-.5)*.13*edge;
    position.setXYZ(i,p.x*width*1.04,height,p.z*width*.72);
    uv.setXY(i,p.x*1.7,p.z*1.25);
    const shade=.53+n*.69;
    colors.push(.61*shade,.55*shade,.43*shade);
  }
  stone.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  stone.computeVertexNormals();
  const mesh=new T.Mesh(stone,surfaces.stone);
  mesh.receiveShadow=true;
  return mesh;
}
