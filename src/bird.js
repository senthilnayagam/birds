import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBill } from './bill.js';
import { cornea, down, grain, loft, materials, pointedVane, splitLoft, squareVane, vane } from './plumage.js';

const forms = {
  // Body width, height and length, wing radius, tail length, leg height, flap rate
songbird:  [.12,.14,.22,.49,.23,.12, 7],
myna:      [.14,.15,.24,.48,.23,.12, 6],
crow:      [.14,.16,.26,.57,.24,.12, 4.4],
dove:      [.16,.17,.25,.54,.28,.10, 6],
parrot:    [.13,.15,.23,.48,.47,.11, 5.6],
sunbird:   [.11,.13,.21,.45,.22,.11, 9],
swift:     [.09,.10,.21,.66,.25,.07, 8],
raptor:    [.13,.15,.24,.73,.26,.13, 3.5],
kingfisher:[.14,.15,.21,.45,.13,.08, 7.5],
peafowl:   [.16,.17,.26,.53,.46,.23, 4],
heron:     [.12,.15,.23,.67,.15,.30, 3.2],
cormorant: [.13,.14,.26,.64,.22,.12, 4.6],
ibis:      [.13,.14,.24,.68,.16,.27, 3.5],
stork:     [.14,.16,.24,.72,.18,.32, 2.8],
wader:     [.13,.15,.22,.55,.19,.23, 5],
flamingo:  [.12,.15,.24,.68,.17,.48, 3.2],
crane:     [.145,.18,.26,.80,.18,.46, 3.0],
puffin:    [.157,.205,.21,.43,.13,.09, 8.5],
hummingbird:[.084,.103,.17,.39,.14,.066, 43],
toucan:    [.142,.16,.24,.54,.23,.115, 5.4],
condor:    [.15,.17,.28,.96,.25,.14, 2.5],
seabird:   [.12,.14,.245,.68,.20,.105, 5.2],
tern:      [.099,.115,.215,.67,.24,.08, 6.1]
};
// Wingbeat character. amp: half the stroke angle. lift: dihedral. flex: wrist fold on the upstroke.
// sweep: how far the wing is held back. down: extra time in the downstroke. twist: feathering of the
// wing. tips: upturned hand in a glide.
const beatDefaults={amp:.84,lift:.10,flex:.80,sweep:.04,down:.12,twist:.30,tips:.04};
const beats=Object.fromEntries(Object.entries({
  songbird:{amp:.94,flex:1},
  crow:{amp:.70,flex:.70,down:.16},
  dove:{amp:1.0,flex:.92,lift:.14},
  parrot:{amp:.62,flex:.45,lift:.02},
  sunbird:{amp:.96,flex:.90},
  swift:{amp:.66,flex:.22,sweep:.16,lift:.03},
  raptor:{amp:.60,flex:.62,down:.18,lift:.08,tips:.14},
  peafowl:{amp:.98,flex:.85},
  heron:{amp:.62,flex:.60,down:.18,lift:.06,tips:-.10},
  cormorant:{amp:.62,flex:.45,lift:.05},
  ibis:{amp:.60,flex:.48},
  stork:{amp:.58,flex:.52,down:.18,tips:.10},
  flamingo:{amp:.60,flex:.36},
  crane:{amp:.58,flex:.50,down:.24,tips:.10},
  puffin:{amp:.66,flex:.22,lift:.05},
  hummingbird:{amp:1.0,flex:.25,down:0,hover:true},
  toucan:{amp:.80,flex:.75},
  condor:{amp:.50,flex:.42,down:.22,lift:.12,tips:.20},
  seabird:{amp:.56,flex:.42,sweep:.09,lift:.04,tips:-.06},
  tern:{amp:.80,flex:.60,sweep:.10}
}).map(([form,beat])=>[form,{...beatDefaults,...beat}]));
const stroke=new T.Euler();
const sideways=new T.Vector3(1,0,0);
const longNeckForms=new Set(['heron','cormorant','ibis','stork','flamingo','peafowl','crane']);
const trailingLegForms=new Set(['heron','ibis','stork','flamingo','wader','crane']);
const sphere = new T.SphereGeometry(1, 16, 10);
const cylinder = new T.CylinderGeometry(.67, 1, 1, 8);
const q = new T.Quaternion();
const up = new T.Vector3(0, 1, 0);
// Nose-up lean of the torso at rest, in radians. Flight models stay level.
const posture={songbird:.42,myna:.42,crow:.32,dove:.24,parrot:.62,sunbird:.40,swift:.10,raptor:.72,kingfisher:.66,
  peafowl:.12,heron:.34,cormorant:.62,ibis:.16,stork:.24,wader:.12,flamingo:.12,crane:.14,puffin:.80,hummingbird:.55,
  toucan:.48,condor:.42,seabird:.10,tern:.06};
const modelCache = new WeakMap();
const V = (x,y,z) => new T.Vector3(x,y,z);
const smooth = T.MathUtils.smoothstep;

class Parts {
  geometry = [];

