import * as T from 'three';

const smooth=T.MathUtils.smoothstep;

// Repeatable per-vertex variation keeps color borders soft without textures.
export function grain(a,b) {
  const value=Math.sin(a*127.1+b*311.7)*43758.5453;
  return value-Math.floor(value);
}

// Sweep elliptical sections along a path in the YZ plane, from tail to bill.
// Each section is [y, z, half width, half height].
export function loft(sections,{rings=44,sides=32,feathers=6,rows=6,paint}) {
  const path=new T.CatmullRomCurve3(sections.map(([y,z])=>new T.Vector3(0,y,z)),false,'centripetal');
  const sample=(t,key)=>{
    const at=t*(sections.length-1);
    const i=Math.min(sections.length-2,Math.floor(at));
    const f=at-i;
    const value=j=>sections[Math.min(sections.length-1,Math.max(0,j))][key];
    const [a,b,c,d]=[value(i-1),value(i),value(i+1),value(i+2)];
    return Math.max(.0004,.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f));
  };
  const positions=[],uv=[],colors=[],index=[];
  const center=new T.Vector3(),tangent=new T.Vector3(),color=new T.Color();
  for (let ring=0;ring<=rings;ring++) {
    const t=ring/rings;
    path.getPoint(t,center);
    path.getTangent(t,tangent);
    const width=sample(t,2),height=sample(t,3);
    for (let side=0;side<=sides;side++) {
      const angle=side/sides*Math.PI*2;
      const up=-Math.cos(angle);
      const x=Math.sin(angle)*width;
      const y=center.y+up*height*tangent.z;
      const z=center.z-up*height*tangent.y;
      positions.push(x,y,z);
      uv.push(side/sides*feathers,t*rows);
      paint(color,{t,up,x,y,z,noise:grain(ring,side%sides)});
      color.toArray(colors,colors.length);
      if (ring<rings && side<sides) {
        const a=ring*(sides+1)+side,b=a+1,c=a+sides+1,d=c+1;
        index.push(a,b,c,b,d,c);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The first and last column share a position, so they need a shared normal too.
  const normals=geometry.attributes.normal;
  const a=new T.Vector3(),b=new T.Vector3();
  for (let ring=0;ring<=rings;ring++) {
    const first=ring*(sides+1),last=first+sides;
    a.fromBufferAttribute(normals,first).add(b.fromBufferAttribute(normals,last)).normalize();
    normals.setXYZ(first,...a);
    normals.setXYZ(last,...a);
  }
  return geometry;
}

// Split a loft at a ring without breaking the smooth normals across the join.
export function splitLoft(geometry,ring,sides=32) {
  const cut=ring*sides*6;
  const all=[...geometry.index.array];
  return [all.slice(0,cut),all.slice(cut)].map(index=>{
    const part=geometry.clone();
    part.setIndex(index);
    return part.toNonIndexed();
  });
}

const roundedVane=[[0,.30],[.16,.72],[.42,.98],[.68,1],[.86,.80],[.96,.42],[1,.05]];
export const squareVane=[[0,.45],[.16,.70],[.42,.90],[.68,1],[.88,1],[.97,.82],[1,.40]];
export const pointedVane=[[0,.95],[.22,.90],[.45,.68],[.68,.42],[.88,.17],[1,.02]];

// A cambered feather. `at` returns the shaft position and outward normal at 0..1.
// `style` can add a colored tip, fringe (edges) or core (center).
export function vane(at,width,color,{outline=roundedVane,tip,fringe,core}={}) {
  const positions=[],uv=[],colors=[],index=[];
  const base=new T.Color(color);
  const tint=new T.Color();
  const [tipColor,fringeColor,coreColor]=[tip,fringe,core].map(value=>value?new T.Color(value):null);
  const ahead=new T.Vector3(),cross=new T.Vector3();
  outline.forEach(([along,breadth],row)=>{
    const {point,normal}=at(along);
    ahead.copy(at(Math.min(1,along+.02)).point).sub(at(Math.max(0,along-.02)).point);
    cross.crossVectors(ahead,normal).normalize();
    for (let column=0;column<3;column++) {
      const edge=(column-1)*width*breadth;
      const vertex=point.clone().addScaledVector(cross,edge)
        .addScaledVector(normal,column===1?width*breadth*.16:0);
      positions.push(...vertex);
      uv.push(column/2,along);
      tint.copy(base).multiplyScalar(column===1?.80:.90+along*.22);
      if (column===1 && coreColor) tint.lerp(coreColor,.75);
      if (column!==1 && fringeColor) tint.lerp(fringeColor,.55+along*.25);
      if (tipColor && along>.8) tint.copy(tipColor);
      tint.toArray(colors,colors.length);
      if (row<outline.length-1 && column<2) {
        const a=row*3+column;
        index.push(a,a+1,a+3,a+1,a+4,a+3);
      }
    }
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Draw a color map and normal map from a height function that repeats at 0 and 1.
export function relief(size,strength,surface,packed=false) {
  const heights=new Float32Array(size*size);
  const shades=new Float32Array(size*size);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const [height,shade]=surface(x/size,y/size);
    heights[y*size+x]=height;
    shades[y*size+x]=shade;
  }
  const texture=(pixel,colorSpace)=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const context=canvas.getContext('2d');
    const image=context.createImageData(size,size);
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      // Canvas rows run downward while texture V runs upward.
      image.data.set(pixel(x,y),((size-1-y)*size+x)*4);
    }
    context.putImageData(image,0,0);
    const result=new T.CanvasTexture(canvas);
    result.wrapS=result.wrapT=T.RepeatWrapping;
    result.anisotropy=8;
    result.colorSpace=colorSpace;
    return result;
  };
  const at=(x,y)=>heights[((y+size)%size)*size+(x+size)%size];
  const normal=new T.Vector3();
  return {
    map:texture((x,y)=>{
      const value=Math.round(255*shades[y*size+x]);
      return [value,value,value,255];
    },T.SRGBColorSpace),
    ...(packed?{roughnessMap:texture((x,y)=>{
      const shade=shades[y*size+x];
      return [Math.min(255,shade*278),Math.min(255,350-shade*160),0,255];
    },T.NoColorSpace)}:{}),
    normalMap:texture((x,y)=>{
      normal.set((at(x-1,y)-at(x+1,y))*strength,(at(x,y-1)-at(x,y+1))*strength,1).normalize();
      return [...normal.toArray().map(value=>Math.round((value*.5+.5)*255)),255];
    },T.NoColorSpace)
  };
}

// Overlapping contour feathers with their rounded tips toward the tail (V=0).
function contourFeathers(u,v) {
  // Offset each overlapping row and vary the tips and barb angle per feather.
  const tau=Math.PI*2;
  const across=u*6+.09*Math.sin(v*tau*2)+.05*Math.sin((u+v)*tau*3);
  const along=v*4+.12*Math.sin(u*tau*2)+.06*Math.sin((u-v)*tau*4);
  for(let row=Math.floor(along)+1;row>=Math.floor(along)-1;row--) {
    const band=(row+4)%4;
    const column=across+grain(band,8);
    const seed=grain(Math.floor(column+6)%6,band);
    const x=2*(column-Math.floor(column)) - 1;
    const depth=along-row+.78-.38*x*x+.34*seed;
    const phase=along*19-Math.abs(x)*(4+seed*2)+.27*Math.sin(x*6+along*5);
    const fibre=Math.sin(tau*phase)*.55+Math.sin(tau*(phase*.53+seed))*.45;
    if(depth+.045*fibre<0) continue;
    const lip=Math.exp(-Math.max(0,depth)*9);
    const down=grain(Math.floor(u*512),Math.floor(v*512))-.5;
    return [.07*(1-lip)+.016*fibre+.018*down,.94+.047*fibre+.07*down-.052*lip+.07*(seed-.5)];
  }
  return [0,.9];
}

function flightFeather(u,v) {
  const x=Math.abs(u-.5)*2;
  const phase=v*93-13*x-4*x*x+.32*Math.sin(v*39+x*8);
  const barbs=Math.sin(phase*Math.PI*2)*.62+Math.sin(phase*2.98)*.38;
  const shaft=Math.exp(-x*x*1700)*(1-.65*v);
  const groove=Math.exp(-((x-.033)**2)*5000);
  return [barbs*.032+shaft*.44-groove*.08,.92+barbs*.079+shaft*.08-groove*.13-.11*x**6];
}

// Tests run without a DOM. The vertex-colored models are complete without these maps.
export const drawable=typeof document!=='undefined' && typeof document.createElement==='function';
const contour=drawable?relief(512,3,contourFeathers,true):{};
const flight=drawable?relief(512,2.2,flightFeather,true):{};
// Share a single ORM texture for glTF as well as the live renderer.
if (drawable) for(const maps of [contour,flight]) {
  maps.aoMap=maps.metalnessMap=maps.roughnessMap;
}
const relieve=scale=>drawable?{normalScale:new T.Vector2(scale,scale)}:{};

export const materials={
  body:new T.MeshStandardMaterial({vertexColors:true,roughness:.86,...contour,...relieve(.55)}),
  feather:new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide,...flight,...relieve(.6)}),
  bare:new T.MeshStandardMaterial({vertexColors:true,roughness:.52,side:T.DoubleSide}),
  eye:new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:1,clearcoatRoughness:.06,roughness:.13}),
  iridescent:new T.MeshPhysicalMaterial({vertexColors:true,roughness:.42,iridescence:.72,iridescenceIOR:1.34,
    iridescenceThicknessMinimum:145,iridescenceThicknessMaximum:315,...contour,...relieve(.5)})
};

