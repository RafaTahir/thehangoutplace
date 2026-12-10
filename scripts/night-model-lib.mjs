// Small material-batched glTF authoring toolkit used by the two arcade machines.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const folder = fileURLToPath(new URL('../public/models/',import.meta.url))
mkdirSync(folder,{recursive:true})
const v = p => new T.Vector3(...p)
const rgb = hex => new T.Color(hex).toArray()
export const paint = (name, color, metal=.1, rough=.4, glow=null) => ({
  name, pbrMetallicRoughness:{baseColorFactor:[...rgb(color),1],metallicFactor:metal,roughnessFactor:rough},
  ...(glow?{emissiveFactor:rgb(glow)}:{})
})
export class Part {
  batches = new Map()
  surface(geometry,material,at=[0,0,0],rot=[0,0,0],scale=[1,1,1]) {
    geometry.applyMatrix4(new T.Matrix4().compose(v(at),new T.Quaternion().setFromEuler(new T.Euler(...rot)),v(scale)))
    if(!geometry.attributes.normal)geometry.computeVertexNormals()
    let g=geometry.index?geometry.toNonIndexed():geometry
    if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2))
    for(const key of Object.keys(g.attributes))if(!['position','normal','uv'].includes(key))g.deleteAttribute(key)
    if(!this.batches.has(material))this.batches.set(material,[])
    this.batches.get(material).push(g)
  }
  box(m,at,size,r=.018,rot=[0,0,0]) {
    const radius=Math.min(r,Math.min(...size)*.48)
    this.surface(radius>0?new RoundedBoxGeometry(...size,2,radius):new T.BoxGeometry(...size),m,at,rot)
  }
  cyl(m,at,top,bottom,h,rot=[0,0,0],segments=36) {
    this.surface(new T.CylinderGeometry(top,bottom,h,segments),m,at,rot)
  }
  sphere(m,at,size) { this.surface(new T.SphereGeometry(1,32,20),m,at,[0,0,0],size) }
  ring(m,at,r,thickness,rot=[0,0,0],segments=40) { this.surface(new T.TorusGeometry(r,thickness,8,segments),m,at,rot) }
  line(m,points,r=.018) {
    if(points.length===2){
      const a=v(points[0]),b=v(points[1]),d=b.clone().sub(a)
      if(d.lengthSq()<1e-10)return
      const g=new T.CylinderGeometry(r,r,d.length(),7)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
      this.surface(g,m,a.add(b).multiplyScalar(.5).toArray())
    }else {
      const curve=new T.CatmullRomCurve3(points.map(v),false,'centripetal')
      this.surface(new T.TubeGeometry(curve,Math.max(8,points.length*4),r,7,false),m)
    }
  }
  loft(m,rings,closed=true) {
    const vertices=rings.flat(2), count=rings[0].length,indices=[]
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<count-(closed?0:1);j++){
      const a=i*count+j,b=i*count+(j+1)%count,c=a+count,d=b+count
      indices.push(a,c,b,b,c,d)
    }
    if(closed)for(let j=1;j<count-1;j++){
      const last=(rings.length-1)*count
      indices.push(0,j,j+1,last,last+j+1,last+j)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices)
    g.computeVertexNormals()
    this.surface(g,m)
  }
  save(name,png=null) {
    const gltf={asset:{version:'2.0',generator:'The Hang Out Place · original procedural model'},scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{primitives:[]}],materials:[],accessors:[],bufferViews:[],buffers:[{}]}
    const chunks=[]
    let offset=0
    const block=(value,target)=>{
      const bytes=Buffer.from(value.buffer,value.byteOffset,value.byteLength)
      const id=gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...(target?{target}:{})})-1
      chunks.push(bytes);offset+=bytes.length
      const padding=(4-offset%4)%4
      if(padding){chunks.push(Buffer.alloc(padding));offset+=padding}
      return id
    }
    const accessor=(data,type,componentType,count,target,bounds={})=>gltf.accessors.push({bufferView:block(data,target),componentType,count,type,...bounds})-1
    for(const [mat,parts] of this.batches){
      const g=mergeVertices(mergeGeometries(parts),.00004);g.computeBoundingBox()
      const p=g.attributes.position, n=g.attributes.normal, uv=g.attributes.uv
      const pos=accessor(p.array,'VEC3',5126,p.count,34962,{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()})
      const normal=accessor(n.array,'VEC3',5126,n.count,34962)
      const attr={POSITION:pos,NORMAL:normal}
      if(mat.pbrMetallicRoughness.baseColorTexture)attr.TEXCOORD_0=accessor(uv.array,'VEC2',5126,uv.count,34962)
      const idx=g.index.array
      gltf.meshes[0].primitives.push({attributes:attr,indices:accessor(idx,'SCALAR',idx.BYTES_PER_ELEMENT===2?5123:5125,idx.length,34963),material:gltf.materials.push(mat)-1})
    }
    if(png){gltf.images=[{mimeType:'image/png',bufferView:block(png)}];gltf.textures=[{source:0,sampler:0}];gltf.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}]}
    const extensions = [...new Set(gltf.materials.flatMap(m => Object.keys(m.extensions || {})))]
    if(extensions.length)gltf.extensionsUsed=extensions
    gltf.buffers[0].byteLength=offset
    let json=Buffer.from(JSON.stringify(gltf));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
    const bin=Buffer.concat(chunks), out=Buffer.alloc(12+8+json.length+8+bin.length)
    out.writeUInt32LE(0x46546c67,0);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8)
    out.writeUInt32LE(json.length,12);out.writeUInt32LE(0x4e4f534a,16);json.copy(out,20)
    const begin=20+json.length;out.writeUInt32LE(bin.length,begin);out.writeUInt32LE(0x004e4942,begin+4);bin.copy(out,begin+8)
    writeFileSync(folder+name+'.glb',out)
    console.log(name,Math.round(out.length/1024)+' KB')
  }
}
export { T }
