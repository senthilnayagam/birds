import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const v = (x,y,z) => new T.Vector3(x,y,z);
const axis = v(0,1,0);
const palettes = {
  dawn: {upper:'#677a9c', lower:'#efd4ae', haze:'#f1d5b0', cloud:'#e9d6ce', sun:'#fff0bb', sunPos:[-28,18,-65], light:'#ffd5a2', sky:'#ccdcf1', ground:'#6f644e', key:2.6, fill:1.35},
  day: {upper:'#5598c4', lower:'#c3e0df', haze:'#c4e2e3', cloud:'#f6eee4', sun:'#fffbdd', sunPos:[-31,40,-55], light:'#fff1c8', sky:'#d4e9ff', ground:'#938171', key:2.45, fill:1.67},
  dusk: {upper:'#555e87', lower:'#e7a984', haze:'#ebb092', cloud:'#d5a9ac', sun:'#ffdb9e', sunPos:[-28,9,-68], light:'#ffc28e', sky:'#c4bfdc', ground:'#695561', key:2.55, fill:1.23}
};

function colored(geometry, color) {
  const mesh = geometry.index ? geometry.toNonIndexed() : geometry;
  mesh.deleteAttribute('uv');
  const value = new T.Color(color);
  const colors = new Float32Array(mesh.attributes.position.count * 3);
  for (let i=0;i<colors.length;i+=3) value.toArray(colors,i);
  mesh.setAttribute('color',new T.BufferAttribute(colors,3));
  return mesh;
}

