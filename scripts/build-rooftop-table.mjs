// Builds the original playfield print, PBR cabinet and moving pinball mechanisms.
// Install @resvg/resvg-js in the local art toolchain; ARCADE_ART_MODULE can
// point to its package when the runtime project's dependencies are kept lean.
import {createRequire} from 'node:module'
import {Part,paint,T} from './night-model-lib.mjs'
const require=createRequire(import.meta.url)
const {Resvg}=require(process.env.ARCADE_ART_MODULE || '@resvg/resvg-js')
const hp=Math.PI/2,pi=Math.PI
const chrome=paint('Mirror polished steel','#e0e8ea',.96,.12),rail=paint('Brushed nickel rails','#bac2c8',.87,.22)
const brass=paint('Champagne plated brass','#cfac69',.81,.26),black=paint('Black moulded machine case','#191d24',.32,.27)
const wood=paint('Dark walnut veneer','#51302b',.22,.32),ivory=paint('Warm phenolic flipper','#eee3c3',.27,.23)
const red=paint('Coral rubber','#e64a53',.03,.58),mint=paint('Turquoise rubber','#35a9a7',.05,.53)
const lip=paint('Black vulcanized rubber','#24242b',.04,.65),screw=paint('Blackened screw heads','#414345',.70,.33)
const lamp=paint('Warm LED glass','#ffdaa0',.08,.22,'#e7b475')
const coords=(x,z)=>[(x+3.20)/6.4*900,(z+4.7)/9.4*1320]
const beacons=[[-1.10,-2.15,'#f48c76'],[1.07,-2.28,'#79deca'],[-.06,-.53,'#edbf77']]
function playfield(){
 let seed=84258
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const stars=Array.from({length:110},()=>{const x=32+rand()*836,y=65+rand()*1075,r=.5+rand()*1.65;return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#e9cea6" opacity="'+(.19+rand()*.47)+'"/>'}).join('')
 const rays=Array.from({length:68},(_,i)=>{const a=i*2*pi/68;return '<path d="M450 664l'+(Math.cos(a)*915)+' '+(Math.sin(a)*915)+'"/>'}).join('')
 const city=Array.from({length:30},(_,i)=>{
   const w=16+rand()*28,x=33+i*29,h=18+rand()*82+(1-Math.abs(i-15)/15)*30,y=915-h
   const windows=Array.from({length:Math.floor((h-6)/7)},(_,r)=>'<path d="M'+(x+4)+' '+(y+5+r*7)+'h'+(w-8)+'" stroke="#c8a276" stroke-width=".9" opacity="'+(.30+rand()*.49)+'"/>').join('')
   return '<path d="M'+x+' 915V'+y+'h'+w+'v'+h+'" fill="#263c4a" stroke="#c19665" stroke-width="1.6"/>'+windows
 }).join('')
 const windows=Array.from({length:23},(_,i)=>'<path d="M416 '+(597+i*10)+'h68 M424 '+(602+i*10)+'h52" stroke="#ceb082" stroke-width="1.7"/>').join('')
 const slats=Array.from({length:10},(_,i)=>'<path d="M'+(95+i*12)+' '+(670+i*8)+'Q278 '+(741+i*5)+' 410 '+(766+i*7)+'L411 '+(770+i*7)+'Q263 '+(766+i*6)+' '+(95+i*12)+' '+(674+i*8)+'Z" fill="'+(i%2?'#c39965':'#ebcd91')+'"/>').join('')
 const signs=beacons.map(([x,z,c],i)=>{const [u,y]=coords(x,z);const count=['I','II','III'][i];return '<g transform="translate('+u+' '+y+')"><circle r="101" fill="#141c32" stroke="#bd9a6d" stroke-width="2"/><circle r="92" fill="none" stroke="'+c+'" stroke-width="11" stroke-dasharray="7 7"/><circle r="78" fill="none" stroke="#ceb586" stroke-width="2"/><path d="M-75 -67L-100 -95h-26 M75 -67l25 -28h26 M-86 50l-24 16 M86 50l24 16" stroke="#cfb080" stroke-width="2" fill="none"/><path d="M-31 91h62l9 12-9 12h-62l-9-12Z" fill="#21283b" stroke="#ab8d64"/><text y="109" font-size="18" fill="'+c+'" text-anchor="middle" font-family="Georgia" font-weight="bold">'+count+'</text></g>'}).join('')
 const inserts=Array.from({length:12},(_,i)=>{const x=44+(i%2)*811,y=286+Math.floor(i/2)*123;return '<g transform="translate('+x+' '+y+')"><circle r="8" fill="#c6ae79"/><circle r="5" fill="#563e43"/><path d="M-3 0h6" stroke="#ddd6b4"/></g>'}).join('')
 return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1320" viewBox="0 0 900 1320"><defs>'+
 '<linearGradient id="field" x2=".98" y2=".9" gradientUnits="objectBoundingBox"><stop stop-color="#293446"/><stop offset=".42" stop-color="#283345"/><stop offset="1" stop-color="#3f2838"/></linearGradient>'+
 '<linearGradient id="g" x2=".92" y2="1"><stop stop-color="#f7e0aa"/><stop offset=".48" stop-color="#d9a26c"/><stop offset=".78" stop-color="#aa7352"/><stop offset="1" stop-color="#f5ce94"/></linearGradient>'+
 '<linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fbbc80"/><stop offset=".60" stop-color="#e48675"/><stop offset="1" stop-color="#af5862"/></linearGradient>'+
 '<pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#c6cad0" opacity=".24"/></pattern>'+
 '<clipPath id="disc"><circle cx="450" cy="689" r="162"/></clipPath></defs>'+
 '<rect width="900" height="1320" fill="url(#field)"/><rect width="900" height="1320" fill="url(#dots)" opacity=".36"/>'+
 '<g stroke="#bd9a78" opacity=".19" stroke-width="1">'+rays+'</g>'+stars+
 '<path d="M29 1250V156L101 40H799l72 116v1094l-49 42H78Z" stroke="#ceab72" stroke-width="3" fill="none"/><path d="M40 1236V161l68-109h684l68 109v1075l-44 42H84Z" stroke="#877b68" fill="none"/>'+
 '<g fill="none" stroke="#cfa47a"><path d="M72 202h117l51-44h420l51 44h117" stroke-width="3"/><path d="M77 211h117l49-42h415l49 42h117"/></g>'+
 '<text x="450" y="75" text-anchor="middle" font-family="Arial" font-size="15" letter-spacing="7" fill="#f2d4a8">S I N G A P O R E</text>'+
 '<text x="450" y="140" text-anchor="middle" font-family="Georgia" font-size="67" font-weight="bold" letter-spacing="2" fill="url(#g)" stroke="#4b302f" stroke-width="1">ROOFTOP</text>'+
 '<circle cx="450" cy="689" r="165" fill="#253243" stroke="#a88566" stroke-width="3"/><g clip-path="url(#disc)"><circle cx="450" cy="690" r="151" fill="url(#sun)"/>'+
 Array.from({length:11},(_,i)=>'<path d="M280 '+(699+i*11)+'h335" stroke="#574653" stroke-width="'+(2+i*.45)+'"/>').join('')+'</g>'+
 '<g>'+slats+'</g><g transform="translate(900 0) scale(-1 1)">'+slats+'</g>'+city+
 '<path d="M347 920v-67h25v-80h21V660h17v-68h14v-48h15v-41l11-32 11 32v41h15v48h14v68h15v113h21v80h25v67Z" stroke="#e5bc83" stroke-width="3" fill="#243446"/>'+
 '<path d="M449 513v388M431 567v303M469 567v303M412 663v223M488 663v223" fill="none" stroke="#e7c790" stroke-width="3"/>'+windows+
 '<path d="M132 924h636l-20 24H152Z" fill="#1e283b" stroke="#c29b6a" stroke-width="2"/><text x="450" y="941" font-family="Arial" text-anchor="middle" font-size="14" letter-spacing="5" fill="#e4c997">M I D N I G H T   C I R C U I T</text>'+
 '<g fill="none" stroke="#a07965" stroke-width="3"><path d="M71 649Q83 743 168 818l65 48 M829 649Q817 743 732 818l-65 48 M70 666Q74 761 151 835l60 48 M830 666Q826 761 749 835l-60 48"/></g>'+
 signs+inserts+
 '<g text-anchor="middle" font-family="Arial" fill="#ebd3b0"><text x="450" y="1170" font-size="16" letter-spacing="5">LIGHT ALL THREE</text><text x="450" y="1196" font-size="13" letter-spacing="3">COLLECT 100 BONUS</text></g>'+
 '<path d="M107 1260h686M180 1274h540" stroke="#b49066" stroke-width="2"/><text x="450" y="1251" font-family="Georgia" font-size="26" letter-spacing="4" text-anchor="middle" fill="#e2be8f">AFTER HOURS</text></svg>'
}
const png=new Resvg(playfield(),{fitTo:{mode:'width',value:1024}}).render().asPng()
const deck=new Part()
const print=paint('Screen printed lacquered playfield','#ffffff',.12,.39);print.pbrMetallicRoughness.baseColorTexture={index:0}
const face=new T.PlaneGeometry(6.4,9.4);face.rotateX(-hp)
// glTF's V origin is at the top of the bitmap.
const uv=face.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
deck.box(wood,[0,-.42,0],[6.72,.89,9.77],.13)
deck.box(black,[0,-.143,0],[6.65,.25,9.70],.085)
deck.surface(face,print,[0,.068,0])
for(const side of [-1,1]){
 deck.box(rail,[side*3.245,.071,0],[.17,.16,9.64],.04)
 deck.line(brass,[[side*3.37,-.16,-4.61],[side*3.37,-.16,4.61]],.016)
 for(const z of [-4.21,-2.13,0,2.13,4.21]) {
   deck.cyl(screw,[side*3.25,.16,z],.043,.041,.018)
   deck.box(black,[side*3.25,.175,z],[.055,.005,.01],0,[0,.53,0])
 }
}
deck.box(rail,[0,.063,4.75],[6.59,.18,.20],.045)
deck.box(rail,[0,.063,-4.75],[6.59,.18,.20],.045)
const railPoints=[[-1.81,3.35],[-2.60,2.98],[-3.07,2.37],[-3.07,-3.53],[-2.40,-4.38],[2.40,-4.38],[3.07,-3.53],[3.07,2.37],[2.60,2.98],[1.81,3.35]]
for(let i=1;i<railPoints.length;i++){
 const [a,b]=[railPoints[i-1],railPoints[i]],dx=b[0]-a[0],dz=b[1]-a[1],angle=-Math.atan2(dz,dx)
 deck.box(black,[(a[0]+b[0])/2,.15,(a[1]+b[1])/2],[Math.hypot(dx,dz)+.03,.16,.15],.055,[0,angle,0])
 for(const y of [.24,.35])deck.line(chrome,[[a[0],y,a[1]],[b[0],y,b[1]]],.046)
}
for(const [x,z] of railPoints){
 deck.cyl(brass,[x,.235,z],.100,.11,.31)
 deck.cyl(chrome,[x,.41,z],.082,.093,.033)
 deck.box(screw,[x,.43,z],[.083,.008,.016],0,[0,.6,0])
}
for(const s of [-1,1]){
 const pts=[[s*2.59,.49],[s*2.15,1.82],[s*2.78,2.0],[s*2.59,.49]]
 for(let j=1;j<pts.length;j++){
   const [a,b]=[pts[j-1],pts[j]]
   deck.line(j===1?(s<0?red:mint):rail,[[a[0],.23,a[1]],[b[0],.23,b[1]]],j===1?.115:.041)
 }
 for(const [x,z] of pts.slice(0,3)){deck.cyl(ivory,[x,.21,z],.097,.123,.30);deck.cyl(chrome,[x,.38,z],.071,.083,.026)}
 for(let i=0;i<3;i++){
   const x=s*(2.64-i*.09),z=-1.15+i*.46
   deck.cyl(brass,[x,.083,z],.105,.105,.035)
   deck.cyl(lamp,[x,.105,z],.071,.075,.020)
 }
}
for(const [x,z] of beacons){
 deck.cyl(black,[x,.13,z],.615,.63,.110)
 deck.ring(chrome,[x,.184,z],.52,.035,[hp,0,0])
 deck.cyl(ivory,[x,.23,z],.430,.45,.24)
 deck.ring(lip,[x,.32,z],.447,.078,[hp,0,0])
}
deck.save('roof-board',png)
const caps=[red,mint,brass]
for(let i=0;i<3;i++){
 const b=new Part(),m=paint('Anodized bumper '+i,beacons[i][2],.48,.22)
 b.cyl(chrome,[0,.025,0],.476,.45,.073)
 b.cyl(m,[0,.097,0],.454,.483,.095)
 b.ring(chrome,[0,.158,0],.407,.025,[hp,0,0])
 b.sphere(m,[0,.150,0],[.396,.103,.396])
 b.cyl(brass,[0,.233,0],.15,.18,.05)
 b.cyl(lamp,[0,.263,0],.104,.13,.033)
 for(let k=0;k<8;k++){
   const a=k*pi/4,x=Math.sin(a)*.315,z=Math.cos(a)*.315
   b.line(chrome,[[x*.76,.235,z*.76],[x,.208,z]],.013)
 }
 b.save('roof-pop-'+i)
}
for(const side of [-1,1]){
 const p=new Part(),rub=side<0?red:mint
 // Local X points from the flipper's axle towards its tip.
 const outline=new T.Shape()
 outline.moveTo(-.025,-.237);outline.quadraticCurveTo(-.25,-.225,-.256,0)
 outline.quadraticCurveTo(-.26,.235,-.03,.247);outline.lineTo(1.42,.128)
 outline.quadraticCurveTo(1.57,.11,1.57,0);outline.quadraticCurveTo(1.57,-.12,1.43,-.13);outline.closePath()
 function blade(m,y,h,scale){const g=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.025,bevelThickness:.022,curveSegments:18});g.rotateX(-hp);p.surface(g,m,[0,y,0],[0,0,0],[scale,1,scale])}
 blade(ivory,-.103,.20,.99);blade(rub,-.055,.092,1.01)
 p.cyl(chrome,[0,.14,0],.089,.095,.022)
 p.box(screw,[0,.154,0],[.095,.009,.018],0,[0,.4,0])
 p.line(brass,[[.17,.128,-.061],[.76,.128,-.024],[1.30,.128,0]],.012)
 p.save(side<0?'roof-paddle-coral':'roof-paddle-mint')
}
const sphere=new Part();sphere.surface(new T.SphereGeometry(.205,56,32),chrome);sphere.save('roof-ball')
const terrace=new Part(), concrete=paint('Tar and aggregate roof','#34363d',.12,.65), powder=paint('Weathered HVAC powder coat','#77838a',.52,.40), steel=paint('Slate patina metal','#46535b',.7,.29)
terrace.box(concrete,[0,-.82,0],[13.2,.69,15],.095)
terrace.box(steel,[0,-4.27,0],[12.92,6.65,14.76],.14)
for(let k=0;k<5;k++)terrace.box(concrete,[0,-1.6-k*1.12,0],[13.08,.11,14.92],.028)
const facade=paint('After hours blue curtain wall','#26384b',.60,.26)
const offices=paint('Late office light','#c7ad81',.25,.29,'#98754e')
for(let i=0;i<17;i++){
 const rear=i<7,x=rear?(i-3)*3.15:(i%2?1:-1)*(9.20+(i%3)*1.5),z=rear?-11.4-(i%3)*1.8:(i-12)*1.7
 const w=1.8+(i%3)*.45,d=2.35+(i%4)*.4,top=-1.2-(i*13%7)*.56
 terrace.box(facade,[x,top-3.7,z],[w,7.4,d],.055)
 terrace.box(steel,[x,top+.03,z],[w+.11,.12,d+.11],.03)
 terrace.box(black,[x,top+.22,z],[w*.60,.34,d*.56],.045)
 for(let j=0;j<5;j++){
   terrace.box(concrete,[x,top-.36-j*1.04,z],[w+.035,.06,d+.035],0)
   for(let k=0;k<3;k++)if((i+j+k)%4!==0)terrace.box(offices,[x+(k-1)*w*.29,top-.62-j*1.04,z+d/2+.012],[w*.17,.27,.018],0)
 }
}
for(let i=-5;i<=5;i++)terrace.box(steel,[i*1.12,-.462,0],[.022,.025,14.8],0)
for(const s of [-1,1]){
 const x=s*4.55
 terrace.box(black,[x,-.27,-.15],[1.40,.32,3.05],.08)
 terrace.box(powder,[x,.15,-.15],[1.34,.81,2.9],.08)
 for(const z of [-.83,.54]){
   terrace.cyl(black,[x,.58,z],.545,.54,.083)
   for(let i=0;i<5;i++)terrace.ring(steel,[x,.646,z],.11+i*.087,.013,[hp,0,0],30)
   for(let j=0;j<6;j++){const a=j*pi/3;terrace.line(rail,[[x,.66,z],[x+Math.sin(a)*.51,.66,z+Math.cos(a)*.51]],.012)}
   terrace.cyl(powder,[x,.665,z],.085,.10,.044)
 }
 for(let i=0;i<7;i++)terrace.box(steel,[x-s*.687,-.043+i*.08,-.15],[.013,.026,2.40],0)
 for(const z of [-4.9,3.3]) {
   terrace.cyl(steel,[s*5.42,-.21,z],.27,.39,.49)
   terrace.cyl(rail,[s*5.42,.50,z],.12,.14,1.05)
   terrace.cyl(black,[s*5.42,1.05,z],.19,.18,.12)
   terrace.cyl(paint('Aviation amber','#f09262',.1,.22,'#ff8754'),[s*5.42,1.22,z],.12,.15,.22)
 }
}
terrace.save('roof-terrace')