// One continuous corneal dome. Radial pigment fibres sit beneath the specular highlight.
export function cornea(side,radius,iris,detailed) {
  const segments=detailed?48:16, rings=detailed?16:7;
  const geometry=new T.SphereGeometry(radius,segments,rings,0,Math.PI*2,0,Math.PI*.63);
  const colors=[],base=new T.Color(iris??'#392617'),pupil=new T.Color('#050608');
  const color=new T.Color();
  for(let i=0;i<geometry.attributes.position.count;i++) {
    const row=Math.floor(i/(segments+1)),angle=i%(segments+1)%segments;
    const f=row/rings;
    color.copy(base).multiplyScalar(.54+.55*grain(angle,1)+.12*grain(angle,row));
    color.lerp(pupil,1-T.MathUtils.smoothstep(f,iris?.23:.32,iris?.29:.38));
    color.lerp(pupil,T.MathUtils.smoothstep(f,.53,.67));
    color.toArray(colors,colors.length);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry.scale(1,.63,1).rotateZ(-side*Math.PI/2).rotateY(-side*.38);
}

// Fine, swept filaments break up the silhouette without individual draw calls.
// Root and tip normals follow the underlying loft so the down shades as a coat.
export function down(shell,rings,sides,length) {
  const {position,normal,color}=shell.attributes;
  const vertices=[],normals=[],colors=[],uv=[];
  const root=new T.Vector3(),tip=new T.Vector3(),n=new T.Vector3(),across=new T.Vector3();
  const pigment=new T.Color();
  for(let i=0;i<rings*sides;i++) {
    const row=Math.floor(i/sides);
    if(row<rings*.18 || row>rings*.74 || grain(i,7)<.32) continue;
    const k=i+row;
    const f=grain(i,2);
    root.fromBufferAttribute(position,k).lerp(tip.fromBufferAttribute(position,k+1),f);
    n.fromBufferAttribute(normal,k).lerp(across.fromBufferAttribute(normal,k+1),f).normalize();
    tip.fromBufferAttribute(position,k-sides-1).lerp(across.fromBufferAttribute(position,k-sides),f);
    tip.sub(root).normalize();
    across.crossVectors(tip,n).normalize();
    const size=length*(.45+.55*grain(i,4));
    tip.multiplyScalar(size).add(root).addScaledVector(n,size*.23).addScaledVector(across,size*(grain(i,8)-.5)*.55);
    root.addScaledVector(n,-size*.08);
    pigment.fromBufferAttribute(color,k).multiplyScalar(.83+.32*grain(i,3));
    for(const side of [-1,1,0]) {
      const p=side?root:tip;
      vertices.push(p.x+side*size*.115*across.x,p.y+side*size*.115*across.y,p.z+side*size*.115*across.z);
      normals.push(...n);
      colors.push(pigment.r,pigment.g,pigment.b);
      uv.push(f+side*.012,side?.36:.24);
    }
  }
  const result=new T.BufferGeometry();
  for(const [name,data] of Object.entries({position:vertices,normal:normals,color:colors,uv}))
    result.setAttribute(name,new T.Float32BufferAttribute(data,name==='uv'?2:3));
  return result;
}