export function makeWorld(scene) {
  const random = seeded(392);
  const between = (lo,hi) => lo+(hi-lo)*random();
  const perches = [];
  const sky = new T.Mesh(new T.SphereGeometry(150,36,20), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{upper:{value:new T.Color()},lower:{value:new T.Color()},sunColor:{value:new T.Color()},sunDir:{value:v(0,0,0)}},
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform vec3 upper;
      uniform vec3 lower;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 direction;
      void main(){
        vec3 viewDir=normalize(direction);
        vec3 color=mix(lower,upper,smoothstep(-.09,.65,viewDir.y));
        float d=distance(viewDir,sunDir);
        color+=sunColor*exp(-d*d*32.)*.28;
        color=mix(color,sunColor*1.3,1.-smoothstep(.032,.039,d));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  sky.renderOrder=-10;
  scene.add(sky);
  scene.fog = new T.FogExp2(0, .018);

  const sun = new T.DirectionalLight();
  const ambient = new T.HemisphereLight();
  scene.add(sun,ambient);
  const cloudMaterial = new T.MeshBasicMaterial({transparent:true,opacity:.22,depthWrite:false,fog:true});
  const clump = new T.SphereGeometry(1,12,8);
  const clouds = [];
  for(let i=0;i<15;i++) {
    const x=between(-72,62), y=between(16,34), z=between(-88,-52);
    for(let j=0;j<4;j++) clouds.push(clump.clone().scale(between(3,9),between(.38,1.20),between(1.5,3.6)).translate(x+j*2,y+between(-.5,.55),z+j*.6).toNonIndexed());
  }
  scene.add(new T.Mesh(mergeGeometries(clouds),cloudMaterial));

  const solids=[];
  const scenery = [];
  const box = new T.BoxGeometry(1,1,1);
  const round = new T.IcosahedronGeometry(1,1);
  const pole = new T.CylinderGeometry(.62,1,1,8);
  const block = (x,y,z,a,b,c,color) => solids.push(colored(box.clone().scale(a,b,c).translate(x,y,z),color));
  const boulder = (x,y,z,sx,sy,sz,color) => scenery.push(colored(round.clone().scale(sx,sy,sz).rotateY(random()*6.28).translate(x,y,z),color));
  const branch = (a,b,r,color) => {
    const delta=b.clone().sub(a);
    const center=a.clone().lerp(b,.5);
    const rotation=new T.Quaternion().setFromUnitVectors(axis,delta.clone().normalize());
    solids.push(colored(pole.clone().scale(r,delta.length(),r)
      .applyQuaternion(rotation).translate(center.x,center.y,center.z),color));
  };
  const trunks=['#685141','#725947','#80604a'];
  const foliage=['#55693d','#65784a','#75864b','#8d9559','#64794d'];
  const tree = (x,z,size,open) => {
    const p=(a,b,c)=>v(x+a*size,b*size,z+c*size);
    const elbow=p(.12,2.4,-.08);
    const fork=p(-.14,3.30,-.30);
    branch(p(0,0,0),elbow,.24*size,trunks[0]);
    branch(elbow,fork,.15*size,trunks[1]);
    branch(fork,p(.04,5.05,-.30),.12*size,trunks[2]);
    for(let i=0;i<7;i++) {
      const angle=i*2.4+.7;
      const reach=between(1.05,2.30);
      const dx=Math.cos(angle)*reach, dz=Math.sin(angle)*reach;
      const start=p(-.1,2.7+i*.17,-.25);
      const middle=p(dx*.64,3.1+i*.22,dz*.70);
      const end=p(dx,3.3+i*.24,dz);
      branch(start,middle,.107*size,trunks[i%3]);
      branch(middle,end,.060*size,trunks[i%3]);
      if(open && i<3) {
        for (const f of [.24,.54,.84]) {
          perches.push({type:'tree',position:middle.clone().lerp(end,f).add(v(0,.042*size,0)),yaw:angle});
        }
      }
      if(!open || i>=3) {
        for(let j=0;j<5;j++) {
          const center=end.clone().add(v(between(-.88,.88)*size,between(.04,.71)*size,between(-.75,.75)*size));
          boulder(center.x,center.y,center.z,between(.59,1.15)*size,between(.43,.83)*size,between(.58,1.13)*size,foliage[(i+j)%foliage.length]);
        }
      }
    }
  };

  const land = new T.Mesh(new T.PlaneGeometry(275,275),new T.MeshStandardMaterial({color:'#9a9964',roughness:1}));
  land.rotation.x=-Math.PI/2;
  land.position.y=-.05;
  scene.add(land);
  const water = new T.Mesh(new T.CircleGeometry(1,64),new T.MeshStandardMaterial({color:'#5d9392',roughness:.31,metalness:.12}));
  water.scale.set(13,8,1);
  water.rotation.x=-Math.PI/2;
  water.position.set(-8,-.013,-12);
  scene.add(water);
  for(let i=0;i<38;i++) {
    const x=between(-20,4),z=between(-19,-5);
    if(((x+8)/12)**2+((z+12)/7)**2<.90) block(x,-.004,z,between(.15,1.6),.009,.024,'#87a7a0');
  }

  for(let row=0;row<3;row++) for(let i=0;i<17;i++) {
    const yaw=(i-8)*.104+Math.PI;
    const x=-8-Math.sin(yaw)*(12.45-row*.75);
    const z=-12-Math.cos(yaw)*(7.72-row*.86);
    const y=.37+(i%4)*.19+row*.05;
    const tip=v(x,y,z);
    branch(v(x,-.07,z),tip,.045,'#7d6f53');
    perches.push({type:'shore',position:tip,yaw});
  }

  for(let row=0;row<4;row++) for(let i=0;i<17;i++) {
    const angle=(i-8)*.135;
    const x=-8+Math.sin(angle)*(11.6-row*1.13);
    const z=-12+Math.cos(angle)*(7.15-row*.99);
    perches.push({type:'wade',position:v(x,-.085,z),yaw:angle+Math.PI});
  }
  for(let row=0;row<3;row++) for(let i=0;i<17;i++) {
    const angle=(i-8)*.123;
    const x=-8+Math.sin(angle)*(12.5-row*.87);
    const z=-12+Math.cos(angle)*(7.76-row*.99);
    const base=.18+(i%3)*.065;
    boulder(x,.03,z,.26,base,.23,'#87867a');
    perches.push({type:'dry',position:v(x,base*.94,z),yaw:angle+Math.PI});
  }

  const wallZ=2.8;
  const wallColors=['#a3987f','#b3a78c','#a6977d','#968c79','#b1a38d'];
  for(let row=0;row<5;row++) {
    for(let i=0;i<16;i++) {
      const offset=row%2 ? .32 : 0;
      block(-2.3+offset+i*.65,.15+row*.28,wallZ+between(-.035,.035),.617,.259,.56,wallColors[(i+row*2)%5]);
    }
  }
  for(let i=0;i<16;i++) {
    const x=-2.27+i*.65;
    const z=wallZ+(i%2)*.10-.04;
    block(x,1.43,wallZ,.635,.125,.68,wallColors[(i+1)%5]);
    perches.push({type:'wall',position:v(x,1.493,z),yaw:i%2?.25:2.8});
  }
  tree(-5.3,1.0,1.18,true);
  tree(7.9,-4.0,1.23,true);
  tree(-10,-7,1.38,true);
  tree(10,-13,1.47,true);
  tree(-15,-14,1.09,true);
  tree(15,-9,1.04,true);
  for(let i=0;i<27;i++) tree(between(-58,57),between(-49,-20),between(.58,1.22),false);
  for(let i=0;i<18;i++) {
    const x=-9+i*.96;
    perches.push({type:'ground',position:v(x,0,5.2+Math.sin(i*1.6)*1.16),yaw:i*1.73});
    perches.push({type:'ground',position:v(-9+i*.91,0,-3.10+Math.sin(i*1.6)*.63),yaw:i*1.33});
    perches.push({type:'ground',position:v(-9+i*.91,0,8.5+Math.sin(i*1.3)*.58),yaw:i*1.08});
  }
  // Long curved fronds supply underside clinging sites for palm swifts.
  for (const [x,z,height] of [[-11,1,6.3],[9,-6,7.0],[-3,-13,6.1],[12,-14,6.5]]) {
    const crown=v(x+.48,height,z);
    const elbow=v(x-.11,height*.56,z);
    branch(v(x,0,z),elbow,.21,'#766758');
    branch(elbow,crown,.15,'#8c7868');
    for(let i=0;i<8;i++) {
      const yaw=i*Math.PI/4+x*.1;
      const dir=v(Math.sin(yaw),0,Math.cos(yaw));
      const cross=v(dir.z,0,-dir.x);
      const center=crown.clone().addScaledVector(dir,1.28).add(v(0,.23,0));
      const tip=crown.clone().addScaledVector(dir,2.61).add(v(0,-.66,0));
      const spine=new T.QuadraticBezierCurve3(crown,center.clone().add(v(0,.80,0)),tip);
      let start=crown;
      for(let j=1;j<=12;j++) {
        const f=j/12;
        const end=spine.getPoint(f);
        branch(start,end,.034*(1-f*.76),'#6e7945');
        start=end;
        for(const side of [-1,1]) {
          const length=Math.sin(f*Math.PI)*(.58+side*.06)+.09;
          const outer=end.clone().addScaledVector(cross,length*side).addScaledVector(dir,.23).add(v(0,-.17,0));
          branch(end,outer,.035,foliage[(i+j)%5]);
        }
        if(j===4 || j===8) perches.push({type:'palm',position:end.clone().add(v(0,-.032,0)),yaw,upsideDown:true});
      }
    }
  }
  // Shrub twigs, flowers and exposed lookout posts supply close, reachable targets.
  for (let i=0;i<18;i++) {
    const x=-10+(i%9)*2.4;
    const z=i<9?-.7:-4.3;
    for(let j=0;j<3;j++) {
      const yaw=i*.87+j*2.094;
      const end=v(x+Math.sin(yaw)*.53,.65+j*.16,z+Math.cos(yaw)*.53);
      branch(v(x,.04,z),end,.027,trunks[j]);
      boulder(x+Math.sin(yaw)*.28,.43,z+Math.cos(yaw)*.28,.36,.31,.29,foliage[(i+j)%5]);
      perches.push({type:'low',position:end.clone().add(v(0,.018,0)),yaw});
      if(i%2===0) {
        for(let k=0;k<3;k++) boulder(end.x+(k-1)*.048,end.y-.022,end.z,.054,.059,.052,k===1?'#bd6578':'#dd8b99');
        perches.push({type:'flower',position:end.clone().add(v(0,.035,0)),yaw:yaw+Math.PI});
      }
    }
    const post=v(x,.94+(i%3)*.26,z-.46);
    branch(v(post.x,0,post.z),post,.065,'#7e6c52');
    perches.push({type:'exposed',position:post,yaw:.75+i*1.8});
  }
  for(let i=0;i<17;i++) {
    const x=-53+i*6.3, z=between(-93,-69);
    boulder(x,-2,z,between(9,22),between(6,13),between(7,13),i%2?'#7d8c7e':'#758879');
  }
  for(let i=0;i<90;i++) {
    const x=between(-23,23),z=between(-22,12);
    if(((x+8)/13.4)**2+((z+12)/8.4)**2<1 || (Math.abs(z-wallZ)<.55 && x>-3 && x<9)) continue;
    const size=between(.07,.30);
    boulder(x,0,z,size,size*.55,size*.8,i%2?'#a7a087':'#7f8065');
  }
  const surfaces = new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  scene.add(new T.Mesh(mergeGeometries(solids),surfaces),new T.Mesh(mergeGeometries(scenery),surfaces));

  const grassGeometry=new T.BufferGeometry();
  grassGeometry.setAttribute('position',new T.Float32BufferAttribute([-.04,0,0,.06,0,0,.12,.48,0,-.02,0,.03,.07,0,.03,-.08,.34,.16],3));
  grassGeometry.computeVertexNormals();
  const grass=new T.InstancedMesh(grassGeometry,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1}),4300);
  const stamp=new T.Object3D();
  const green = ['#797d4a','#879057','#a79559','#627343','#a8a068'];
  let count=0;
  for(let i=0;i<grass.count;i++){
    const x=between(-36,36),z=between(-31,20);
    if(((x+8)/13.3)**2+((z+12)/8.3)**2<1 || (Math.abs(z-wallZ)<.46 && x>-3 && x<8.1)) continue;
    stamp.position.set(x,0,z);
    stamp.rotation.y=random()*6.28;
    stamp.scale.setScalar(between(.29,.96));
    stamp.updateMatrix();
    grass.setMatrixAt(count,stamp.matrix);
    grass.setColorAt(count,new T.Color(green[i%green.length]));
    count++;
  }
  grass.count=count;
  scene.add(grass);

  function setLight(name) {
    const colors=palettes[name];
    sun.color.set(colors.light);
    sun.intensity=colors.key;
    sun.position.set(...colors.sunPos);
    ambient.color.set(colors.sky);
    ambient.groundColor.set(colors.ground);
    ambient.intensity=colors.fill;
    scene.fog.color.set(colors.haze);
    sky.material.uniforms.upper.value.set(colors.upper);
    sky.material.uniforms.lower.value.set(colors.lower);
    sky.material.uniforms.sunColor.value.set(colors.sun);
    sky.material.uniforms.sunDir.value.copy(sun.position).normalize();
    cloudMaterial.color.set(colors.cloud);
  }

  setLight('dawn');
  return {perches,setLight};
}
