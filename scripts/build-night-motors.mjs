// Run from the project with node scripts/build-night-motors.mjs.
import {Part, paint, T} from './night-model-lib.mjs'
import pngjs from 'pngjs'
const pi=Math.PI,hp=pi/2
const coat=paint('Catalyst deep vermilion pearl','#e23719',.65,.23)
coat.extensions={KHR_materials_clearcoat:{clearcoatFactor:1,clearcoatRoughnessFactor:.10}}
const black=paint('Satin carbon composite','#20232a',.54,.27), rubber=paint('Performance tyre','#171a1e',.05,.68)
const silver=paint('Diamond-cut forged aluminium','#b1bdc9',.91,.19), dark=paint('Smoked anodized hardware','#38424d',.80,.30)
const glass=paint('Solar glass · blue graphite','#3e5968',.40,.14)
glass.pbrMetallicRoughness.baseColorFactor[3]=.78
glass.alphaMode='BLEND'
const red=paint('Ruby LED optics','#fe332d',.14,.17,'#ff2925'), ice=paint('Cold LED optics','#eaffff',.18,.12,'#b6fcff')
const amber=paint('Amber marker optics','#ff9e42',.14,.20,'#ff852a'), brass=paint('Ceramic brake caliper','#e29b39',.48,.31)
const car=new Part()
function interp(curve,z,pos){
  let i=1;while(i<curve.length-1&&curve[i][0]<z)i++
  const [a,b]=[curve[i-1],curve[i]];const t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))
  return a[pos]*(1-t)+b[pos]*t
}
const profile=[[-1.64,.63,.39,.46],[-1.56,.78,.43,.52],[-1.33,.88,.51,.65],[-1.05,.94,.56,.74],[-.78,.90,.60,.70],[-.53,.84,.64,.68],[.2,.84,.65,.67],[.61,.90,.67,.72],[.97,.975,.68,.77],[1.22,.94,.68,.74],[1.44,.87,.64,.68],[1.58,.78,.59,.64]]
const sections=Array.from({length:57},(_,i)=>{
  const z=-1.64+i*3.22/56,w=interp(profile,z,1),hood=interp(profile,z,2),shoulder=interp(profile,z,3)
  const ax=Math.min(Math.abs(z+1.01),Math.abs(z-.93))
  const arch=ax<.37?.305+Math.sqrt(.37*.37-ax*ax):.205
  const xyz=(x,y)=>[x,y,z]
  return [xyz(-w*.85,.205),xyz(-w*.99,arch),xyz(-w,Math.max(arch+.018,shoulder-.115)),xyz(-w*.98,shoulder-.045),xyz(-w*.88,shoulder),xyz(-w*.70,shoulder-.012),xyz(-w*.49,hood+.026),xyz(0,hood),xyz(w*.49,hood+.026),xyz(w*.70,shoulder-.012),xyz(w*.88,shoulder),xyz(w*.98,shoulder-.045),xyz(w,Math.max(arch+.018,shoulder-.115)),xyz(w*.99,arch),xyz(w*.85,.205),xyz(0,.20)]
})
car.loft(coat,sections)
const cabin=[[-.78,.70,.56,.595,.625],[-.60,.73,.59,.62,.77],[-.22,.72,.55,.655,1.025],[-.06,.71,.54,.66,1.084],[.20,.70,.53,.665,1.10],[.37,.695,.54,.67,1.074],[.68,.71,.55,.685,.935],[.95,.69,.59,.69,.765],[1.04,.63,.57,.697,.715]]
for(const s of [-1,1]){
 car.box(black,[s*.35,.762,.165],[.37,.28,.155],.066,[-.16,0,0])
 car.box(dark,[s*.35,.906,.206],[.21,.14,.125],.044)
 car.line(silver,[[s*.35-.078,.717,.246],[s*.35-.078,.876,.274]],.006)
}
car.loft(glass,cabin.map(([z,w,v,base,roof])=>[[-w,base,z],[-w*.985,base+.035,z],[-v,roof-.023,z],[0,roof+.006,z],[v,roof-.023,z],[w*.985,base+.035,z],[w,base,z],[0,base-.01,z]]))
for(const z of [.53,.61,.69,.77,.85]){
 const roof=interp(cabin,z,4),width=interp(cabin,z,2)*.93
 car.line(dark,[[-width,roof-.012,z],[0,roof+.009,z],[width,roof-.012,z]],.0065)
}
const top=cabin.slice(2,6).map(([z,,v,,roof])=>[[-v,roof-.007,z],[-v*.72,roof+.013,z],[0,roof+.022,z],[v*.72,roof+.013,z],[v,roof-.007,z]])
car.loft(coat,top,false)
for(const sign of [-1,1]){
 const trace=(rows,get)=>rows.map(row=>get(row,sign))
 car.line(coat,trace(cabin,([z,w,v,base,roof],s)=>[s*(z<-.50?w*.96:v),roof-.015,z]),.027)
 car.line(dark,trace(cabin,([z,w,,base],s)=>[s*w,base+.017,z]),.013)
 car.line(black,[[sign*.707,.684,.31],[sign*.635,.868,.28],[sign*.546,1.064,.20]],.027)
 car.line(coat,[[sign*.71,.655,-.47],[sign*.81,.71,-.46],[sign*.91,.73,-.40]],.025)
 car.sphere(coat,[sign*.92,.741,-.41],[.119,.057,.084])
 car.sphere(glass,[sign*.92,.740,-.36],[.103,.043,.039])
 car.line(black,[[sign*.834,.64,-.50],[sign*.854,.49,-.43],[sign*.85,.27,-.31],[sign*.858,.26,.40],[sign*.88,.50,.56],[sign*.89,.675,.57]],.007)
 car.box(black,[sign*.854,.585,.34],[.015,.027,.112],.008)
 car.line(black,[[sign*.84,.212,-.63],[sign*.89,.198,-.32],[sign*.90,.205,.49],[sign*.91,.248,.63]],.044)
 car.line(dark,[[sign*.37,.535,-1.35],[sign*.45,.57,-1.09],[sign*.49,.611,-.81]],.008)
 car.line(ice,[[sign*.48,.505,-1.54],[sign*.69,.534,-1.47],[sign*.79,.57,-1.33]],.020)
 car.line(red,[[sign*.16,.599,1.582],[sign*.54,.607,1.585],[sign*.76,.627,1.52],[sign*.85,.651,1.39]],.027)
 car.line(red,[[sign*.49,.56,1.588],[sign*.67,.572,1.568],[sign*.76,.60,1.53]],.011)
 for(const z of [-1.01,.93]){
  const x=sign*.895,y=.31
  car.cyl(rubber,[x,y,z],.321,.321,.212,[0,0,hp],42)
  const face=sign*1.001
  car.ring(rubber,[face,y,z],.286,.035,[0,hp,0],42)
  car.cyl(dark,[sign*1.008,y,z],.235,.235,.014,[0,0,hp])
  car.ring(silver,[sign*1.020,y,z],.23,.012,[0,hp,0])
  car.cyl(silver,[sign*1.014,y,z],.175,.175,.008,[0,0,hp])
  car.box(brass,[sign*1.022,y+.03,z+.123],[.016,.149,.059],.016)
  for(let j=0;j<8;j++){
    const a=j*pi*.25
    const rim=(r,offset,xx)=>[sign*xx,y+Math.cos(a+offset)*r,z+Math.sin(a+offset)*r]
    car.line(dark,[rim(.061,0,1.032),rim(.126,.07,1.037),rim(.222,.20,1.03)],.016)
    car.line(silver,[rim(.099,.07,1.038),rim(.163,-.035,1.034),rim(.22,-.055,1.031)],.0085)
  }
  car.cyl(black,[sign*1.044,y,z],.05,.05,.018,[0,0,hp],18)
 }
}
car.box(black,[0,.36,-1.58],[1.49,.105,.14],.043)
car.box(black,[0,.227,-1.522],[1.73,.048,.265],.022)
car.box(black,[0,.425,1.56],[1.51,.255,.13],.05)
car.box(coat,[0,.576,1.536],[1.55,.060,.14],.026)
car.box(dark,[0,.327,1.558],[1.65,.12,.19],.041)
for(let i=-3;i<=3;i++)car.box(black,[i*.17,.238,1.55],[.027,.145,.22],.008,[-.21,0,0])
for(const side of [-1,1]){
 car.ring(silver,[side*.645,.327,1.666],.053,.009)
 car.cyl(black,[side*.645,.327,1.648],.045,.045,.037,[hp,0,0])
 car.box(black,[side*.495,.755,1.26],[.052,.19,.16],.012,[-.17,0,0])
}
car.box(black,[0,.861,1.29],[1.79,.050,.232],.022,[-.074,0,0])
car.box(dark,[0,.874,1.36],[1.765,.018,.056],.008)
car.box(silver,[0,.452,1.635],[.43,.116,.016],.008)
car.box(black,[0,.451,1.646],[.39,.086,.008],.006)
const plateGlyphs=[
 [[0,0],[0,1],[.65,0],[.65,1]], [[0,.78],[.34,1],[.34,0]],
 [[.68,.84],[.48,1],[.04,.88],[0,.26],[.18,0],[.65,.06],[.65,.44],[.36,.44]],
 [[0,0],[0,1],[0,.52],[.65,.52],[.65,1],[.65,0]], [[0,1],[.72,1],[.36,1],[.36,0]],
]
for(let i=0;i<plateGlyphs.length;i++)for(let j=1;j<plateGlyphs[i].length;j++){
 const end=p=>[-.139+i*.059+p[0]*.050,.430+p[1]*.047,1.654]
 car.line(ice,[end(plateGlyphs[i][j-1]),end(plateGlyphs[i][j])],.003)
}
car.save('night-coupe')

