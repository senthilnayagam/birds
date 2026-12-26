import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Water } from 'three/addons/objects/Water.js';
import { aimSun, boxProject, Foliage, fractal, limb, noise, paint, rock, solid, stonePaint, surfaces, waterNormals, wind } from './scenery.js';

export function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const v = (x,y,z) => new T.Vector3(x,y,z);
const smooth=T.MathUtils.smoothstep;
const palettes = {
  dawn: {upper:'#3f74b8', lower:'#f0cfa4', haze:'#ecd0ac', cloud:'#fff0e0', shade:'#b59f9f', cover:.42, sun:'#ffe9b0', sunPos:[-24,16,-62], light:'#ffd09a', sky:'#bcd0ea', ground:'#7a6b50', water:'#24403c', key:4.4, fill:2.0},
  day: {upper:'#3f83c4', lower:'#c4dfea', haze:'#cddade', cloud:'#ffffff', shade:'#a9bccb', cover:.42, sun:'#fffbe4', sunPos:[-42,48,20], light:'#fff0d2', sky:'#cfe4ff', ground:'#8a7c5c', water:'#1f4a4c', key:3.6, fill:1.7},
  dusk: {upper:'#474f86', lower:'#f0a272', haze:'#d99c80', cloud:'#ffc9a4', shade:'#7c6684', cover:.44, sun:'#ffcf8c', sunPos:[-30,11,-62], light:'#ffab70', sky:'#aeb0dc', ground:'#6a5058', water:'#2b3347', key:4.0, fill:1.8}
};

// The pond is an ellipse around (-8,-12). Its bed lies at the depth where wading birds stand.
const pond=(x,z)=>Math.hypot((x+8)/13,(z+12)/8);
function landHeight(x,z) {
  const e=pond(x,z)+Math.max(0,noise(x*.55,z*.55,3)-.35)*.05;
  const bed=-.09*(1-smooth(e,.92,.995))-.45*(1-smooth(e,.24,.50));
  const far=Math.hypot(x+2,z+4);
  const hills=smooth(far,58,125)*(4+fractal(x*.021+9,z*.021+4,0,4)*27);
  return bed+hills;
}

