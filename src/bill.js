import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Cross sections in head-radius units: forward distance, top, bottom, half width.
// The bill starts inside the facial feathers and extends along the bird's +Z axis.
const flamingo = [
  [0,.34,-.26,.29], [.35,.39,-.36,.35], [.68,.35,-.43,.34],
  [.91,.18,-.57,.31], [1.10,-.14,-.76,.28], [1.29,-.44,-.89,.22],
  [1.45,-.66,-.94,.13], [1.52,-.81,-.88,.035]
];
const openbillUpper = [
  [0,.35,-.02,.28], [.55,.43,.08,.29], [1.13,.48,.25,.25],
  [1.76,.39,.20,.18], [2.21,.22,.06,.11], [2.46,.065,-.015,.035]
];
const openbillLower = [
  [0,.025,-.31,.24], [.55,-.06,-.33,.25], [1.13,-.16,-.36,.22],
  [1.76,-.13,-.28,.15], [2.21,-.045,-.15,.08], [2.47,.04,-.012,.025]
];
const parakeetUpper = [
  [0,.50,-.06,.37], [.32,.55,-.10,.42], [.58,.41,-.14,.38],
  [.80,.17,-.25,.32], [.94,-.09,-.41,.24], [1.02,-.36,-.60,.15],
  [1.015,-.65,-.71,.026]
];
const parakeetLower = [
  [.06,-.03,-.45,.33], [.37,-.08,-.43,.30],
  [.64,-.13,-.33,.22], [.82,-.18,-.245,.07]
];
const raptorUpper = [
  [0,.36,-.09,.30], [.35,.36,-.10,.31], [.61,.32,-.14,.29],
  [.84,.20,-.18,.24], [1.01,.01,-.28,.17], [1.06,-.22,-.44,.092],
  [1.04,-.47,-.53,.024]
];
const raptorLower = [
  [0,-.065,-.28,.26], [.36,-.09,-.30,.24],
  [.65,-.13,-.27,.18], [.92,-.18,-.24,.07]
];

const crow = [
  [0,.31,-.25,.30], [.45,.27,-.23,.26], [.96,.18,-.21,.21],
  [1.49,.065,-.16,.135], [1.83,-.045,-.105,.062], [1.92,-.094,-.105,.012]
];
const largeCrow = [
  [0,.51,-.36,.39], [.44,.50,-.33,.37], [.94,.36,-.29,.32],
  [1.44,.22,-.25,.24], [1.88,.01,-.21,.151], [2.06,-.14,-.21,.06], [2.10,-.19,-.211,.014]
];
const hookedTip = [
  [0,.19,-.16,.17], [.65,.16,-.15,.15], [1.19,.145,-.13,.13],
  [1.76,.13,-.125,.105], [2.08,.10,-.145,.068], [2.18,-.045,-.22,.044], [2.17,-.21,-.26,.013]
];
const filterIbis = [
  [0,.24,-.23,.24], [.60,.18,-.23,.19], [1.16,.045,-.26,.155],
  [1.72,-.19,-.42,.114], [2.18,-.51,-.69,.083], [2.63,-.90,-1.035,.052], [2.80,-1.105,-1.145,.014]
];
const swiftGape = [
  [-.16,.11,-.17,.49], [.03,.145,-.19,.44], [.25,.16,-.15,.31],
  [.45,.075,-.105,.16], [.51,-.03,-.073,.028]
];
const seedCone = [
  [0,.38,-.32,.36], [.23,.34,-.29,.34], [.47,.25,-.21,.24],
  [.75,.13,-.13,.13], [.95,-.002,-.06,.026], [1,-.035,-.048,.009]
];

// Length, root height and width, and the drop at the tip can vary independently.
function pointed(length,depth,width,drop=0) {
  return [
    [0,.50*depth,-.50*depth,width],
    [.26*length,.39*depth-.09*drop,-.44*depth-.09*drop,.79*width],
    [.55*length,.22*depth-.28*drop,-.34*depth-.28*drop,.52*width],
    [.79*length,.10*depth-.59*drop,-.21*depth-.59*drop,.31*width],
    [.94*length,.035*depth-.86*drop,-.085*depth-.86*drop,.16*width],
    [length,-.022*depth-drop,-.048*depth-drop,.032*width]
  ];
}