const concrete=paint('Cast concrete','#50545b',.12,.69), iron=paint('Galvanized edge','#697680',.76,.31)
const road=paint('Road shoulder aggregate','#22252b',.03,.72), lane=paint('Painted lane marking','#a8a4a0',.09,.55)
const yellow=paint('Reflective warning ochre','#f4ad35',.20,.30), white=paint('Reflective marking ivory','#ebe7d6',.24,.26)
const highway=new Part()
highway.box(road,[0,-.13,0],[9.04,.25,24],0)
const asphalt=paint('Cold wet asphalt and exposed aggregate','#ffffff',.07,.62)
asphalt.pbrMetallicRoughness.baseColorTexture={index:0}
const asphaltImage=new pngjs.PNG({width:320,height:640})
let grains=913774
for(let z=0;z<640;z++)for(let x=0;x<320;x++){
 grains=(Math.imul(grains,1664525)+1013904223)>>>0
 const fine=grains/4294967296
 const shoulder=Math.pow(Math.abs(x/160-1),5)*7
 const g=15+fine*13+shoulder+(fine>.99?22:0)+2*Math.sin(x*.057+Math.sin(z*Math.PI/320)*2)
 const wx=(x/320-.5)*9,wz=12-z/640*24
 for(let i=0;i<3;i++){
   let light=0
   for(const side of [-1,1]){
     const dx=wx-side*3.48,dz=wz-side*5
     const diffuse=Math.exp(-((dx/1.55)**2+(dz/3.80)**2))
     const shine=Math.exp(-(((dx+.38*side)/.34)**2+(dz/4.15)**2))*(.40+fine*.60)
     light+=(diffuse*.76+shine*.52)*(side<0?[91,53,20][i]:[16,76,86][i])
   }
   asphaltImage.data[(z*320+x)*4+i]=g+[0,1,6][i]+light
 }
 asphaltImage.data[(z*320+x)*4+3]=255
}
const tarmac=new T.PlaneGeometry(9,24);tarmac.rotateX(-hp)
highway.surface(tarmac,asphalt,[0,.001,0])
for(const side of [-1,1]){
 for(const z of [-9,-3,3,9])highway.box(lane,[side*1.324,.006,z],[.083,.010,2.67],0)
 highway.box(lane,[side*4.07,.007,0],[.074,.012,24],0)
 highway.box(concrete,[side*4.68,.25,0],[.40,.62,24],.035)
 highway.box(iron,[side*4.52,.70,0],[.10,.11,24],.019)
 highway.box(iron,[side*4.52,.92,0],[.083,.09,24],.017)
 for(const z of [-9,-3,3,9]){
   highway.box(dark,[side*4.59,.63,z],[.115,.66,.14],.012)
   highway.box(amber,[side*4.44,.53,z],[.04,.09,.29],.012)
   for(let j=0;j<6;j++)highway.box(black,[side*4.29,.014,z+j*.11],[.23,.018,.038],0)
 }
 const lightZ=side*5
 highway.line(iron,[[side*4.85,.42,lightZ],[side*4.85,3.81,lightZ],[side*4.71,4.13,lightZ],[side*3.97,4.39,lightZ]],.057)
 highway.box(dark,[side*3.87,4.4,lightZ],[.59,.12,.24],.045)
 highway.box(side<0?amber:ice,[side*3.86,4.331,lightZ],[.51,.014,.19],.006)
}
highway.save('night-expressway',pngjs.PNG.sync.write(asphaltImage))

