// Original Orbit Break assets. Run with Node from the repository root.
import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const destination = new URL('../public/models/', import.meta.url);
await mkdir(destination, { recursive: true });
const pi = Math.PI, tau = 2 * pi;
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (a, b, t) => a.map((c, i) => mix(c, b[i], t));
function hash(x,y,z=0) {
  let h = Math.imul(x,374761393) + Math.imul(y,668265263) + Math.imul(z,69069);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x,y,z=0) {
  const ix=Math.floor(x),iy=Math.floor(y), f=x-ix,g=y-iy, a=f*f*(3-2*f), b=g*g*(3-2*g);
  return mix(mix(hash(ix,iy,z),hash(ix+1,iy,z),a),mix(hash(ix,iy+1,z),hash(ix+1,iy+1,z),a),b);
}
function fbm(x,y,seed=0) {
  return noise(x,y,seed)*.55+noise(x*2,y*2,seed+1)*.26+noise(x*4,y*4,seed+2)*.13+noise(x*8,y*8,seed+3)*.06;
}
const crcTable = Array.from({length:256},(_,v)=>{for(let n=0;n<8;n++)v=v&1?0xedb88320^(v>>>1):v>>>1;return v>>>0});
function png(width,height,pixel) {
  const raw = Buffer.alloc((width*3+1)*height);
  for(let y=0;y<height;y++){
    const start=y*(width*3+1);raw[start]=1;
    let prev=[0,0,0];
    for(let x=0;x<width;x++){
      const color=pixel(x,y).map(n=>Math.round(clamp(n,0,255)));
      for(let c=0;c<3;c++) raw[start+1+x*3+c]=(color[c]-prev[c])&255;
      prev=color;
    }
  }
  function chunk(type,data){
    const name=Buffer.from(type), block=Buffer.alloc(data.length+12);
    block.writeUInt32BE(data.length);name.copy(block,4);data.copy(block,8);
    let crc=0xffffffff;for(const byte of Buffer.concat([name,data]))crc=crcTable[(crc^byte)&255]^(crc>>>8);
    block.writeUInt32BE((crc^0xffffffff)>>>0,block.length-4);return block;
  }
  const hdr=Buffer.alloc(13);hdr.writeUInt32BE(width);hdr.writeUInt32BE(height,4);hdr[8]=8;hdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}