  add(shape, color) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    const tint = new T.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!geometry.attributes.uv) {
      geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2));
    }
    this.geometry.push(geometry);
  }

  painted(geometry) {
    this.geometry.push(geometry.index?geometry.toNonIndexed():geometry);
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

  feather(base, tip, width, color, style) {
    this.painted(vane(along=>({point:base.clone().lerp(tip,along),normal:up}),width,color,style));
  }

  finish() {
    return mergeGeometries(this.geometry);
  }
}

function tint(color, factor) {
  return new T.Color(color).multiplyScalar(factor);
}

// Blend weight of a soft-edged oval region, used to paint markings onto the head.
function region(point,center,radius) {
  const distance=Math.hypot(...point.map((value,i)=>(value-center[i])/radius[i]));
  return 1-smooth(distance,.70,1.08);
}

function paintHead(s,size) {
  const base=new T.Color(s.colors[1]);
  // Regions use head-radius units: sideways, up, toward the bill.
  const marks=[
    [s.nape,[0,.05,-.95],[1.2,1.1,.85]],
    [s.cap,[0,.95,-.10],[1.25,.80,1.25]],
    [s.crown,[0,.72,.52],[.75,.48,.55]],
    [s.throat,[0,-.80,.45],[.72,.62,.80]],
    [s.cheek,[.76,-.26,.20],[.62,.46,.62]],
    [s.chin,[0,-.72,.62],[.62,.44,.50]],
    [s.eyePatch,[.86,.14,.24],[.55,.27,.50].map(value=>value*(s.eyePatchSize??1))],
    [s.lore,[.60,.05,.74],[.42,.17,.30]],
    [s.faceMask,[.42,-.08,.78],[.62,.46,.42]],
    [s.brow,[.70,.50,.16],[.55,.15,.78]],
    [s.faceSpot,[.92,-.10,-.10],[.45,.17,.20]]
  ].filter(([color])=>color).map(([color,...shape])=>[new T.Color(color),...shape]);
  return (color,{x,y,z,noise})=>{
    const point=[Math.abs(x)/size,y/size,z/size];
    color.copy(base).multiplyScalar(.95+noise*.09);
    for (const [mark,center,radius] of marks) color.lerp(mark,region(point,center,radius));
    // Dark lore and eyelid seat the eye in the plumage.
    color.multiplyScalar(1-(s.eyePatch?.12:.55)*region(point,[.80,.17,.40],[.5,.19,.19]));
  };
}