const beams=new Part(), beamMaterial=paint('Headlamp spill and rear LED reflections','#ffffff',0,1)
beamMaterial.alphaMode='BLEND'
beamMaterial.extensions={KHR_materials_unlit:{}}
beamMaterial.pbrMetallicRoughness.baseColorTexture={index:0}
const beamImage=new pngjs.PNG({width:192,height:384})
for(let y=0;y<384;y++)for(let x=0;x<192;x++){
 const wx=(x/191-.5)*6.4,wz=-9.6+y/383*14.1
 let alpha=0,color=[175,226,239]
 const d=wz>0?wz-1.46:-1.32-wz
 if(d>0){
   const tail=wz>0
   if(tail)color=[255,53,28]
   for(const side of [-1,1]){
     const spread=tail?.13+.12*d:.19+.125*d
     const dx=wx-side*(tail?.59+.05*d:.65+.085*d)
     const beam=Math.exp(-((dx/spread)**2))*Math.exp(-d/(tail?1.12:3.2))
     alpha+=beam*(tail?.64:.27)*Math.min(1,d*7)
   }
 }
 const n=(y*192+x)*4
 for(let c=0;c<3;c++)beamImage.data[n+c]=color[c]
 beamImage.data[n+3]=Math.min(230,Math.round(alpha*255))
}
const projection=new T.PlaneGeometry(6.4,14.1);projection.rotateX(-hp)
const beamUV=projection.attributes.uv;for(let i=0;i<beamUV.count;i++)beamUV.setY(i,1-beamUV.getY(i))
beams.surface(projection,beamMaterial,[0,0,-2.55])
beams.save('night-road-light',pngjs.PNG.sync.write(beamImage))