function model() {
  const groups=new Map(), materials=[], textures=[], images=[];
  function material(name,color,metal=0,rough=.6,extra={}) {
    const c=new T.Color(color);
    materials.push({name,pbrMetallicRoughness:{baseColorFactor:[c.r,c.g,c.b,1],metallicFactor:metal,roughnessFactor:rough},...extra});
    return materials.length-1;
  }
  function textured(name,image,unlit=true) {
    const id=material(name,'#ffffff',0,.8,unlit?{extensions:{KHR_materials_unlit:{}}}:{});
    images.push(image);textures.push({source:images.length-1});
    materials[id].pbrMetallicRoughness.baseColorTexture={index:textures.length-1};
    return id;
  }
  function part(geometry,mat,at=[0,0,0],rotation=[0,0,0],scale=[1,1,1]) {
    const m=new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromEuler(new T.Euler(...rotation)),new T.Vector3(...scale));
    geometry.applyMatrix4(m);
    if(!groups.has(mat))groups.set(mat,[]);
    groups.get(mat).push(geometry);
  }
  async function save(name) {
    const chunks=[], views=[], accessors=[], primitives=[];let offset=0;
    function buffer(data){
      const id=views.length;const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
      views.push({buffer:0,byteOffset:offset,byteLength:b.length});chunks.push(b);offset+=b.length;
      const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad}return id;
    }
    function accessor(array,type,components,range=false) {
      const componentType=array instanceof Float32Array?5126:array instanceof Uint16Array?5123:5125;
      const a={bufferView:buffer(array),componentType,count:array.length/components,type};
      if(range){a.min=Array(components).fill(Infinity);a.max=Array(components).fill(-Infinity);for(let j=0;j<array.length;j++){const k=j%components;a.min[k]=Math.min(a.min[k],array[j]);a.max[k]=Math.max(a.max[k],array[j])}}
      accessors.push(a);return accessors.length-1;
    }
    for(const [mat,parts] of groups){
      const pos=[],norm=[],uv=[],col=[],idx=[];let base=0;
      for(const g of parts){
        const a=g.attributes;pos.push(...a.position.array);norm.push(...a.normal.array);uv.push(...a.uv.array);
        if(a.color)col.push(...a.color.array);
        const source=g.index?.array??Array.from({length:a.position.count},(_,i)=>i);for(const j of source)idx.push(j+base);
        base+=a.position.count;g.dispose();
      }
      const attrs={POSITION:accessor(new Float32Array(pos),'VEC3',3,true),NORMAL:accessor(new Float32Array(norm),'VEC3',3),TEXCOORD_0:accessor(new Float32Array(uv),'VEC2',2)};
      if(col.length)attrs.COLOR_0=accessor(new Float32Array(col),'VEC3',3);
      primitives.push({attributes:attrs,indices:accessor(base<65536?new Uint16Array(idx):new Uint32Array(idx),'SCALAR',1),material:mat});
    }
    const embedded=images.map(i=>({bufferView:buffer(i),mimeType:'image/png'}));
    const gltf={asset:{version:'2.0',generator:'The Hang Out Place / original Orbit Break art'},extensionsUsed:['KHR_materials_unlit'],scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{primitives}],materials,buffers:[{byteLength:offset}],bufferViews:views,accessors};
    if(images.length){gltf.images=embedded;gltf.textures=textures}
    const json=Buffer.from(JSON.stringify(gltf)),jp=Buffer.alloc((4-json.length%4)%4,0x20);
    const header=Buffer.alloc(20),binHead=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);
    header.writeUInt32LE(28+json.length+jp.length+offset,8);header.writeUInt32LE(json.length+jp.length,12);header.write('JSON',16);
    binHead.writeUInt32LE(offset);binHead.write('BIN\0',4);
    await writeFile(new URL(name+'.glb',destination),Buffer.concat([header,json,jp,binHead,...chunks]));
  }
  return {material,textured,part,save};
}

