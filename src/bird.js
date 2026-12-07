import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBill } from './bill.js';

const forms = {
  // Body width, height and length, wing radius, bill length, tail length, leg height, flap rate
  songbird:  [.12,.14,.22,.49,.11,.23,.12, 7],
  myna:      [.14,.15,.24,.48,.14,.23,.12, 6],
  crow:      [.14,.16,.26,.57,.17,.24,.12, 4.4],
  dove:      [.16,.17,.25,.54,.09,.28,.10, 6],
  parrot:    [.13,.15,.23,.48,.08,.47,.11, 5.6],
  sunbird:   [.11,.13,.21,.45,.18,.22,.11, 9],
  swift:     [.09,.10,.21,.66,.05,.25,.07, 8],
  raptor:    [.13,.15,.24,.73,.08,.26,.13, 3.5],
  kingfisher:[.14,.15,.21,.45,.24,.13,.08, 7.5],
  peafowl:   [.16,.17,.26,.53,.08,.46,.23, 4],
  heron:     [.12,.15,.23,.67,.22,.15,.30, 3.2],
  cormorant: [.13,.14,.26,.64,.20,.22,.12, 4.6],
  ibis:      [.13,.14,.24,.68,.28,.16,.27, 3.5],
  stork:     [.14,.16,.24,.72,.23,.18,.32, 2.8],
  wader:     [.13,.15,.22,.55,.12,.19,.23, 5],
  flamingo:  [.12,.15,.24,.68,.12,.17,.48, 3.2]
};
const longNeckForms=new Set(['heron','cormorant','ibis','stork','flamingo','peafowl']);
const sphere = new T.SphereGeometry(1, 16, 10);
const cylinder = new T.CylinderGeometry(.67, 1, 1, 8);
const q = new T.Quaternion();
const up = new T.Vector3(0, 1, 0);
const material = new T.MeshStandardMaterial({ vertexColors:true, roughness:.79, side:T.DoubleSide });
const iridescent = new T.MeshPhysicalMaterial({vertexColors:true, roughness:.42, iridescence:.72, iridescenceIOR:1.34, iridescenceThicknessRange:[145,315]});
const modelCache = new WeakMap();
const V = (x,y,z) => new T.Vector3(x,y,z);

class Parts {
  geometry = [];

  add(shape, color) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.deleteAttribute('uv');
    const tint = new T.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    this.geometry.push(geometry);
  }

  oval(x,y,z,sx,sy,sz,color) {
    this.add(sphere.clone().scale(sx,sy,sz).translate(x,y,z), color);
  }

  rod(from, to, radius, color) {
    if (radius <= 0) return;
    const vector = to.clone().sub(from);
    const center = from.clone().lerp(to,.5);
    q.setFromUnitVectors(up, vector.clone().normalize());
    this.add(cylinder.clone().scale(radius,vector.length(),radius)
      .applyQuaternion(q).translate(center.x,center.y,center.z), color);
  }

  feather(base, tip, width, color) {
    const line=tip.clone().sub(base);
    const cross=V(line.z,0,-line.x).normalize();
    const sections=[[0,.25],[.24,.76],[.57,1],[.81,.89],[.94,.49],[1,0]];
    const points=sections.map(([along,breadth])=>{
      const center=base.clone().addScaledVector(line,along);
      const edge=width*breadth;
      return [center.clone().addScaledVector(cross,edge),
        center.clone().add(V(0,edge*.23,0)),
        center.clone().addScaledVector(cross,-edge)];
    });
    const vertices=[];
    for(let i=1;i<points.length;i++){
      for(let side=0;side<2;side++){
        const a=points[i-1][side], b=points[i][side], c=points[i-1][side+1], d=points[i][side+1];
        vertices.push(...a,...b,...c);
        if(i<points.length-1) vertices.push(...b,...d,...c);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    this.add(geometry,color);
  }

  finish() {
    return mergeGeometries(this.geometry);
  }
}

function curve(parts, points, radius, color) {
  const path = new T.CatmullRomCurve3(points);
  parts.add(new T.TubeGeometry(path, 12, radius, 8, false), color);
}

function tint(color, factor) {
  return new T.Color(color).multiplyScalar(factor);
}

function bodyShell(w,h,l,back,belly) {
  const geometry=new T.SphereGeometry(1,28,18).toNonIndexed();
  const positions=geometry.attributes.position;
  const colors=new Float32Array(positions.count*3);
  const dorsal=new T.Color(back);
  const ventral=new T.Color(belly);
  const color=new T.Color();
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const taper=1+z*.22;
    const breast=z*.28+Math.max(0,-y)*.74;
    const transition=T.MathUtils.smoothstep(breast,.13,.52);
    color.copy(dorsal).lerp(ventral,transition).multiplyScalar(.92+Math.abs(z)*.07);
    color.toArray(colors,i*3);
    positions.setXYZ(i,x*w*taper,y*h*taper+z*h*.19,z*l);
  }
  geometry.computeVertexNormals();
  // Preserve smooth normals across the seam of the non-indexed UV sphere.
  const normals=geometry.attributes.normal;
  for(let i=0;i<positions.count;i++){
    const z=positions.getZ(i)/l;
    const taper=1+z*.22;
    const x=positions.getX(i)/(w*taper);
    const y=(positions.getY(i)-z*h*.19)/(h*taper);
    const nx=x/(w*taper);
    const ny=y/(h*taper);
    const nz=(z-(x*x+y*y)*.22/taper-y*.19/taper)/l;
    const length=Math.hypot(nx,ny,nz);
    normals.setXYZ(i,nx/length,ny/length,nz/length);
  }
  geometry.deleteAttribute('uv');
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  return geometry;
}