const works=new Part()
works.box(rubber,[0,.076,0],[1.79,.145,.86],.06)
works.box(yellow,[0,.58,0],[1.62,.96,.71],.115)
for(const sign of [-1,1]){
 works.box(black,[sign*.42,.59,.364],[.52,.66,.026],.010)
 for(const shift of [-.135,.142])works.line(white,[[sign*.42+shift-.09,.33,.39],[sign*.42+shift+.09,.83,.39]],.039)
 works.cyl(dark,[sign*.58,1.105,0],.077,.10,.12)
 works.sphere(amber,[sign*.58,1.187,0],[.105,.12,.105])
}
works.box(white,[0,1.02,.098],[1.50,.063,.19],.020)
works.save('night-barrier')

const city=new Part(),building=paint('Blue architectural glass','#233246',.30,.37),structure=paint('Aluminium mullions','#434d60',.58,.47)
const windows=[paint('Office ivory light','#d1be9b',.32,.25,'#af9369'),paint('Office cool light','#8da3ba',.45,.24,'#8096ad'),paint('Office blue glass','#3c516c',.47,.25)]
let state=12455;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
const street=paint('Indigo midnight street','#191e2c',.02,.94)
street.extensions={KHR_materials_unlit:{}}
city.box(street,[0,-.54,0],[58,.58,47.501],0)
for(const side of [-1,1])for(let i=0;i<10;i++){
 const z=-22+i*4.75+rand(),x=side*(8.7+rand()*4.9), w=2.2+rand()*1.3,d=2.3+rand()*2,h=4.0+rand()*12.8
 city.box(building,[x,h/2-.6,z],[w,h,d],.044)
 city.box(concrete,[x,-.18,z],[w+1.12,.27,d+.8],.05)
 city.box(structure,[x,h-.6,z],[w+.08,.11,d+.08],.02)
 city.box(dark,[x,h-.31,z],[w*.68,.56,d*.74],.028)
 const levels=Math.floor(h/.70)
 for(let row=1;row<levels;row++){
   const y=row*.70
   city.box(structure,[x,y-.22,z],[w+.025,.027,d+.025],0)
   for(let col=0;col<4;col++)if(rand()>.24){
      const m=windows[Math.floor(rand()*3)]
      city.box(m,[x-side*(w/2+.013),y,z+(col-1.5)*d*.232],[.014,.265,d*.138],0)
      if(rand()>.40)city.box(m,[x+(col-1.5)*w*.225,y,z+d/2+.012],[w*.130,.265,.014],0)
   }
 }
 for(let j=1;j<5;j++){
   city.box(dark,[x-side*(w/2+.021),h*.5-.42,z+(j-2.5)*d*.22],[.023,h-.4,.031],0)
   city.box(dark,[x+(j-2.5)*w*.22,h*.5-.42,z+d*.5+.021],[.033,h-.4,.022],0)
 }
 if(i%3===1){
   city.box(building,[x,h+.30,z],[w*.73,1.67,d*.79],.09)
   city.box(structure,[x,h+1.16,z],[w*.75,.08,d*.81],.035)
   city.box(building,[x,h+1.61,z],[w*.54,.84,d*.53],.065)
 }
 if(i%4===0) {
   city.line(iron,[[x,h-.25,z],[x,h+1.2,z]],.035)
   city.sphere(red,[x,h+1.2,z],[.075,.075,.075])
 }
}
for(const s of [-1,1])for(let i=0;i<6;i++){
 const x=s*(17+i%3*2.9),z=-22+i*8.4,h=12+rand()*13,r=1.65+rand()
 city.cyl(building,[x,h*.5-.3,z],r,r*1.08,h,[0,0,0],28)
 for(let j=1;j<h;j+=1.3)city.cyl(structure,[x,j,z],r*(1.08-.08*j/h)+.035,r*(1.08-.08*j/h)+.035,.055,[0,0,0],28)
 city.cyl(dark,[x,h+.07,z],r*.80,r*.93,.8)
}
city.save('night-skyline')