const planet=model();
const palette=[[68,60,85],[117,80,95],[173,104,98],[219,154,125],[245,202,171],[220,192,174]];
const clouds=png(1024,512,(x,y)=>{
  const u=x/1024,v=y/511,lon=u*tau,lat=(.5-v)*pi;
  const ice=fbm(13*u+3*Math.sin(v*17),v*22,8);
  let warped=v + .011*Math.sin(lon*3+v*31) + .013*(ice-.5);
  const dx=(u-.27)*4.2,dy=(v-.61)*22;
  const eddy=Math.exp(-2*(dx*dx+dy*dy));
  warped+=eddy*.016*Math.sin(4.3*Math.atan2(dy,dx)+19*Math.hypot(dx,dy));
  const fine=fbm(u*74+17*warped,warped*245,19)-.5;
  const bands=.51+.16*Math.sin(warped*56+1.1*Math.sin(warped*20))+.098*Math.sin(warped*161+ice*3)+.073*Math.sin(warped*327+fine*3)+fine*.37;
  const t=clamp(bands)*4.99, step=Math.floor(t);let base=rgb(palette[step],palette[step+1],t-step);
  base=rgb(base,[183,103,84],.58*eddy);
  const nx=-Math.cos(lon)*Math.cos(lat),ny=Math.sin(lat),nz=Math.sin(lon)*Math.cos(lat);
  const sunlight=Math.max(0,nx*-.69+ny*.38+nz*.56);
  const light=.095+.98*Math.pow(sunlight,.67);
  return base.map((c,i)=>c*light+[8,8,16][i]+(hash(x,y,10)-.5)*3);
});
planet.part(new T.SphereGeometry(1,80,48),planet.textured('Hand-painted turbulent cloud belts',clouds));
const ringMat=planet.material('Layered silicate and ice rings','#ffffff',0,.8,{doubleSided:true,extensions:{KHR_materials_unlit:{}}});
const ring=new T.RingGeometry(1.20,1.95,144,76);
const ringColors=[];
for(let i=0;i<ring.attributes.position.count;i++){
 const x=ring.attributes.position.getX(i),y=ring.attributes.position.getY(i),r=Math.hypot(x,y),t=(r-1.2)/.75;
 let light=.37+.29*Math.sin(t*188)**2+.21*Math.sin(t*511)**2;
 light*=t>.57&&t<.611?.22:1;light*=t<.1?.52:1;light*=t>.87?.67:1;
 const wx=x*Math.cos(.30)-y*Math.cos(1.20)*Math.sin(.30), wy=x*Math.sin(.30)+y*Math.cos(1.20)*Math.cos(.30), wz=y*Math.sin(1.20);
 const alongSun=wx*-.70+wy*.46+wz*.55, clearance=Math.sqrt(Math.max(0,r*r-alongSun*alongSun));
 const shadow=alongSun<0 ? .34+.66*clamp((clearance-.87)/.18) : 1;
 const color=rgb([138,121,137],[244,193,150],.4+.34*Math.sin(t*15));const col=new T.Color().setRGB(...color.map(c=>clamp(c*light*shadow/255)),T.SRGBColorSpace);ringColors.push(col.r,col.g,col.b);
}
ring.setAttribute('color',new T.Float32BufferAttribute(ringColors,3));ring.rotateX(1.20);ring.rotateZ(.30);
planet.part(ring,ringMat);
// A small cratered satellite uses a separate albedo, with each rim lit from the same sun.
const craters=Array.from({length:52},(_,i)=>({u:hash(i,2,33),v:hash(i,3,33),r:.012+.085*hash(i,4,33)**2}));
const regolith=png(320,160,(x,y)=>{
  const u=x/320,v=y/159,lon=u*tau,lat=(v-.5)*pi;
  const fine=fbm(u*25,v*23,55);let relief=0;
  for(const c of craters){
    const du=Math.min(Math.abs(u-c.u),1-Math.abs(u-c.u))*2, dv=v-c.v, dist=Math.hypot(du,dv)/c.r;
    if(dist<1.35)relief+=Math.exp(-((dist-.92)**2)/.045)*16-Math.max(0,1-dist)*37+dv/c.r*7;
  }
  const light=.16+.88*Math.max(0,-Math.cos(lon)*Math.cos(lat)*-.67+Math.sin(lat)*.49+Math.sin(lon)*Math.cos(lat)*.55);
  return [165,150,140].map(c=>(c+(fine-.5)*65+relief)*light);
});
planet.part(new T.SphereGeometry(1,32,22),planet.textured('Cratered satellite regolith',regolith),[1.72,1.13,.21],[0,0,0],[.083,.083,.083]);
await planet.save('orbit-aurelia');

const sky=model();const skyfield=png(1000,560,(x,y)=>{
 const u=x/1000,v=y/560;const nebula=Math.exp(-((v-(.30+.49*u+.05*Math.sin(u*6)))**2)/.014);
 const dust=fbm(u*7,v*12,120), veil=Math.max(0,(dust-.34))*nebula;
 let c=[12+74*veil,17+88*veil,32+129*veil];
 // Deterministic sub-pixel stars with sparse coloured coronae.
 const ix=Math.floor(x/7),iy=Math.floor(y/7);
 if(hash(ix,iy,91)>.904){
  const dx=x%7-(1+hash(ix,iy,92)*4),dy=y%7-(1+hash(ix,iy,93)*4), d2=dx*dx+dy*dy;
  const p=hash(ix,iy,95), lum=clamp(Math.exp(-d2/(.16+p*.52))*(.40+p*.60));
  const sc=p>.67?[240,213,182]:[182,211,246];c=c.map((v,k)=>v+lum*sc[k]);
 }
 return c;
});
sky.part(new T.PlaneGeometry(1,1),sky.textured('Deep field / galactic dust',skyfield));await sky.save('orbit-deep-field');