function createParts(s,flight,detailed) {
  const [baseWidth,baseHeight,baseLength,span,tail,baseLeg] = forms[s.form];
  const leg=baseLeg*(s.legScale??1);
  const form = s.form;
  const slim=s.slim??.94;
  const w=baseWidth*(s.bulk??1)*.84*slim;
  const h=baseHeight*.83*slim;
  const l=baseLength*1.06*(s.stretch??1);
  const [back,head,belly,wing,,foot] = s.colors;
  const longNeck=longNeckForms.has(form);
  const extraNeck = (({heron:.23,cormorant:.15,ibis:.18,stork:.21,flamingo:.42,peafowl:.22,crane:.32})[form] ?? 0)*(s.neckScale??1);
  const headSize = (s.headSize ?? (form === 'kingfisher' ? .104 : form === 'peafowl' ? .073 : .087))*(longNeck?.68:form==='raptor'?.77:.82)*(s.headScale??.94);
  const restLean=s.posture??(s.ground==='wag'?.16:posture[form]);
  const lean=flight?0:restLean;
  // Tilt torso coordinates around the hips. The legs stay upright.
  const place=(x,y,z)=>V(x,y*Math.cos(lean)+z*Math.sin(lean),z*Math.cos(lean)-y*Math.sin(lean));
  const forwardNeck=flight && ['cormorant','ibis','stork','flamingo','crane'].includes(form);
  const tucked=flight && form==='heron';
  const neckBase=place(0,h*.20,l*.66);
  const shoulder=place(0,h*.16,l*.74);
  let headY,headZ;
  if (longNeck) {
    headY=forwardNeck?h*.40:tucked?h*1.06:Math.max(h*.78,neckBase.y+h*.15)+extraNeck;
    headZ=forwardNeck?l+extraNeck*(form==='flamingo'?1.38:1.1):tucked?l*.84:Math.max(l*.81+.03,neckBase.z+.05);
  } else {
    headY=flight?h*.36:shoulder.y+headSize*(.70+(s.neckLift??0))+h*.10;
    headZ=flight?l*.74+headSize*1.05:shoulder.z+headSize*.62;
  }

  // Half width and height of the torso, tail to breast, as fractions of its size.
  const torso=[[-1.06,.22,.03],[-.96,.20,.17],[-.72,.14,.47],[-.38,.05,.82],[0,0,1],[.36,.02,.99],[.66,.10,.80]];
  const sections=torso.map(([z,y,r])=>{
    const point=place(0,h*y,l*z);
    return [point.y,point.z,w*r,h*r];
  });
  if (longNeck) {
    for (const [z,y,r] of [[.86,.16,.52],[.98,.20,.22],[1.01,.21,.02]]) {
      const point=place(0,h*y,l*z);
      sections.push([point.y,point.z,w*r,h*r]);
    }
  } else {
    sections.push([T.MathUtils.lerp(shoulder.y,headY,.42),T.MathUtils.lerp(shoulder.z,headZ,.42),
      Math.max(w*.56,headSize*.87),Math.max(h*.55,headSize*.89)]);
    sections.push([headY-headSize*.06,headZ-headSize*.10,headSize*.72,headSize*.76]);
    sections.push([headY,headZ+headSize*.08,headSize*.30,headSize*.30]);
  }
  const neckStart=.70;
  const shades=Object.fromEntries(Object.entries({back,belly,breast:s.breast,throat:s.throat,vent:s.vent,
    neck:s.neck??head,ring:s.neckRing,bars:s.breastBars,scruff:s.scruff,collar:s.collar,gorget:s.gorget,ringEdge:'#324c35',sheenA:'#406b62',sheenB:'#615779'})
    .filter(([,color])=>color).map(([name,color])=>[name,new T.Color(color)]));
  const paintBody=(color,{t,up:lift,noise})=>{
    const soft=(noise-.5)*.10;
    const ventral=smooth(-lift+soft,-.08,.42);
    color.copy(shades.back).lerp(shades.belly,ventral);
    if (shades.scruff) color.lerp(shades.scruff,smooth(noise,.55,.95)*smooth(t,.35,.55)*(1-ventral)*.8);
    if (shades.vent) color.lerp(shades.vent,smooth(-lift+soft,.05,.35)*(1-smooth(t+soft*.4,.17,.27)));
    if (shades.breast) color.lerp(shades.breast,smooth(t+soft*.5,.44,.60)*ventral);
    if (shades.bars) color.lerp(shades.bars,smooth(Math.sin(t*Math.PI*30),.1,.7)*ventral*smooth(t,.26,.36)*(1-smooth(t,.66,.76))*.8);
    if (!longNeck) {
      color.lerp(shades.neck,smooth(t+soft*.6,neckStart-.07,neckStart+.07));
      if (shades.throat) color.lerp(shades.throat,smooth(t+soft*.5,neckStart-.02,neckStart+.08)*smooth(-lift+soft,.20,.62));
      if (s.iridescence) {
        const band=smooth(t,neckStart-.02,neckStart+.05)*(form==='dove'?1:.35);
        color.lerp(shades.sheenA,band*.65).lerp(shades.sheenB,band*smooth(Math.sin(t*22),-.2,.7)*.6);
      }
      if (shades.collar) color.lerp(shades.collar,smooth(t+soft*.3,.665,.70)*(1-smooth(t+soft*.3,.80,.84))*(s.collarFull?1:smooth(lift+soft,-.45,-.15)));
      if (shades.gorget) color.lerp(shades.gorget,(1-smooth(Math.abs(t+soft*.3-.70),.03,.06))*smooth(-lift+soft,-.05,.25));
      if (shades.ring) {
        const reach=1-smooth(-lift,.72,.92);
        color.lerp(shades.ring,(1-smooth(Math.abs(t-.775),.012,.024))*reach);
        color.lerp(shades.ringEdge,(1-smooth(Math.abs(t-.742),.008,.018))*reach);
      }
    }
    color.multiplyScalar(.94+noise*.10);
  };
  const body=new Parts();
  const gloss=s.iridescence && !longNeck?new Parts():null;
  const sides=detailed?48:20,rings=detailed?78:36;
  const shell=loft(sections,{rings,sides,feathers:13,rows:12,paint:paintBody});
  if (gloss) {
    const [rear,front]=splitLoft(shell,rings*2/3,sides);
    body.painted(rear);
    gloss.painted(front);
  } else body.painted(shell);
  if (detailed) body.painted(down(shell,rings,sides,h*.118));
  if (s.spots) {
    const {position,normal}=shell.attributes;
    for (let ring=Math.round(rings*.72);ring<Math.round(rings*.83);ring++) for (const side of [-1,1]) for (let j=0;j<4;j++) {
      // The middle column is the crown line, so these fall on each side of the neck.
      const i=ring*(sides+1)+sides/2+side*(Math.round(sides*(s.spotsFront?.26:.10))+j*(detailed?2:1)+ring%2);
      const point=V(0,0,0).fromBufferAttribute(position,i).addScaledVector(V(0,0,0).fromBufferAttribute(normal,i),.0005);
      const size=.0040+grain(ring,j)*.0012;
      body.oval(...point,size*.6,size,size,s.spots);
    }
  }

  let neck=null;
  if (longNeck) {
    neck=new Parts();
    let bend=[V(0,neckBase.y+h*.34,neckBase.z+l*.16),V(0,headY*.77,headZ-.060)];
    if (!flight && ['heron','cormorant','flamingo','stork'].includes(form)) {
      // A resting neck pushes forward at the breast, then curves back below the head.
      const rise=headY-neckBase.y;
      bend=[V(0,neckBase.y+rise*.22,neckBase.z+l*.13),V(0,neckBase.y+rise*.56,neckBase.z+l*.02),V(0,neckBase.y+rise*.86,headZ-headSize*.75)];
    }
    if (tucked) bend=[V(0,h*.34,l*1.00),V(0,h*.86,l*.66)];
    if (forwardNeck) bend=[V(0,h*.33,T.MathUtils.lerp(neckBase.z,headZ,.35)),V(0,h*.42,T.MathUtils.lerp(neckBase.z,headZ,.72))];
    const path=new T.CatmullRomCurve3([neckBase,...bend,V(0,headY-headSize*.10,headZ-headSize*.15)]);
    const radius=headSize*(form==='flamingo'?.36:form==='heron'?.42:.54);
    const neckColor=new T.Color(s.neck??belly);
    const throat=s.throat?new T.Color(s.throat):null;
    const steps=[0,.16,.36,.60,.82,1];
    const thickness=[Math.min(h*.72,radius*2.5),radius*1.9,radius*1.35,radius*1.05,radius,radius*1.05];
    neck.painted(loft(steps.map((t,i)=>{
      const point=path.getPoint(t).sub(neckBase);
      return [point.y,point.z,Math.min(thickness[i],w*.80),thickness[i]];
    }),{rings:detailed?36:20,sides:detailed?24:14,feathers:8,rows:Math.max(5,Math.round(path.getLength()*30)),paint:(color,{t,up:lift,noise})=>{
      const soft=(noise-.5)*.16;
      color.copy(shades.back).lerp(shades.belly,smooth(-lift+soft,-.15,.35)).lerp(neckColor,smooth(t+soft,.02,.26));
      if (throat) color.lerp(throat,smooth(t+soft,.80,.94)*smooth(-lift,.1,.6));
      color.multiplyScalar(.94+noise*.10);
    }}));
  }

  const skull = new Parts();
  // Crown, face and forehead taper into the base of the bill.
  skull.painted(loft([[-.06,-1.14,.04,.04],[-.04,-.98,.44,.44],[0,-.62,.76,.74],[.02,-.20,.89,.88],[.01,.18,.86,.86],
    [-.06,.54,.68,.68],[-.11,.82,.46,.48],[-.15,1.02,.29,.32],[-.16,1.10,.05,.05]]
    .map(section=>section.map(value=>value*headSize)),
  {rings:detailed?44:24,sides:detailed?48:26,feathers:12,rows:8,paint:paintHead(s,headSize)}));
  const eyes=new Parts();
  const eyeRadius=headSize*(form==='raptor'?.175:longNeck?.165:.155);
  for (const side of [-1,1]) {
    const x=side*headSize*.775,y=headSize*.17,z=headSize*.40;
    eyes.painted(cornea(side,eyeRadius,s.iris,detailed).translate(x-side*eyeRadius*.20,y,z));
    if (detailed) {
      const lid=new T.TorusGeometry(eyeRadius*.985,eyeRadius*.107,8,48);
      lid.rotateY(side*(Math.PI/2-.38)).translate(x-side*eyeRadius*.12,y,z);
      eyes.add(lid,tint(s.iris??head,.36));
    }
    if (s.wattle) skull.oval(side*headSize*.76,headSize*.05,headSize*.70,headSize*.16,headSize*.15,headSize*.28,s.wattle);
  }
  const modeledBill=createBill(s,headSize);
  if (s.crestStyle==='fan') {
    for (let i=-8;i<=8;i++) {
      const angle=i*.14;
      const x=Math.sin(angle)*.141;
      const y=headSize+Math.cos(angle)*.144;
      const z=-.06-Math.abs(i)*.003;
      skull.rod(V(x*.16,headSize*.68,-.025),V(x,y,z),.0039,tint(s.crest,.80+(i+8)%4*.09));
      skull.oval(x,y,z,.008,.011,.006,s.crest);
    }
  } else if (form==='peafowl') {
    for (let i=0;i<7;i++) {
      const x=(i-3)*.011;
      const tip=V(x*1.5,headSize*.9+.088-Math.abs(x)*.5,-.030+Math.abs(x)*.3);
      skull.rod(V(x*.25,headSize*.80,-.005),tip,.0022,s.crest);
      skull.oval(tip.x,tip.y,tip.z,.007,.009,.005,s.crest);
    }
  } else if (s.crest) {
    // Overlapping feathers rise from the crown and sweep back to a shared point.
    const swept=s.crestStyle==='sweep';
    const height=swept?s.crestHeight??.054:(s.crestHeight??.061)*.72;
    const back=s.crestBack??(swept?.110:.072);
    for (let i=0;i<9;i++) {
      const row=Math.floor(i/3),side=i%3-1;
      const base=V(side*headSize*.26,headSize*([.60,.82,.82][row]-Math.abs(side)*.06),headSize*(.52-row*.42));
      const tip=V(side*.005,headSize*.92+height*(1-row*.07),-back-row*.004);
      const normal=V(side*.75,.75,.45).normalize();
      skull.painted(vane(along=>({normal,point:base.clone().lerp(tip,along)
        .add(V(0,Math.sin(along*Math.PI)*height*.16,0))}),.021,tint(s.crest,.88+(i%3)*.06),{outline:pointedVane}));
    }
  }

  const tailParts = new Parts();
  const fan=flight?1:.26;
  const taperedTail=[[0,.48],[.17,.89],[.42,1],[.70,.88],[.86,.68],[.96,.44],[1,.10]];
  for (let i=-5;i<=5;i++) {
    const spread = Math.abs(i)/5;
    const fork=s.forkDepth??(s.fork?.45:0);
    const streamer=s.centralStreamers ? Math.abs(i)<=1 : Math.abs(i)===5;
    const stream=streamer?s.streamers??0:0;
    const distance=tail*(s.tail??1)*(fork?1-fork*(1-spread):1-spread*(flight?.22:.10))+stream;
    // The central pair lies on top of a closed tail.
    const layer=(1-spread)*.007;
    const reach=s.pointedTail?1-.52*spread**1.55:1;
    const pigment=spread===1 && s.tailEdge?s.tailEdge:tint(s.tailColor??wing,.88+spread*.15);
    const tip=V(i*(fork?.028:.023)*fan,-.015+layer-(flight?0:spread*.010),-distance*reach);
    tailParts.feather(V(i*.006,layer,.02),tip,stream?.012:.023,pigment,
      {tip:s.tailTip,outline:stream?pointedVane:s.pointedTail?taperedTail:squareVane});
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

  const thigh=new Parts();
  const shin=new Parts();
  const toes=new Parts();
  const knee=V(0,-leg*.53,-.036);
  const ankle=V(0,-leg,0);
  const ankleOffset=ankle.clone().sub(knee);
  const thickness=leg>.2?.0075:.0088;
  thigh.rod(V(0,.039,-.027),knee,thickness*1.23,foot);
  if (leg<.2) {
    thigh.oval(0,.012,-.014,.020,.034,.030,tint(belly,.86));
    const axis=knee.clone().sub(V(0,.01,-.016));
    const center=knee.clone().addScaledVector(axis,-.58);
    thigh.add(sphere.clone().scale(.021,axis.length()*.56,.023)
      .applyQuaternion(q.setFromUnitVectors(up,axis.normalize())).translate(...center),tint(belly,.78));
  }
  shin.rod(V(0,0,0),ankleOffset,thickness,foot);
  shin.oval(0,0,0,thickness*1.15,thickness*1.15,thickness*1.15,foot);
  for(let i=-1;i<=1;i++) {
    const knuckle=V(i*.018,-.003,.037);
    toes.rod(V(0,0,0),knuckle,thickness*.71,s.feet??foot);
    toes.rod(knuckle,V(i*.030,-.012,.059),thickness*.51,s.feet??foot);
    toes.rod(V(i*.030,-.010,.057),V(i*.034,-.014,.070),thickness*.30,'#2b2724');
  }
  if (['puffin','seabird','tern'].includes(form)) {
    const membrane=new T.BufferGeometry();
    membrane.setAttribute('position',new T.Float32BufferAttribute([
      0,-.002,0,-.026,-.010,.052,0,-.010,.056,
      0,-.002,0,0,-.010,.056,.026,-.010,.052
    ],3));
    membrane.computeVertexNormals();
    toes.add(membrane,s.feet??foot);
  } else {
    toes.rod(V(0,0,0),V(0,-.010,-.038),thickness*.55,s.feet??foot);
  }
  // The inspection perch has a radius of .041 in bird-local coordinates.
  const grip=new Parts();
  if (detailed && !flight) {
    const paired=form==='parrot'||form==='toucan';
    for(let i=0;i<4;i++) {
      const rear=i===3 || (paired && i===2);
      const fan=paired?(i%2-.5)*1.55:rear?0:i-1;
      const span=(rear?1.05:1.36)-Math.abs(fan)*.12;
      const path=t=>V(fan*t*.029,Math.cos(t*span)*.046-.046,(rear?-1:1)*Math.sin(t*span)*.046);
      for(let j=0;j<7;j++) {
        const start=path(j/7),end=path((j+1)/7);
        const r=thickness*(.74-j*.043);
        const shade=tint(s.feet??foot,j%2?.79:.98);
        grip.rod(start,end,r,shade);
        grip.oval(...end,r*.91,r*.92,r*.91,shade);
      }
      const nail=path(1.23);
      grip.rod(path(1),nail,.0033,'#39342c');
      grip.rod(nail,path(1.45).multiplyScalar(.92),.0019,'#211c19');
    }
  }
  const limbs={knee,ankleOffset,thigh:thigh.finish(),shin:shin.finish(),toes:toes.finish(),
    grip:grip.geometry.length?grip.finish():null};

  // Folded wings lie along the flank, with the flight feathers crossing over the rump.
  function foldedWing(side) {
    const parts=new Parts();
    const main=s.folded??wing;
    const profile=(z,key)=>{
      let i=0;
      while (i<torso.length-2 && torso[i+1][0]<z) i++;
      const [a,b]=[torso[i],torso[i+1]];
      return T.MathUtils.lerp(a[key],b[key],T.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1));
    };
    const plain={fringe:s.fringe,core:s.core};
    // Shoulder feathers are rooted under the skin so their undersides never show.
    const lay=(z0,z1,angle0,angle1,lift,width,color,style=plain)=>parts.painted(vane(along=>{
      const z=T.MathUtils.lerp(z0,z1,along);
      const angle=T.MathUtils.lerp(angle0,angle1,along);
      const size=Math.max(.24,profile(z,2));
      const normal=place(side*Math.sin(angle),Math.cos(angle),0);
      return {normal,point:place(side*w*size*Math.sin(angle),h*(profile(z,1)+size*Math.cos(angle)),l*z)
        .addScaledVector(normal,lift*Math.min(1,.15+along*2.4)+along*.003-(z0>.3?.022*Math.max(0,1-along*3.5):0))};
    },width*w,color,style));
    const reach=.75+.225*span/l;
    for (let i=0;i<8;i++) {
      const f=i/7;
      const shade=tint(s.tips??main,.66+f*.20);
      lay(-.18,-reach*(1-f*.24),1.05+f*.52,.72+f*.46,.004+f*.0012,.17,shade);
    }
    for (let i=0;i<7;i++) {
      const f=i/6;
      lay(.02,-.80+f*.16,.62+f*1.02,.66+f*.72,.0085+(1-f)*.0015,.23,tint(s.stripe && f>s.stripe[1] && f<s.stripe[2]?s.stripe[0]:s.secondaries??main,.86+(i%2)*.09),plain);
    }
    // Mantle feathers bridge the back between the two wings.
    for (const start of [.10,.26,.42,.58]) for (let i=0;i<3;i++) {
      lay(start,start-.46,.10+i*.20,.10+i*.19,.013+i*.001,.18,tint(back,.90+(i%2)*.10));
    }
    const rows=[
      // Start, end, feather count, outward lift, color.
      [.26,-.30,8,.012,s.bar && s.broad?tint(s.bar,.96):tint(main,.92)],
      [.44,-.02,8,.015,tint(s.coverts??main,1.02)],
      [.56,.18,8,.014,tint(s.coverts??main,1.08)],
      [.62,.36,8,.011,tint(s.coverts??main,1.02)]
    ];
    rows.forEach(([start,end,count,lift,color],row)=>{
      for (let i=0;i<count;i++) {
        const f=i/(count-1);
        const striped=s.stripe && f>s.stripe[1] && f<s.stripe[2];
        const spotted=s.wingSpots && row===1 && i%2===0;
        lay(start-Math.abs(f-.45)*.14,end+(grain(row,i)-.5)*.061,.60+f*1.04,.56+f*1.10,lift+grain(i,row)*.0016,.19-row*.012,striped?s.stripe[0]:spotted?s.wingSpots:color,s.bar && !s.broad && f<=(s.barReach??1) && (row===(s.barRow??0) || (s.doubleBar && row<2))?{...plain,tip:s.bar}:plain);
      }
    });
    return parts.finish();
  }

  // The hand is a separate part so the wing can fold at the wrist.
  const wrist=span*.46;
  const wristDepth=.026;
  function openWing(side) {
    const arm=new Parts(),hand=new Parts();
    const plain={fringe:s.fringe,core:s.core};
    const reach = (x,z,y=0,outer=false) => V(side*(outer?x-wrist:x),y,outer?z-wristDepth:z);
    const fingered=['raptor','condor'].includes(form);
    const sweep = ['swift','tern'].includes(form)?.22:fingered?.065:0;
    arm.oval(side*span*.19,.004,.012,span*.29,.017,.050,wing);
    hand.oval(side*span*.09,.003,.010-wristDepth,span*.15,.012,.034,wing);
    for(let i=0;i<20;i++) {
      const f = i/19;
      const tipX = span*(.11+.89*f);
      const finger=fingered && f>.58 ? (i%3)*.018+.016 : 0;
      const tipZ = -.24+.235*(f**1.6)-sweep*f-finger;
      const patch=s.flightPatch && f>.32 && f<.73;
      const color = patch?s.flightPatch:(f>.60 && s.tips)?s.tips:tint(wing,.68+(i%2)*.05+f*.18);
      const layer=(19-i)*.0012;
      const outer=tipX>wrist*1.06;
      const base=outer?wrist+(tipX-wrist)*.42:tipX*.76;
      (outer?hand:arm).feather(reach(base,.047-f*.037,layer,outer),reach(tipX,tipZ,layer,outer),.036-finger*.30,color);
    }
    const rows=[
      // Leading edge, trailing edge, height, color.
      [.040,-.105,.024,s.bar && s.broad?tint(s.bar,.92):tint(wing,.94)],
      [.050,-.050,.028,tint(s.coverts??wing,1.04)],
      [.058,-.002,.031,tint(s.coverts??wing,1.10)]
    ];
    rows.forEach(([front,rear,height,color],row)=>{
      for (let i=0;i<13;i++) {
        const f=i/12;
        const x=span*(.05+.62*f);
        const taper=1-f*.42;
        const spotted=s.wingSpots && row===1 && i%2===0;
        const bar=row===0 && f>.80?tint(wing,.98):color;
        const style=s.bar && !s.broad && f<.80 && (row===0 || (row===1 && s.doubleBar))?{...plain,tip:s.bar}:plain;
        const outer=x>wrist-span*.02;
        (outer?hand:arm).feather(reach(x,front-f*.020,height,outer),reach(x+span*.09,(rear-f*.010)*taper,height-.004,outer),.034*taper,s.stripe && row===1 && f<.85?s.stripe[0]:spotted?s.wingSpots:bar,style);
      }
    });
    return {arm:arm.finish(),hand:hand.finish()};
  }

  return {wrist:V(wrist,0,wristDepth),restLean,w,h,l,leg,lean,place,headY,headZ,bill:modeledBill,neckBase,neck:neck?.finish()??null,body:body.finish(),skull:skull.finish(),
    eyes:eyes.finish(),tail:tailParts.finish(),limbs,train:train?.finish(),gloss:gloss?.finish(),
    wings:[openWing(-1),openWing(1)], folded:[foldedWing(-1),foldedWing(1)]};
}

