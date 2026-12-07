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

const billProfiles = {
  'greater-flamingo': {upper:flamingo, tip:'#30292f', tipAt:4},
  'asian-openbill': {upper:openbillUpper, lower:openbillLower},
  'rose-ringed-parakeet': {upper:parakeetUpper, lower:parakeetLower, lowerColor:'#534038'},
  'black-kite': {upper:raptorUpper, lower:raptorLower, cere:'#caa340', length:1.13},
  'brahminy-kite': {upper:raptorUpper, lower:raptorLower, tip:'#807664', tipAt:5, length:1.02},
  shikra: {upper:raptorUpper, lower:raptorLower, cere:'#b7a34d', length:.89, width:.91}
};

const sides=16;

function mandible(sections, headRadius, {length=1, width=1, depth=1}, color, tip, tipAt) {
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
  const colors=[];
  for(let i=0;i<indices.length;i++) {
    const row=Math.floor(i/(sides*6));
    const dark=tipAt!==undefined && (i<sideCount?row>=tipAt:i>=sideCount+sides*3);
    colors.push(...(dark?tipColor:baseColor));
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  return geometry;
}

export function createBill(spec, headRadius) {
  const profile=billProfiles[spec.id];
  if (!profile) return null;
  const color=spec.colors[4];
  const pieces=[mandible(profile.upper,headRadius,profile,color,profile.tip,profile.tipAt)];
  if (profile.lower) pieces.push(mandible(profile.lower,headRadius,profile,profile.lowerColor??color));
  if (profile.cere) {
    const cere=profile.upper.slice(0,2).map(([z,top,bottom,width])=>[z*.78,top+.035,bottom-.016,width*1.08]);
    pieces.push(mandible(cere,headRadius,profile,profile.cere));
  }
  return mergeGeometries(pieces);
}