function drone(variant){
 const m=model();
 const metal=m.material('Machined aluminum','#9cafa9',.84,.27);
 const plating=m.material('Ceramic armour','#879e95',.47,.36);
 const ink=m.material('Carbon recesses','#18222d',.69,.36);
 const gold=m.material('Anodized copper','#c18463',.73,.29);
 const trim=m.material('Hazard chevrons','#e3bb69',.44,.38);
 const green=m.material('Tracking optic','#b3ffe4',.11,.15,{emissiveFactor:[.20,.93,.58]});
 const orange=m.material('Engine ignition','#ffd19c',.15,.24,{emissiveFactor:[1,.32,.09]});
 const solar=m.material('Photovoltaic tile','#36446c',.7,.27);
 const box=(x,y,z,sx,sy,sz,ma,roll=0)=>m.part(new RoundedBoxGeometry(1,1,1,1,.11),ma,[x,y,z],[0,0,roll],[sx,sy,sz]);
 const sphere=(x,y,z,sx,sy,sz,ma)=>m.part(new T.SphereGeometry(1,18,11),ma,[x,y,z],[0,0,0],[sx,sy,sz]);
 const disk=(x,y,z,rad,depth,ma,n=16)=>m.part(new T.CylinderGeometry(rad,rad,depth,n),ma,[x,y,z],[pi/2,0,0]);
 const hoop=(x,y,z,rad,tube,ma)=>m.part(new T.TorusGeometry(rad,tube,5,30),ma,[x,y,z]);
 const bar=(a,b,radius,ma)=>{const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);const geo=new T.CylinderGeometry(radius,radius,axis.length(),8);geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));m.part(geo,ma,start.add(end).multiplyScalar(.5).toArray())};
 const wing=(sign)=>{const shape=new T.Shape();shape.moveTo(.17,-.16);shape.lineTo(.49,-.29);shape.lineTo(.95,-.25);shape.lineTo(.72,.02);shape.lineTo(.42,.23);shape.lineTo(.21,.16);shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:.09,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.024});if(sign<0){geo.rotateY(pi)}m.part(geo,plating,[0,0,.025])};
 // All craft share a bolt-on camera pod and service hatch, making targets legible at phone scale.
 sphere(0,0,0,.34,.36,.21,ink);
 for(let i=0;i<6;i++){const a=i*tau/6;box(Math.cos(a)*.245,Math.sin(a)*.25,.055,.18,.25,.15,plating,a)}
 disk(0,0,.13,.247,.16,metal,24);hoop(0,0,.236,.192,.027,gold);disk(0,0,.245,.159,.063,ink);
 sphere(0,0,.28,.126,.126,.078,green);sphere(-.037,.044,.335,.033,.025,.02,plating);
 for(let i=0;i<6;i++){const a=i*tau/6;disk(Math.cos(a)*.207,Math.sin(a)*.207,.224,.017,.013,ink,6)}
 if(variant===0){
  for(const s of [-1,1]){
   wing(s);bar([s*.25,.09,.145],[s*.74,-.16,.115],.033,gold);
   for(let j=0;j<3;j++)box(s*(.45+j*.09),-.01-j*.031,.144,.045,.09,.025,ink,-s*.34);
   box(s*.68,-.24,-.035,.22,.15,.29,ink,-s*.08);disk(s*.68,-.24,.124,.060,.022,orange);
   box(s*.79,-.188,.105,.105,.043,.02,trim);
  }
 }else if(variant===1){
  for(const s of [-1,1]){
   bar([s*.2,0,0],[s*.62,0,-.03],.065,metal);
   box(s*.63,0,-.04,.35,.94,.105,gold,s*.085);
   for(let ix=0;ix<2;ix++)for(let iy=0;iy<4;iy++){
    const y=-.348+iy*.225;box(s*.63+(ix-.5)*.155-s*y*.085,y,.035,.141,.199,.027,solar,s*.085);
   }
   disk(s*.55,-.42,.052,.05,.022,orange);
  }
  bar([.02,.22,0],[.17,.55,.015],.018,metal);sphere(.17,.55,.015,.038,.038,.038,green);
 }else{
  for(let i=0;i<3;i++){
   const a=(i*120+90)*pi/180,x=Math.cos(a)*.48,y=Math.sin(a)*.48;
   bar([x*.37,y*.37,0],[x,y,0],.065,gold);hoop(x,y,.01,.18,.045,metal);disk(x,y,-.018,.16,.07,ink);
   for(let k=0;k<4;k++){const r=k*pi/2+.37;box(x+Math.cos(r)*.073,y+Math.sin(r)*.073,.046,.135,.038,.024,plating,r+.4)}
   disk(x,y,.076,.055,.03,orange);
  }
 }
 return m.save(['orbit-manta','orbit-surveyor','orbit-trident'][variant]);
}
await Promise.all([0,1,2].map(drone));