export function makeBird(spec, {flight=true, cinematicScale=1, spread=false, detailed=true}={}) {
  if (!modelCache.has(spec)) modelCache.set(spec,new Map());
  const models=modelCache.get(spec);
  const variant=(flight?'flight':'rest')+(detailed?'':'-light');
  if (!models.has(variant)) models.set(variant,createParts(spec,flight,detailed));
  const model=models.get(variant);
  const { bare, body, eye, feather, iridescent }=materials;
  const root = new T.Group();
  root.name = spec.id;
  const torso=new T.Group();
  torso.name='Torso';
  root.add(torso);
  const attach = (name, geometry, x=0,y=0,z=0,finish=bare,parent=torso) => {
    const mesh = new T.Mesh(geometry,finish);
    mesh.name = name;
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  };
  attach('Body', model.body,0,0,0,body);
  const neck=model.neck?attach('Neck',model.neck,...model.neckBase,body):null;
  const head = attach('Head',model.skull,0,model.headY-(neck?model.neckBase.y:0),model.headZ-(neck?model.neckBase.z:0),body,neck??torso);
  attach('Bill',model.bill,0,0,0,bare,head);
  attach('Eyes',model.eyes,0,0,0,eye,head);
  const tail = attach('Tail',model.tail,...model.place(0,model.h*.16,-model.l*.80),feather);
  const train=model.train?attach('Train',model.train,...model.place(0,model.h*.24,-model.l*.73),feather):null;
  if (train) train.scale.x=.25;
  if (model.gloss) attach('NeckSheen',model.gloss,0,0,0,iridescent);
  const legs=new T.Group();
  legs.name='Legs';
  const legMount=V(0,-model.h*.69,.011);
  const tuckMount=V(0,-model.h*.18,-model.l*.15);
  legs.position.copy(legMount);
  root.add(legs);
  const limbs=[-1,1].map(side=>{
    const name=side===-1?'Left':'Right';
    const hip=attach(name+'Thigh',model.limbs.thigh,side*model.w*.46,0,0,bare,legs);
    const knee=attach(name+'Shin',model.limbs.shin,...model.limbs.knee,bare,hip);
    const foot=attach(name+'Foot',model.limbs.toes,...model.limbs.ankleOffset,bare,knee);
    return {hip,knee,foot,grip:model.limbs.grip};
  });
  const hands=[];
  const wings = (flight||spread?model.wings:model.folded).map((geometry,i) => {
    const side = i*2-1;
    const name=i===0?'LeftWing':'RightWing';
    // Folded wings are already shaped to the torso, so they share its origin.
    if (!flight && !spread) return attach(name,geometry,0,0,0,feather);
    const mesh=attach(name,geometry.arm,...model.place(side*model.w*.60,model.h*.40,flight?.035:model.l*.40),feather);
    hands.push(attach(i===0?'LeftHand':'RightHand',geometry.hand,side*model.wrist.x,model.wrist.y,model.wrist.z,feather,mesh));
    if (spread) {
      mesh.rotation.z=side*.26;
      mesh.rotation.y=side*-.14;
    }
    return mesh;
  });
  const size = (spec.length/(2.4*model.l+forms[spec.form][4]*(spec.tail??1)))/100 * cinematicScale;
  root.scale.setScalar(size);
  root.userData.groundClearance = (model.leg+model.h*.69+.012)*size;
  root.userData.species = spec.name;
  root.userData.scientificName = spec.scientific;
  root.userData.continent = spec.continent;
  const bird={root,head,neck,tail,legs,limbs,legMount,tuckMount,train,torso,wings,hands,spec,flight,spread,
    lean:model.restLean,beat:beats[spec.form]??beatDefaults,heave:0,tailRest:-model.lean*(model.lean>.65?1:.80),
    trailingLegs:trailingLegForms.has(spec.form)};
  if (flight) poseFlightLegs(bird,0);
  return bird;
}