const toucan = [
  [0,.66,-.47,.37],[.52,.94,-.54,.45],[1.14,.94,-.52,.44],
  [1.88,.80,-.49,.38],[2.61,.61,-.45,.28],[3.12,.29,-.36,.18],
  [3.38,-.07,-.26,.065],[3.45,-.17,-.21,.016]
];
const puffin = [
  [0,.36,-.57,.23],[.38,.46,-.65,.25],[.63,.43,-.63,.21],
  [.91,.34,-.52,.18],[1.24,.17,-.43,.13],[1.52,-.13,-.33,.06],[1.58,-.235,-.29,.016]
];
const billProfiles = {
  'house-crow': {upper:crow,length:.92,depth:1.08},
  'common-myna': {upper:pointed(1.08,.50,.27,.10)},
  'rock-pigeon': {length:.80,upper:pointed(.91,.36,.22,.125), cere:'#ddd8cd', cereShape:[[.14,.28,.02,.19],[.32,.26,.01,.17],[.46,.13,.045,.09]]},
  'house-sparrow': {upper:seedCone,length:.72},
  'spotted-dove': {upper:pointed(.78,.31,.19,.09)},
  'laughing-dove': {upper:pointed(.74,.28,.17,.11)},
  'large-billed-crow': {upper:largeCrow},
  'white-wagtail': {upper:pointed(.94,.25,.15,.035)},
  'rose-ringed-parakeet': {upper:parakeetUpper, lower:parakeetLower, lowerColor:'#534038', length:.82, depth:.90, width:.92},
  'red-vented-bulbul': {upper:pointed(.80,.32,.20,.12)},
  'red-whiskered-bulbul': {upper:pointed(.92,.31,.19,.13)},
  'yellow-billed-babbler': {upper:pointed(.86,.38,.22,.15)},
  'jungle-babbler': {upper:pointed(1.12,.42,.22,.16)},
  'asian-koel': {upper:pointed(1.33,.47,.26,.23)},
  'black-drongo': {upper:raptorUpper, lower:raptorLower, length:.92, depth:.55, width:.62},
  'oriental-magpie-robin': {upper:pointed(1.02,.31,.18,.04)},
  'purple-sunbird': {upper:pointed(1.90,.26,.17,.52)},
  'indian-robin': {upper:pointed(.93,.29,.17,.045)},
  'greater-coucal': {upper:crow,length:.88,depth:1.11,width:.88},
  'coppersmith-barbet': {upper:seedCone,length:1.05,depth:1.12,width:1.14},
  'indian-roller': {upper:pointed(1.37,.57,.29,.16)},
  'indian-peafowl': {upper:pointed(1.07,.43,.25,.19)},
  'asian-palm-swift': {upper:swiftGape,length:.81,depth:.80,width:.88},
  'barn-swallow': {upper:swiftGape},
  'black-kite': {upper:raptorUpper, lower:raptorLower, cere:'#caa340', length:.72, depth:.80, width:.80},
  'brahminy-kite': {upper:raptorUpper, lower:raptorLower, tip:'#807664', tipAt:5, length:.74, depth:.82, width:.82},
  shikra: {upper:raptorUpper, lower:raptorLower, cere:'#b7a34d', length:.62, depth:.74, width:.76},
  'white-throated-kingfisher': {upper:pointed(2.42,.68,.27,.045)},
  'common-kingfisher': {upper:pointed(2.42,.49,.22,.037)},
  'green-bee-eater': {upper:pointed(1.85,.34,.19,.40)},
  'little-egret': {upper:pointed(2.43,.40,.185,.028)},
  'indian-pond-heron': {upper:pointed(2.36,.51,.24,.055), tip:'#484436', tipAt:2},
  'little-cormorant': {upper:hookedTip},
  'black-headed-ibis': {upper:filterIbis},
  'asian-openbill': {upper:openbillUpper, lower:openbillLower},
  'red-wattled-lapwing': {upper:pointed(1.31,.38,.19,.045), tip:'#332b2d', tipAt:3},
  'greater-flamingo': {upper:flamingo, tip:'#30292f', tipAt:4},
  'african-fish-eagle': {upper:raptorUpper,lower:raptorLower,cere:'#deb640',length:.92,width:.92},
  'lilac-breasted-roller': {upper:pointed(1.43,.54,.29,.19)},
  'southern-carmine-bee-eater': {upper:pointed(1.93,.34,.20,.45)},
  'grey-crowned-crane': {upper:pointed(1.47,.48,.25,.11)},
  'european-robin': {upper:pointed(.83,.29,.17,.04)},
  'eurasian-magpie': {upper:crow,length:.78,width:.86},
  'atlantic-puffin': {upper:puffin,bands:[[0,'#536779'],[2,'#e0ba82'],[3,'#dc6845']]},
  'european-goldfinch': {upper:seedCone,length:.79,depth:.71,width:.69},
  'bald-eagle': {upper:raptorUpper,lower:raptorLower,length:1.02,depth:1.02,width:1.0},
  'northern-cardinal': {upper:seedCone,length:.94,depth:1.29,width:1.15},
  'blue-jay': {upper:crow,length:.70,depth:.86,width:.83},
  'ruby-throated-hummingbird': {upper:pointed(2.08,.145,.106,.10)},
  'scarlet-macaw': {upper:parakeetUpper,lower:parakeetLower,lowerColor:'#373239',length:1.12,depth:1.25,width:1.14},
  'toco-toucan': {upper:toucan,tip:'#322b30',tipAt:5},
  'andean-condor': {upper:raptorUpper,lower:raptorLower,length:1.27,depth:1.21,width:1.22,tip:'#c8b799',tipAt:3},
  'great-kiskadee': {upper:pointed(1.25,.43,.22,.065)},
  'laughing-kookaburra': {upper:pointed(2.10,.74,.34,.05),lowerColor:'#a28b6b'},
  'rainbow-lorikeet': {upper:parakeetUpper,lower:parakeetLower,length:.89,depth:.87},
  'superb-fairywren': {upper:pointed(.77,.25,.145,.063)},
  'sulphur-crested-cockatoo': {upper:parakeetUpper,lower:parakeetLower,depth:1.14,width:1.11},
  'snow-petrel': {upper:hookedTip,length:.54,depth:1.13},
  'cape-petrel': {upper:hookedTip,length:.63,depth:1.12,width:1.12},
  'south-polar-skua': {upper:hookedTip,length:.90,depth:1.73,width:1.48},
  'antarctic-tern': {upper:pointed(1.80,.35,.19,.025)}
};