export function makeWorld(scene) {
  const random = seeded(392);
  const between = (lo,hi) => lo+(hi-lo)*random();
  const pick = list => list[Math.floor(random()*list.length)];
  const perches = [];
  const sky = new T.Mesh(new T.SphereGeometry(150,36,20), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{upper:{value:new T.Color()},lower:{value:new T.Color()},haze:{value:new T.Color()},cloud:{value:new T.Color()},
      shade:{value:new T.Color()},cover:{value:.5},sunColor:{value:new T.Color()},sunDir:{value:v(0,0,0)},wind},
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
      uniform vec3 haze;
      uniform vec3 cloud;
      uniform vec3 shade;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      uniform float cover;
      uniform float wind;
      varying vec3 direction;
      float hash(vec2 p){
        p=fract(p*vec2(123.34,456.21));
        p+=dot(p,p+45.32);
        return fract(p.x*p.y);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      float clouds(vec2 p){
        float total=0.,weight=.5;
        for(int i=0;i<5;i++){
          total+=noise(p)*weight;
          p=p*2.03+17.1;
          weight*=.5;
        }
        return total;
      }
      void main(){
        vec3 viewDir=normalize(direction);
        float height=max(viewDir.y,0.);
        vec3 color=mix(lower,upper,smoothstep(.0,.55,height));
        float toward=max(dot(viewDir,sunDir),0.);
        color+=sunColor*(pow(toward,8.)*.16+pow(toward,90.)*.40);
        color=mix(color,sunColor*4.,smoothstep(.99955,.99975,toward));
        // Clouds lie on a flat layer, so they crowd together toward the horizon.
        vec2 layer=viewDir.xz/(height+.12)*vec2(.85,1.15)+vec2(wind*.006,0.);
        float density=clouds(layer);
        float lit=clouds(layer+sunDir.xz*.22);
        float amount=smoothstep(cover,cover+.19,density)*smoothstep(.02,.20,height)*(1.-.92*smoothstep(.985,.999,toward));
        vec3 body=mix(shade,cloud,clamp(.62+(density-lit)*2.6,0.,1.))+sunColor*pow(toward,12.)*.35;
        color=mix(color,body,amount*.88);
        color=mix(haze,color,smoothstep(-.01,.16,viewDir.y));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  sky.renderOrder=-10;
  scene.add(sky);
  scene.fog = new T.FogExp2(0, .0108);

  const sun = new T.DirectionalLight();
  const ambient = new T.HemisphereLight();
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.035;
  sun.shadow.bias=-.0004;
  sun.shadow.radius=3;
  Object.assign(sun.shadow.camera,{left:-27,right:27,top:21,bottom:-21,near:5,far:140});
  sun.target.position.set(-1,0,-4);
  scene.add(sun,sun.target,ambient);

  const wood=[],stones=[];
  const leaves=new Foliage(),blades=new Foliage();
  const trunks=['#75604c','#7f6850','#8a725a'];
  const foliage=['#5f7a35','#6d873c','#7b9146','#8c9a4c','#64803f'];
  const up=v(0,1,0);
  const leaf=(center,size,count,card,color)=>leaves.clump(random,center,size,count,card,color);

  const tree = (x,z,size,open) => {
    const p=(a,b,c)=>v(x+a*size,b*size,z+c*size);
    const trunk=limb([p(0,-.05,0),p(.07,1.2,-.02),p(.10,2.4,-.08),p(-.14,3.30,-.30),p(.04,5.05,-.30)],
      [.25*size,.20*size,.17*size,.13*size,.05*size],trunks[0],{flare:.55,sides:open?12:6,rings:open?24:8});
    wood.push(trunk.geometry);
    for(let i=0;i<7;i++) {
      const angle=i*2.4+.7;
      const reach=between(1.05,2.30);
      const dx=Math.cos(angle)*reach, dz=Math.sin(angle)*reach;
      const bare=open && i<3;
      const end=p(dx,3.3+i*.24,dz);
      const points=[p(-.03,2.7+i*.17,-.2),p(dx*.64,3.1+i*.22,dz*.70),end];
      const radii=[.105*size,.070*size,.040*size];
      if (bare) {
        points.push(end.clone().add(v(Math.cos(angle)*.62,.20,Math.sin(angle)*.62).multiplyScalar(size)));
        radii.push(.012*size);
      }
      const {geometry,curve,radiusAt}=limb(points,radii,trunks[i%3],{sides:open?9:5,rings:open?16:5});
      wood.push(geometry);
      if (bare) {
        for (const f of [.24,.54,.84]) {
          const t=(1+f)/3;
          perches.push({type:'tree',position:curve.getPoint(t).add(v(0,radiusAt(t)*.93,0)),yaw:angle});
        }
        leaf(points.at(-1),[.52*size,.34*size,.52*size],34,.42*size,foliage[i]);
        continue;
      }
      for(let j=0;j<5;j++) {
        const center=end.clone().add(v(between(-.88,.88)*size,between(.04,.71)*size,between(-.75,.75)*size));
        const spread=[between(.62,1.10)*size,between(.42,.74)*size,between(.62,1.10)*size];
        leaf(center,spread,open?84:18,(open?.50:.95)*size,foliage[(i+j)%foliage.length]);
      }
    }
  };

  // Grid lines bunch up around the pond, where the shoreline needs detail.
  const cells=170;
  const land=new T.PlaneGeometry(2,2,cells,cells).rotateX(-Math.PI/2);
  {
    const {position,uv}=land.attributes;
    const warp=u=>17*u+118*u**3;
    for(let i=0;i<position.count;i++) {
      const x=warp(position.getX(i))-5, z=warp(position.getZ(i))-8;
      position.setXYZ(i,x,landHeight(x,z),z);
      uv.setXY(i,x*.36,z*.36);
    }
    land.computeVertexNormals();
    const [straw,green,dirt,mud,far]=['#b3a368','#8a9450','#9c8560','#5c4f3b','#8c9a70'].map(color=>new T.Color(color));
    paint(land,(color,p)=>{
      const patch=fractal(p.x*.16,p.z*.16,2,4);
      const e=pond(p.x,p.z);
      color.copy(straw).lerp(green,smooth(patch,.38,.62));
      color.lerp(dirt,smooth(fractal(p.x*.33+20,p.z*.33,5,3),.56,.72)*.8);
      color.lerp(green,(1-smooth(e,1.05,1.35))*.55);
      color.lerp(mud,1-smooth(e+(patch-.5)*.10,.98,1.075));
      // The ground is worn and shaded along the foot of the wall.
      const wall=Math.hypot(Math.max(0,Math.abs(p.x-2.9)-5.2),p.z-2.8);
      color.lerp(dirt,1-smooth(wall,.4,1.2));
      color.multiplyScalar(1-(1-smooth(wall,.22,.62))*.45);
      color.lerp(far,smooth(Math.hypot(p.x,p.z),40,90)*.7);
    });
  }
  const terrain=new T.Mesh(land,surfaces.land);
  terrain.receiveShadow=true;
  scene.add(terrain);

  const water=new Water(new T.CircleGeometry(1,72),{textureWidth:512,textureHeight:512,waterNormals,fog:true,distortionScale:.35,alpha:.93});
  water.material.transparent=true;
  water.material.uniforms.size.value=9;
  water.scale.set(13.05,8.05,1);
  water.rotation.x=-Math.PI/2;
  water.position.set(-8,-.013,-12);
  scene.add(water);

  const reedGreens=['#7f8f45','#93984f','#6d8340','#a59a5a'];
  for(let row=0;row<3;row++) for(let i=0;i<17;i++) {
    const yaw=(i-8)*.104+Math.PI;
    const x=-8-Math.sin(yaw)*(12.45-row*.75);
    const z=-12-Math.cos(yaw)*(7.72-row*.86);
    const y=.37+(i%4)*.19+row*.05;
    const tip=v(x,y,z);
    const base=v(x+Math.sin(i*2.1)*.06,-.14,z+Math.cos(i*1.7)*.06);
    const cattail=(i+row)%2===0;
    wood.push(limb([base,base.clone().lerp(tip,.55),tip],cattail?[.012,.011,.011]:[.034,.030,.026],cattail?'#8d8a52':'#85745a',{sides:6,rings:4}).geometry);
    if (cattail) wood.push(limb([v(x,y-.17,z),v(x,y-.08,z),tip],[.026,.031,.022],'#6d4528',{sides:8,rings:4,rough:.03}).geometry);
    perches.push({type:'shore',position:tip,yaw});
    for(let j=0;j<7;j++) {
      const angle=random()*6.28, lean=between(.05,.30), height=between(.35,.95);
      const root=v(x+between(-.22,.22),-.10,z+between(-.18,.18));
      const outward=v(Math.cos(angle),0,Math.sin(angle));
      blades.blade(root,root.clone().addScaledVector(outward,lean*.35).add(v(0,height*.6,0)),
        root.clone().addScaledVector(outward,lean).add(v(0,height,0)),.024,v(outward.x*.4,.85,outward.z*.4+.2).normalize(),pick(reedGreens));
    }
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
    const top=(.18+(i%3)*.065)*.94;
    stones.push(rock(x,-.10,z,between(.22,.34),top+.10,between(.20,.30),pick(['#8d8b80','#9a9484','#7e8078']),random()));
    perches.push({type:'dry',position:v(x,top,z),yaw:angle+Math.PI});
  }

  const wallZ=2.8;
  const wallColors=['#b0a288','#c0b294','#ad9d82','#9d937f','#bcab93'];
  const block=(x,y,z,width,height,depth,color,turn=0)=>stones.push(paint(boxProject(
    new RoundedBoxGeometry(width,height,depth,2,.034).rotateY(turn).translate(x,y,z),.8),stonePaint(color)));
  for(let row=0;row<5;row++) {
    for(let i=0;i<16;i++) {
      const offset=row%2 ? .32 : 0;
      block(-2.3+offset+i*.65,.15+row*.28,wallZ+between(-.03,.03),between(.622,.642),between(.262,.276),.56,wallColors[(i+row*2)%5],between(-.02,.02));
    }
  }
  // Mortar fills the joints between the stones.
  stones.push(paint(boxProject(new T.BoxGeometry(10,1.32,.47).translate(2.73,.70,wallZ),.8),stonePaint('#7b705d')));
  for(let i=0;i<16;i++) {
    const x=-2.27+i*.65;
    const z=wallZ+(i%2)*.10-.04;
    block(x,1.43,wallZ,.642,.125,.68,wallColors[(i+1)%5]);
    perches.push({type:'wall',position:v(x,1.493,z),yaw:i%2?.25:2.8});
  }
  tree(-5.3,1.0,1.18,true);
  tree(7.9,-4.0,1.23,true);
  tree(-10,-7,1.38,true);
  tree(10,-13,1.47,true);
  tree(-15,-14,1.09,true);
  tree(15,-9,1.04,true);
  for(let i=0;i<27;i++) {
    const x=between(-58,57), z=between(-49,-24);
    if (pond(x,z)>1.15) tree(x,z,between(.68,1.32),false);
  }
  for(let i=0;i<18;i++) {
    const x=-9+i*.96;
    perches.push({type:'ground',position:v(x,0,5.2+Math.sin(i*1.6)*1.16),yaw:i*1.73});
    perches.push({type:'ground',position:v(-9+i*.91,0,-3.10+Math.sin(i*1.6)*.63),yaw:i*1.33});
    perches.push({type:'ground',position:v(-9+i*.91,0,8.5+Math.sin(i*1.3)*.58),yaw:i*1.08});
  }
  // Long curved fronds supply underside clinging sites for palm swifts.
  const frondGreens=['#7d9440','#6c8a3c','#8d9b4b'];
  const frond=(crown,yaw,reach,rise,drop,clings)=>{
    const dir=v(Math.sin(yaw),0,Math.cos(yaw));
    const cross=v(dir.z,0,-dir.x);
    const center=crown.clone().addScaledVector(dir,reach*.49).add(v(0,rise,0));
    const tip=crown.clone().addScaledVector(dir,reach).add(v(0,-drop,0));
    const spine=new T.QuadraticBezierCurve3(crown,center,tip);
    wood.push(limb([0,.25,.5,.75,1].map(f=>spine.getPoint(f)),[.034,.026,.018,.012,.005],'#8b8c50',{sides:6,rings:12,rough:0}).geometry);
    const color=pick(frondGreens);
    for(let j=1;j<=30;j++) {
      const f=j/31;
      const root=spine.getPoint(f);
      for(const side of [-1,1]) {
        const length=Math.sin((f*.86+.08)*Math.PI)*.74*between(.9,1.1)*reach/2.61;
        const middle=root.clone().addScaledVector(cross,length*.55*side).addScaledVector(dir,.16).add(v(0,.02,0));
        const outer=root.clone().addScaledVector(cross,length*.95*side).addScaledVector(dir,.38).add(v(0,-.20-length*.22,0));
        blades.blade(root,middle,outer,.075,v(side*cross.x*.35,.9,side*cross.z*.35).normalize(),color,between(.85,1.1));
      }
    }
    if (clings) for (const f of [4/12,8/12]) perches.push({type:'palm',position:spine.getPoint(f).add(v(0,-.032,0)),yaw,upsideDown:true});
  };
  for (const [x,z,height] of [[-11,1,6.3],[9,-6,7.0],[-3,-13,6.1],[12,-14,6.5]]) {
    const crown=v(x+.48,height,z);
    wood.push(limb([v(x,-.15,z),v(x-.10,height*.30,z),v(x-.11,height*.56,z),v(x+.12,height*.82,z),crown],[.21,.16,.145,.135,.12],'#8f7d68',{flare:.5,sides:12,rings:30}).geometry);
    for(let i=0;i<8;i++) frond(crown,i*Math.PI/4+x*.1,2.61,1.03,.66,true);
    for(let i=0;i<7;i++) frond(crown,i*Math.PI/3.5+x*.1+.3,1.9,1.5,-.30,false);
  }
  // Shrub twigs, flowers and exposed lookout posts supply close, reachable targets.
  for (let i=0;i<18;i++) {
    const x=-10+(i%9)*2.4;
    const z=i<9?-.7:-4.3;
    for(let j=0;j<3;j++) {
      const yaw=i*.87+j*2.094;
      const end=v(x+Math.sin(yaw)*.53,.65+j*.16,z+Math.cos(yaw)*.53);
      wood.push(limb([v(x,-.05,z),v(x+Math.sin(yaw)*.20,.30,z+Math.cos(yaw)*.20),end],[.032,.024,.017],trunks[j],{sides:6,rings:6}).geometry);
      const tone=foliage[(i+j)%5];
      leaf(v(x+Math.sin(yaw)*.27,.36,z+Math.cos(yaw)*.27),[between(.38,.50),between(.30,.38),between(.38,.50)],150,.235,tone);
      perches.push({type:'low',position:end.clone().add(v(0,.018,0)),yaw});
      if(i%2===0) {
        for(let k=0;k<4;k++) {
          const heart=end.clone().add(v(Math.cos(k*1.7+j)*.075,-.045-k*.018,Math.sin(k*1.7+j)*.075));
          for(let petal=0;petal<6;petal++) {
            const angle=petal*Math.PI/3+k;
            const out=v(Math.cos(angle),0,Math.sin(angle));
            blades.blade(heart,heart.clone().addScaledVector(out,.028).add(v(0,.014,0)),heart.clone().addScaledVector(out,.052).add(v(0,.006,0)),.034,up,k%2?'#d9718c':'#ea9db0',1.05);
          }
        }
        perches.push({type:'flower',position:end.clone().add(v(0,.035,0)),yaw:yaw+Math.PI});
      }
    }
    const post=v(x,.94+(i%3)*.26,z-.46);
    wood.push(limb([v(post.x+.03,-.1,post.z),v(post.x+.015,post.y*.5,post.z+.01),post,post.clone().add(v(0,.002,0))],[.070,.064,.058,.001],'#8f7d63',{sides:9,rings:9}).geometry);
    perches.push({type:'exposed',position:post,yaw:.75+i*1.8});
  }
  for(let i=0;i<120;i++) {
    const x=between(-23,23),z=between(-22,12);
    if(pond(x,z)<1.05 || (Math.abs(z-wallZ)<.7 && x>-3 && x<9)) continue;
    const size=.06+random()**2.5*.30;
    stones.push(rock(x,-size*.12,z,size,size*between(.45,.75),size*between(.7,1),pick(['#a7a08d','#96917f','#8b8a7c']),random()));
  }
  // Bring the first tree roost into the foreground, clear of the canopy.
  const snag=limb([v(9,-.2,10.6),v(8.7,2.48,10.2),v(7.95,3.66,9.94),v(6.7,4.02,10),v(5.68,4.16,9.8),v(5.42,4.27,9.79)],
    [.23,.145,.096,.058,.034,.006],'#967457',{flare:.68,rings:42,sides:16});
  wood.push(snag.geometry);
  for(const [t,yaw] of [[.54,1.95],[.71,-.83]]) {
    perches.unshift({type:'tree',position:snag.curve.getPoint(t).add(v(0,snag.radiusAt(t)*.94,0)),yaw});
  }
  const sprouts=seeded(441);
  for(let j=0;j<6;j++) {
    const root=snag.curve.getPoint(.26+j*.043);
    const end=root.clone().add(v(.7+sprouts(),.55+sprouts(),sprouts()-.55));
    wood.push(limb([root,root.clone().lerp(end,.55).add(v(.1,-.14,.13)),end],[.067,.041,.009],trunks[1]).geometry);
    leaves.clump(sprouts,end,[.63,.44,.54],82,.39,foliage[j%5]);
  }
  scene.add(solid(wood,surfaces.bark),solid(stones,surfaces.stone),
    solid([leaves.finish()],surfaces.leaves),solid([blades.finish()],surfaces.blades));

  const tuft=new Foliage();
  for(let i=0;i<9;i++) {
    const angle=i*2.4, lean=.05+(i%4)*.055, height=.20+((i*5)%7)*.042;
    const out=v(Math.cos(angle),0,Math.sin(angle));
    const root=out.clone().multiplyScalar(.018+(i%3)*.022);
    tuft.blade(root,root.clone().addScaledVector(out,lean*.35).add(v(0,height*.62,0)),
      root.clone().addScaledVector(out,lean).add(v(0,height,0)),.017,v(out.x*.25,1,out.z*.25).normalize(),'#ffffff');
  }
  const tuftGeometry=tuft.finish();
  const tiles=new Map();
  const stamp=new T.Object3D();
  const greens=['#8d9450','#9ba058','#b5a566','#768a45','#bcaf74'].map(color=>new T.Color(color));
  const standing=perches.filter(({type})=>type==='ground').map(({position})=>position);
  for(let i=0;i<19000;i++){
    // Two thirds of the tufts grow near the default view.
    const near=i%3>0;
    const x=near?between(-20,20):between(-46,46),z=near?between(-14,16):between(-44,24);
    const patch=fractal(x*.16,z*.16,2,4);
    if(pond(x,z)<1.0 || random()>smooth(patch,.22,.52)+.15 || (Math.abs(z-wallZ)<.42 && x>-2.8 && x<8.2)) continue;
    // Leave the spots where birds land clear.
    if(standing.some(p=>(p.x-x)**2+(p.z-z)**2<.10)) continue;
    stamp.position.set(x,-.01,z);
    stamp.rotation.y=random()*6.28;
    stamp.scale.set(between(.7,1.25),between(.45,1.15),1).multiplyScalar(near?1:1.35);
    stamp.scale.z=stamp.scale.x;
    stamp.updateMatrix();
    const key=Math.floor(x/10)+','+Math.floor(z/10);
    if(!tiles.has(key)) tiles.set(key,[]);
    tiles.get(key).push({matrix:stamp.matrix.clone(),color:greens[Math.min(4,Math.floor((1-patch)*4+random()*1.8))]});
  }
  // Random placement order makes a prefix of the instances a representative
  // sample at a distance. Layer 1 omits subpixel blades from the water pass.
  const patches=[];
  for(const instances of tiles.values()) {
    const grass=new T.InstancedMesh(tuftGeometry,surfaces.grass,instances.length);
    instances.forEach(({matrix,color},i)=>{
      grass.setMatrixAt(i,matrix);
      grass.setColorAt(i,color);
    });
    grass.computeBoundingSphere();
    grass.boundingSphere.radius+=.2;
    grass.layers.set(1);
    grass.receiveShadow=true;
    patches.push(grass);
    scene.add(grass);
  }
  function detail(camera,quality) {
    for(const grass of patches) {
      const distance=grass.boundingSphere.center.distanceTo(camera.position);
      const density=1-.93*smooth(distance,14,52);
      grass.count=Math.ceil(grass.instanceMatrix.count*density*quality);
    }
  }

  const pollenGeometry=new T.BufferGeometry();
  const motes=new Float32Array(450*3);
  const seeds=seeded(62);
  for(let i=0;i<motes.length;i+=3) motes.set([seeds()*30-15,seeds()*7,seeds()*21-9],i);
  pollenGeometry.setAttribute('position',new T.BufferAttribute(motes,3));
  const pollen=new T.Points(pollenGeometry,new T.PointsMaterial({
    color:'#ffe5a4',transparent:true,opacity:.42,depthWrite:false,size:.026
  }));
  pollen.layers.set(1);
  scene.add(pollen);

  const lowWaves=waterNormals?.clone();
  lowWaves?.repeat.set(4,3);
  const still=new T.MeshStandardMaterial({color:0x395c54,roughness:.28,normalMap:lowWaves??null});
  still.normalScale.setScalar(.24);
  const mirror=water.material,reflect=water.onBeforeRender;
  // Expand damped rings around up to four swimmers in the reflected water.
  const swimmers=Array.from({length:4},()=>new T.Vector2(1000,1000));
  mirror.uniforms.swimmers={value:swimmers};
  mirror.fragmentShader='uniform vec2 swimmers[4];\n'+mirror.fragmentShader.replace(
    'vec3 diffuseLight =',`
      for(int i=0;i<4;i++) {
        vec2 delta=worldPosition.xz-swimmers[i];
        float d=length(delta);
        if(d<1.6) {
          float fade=smoothstep(.09,.24,d)*(1.-smoothstep(.24,1.6,d));
          surfaceNormal.xz+=.085*fade*sin(28.*d-time*33.)*delta/max(d,.001);
        }
      }
      surfaceNormal=normalize(surfaceNormal);
      vec3 diffuseLight =`);
  function wakes(birds) {
    let i=0;
    if(movingWater) for(const bird of birds) {
      if(!bird.action.swimming || bird.action.submerged) continue;
      const {x,z}=bird.loop.position;
      swimmers[i++].set(x,z);
      if(i===swimmers.length) break;
    }
    while(i<swimmers.length) swimmers[i++].set(1000,1000);
  }
  let breeze=true,movingWater=true;
  function effects({mist,sway,reflections,particles,ripples,shadows}) {
    pollen.visible=particles;
    sun.castShadow=shadows;
    mirror.uniforms.distortionScale.value=ripples?.31:0;
    movingWater=ripples;
    scene.fog.density=mist?.0108:0;
    breeze=sway;
    water.material=reflections?mirror:still;
    water.onBeforeRender=reflections?reflect:()=>{};
  }

  function update(seconds) {
    if(breeze) wind.value+=seconds;
    if(movingWater) {
      mirror.uniforms.time.value+=seconds*.45;
      if(lowWaves) lowWaves.offset.x+=seconds*.021;
    }
    if(pollen.visible) {
      for(let i=0;i<motes.length;i+=3) {
        motes[i]+=seconds*(breeze?.20:.02);
        if(motes[i]>15) motes[i]-=30;
        motes[i+1]+=seconds*(.081+.12*Math.sin(wind.value+i));
        if(motes[i+1]>7) motes[i+1]-=7;
      }
      pollenGeometry.attributes.position.needsUpdate=true;
    }
  }

  function setLight(name) {
    const colors=palettes[name];
    sun.color.set(colors.light);
    sun.intensity=colors.key;
    sun.position.set(...colors.sunPos);
    ambient.color.set(colors.sky);
    ambient.groundColor.set(colors.ground);
    ambient.intensity=colors.fill;
    scene.fog.color.set(colors.haze);
    const {upper,lower,haze,cloud,shade,cover,sunColor,sunDir}=sky.material.uniforms;
    for (const [uniform,color] of [[upper,colors.upper],[lower,colors.lower],[haze,colors.haze],[cloud,colors.cloud],[shade,colors.shade],[sunColor,colors.sun]]) uniform.value.set(color);
    cover.value=colors.cover;
    sunDir.value.copy(sun.position).normalize();
    aimSun(sun.position,sun.color,colors.key);
    const {sunDirection,sunColor:glint,waterColor}=mirror.uniforms;
    sunDirection.value.copy(sunDir.value);
    glint.value.set(colors.light);
    waterColor.value.set(colors.water);
  }

  setLight('dawn');
  return {perches,setLight,update,effects,detail,wakes};
}