export function wingbeatDuration(spec) {
  return 1/forms[spec.form][6];
}

function poseFlightLegs(bird,landing) {
  const fold=1-T.MathUtils.smoothstep(landing,.16,.86);
  bird.legs.rotation.x=(bird.trailingLegs?1.43:1.10)*fold;
  if (bird.trailingLegs) bird.legs.position.copy(bird.legMount);
  else bird.legs.position.lerpVectors(bird.legMount,bird.tuckMount,fold);
  for (const {knee,foot} of bird.limbs) {
    knee.rotation.x=(bird.trailingLegs?.31:-2.35)*fold;
    foot.rotation.x=(bird.trailingLegs?1.27:1.25)*fold;
    foot.scale.x=1-.33*fold;
  }
}

export function poseBird(bird,time,phase=0,power=1,landing=0,activity={}) {
  if (!bird.flight) {
    const idle = time*Math.PI/6;
    bird.head.rotation.y = Math.sin(idle*3+phase)*.12 + Math.sin(idle+phase)*.12;
    bird.head.rotation.x = Math.sin(idle*4+phase)*.06;
    bird.tail.rotation.x = bird.tailRest+(bird.spec.tailLift??.08)+Math.sin(idle*2+phase)*.05;
    if (bird.spec.tailFlick) bird.tail.rotation.x+=Math.max(0,Math.sin(idle*9+phase))**5*bird.spec.tailFlick;
    if (bird.train) {
      const display=activity.display??Math.max(0,Math.sin(idle))**6;
      bird.train.rotation.x=-.12+display*1.44;
      bird.train.scale.x=.25+display*.75;
    }
    if (bird.spec.ground==='wag') bird.tail.rotation.x+=Math.sin(idle*17+phase)*.24;
    bird.head.rotation.x+=activity.feed??0;
    if (bird.neck) bird.neck.rotation.x=activity.neck??0;
    if (bird.spread) bird.wings.forEach((wing,i)=>{wing.rotation.z=(i*2-1)*(.26+Math.sin(idle*11+phase)*.045);});
    if (activity.gait) {
      const {gait,step}=activity;
      bird.limbs.forEach(({hip},i)=>{hip.rotation.x=Math.sin(step+(i && gait!=='hop'?Math.PI:0))*.42;});
      if (gait==='bob') bird.head.rotation.x+=Math.sin(step*2)*.20;
    } else {
      bird.limbs.forEach(({hip})=>{hip.rotation.x=0;});
    }
    return;
  }
  poseFlight(bird,time*forms[bird.spec.form][6]*Math.PI*2+phase,power,landing,activity.tuck??0);
}