const sides=16;

function mandible(sections, headRadius, {length=1, width=1, depth=1}, color, tip, tipAt, bands, lowerColor) {
  const positions=[];
  const indices=[];
  for(const [forward,top,bottom,halfWidth] of sections) {
    const center=(top+bottom)/2-.16;
    const height=(top-bottom)/2;
    for(let i=0;i<sides;i++) {
      const angle=i*Math.PI*2/sides;
      positions.push(Math.cos(angle)*halfWidth*width*headRadius,
        (center+Math.sin(angle)*height)*depth*headRadius,(.77+forward*length)*headRadius);
    }
  }
  for(let row=0;row<sections.length-1;row++) {
    for(let i=0;i<sides;i++) {
      const a=row*sides+i;
      const b=row*sides+(i+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
  }
  const sideCount=indices.length;
  for(const row of [0,sections.length-1]) {
    const [forward,top,bottom]=sections[row];
    const center=positions.length/3;
    positions.push(0,((top+bottom)/2-.16)*depth*headRadius,(.77+forward*length)*headRadius);
    for(let i=0;i<sides;i++) {
      const a=row*sides+i;
      const b=row*sides+(i+1)%sides;
      if(row===0) indices.push(center,b,a);
      else indices.push(center,a,b);
    }
  }
  const indexed=new BufferGeometry();
  indexed.setAttribute('position',new Float32BufferAttribute(positions,3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();
  const geometry=indexed.toNonIndexed();
  const baseColor=new Color(color);
  const tipColor=new Color(tip??color);
  const stripeColors=bands?.map(([first,tint])=>[first,new Color(tint)]);
  const lowerTint=lowerColor?new Color(lowerColor):null;
  const colors=[];
  for(let i=0;i<indices.length;i++) {
    const row=Math.floor(i/(sides*6));
    const dark=tipAt!==undefined && (i<sideCount?row>=tipAt:i>=sideCount+sides*3);
    const band=stripeColors?.findLast(([first])=>Math.min(row,sections.length-2)>=first);
    const chosen=band?.[1]??(dark?tipColor:baseColor);
    const underside=lowerTint && Math.sin((indices[i]%sides)*Math.PI*2/sides)<-.12;
    colors.push(...(underside?lowerTint:chosen));
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  return geometry;
}

export function createBill(spec, headRadius) {
  const profile=billProfiles[spec.id];
  if (!profile) throw new Error('Missing bill profile for '+spec.id);
  const color=spec.colors[4];
  const shape={...profile,length:(profile.length??1)*(spec.billLength??1)};
  const pieces=[mandible(profile.upper,headRadius,shape,color,profile.tip,profile.tipAt,profile.bands,profile.lower?null:profile.lowerColor)];
  if (profile.lower) pieces.push(mandible(profile.lower,headRadius,shape,profile.lowerColor??color));
  if (profile.cere) {
    const [[z0,top0,bottom0,width0],[z1,top1,bottom1,width1]]=profile.upper;
    const cere=profile.cereShape??[
      [z0,top0+.04,bottom0-.018,width0*1.08],
      [z1*.86,top1+.035,bottom1-.012,width1*1.07],
      [z1*1.12,top1+.022,bottom1+.10,width1*.87],
      [z1*1.23,top1-.02,bottom1+.20,width1*.52]
    ];
    pieces.push(mandible(cere,headRadius,shape,profile.cere));
  }
  return mergeGeometries(pieces);
}