// Painted dusk panorama with band-limited cloud noise and an atmospheric sun.
const sky=new Part(),background=paint('Last light · hand graded dusk','#ffffff',0,1)
background.extensions={KHR_materials_unlit:{}}
background.pbrMetallicRoughness.baseColorTexture={index:0}
const image=new pngjs.PNG({width:1280,height:512})
const stops=[[0,[31,35,63]],[.29,[58,59,92]],[.48,[113,83,116]],[.61,[187,112,122]],[.70,[244,164,127]],[.82,[142,123,144]],[1,[57,60,79]]]
const lerp=(a,b,t)=>a+(b-a)*t
const lattice=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967295}
function noise(x,y){
 const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy,s=dx*dx*(3-2*dx),t=dy*dy*(3-2*dy)
 return lerp(lerp(lattice(ix,iy),lattice(ix+1,iy),s),lerp(lattice(ix,iy+1),lattice(ix+1,iy+1),s),t)
}
for(let yy=0;yy<image.height;yy++)for(let xx=0;xx<image.width;xx++){
 const u=xx/image.width,v=yy/image.height
 let k=1;while(stops[k][0]<v&&k<stops.length-1)k++
 const [a,b]=[stops[k-1],stops[k]],t=(v-a[0])/(b[0]-a[0]),col=a[1].map((c,i)=>lerp(c,b[1][i],t))
 const radius=Math.hypot((u-.536)*2.5,v-.645)
 const light=Math.exp(-5.2*radius)*.57
 const f=noise(u*7+2,v*29)*.57+noise(u*16,v*68+22)*.26+noise(u*38+5,v*129)*.12+noise(u*89,v*281)*.05
 const clouds=Math.max(0,Math.min(1,(f-.45)*4.9))*Math.max(0,1-Math.abs(v-.44)*2.3)
 const disc=1-Math.min(1,Math.max(0,(radius-.040)*850))
 const haze=Math.pow(Math.max(0,1-Math.abs(v-.70)*11),2)
 for(let j=0;j<3;j++){
   let value=lerp(col[j],[255,174,120][j],light)
   value=lerp(value,[88,78,105][j]+28*light,clouds*.69)
   value=lerp(value,[255,219,166][j],disc*(1-clouds*.47))
   image.data[(yy*image.width+xx)*4+j]=Math.min(255,value+6*haze+(lattice(xx,yy)-.5)*1.5)
 }
 image.data[(yy*image.width+xx)*4+3]=255
}
const skyQuad=new T.PlaneGeometry(166,68);const suv=skyQuad.attributes.uv
for(let i=0;i<suv.count;i++)suv.setY(i,1-suv.getY(i))
sky.surface(skyQuad,background)
sky.save('night-last-light',pngjs.PNG.sync.write(image))