function taperedBill(parts,base,tip,width,arch,color,{curve=1,tipColor=color}={}) {
  const shape=[[0,1],[.23,.91],[.52,.64],[.80,.33],[.96,.14],[1,.035]];
  const point=(along,radius,angle)=>{
    const x=Math.cos(angle)*width*radius;
    const y=base.y+(tip.y-base.y)*along**curve+Math.sin(angle)*width*radius*.69+Math.sin(Math.PI*along)*arch;
    return V(x,y,T.MathUtils.lerp(base.z,tip.z,along));
  };
  for(let j=1;j<shape.length;j++){
    const vertices=[];
    for(let i=0;i<12;i++){
      const left=i*Math.PI/6;
      const right=(i+1)*Math.PI/6;
      const a=point(...shape[j-1],left),b=point(...shape[j-1],right);
      const c=point(...shape[j],left),d=point(...shape[j],right);
      vertices.push(...a,...b,...c,...b,...d,...c);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    parts.add(geometry,j>=3?tipColor:color);
  }
}

function neckMarkings(parts,s,xRadius,headY,headZ,headSize) {
  const centerY=headY*.64;
  const centerZ=headZ*.73;
  const vertical=headSize*1.21;
  for(const side of [-1,1]){
    const surface=(y,z,pad=0)=>{
      const section=Math.max(.04,1-((y-centerY)/vertical)**2-((z-centerZ)/headSize)**2);
      return V(side*(Math.sqrt(section)*xRadius+pad),y,z);
    };
    if(s.neckRing){
      const line=[surface(centerY-.058,centerZ+.054,.016),surface(centerY-.017,centerZ+.016,.014),
        surface(centerY+.028,centerZ-.016,.013),surface(centerY+.056,centerZ-.036,.009)];
      curve(parts,line,.008,s.neckRing);
      curve(parts,line.map(p=>p.clone().add(V(0,-.009,0))),.006,'#324c35');
    }
    if(s.spots){
      const ink=new T.Color(s.neck);
      const slope=s.id==='spotted-dove'?-.62:-.35;
      for(let i=0;i<4;i++){
        const z=centerZ-.051+i*.023;
        for(let j=0;j<4;j++){
          const y=centerY+.037+j*.022+(z-centerZ)*slope;
          const point=surface(y,z,.006);
          if(i===0 || j===0) parts.oval(...point,.011,.018,.018,ink);
          parts.oval(point.x+side*.007,point.y,point.z,.008,.007,.008,s.spots);
        }
      }
    }
  }
}

function createParts(s,flight) {
  const [baseWidth,baseHeight,baseLength,span,baseBill,tail,leg] = forms[s.form];
  const w=baseWidth*(s.bulk??1)*.93;
  const h=baseHeight*(s.form==='dove'?.96:.87);
  const l=baseLength*(s.form==='crow'?1.09:1.04);
  const bill=baseBill*(s.billLength??1);
  const [back,head,belly,wing,beak,foot] = s.colors;
  const form = s.form;
  const longNeck=longNeckForms.has(form);
  const extraNeck = ({heron:.23,cormorant:.15,ibis:.18,stork:.21,flamingo:.42,peafowl:.22})[form] ?? 0;
  const headSize = s.headSize ?? (form === 'kingfisher' ? .104 : form === 'peafowl' ? .073 : .087);
  const forwardNeck=flight && ['cormorant','ibis','stork','flamingo'].includes(form);
  const tucked=flight && form==='heron';
  const headY=forwardNeck?h*.40:tucked?h*1.06:h*.78+extraNeck;
  const headZ=forwardNeck?l+extraNeck*(form==='flamingo'?1.38:1.1):l*.81+(longNeck?.03:0);
  const neckBase=V(0,h*.12,l*.57);
  const neck=new Parts();
  const body = new Parts();
  const gloss = s.iridescence ? new Parts() : null;
  body.geometry.push(bodyShell(w,h,l,back,belly));
  if (longNeck) {
    let bend=[V(0,h*.63,l*.91),V(0,headY*.77,headZ-.082)];
    if (tucked) bend=[V(0,h*.54,l*.98),V(0,h*.98,l*.53)];
    if (forwardNeck) bend=[V(0,h*.33,headZ*.53),V(0,h*.43,headZ*.79)];
    const radius=headSize*(form==='flamingo'?.36:form==='heron'?.44:.53);
    curve(neck,[neckBase,...bend,V(0,headY,headZ)].map(point=>point.clone().sub(neckBase)),radius,s.neck??belly);
  } else {
    (gloss??body).oval(0,headY*.64,headZ*.72,headSize*.98,headSize*1.21,headSize,s.neck??head);
    if (gloss) {
      for (const side of [-1,1]) {
        gloss.oval(side*headSize*.65,headY*.55,headZ*.81,headSize*.39,headSize*.53,headSize*.70,'#406b62');
        gloss.oval(side*headSize*.64,headY*.80,headZ*.71,headSize*.38,headSize*.34,headSize*.65,'#615779');
      }
    }
  }
  if (s.neckRing || s.spots) neckMarkings(body,s,headSize*.98,headY,headZ,headSize);
  if (s.scruff) {
    for (const side of [-1,1]) for (let i=0;i<6;i++) {
      body.feather(V(side*w*.46,h*.73,-.03-i*.022),V(side*w*.90,h*.48,-.10-i*.022),.022,tint(s.scruff,.74+(i%3)*.10));
    }
  }
  if (s.throat) (gloss??body).oval(0,headY-.075,headZ+.037,headSize*.73,headSize*.86,headSize*.61,s.throat);
  if (s.breastBars) {
    for (let i=0;i<7;i++) {
      const y=-h*.69+i*h*.18;
      const depth=l*.47+Math.sqrt(Math.max(0,1-((y-h*.18)/(h*.86))**2))*l*.50;
      const halfWidth=w*(.44+i*.028);
      curve(body,[V(-halfWidth,y,depth-.020),V(-halfWidth*.5,y-.004,depth+.006),V(0,y-.006,depth+.010),V(halfWidth*.5,y-.004,depth+.006),V(halfWidth,y,depth-.020)],.006,s.breastBars);
    }
  }
  if (s.vent) body.oval(0,-h*.57,-l*.72,w*.49,h*.44,l*.33,s.vent);
  const skull = new Parts();
  skull.oval(0,0,0,headSize*.91,headSize,headSize*1.13,head);
  if (s.crown) skull.oval(0,headSize*.68,headSize*.40,headSize*.51,headSize*.34,headSize*.51,s.crown);
  for (const side of [-1,1]) {
    if (s.cheek) skull.oval(side*headSize*.72,-.023,.019,headSize*.25,headSize*.44,headSize*.69,s.cheek);
    if (s.eyePatch) skull.oval(side*headSize*.85,.015,.033,headSize*.22,headSize*.32,headSize*.60,s.eyePatch);
    if (s.wattle) skull.oval(side*headSize*.74,.004,.065,.023,.015,.031,s.wattle);
    if (s.faceSpot) skull.oval(side*headSize*.97,.004,-.026,.010,.014,.015,s.faceSpot);
    skull.oval(side*headSize*.89,.018,.046,.014,.017,.016,s.iris??'#39302b');
    skull.oval(side*headSize*.99,.019,.050,.010,.012,.011,'#13171b');
    skull.oval(side*headSize*1.08,.024,.053,.0035,.004,.004,'#f0e5cd');
  }
  const modeledBill=createBill(s,headSize);
  if (!modeledBill) {
    const billBase = V(0,-.020,headSize*.81);
    const billTip = V(0,-.026,headSize*.81+bill);
    const hook = ['parrot','raptor','flamingo'].includes(form);
    const curved = ['ibis','sunbird','cormorant'].includes(form);
    const billWidth = headSize*(form==='parrot'?.55:form==='swift'?.40:.33)*(s.billDepth??1);
    if (s.openBill) {
      const upper=V(0,.004,billBase.z+bill*.55);
      const lower=V(0,-.068,billBase.z+bill*.57);
      skull.rod(billBase,upper,billWidth*.83,beak);
      skull.rod(upper,billTip,billWidth*.71,beak);
      skull.rod(billBase,lower,billWidth*.62,beak);
      skull.rod(lower,billTip,billWidth*.46,beak);
    } else if (curved || hook) {
      billTip.y-=form==='ibis'?.12:hook?.055:.032;
      const tipColor=form==='flamingo'?'#352e38':beak;
      taperedBill(skull,billBase,billTip,billWidth,hook?.026:.014,beak,{curve:hook?2.65:1.85,tipColor});
    } else {
      taperedBill(skull,billBase,billTip,billWidth,s.billArch??.008,beak);
    }
    if (s.cere) skull.oval(0,-.002,headSize*.96,.023,.017,.021,s.cere);
  }
  if (s.crest) {
    for (let i=0; i<4; i++) {
      const x = (i-1.5)*.022;
      const crestHeight=s.crestHeight??(form==='peafowl'?.109:.061);
      const tip = V(x*1.35,headSize+crestHeight-Math.abs(x),-.058);
      skull.rod(V(x*.33,headSize*.67,.005),tip,.009,s.crest);
      if (form==='peafowl') skull.oval(tip.x,tip.y,tip.z,.013,.013,.010,s.crest);
    }
  }

  const tailParts = new Parts();
  for (let i=-4;i<=4;i++) {
    const spread = Math.abs(i)/4;
    const fork=s.forkDepth??(s.fork?.45:0);
    const streamer=s.centralStreamers ? Math.abs(i)===1 : Math.abs(i)===4;
    const stream=streamer?s.streamers??0:0;
    const distance=tail*(s.tail??1)*(fork?1-fork*(1-spread):1-spread*.22)+stream;
    const layer=Math.abs(i)*.0023;
    tailParts.feather(V(i*.009,layer,0),V(i*(fork?.033:.027),-.015+layer,-distance),stream?.013:.024,tint(s.tailColor??wing,.88+spread*.15));
  }
  const train=s.train?new Parts():null;
  if (train) {
    for(let i=-13;i<=13;i++) {
      const angle=i*.078;
      const length=.84+Math.cos(i*.8)*.10;
      const x=Math.sin(angle)*length;
      const z=-Math.cos(angle)*length;
      train.feather(V(0,0,0),V(x,0,z-.044),.040,tint('#537a42',.83+Math.abs(i)*.034));
      train.oval(x,.008,z+.041,.030,.009,.033,'#ac9b49');
      train.oval(x,.016,z+.041,.022,.004,.022,'#257a8e');
      train.oval(x,.019,z+.041,.011,.003,.013,'#2c345c');
    }
  }

  const feet = [-1,1].map(side=>{
    const parts=new Parts();
    const top = V(0,.039,-.027);
    const joint = V(0,-leg*.53,-.036);
    const ankle = V(0,-leg,0);
    const thickness = leg>.2?.011:.013;
    parts.rod(top,joint,thickness*1.23,foot);
    parts.rod(joint,ankle,thickness,foot);
    for(let i=-1;i<=1;i++) {
      const knuckle = V(i*.018,-leg-.003,.037);
      parts.rod(ankle,knuckle,thickness*.71,s.feet??foot);
      parts.rod(knuckle,V(i*.030,-leg-.012,.059),thickness*.51,s.feet??foot);
    }
    parts.rod(ankle,V(0,-leg-.010,-.038),thickness*.55,s.feet??foot);
    return {x:side*w*.46,geometry:parts.finish()};
  });

  function makeWing(side, folded) {
    const parts = new Parts();
    const shape = folded ? .45 : 1;
    const reach = (x,z) => V(side*x*shape,0,z);
    const sweep = form==='swift'?.22:form==='raptor'?.065:0;
    const main = folded ? s.folded??wing : wing;
    parts.oval(side*span*.30*shape,.002,folded?-.072:-.010,span*.40*shape,.043,folded?.128:.103,main);
    for(let i=0;i<12;i++) {
      const f = i/11;
      const tipX = span*(.11+.89*f);
      const finger=form==='raptor' && f>.58 && !folded ? (i%3)*.018+.016 : 0;
      const tipZ = folded ? -.26-.105*f : -.24+.235*(f**1.6)-sweep*f-finger;
      const patch=!folded && s.flightPatch && f>.32 && f<.73;
      const color = patch?s.flightPatch:(f>.60 && s.tips)?s.tips:tint(main,.64+(i%3)*.062+f*.18);
      const layer=V(0,(11-i)*.0024,0);
      parts.feather(reach(tipX*.56,.047-f*.037).add(layer),reach(tipX,tipZ).add(layer),(.052-finger*.48)*shape,color);
    }
    for(let i=0;i<8;i++) {
      const f = i/7;
      const x = span*(.08+.58*f);
      const z = folded?-.068:.020;
      parts.feather(reach(x,z+.067).add(V(0,.027,0)),reach(x+span*.16,z-.125+f*.055).add(V(0,.027,0)),
        .039*shape,s.bar && i<6?tint(s.bar,.76+f*.23):tint(main,1.0+(i%2)*.13));
      if (s.doubleBar && i<6) parts.feather(reach(x,z-.044).add(V(0,.032,0)),reach(x+span*.15,z-.185).add(V(0,.027,0)),.028*shape,s.bar);
    }
    return parts.finish();
  }

  return {w,h,l,leg,headY,headZ,bill:modeledBill,neckBase,neck:longNeck?neck.finish():null,body:body.finish(),skull:skull.finish(),tail:tailParts.finish(),feet,train:train?.finish(),gloss:gloss?.finish(),
    wings:[makeWing(-1,false),makeWing(1,false)], folded:[makeWing(-1,true),makeWing(1,true)]};
}

export function makeBird(spec, {flight=true, cinematicScale=1, spread=false}={}) {
  if (!modelCache.has(spec)) modelCache.set(spec,new Map());
  const models=modelCache.get(spec);
  const anatomy=flight && longNeckForms.has(spec.form);
  if (!models.has(anatomy)) models.set(anatomy,createParts(spec,anatomy));
  const model=models.get(anatomy);
  const root = new T.Group();
  root.name = spec.id;
  const attach = (name, geometry, x=0,y=0,z=0,finish=material,parent=root) => {
    const mesh = new T.Mesh(geometry,finish);
    mesh.name = name;
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  };
  attach('Body', model.body);
  const neck=model.neck?attach('Neck',model.neck,...model.neckBase):null;
  const head = attach('Head',model.skull,0,model.headY-(neck?model.neckBase.y:0),model.headZ-(neck?model.neckBase.z:0),material,neck??root);
  if (model.bill) attach('Bill',model.bill,0,0,0,material,head);
  const tail = attach('Tail',model.tail,0,.016,-model.l*.77);
  const train=model.train?attach('Train',model.train,0,.012,-model.l*.73):null;
  if (train) train.scale.x=.25;
  if (model.gloss) attach('NeckSheen',model.gloss,0,0,0,iridescent);
  const legs=new T.Group();
  legs.name='Legs';
  legs.position.set(0,-model.h*.69,.011);
  root.add(legs);
  const feet=model.feet.map(({x,geometry},i)=>attach(i?'RightFoot':'LeftFoot',geometry,x,0,0,material,legs));
  const wings = (flight||spread?model.wings:model.folded).map((geometry,i) => {
    const side = i*2-1;
    const mesh = attach(i===0?'LeftWing':'RightWing',geometry,side*model.w*.60,model.h*.40,.035);
    if (!flight) {
      mesh.rotation.z=side*(spread?.26:-.93);
      mesh.rotation.y=side*(spread?-.14:.47);
    }
    return mesh;
  });
  const size = (spec.length/(2.4*model.l+forms[spec.form][5]*(spec.tail??1)))/100 * cinematicScale;
  root.scale.setScalar(size);
  root.userData.groundClearance = (model.leg+model.h*.69+.012)*size;
  root.userData.species = spec.name;
  root.userData.scientificName = spec.scientific;
  return {root, head, neck, tail, legs, feet, train, wings, spec, flight, spread};
}

export function wingbeatDuration(spec) {
  return 1/forms[spec.form][7];
}

export function poseBird(bird,time,phase=0,power=1,landing=0,activity={}) {
  if (!bird.flight) {
    const idle = time*Math.PI/6;
    bird.head.rotation.y = Math.sin(idle*3+phase)*.12 + Math.sin(idle+phase)*.12;
    bird.head.rotation.x = Math.sin(idle*4+phase)*.06;
    bird.tail.rotation.x = (bird.spec.tailLift??.08)+Math.sin(idle*2+phase)*.05;
    if (bird.spec.tailFlick) bird.tail.rotation.x+=Math.max(0,Math.sin(idle*9+phase))**5*bird.spec.tailFlick;
    if (bird.train) {
      const display=activity.display??Math.max(0,Math.sin(idle))**6;
      bird.train.rotation.x=.06+display*1.26;
      bird.train.scale.x=.25+display*.75;
    }
    if (bird.spec.ground==='wag') bird.tail.rotation.x+=Math.sin(idle*17+phase)*.24;
    bird.head.rotation.x+=activity.feed??0;
    if (bird.neck) bird.neck.rotation.x=activity.neck??0;
    if (bird.spread) bird.wings.forEach((wing,i)=>{wing.rotation.z=(i*2-1)*(.26+Math.sin(idle*11+phase)*.045);});
    if (activity.gait) {
      const {gait,step}=activity;
      bird.feet.forEach((foot,i)=>{foot.rotation.x=Math.sin(step+(i && gait!=='hop'?Math.PI:0))*.42;});
      if (gait==='bob') bird.head.rotation.x+=Math.sin(step*2)*.20;
    } else {
      bird.feet.forEach(foot=>{foot.rotation.x=0;});
    }
    return;
  }
  const flap = Math.sin(time*forms[bird.spec.form][7]*Math.PI*2+phase);
  bird.wings.forEach((mesh,i) => {
    const side=i*2-1;
    mesh.rotation.z = side * (.08 + flap*.88*power + landing*.23);
    mesh.rotation.y = side * (.035 + Math.cos(time*forms[bird.spec.form][7]*Math.PI*2+phase)*.14*power);
  });
  bird.head.rotation.x = -.10 + flap*.035*power;
  bird.tail.rotation.x = -.13 + flap*.12*power + landing*.28;
  const trailing=['heron','ibis','stork','flamingo','cormorant'].includes(bird.spec.form);
  bird.legs.rotation.x=(trailing?1.53:1.25)*(1-landing);
  if (bird.neck) bird.neck.rotation.x=flap*.038*power-landing*.13;
  if (bird.train) bird.train.rotation.x=-.09;
}