function poseFlight(bird,cycle,power,landing,tuck) {
  const beat=bird.beat;
  // Slowing the phase near the bottom makes the downstroke longer than the upstroke.
  const phase=cycle+beat.down*Math.sin(cycle);
  const flap=Math.sin(phase);
  const raising=Math.cos(phase);
  const flare=4*landing*(1-landing);
  // Open wings close against the body in a bound and just before touchdown.
  const close=Math.max(tuck,T.MathUtils.smoothstep(landing,.82,1));
  const open=1-close;
  // The wrist starts to flex at the bottom of the stroke and is straight again at the top.
  const fold=(.5+.5*Math.cos(phase+.35))**2*power*beat.flex;
  const press=Math.max(0,-raising)*power;
  const glide=Math.max(0,1-power);
  const hovering=beat.hover?1-landing:0;
  const pitch=hovering*.72+bird.lean*landing+flare*.30;
  bird.torso.rotation.x=-pitch;

  bird.wings.forEach((arm,i)=>{
    const side=i*2-1;
    const hand=bird.hands[i];
    if (beat.hover) {
      // Hummingbirds sweep a nearly rigid wing fore and aft and flip it at each end.
      stroke.set(-raising*.55*power*open,side*(-flap*beat.amp*power*open+close*1.05),side*(.10*open+Math.cos(phase*2)*.10*power));
      arm.quaternion.setFromEuler(stroke).premultiply(q.setFromAxisAngle(sideways,pitch*open));
      hand.rotation.set(0,side*(fold*.3+close*1.15),0);
      return;
    }
    arm.rotation.set(
      (press*.75-Math.max(0,raising)*power*.55)*beat.twist*open-flare*.22,
      side*((beat.sweep-fold*.30-flare*.16)*open+close*1.02),
      side*((beat.lift+flap*beat.amp*power+landing*.23)*open+close*.10));
    hand.rotation.set(0,
      side*((beat.sweep*.8+fold*.92+glide*beat.flex*.16)*open+close*1.30),
      side*((press*.17-fold*.52+glide*beat.tips)*open-close*.06));
  });
  // The head stays level while the body tilts under it.
  const level=bird.neck?.55:0;
  bird.head.rotation.x = -.10*(1-landing) + flap*.035*power + pitch*(1-level);
  bird.tail.rotation.x = -.13 + flap*.12*power*beat.amp + landing*.28 - flare*.20 + hovering*.18;
  poseFlightLegs(bird,landing);
  if (bird.neck) bird.neck.rotation.x=flap*.038*power-landing*.13+pitch*level;
  if (bird.train) bird.train.rotation.x=-.09;
  // The body rises while the wings push down. Slow wingbeats move it further.
  bird.heave=-Math.sin(phase-.5)*power*open*beat.amp*.13/forms[bird.spec.form][6];
}
