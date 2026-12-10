// The cabinet photograph is rendered from the original Blender scene; the
// smaller illustrations are deterministic vectors so the game shelf stays light.
let sequence = 0

function nightDrive() {
  const ridge = '0,135 31,114 52,126 98,83 124,101 152,72 185,112 209,105 245,137 302,118 344,128 386,121 438,78 463,98 503,65 540,96 575,79 612,99 640,82 640,180 0,180'
  return `
    <defs>
      <linearGradient id="sky" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#2a1a43"/><stop offset=".42" stop-color="#a84559"/><stop offset=".76" stop-color="#fa8b4d"/><stop offset="1" stop-color="#fdb866"/></linearGradient>
      <linearGradient id="road" x2=".25" y2="1"><stop stop-color="#985654"/><stop offset=".46" stop-color="#422b42"/><stop offset="1" stop-color="#151a2c"/></linearGradient>
      <linearGradient id="car" x2=".12" y2="1"><stop stop-color="#ffa65b"/><stop offset=".30" stop-color="#ff5034"/><stop offset=".62" stop-color="#a62b35"/><stop offset=".86" stop-color="#ea4730"/><stop offset="1" stop-color="#502536"/></linearGradient>
      <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8b727c"/><stop offset=".2" stop-color="#4f596a"/><stop offset=".72" stop-color="#292e48"/><stop offset="1" stop-color="#da8f72"/></linearGradient>
      <clipPath id="sun-cut"><circle cx="361" cy="102" r="59"/></clipPath>
      <filter id="shadow" x="-.3" y="-.5" width="1.6" height="2"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <rect width="640" height="300" fill="url(#sky)"/>
    <g fill="#ffe2a2" clip-path="url(#sun-cut)"><rect x="298" y="38" width="126" height="60"/>
    ${Array.from({length:9},(_,i)=>`<rect x="298" y="${101+i*6.5}" width="127" height="${Math.max(1.8,5.4-i*.48)}"/>`).join('')}</g>
    <path d="M0 126 42 112 65 113 97 99 124 105 151 88 175 104 198 99 252 127 289 120 300 123 352 94 381 112 422 90 453 105 475 84 507 98 545 69 574 89 607 80 640 91V170H0Z" fill="#a05364"/>
    <polygon points="${ridge}" fill="#69415a"/>
    <g fill="#96566b"><path d="m48 129 50-46-16 26 9-3-15 16zM124 102l28-30-5 23-11-4zM402 117l36-39-11 28-8-3zM467 104l36-39-13 28-6-6z"/></g>
    <path d="M0 146q100-24 160-15t143 15q67-10 136-15t201-3v172H0Z" fill="#a05244"/>
    <g stroke="#cb7258" fill="none" stroke-width="2" opacity=".8"><path d="M0 153q71-11 165-10m316-3 159-2M0 179l176-14m300-7 164-6M0 210l119-23m389-12 132-11"/></g>
    <path d="M365 140q-62 4-40 12 16 6-4 14C275 183 177 213-24 300h688c-148-72-254-111-293-135-18-10-21-12-13-17 6-4 13-5 19-8z" fill="#e57e58"/>
    <path d="M367 140q-55 6-36 13 11 6-6 15C261 191 170 221 14 300h615c-128-70-225-111-263-134-17-10-20-14-11-19 5-3 12-5 17-7z" fill="url(#road)"/>
    <g fill="#ffcb85" opacity=".9"><path d="m321 174 8-3-4 2-9 4zm-12 8 12-5-7 5-13 7zm-23 15 14-7-12 11-19 10zm-42 30 24-15-18 18-35 23zm-78 64 38-34-34 43h-20z"/>
    <path d="m359 178 5 3 7 6-7-4zm12 13 11 7 11 13-15-9zm24 25 17 12 16 23-25-18zm40 51 23 20 11 13h-13z"/></g>
    <g stroke="#482f38" fill="none" stroke-linecap="round"><path d="M27 161v-43l-8 8m8-7 9 8M89 148v-27m135 21v-13m307 10v-13m62 13v-20" stroke-width="2.6"/><path d="M27 119q35 12 62 3m0 0q61 15 135 7m307-3q25 8 62-7" stroke-width=".7"/></g>
    <g transform="translate(321 225) scale(.87)">
      <ellipse cy="43" rx="93" ry="12" fill="#11111e" opacity=".85" filter="url(#shadow)"/>
      <path d="m-87 7 7 31 21 3 4-18m103-2 9 20 24-4 5-31" fill="#171724"/>
      <path d="m-89 11 6-24 22-9 24-27 62-4 31 11 18 23 17 6 3 24-8 16-152 4-20-7z" fill="url(#car)" stroke="#4b2734" stroke-width="2.2"/>
      <path d="m-53-20 20-23 52-4 21 9 14 17z" fill="url(#glass)" stroke="#b96362" stroke-width="2"/>
      <path d="m-50-19 93-2 10 3-96 4z" fill="#38283a"/>
      <path d="m-84-5 20-6 135-5 16 6-18 4-134 6z" fill="#ff8851"/>
      <path d="m-89-1 176-8-2 10-169 12z" fill="#392837"/>
      <path d="m-83 11 59 1 1 11-57-1zm108-2 55-9 2 11-54 12z" fill="#441f2c"/>
      <g fill="#ff744f"><path d="m-80 12 51 1 .6 6-50-.2zm108-1 49-8 1 7-50 8z"/></g>
      <g stroke="#f6bf7c" stroke-width="1.7"><path d="m-77 14 43 1m65-2 42-7"/></g>
      <path d="m-21 15 41-3-2 12-37 1z" fill="#281f30"/><path d="m-9 17 19-1v5l-19 1z" fill="#ead5a2"/>
      <path d="m-82 29 35 3 106-7 24-7-6 13-137 9-19-4z" fill="#342735"/>
      <path d="m-66 32 20 2m93-6 17-3" stroke="#a77969" stroke-width="2.5"/>
      <path d="m-70-15 28-5m89-2 11 2" stroke="#ffd08a" stroke-width="2"/>
    </g>`
}

function orbit() {
  const stars = Array.from({length:107},(_,i)=>{
    const x=(i*83+((i*i*29)%179))%640, y=(i*47+13)%300
    return `<circle cx="${x}" cy="${y}" r="${i%13===0?1.8:i%3===0?.95:.55}" fill="${i%4===0?'#beffe6':'#78b2b1'}" opacity="${i%3===0?.9:.52}"/>`
  }).join('')
  const rocks = [[75,71,11,33],[138,225,9,-18],[469,50,9,10],[539,197,16,-19],[425,239,6,32],[147,54,6,-22],[597,100,7,13],[255,18,5,-12],[66,179,5,17]]
  return `<defs>
    <radialGradient id="space" cx=".43" cy=".51" r=".87"><stop stop-color="#163f4b"/><stop offset=".57" stop-color="#052a35"/><stop offset="1" stop-color="#060e21"/></radialGradient>
    <radialGradient id="planet" cx=".25" cy=".20" r=".84"><stop stop-color="#ebffcb"/><stop offset=".13" stop-color="#a3d5ad"/><stop offset=".35" stop-color="#629c91"/><stop offset=".57" stop-color="#366765"/><stop offset=".78" stop-color="#284f52"/><stop offset=".94" stop-color="#173a42"/><stop offset="1" stop-color="#0d2c39"/></radialGradient>
    <linearGradient id="ring" x1="0" y1="1" x2="1" y2=".15"><stop stop-color="#33616b"/><stop offset=".15" stop-color="#81dab6"/><stop offset=".35" stop-color="#ebedbb"/><stop offset=".49" stop-color="#df995b"/><stop offset=".72" stop-color="#b2b086"/><stop offset="1" stop-color="#65c3b0"/></linearGradient>
    <linearGradient id="ship" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#f6edd1"/><stop offset=".48" stop-color="#b4ccd1"/><stop offset="1" stop-color="#566c78"/></linearGradient>
    <clipPath id="sphere"><circle cx="305" cy="145" r="82"/></clipPath>
    <linearGradient id="jet" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#60e5c7" stop-opacity="0"/><stop offset=".7" stop-color="#78ffcd"/><stop offset="1" stop-color="#f3ffe3"/></linearGradient>
  </defs><rect width="640" height="300" fill="url(#space)"/>${stars}
  <g fill="none" stroke="#448183" opacity=".30" stroke-width=".85"><ellipse cx="303" cy="145" rx="284" ry="109" transform="rotate(-18 303 145)"/><ellipse cx="303" cy="145" rx="275" ry="106" transform="rotate(-18 303 145)"/><path d="M0 244C170 129 338 97 640 23" stroke-dasharray="3 8"/></g>
  <g fill="none" transform="rotate(-20 305 145)"><ellipse cx="305" cy="145" rx="173" ry="42" stroke="url(#ring)" stroke-width="7"/><ellipse cx="305" cy="145" rx="164" ry="37" stroke="#82b3a0" stroke-width="2"/><ellipse cx="305" cy="145" rx="185" ry="46" stroke="#dbbd81" stroke-width=".9"/></g>
  <circle cx="305" cy="145" r="83.2" fill="#8fbfaf"/>
  <circle cx="305" cy="145" r="82" fill="url(#planet)"/>
  <g clip-path="url(#sphere)" fill="none" transform="rotate(-20 305 145)">
  <g stroke="#acc9a2" opacity=".35"><path d="M198 111q82 18 196-4M206 134q52 12 86 10t106-9M211 164q53 17 109 14t79-12" stroke-width="4"/><path d="M213 92q70 12 176-3M211 103q65 14 186-5M213 151q35 9 63 9t119-7M211 185q66 12 176-4" stroke-width="1.3"/></g>
  <path d="M204 121q40 13 77 10t116-13M211 201q67 15 174-5" stroke="#365f60" stroke-width="7" opacity=".45"/>
  </g>
  <g fill="none" transform="rotate(-20 305 145)"><path d="M132 145a173 42 0 0 0 346 0" stroke="url(#ring)" stroke-width="7"/><path d="M141 145a164 37 0 0 0 328 0" stroke="#d2bf92" stroke-width="2"/><path d="M120 145a185 46 0 0 0 370 0" stroke="#98c4ac" stroke-width="1"/></g>
  ${rocks.map(([x,y,r,angle])=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${r/10})"><path d="m-10-3 6-8 11 2 5 9-5 8-11 2z" fill="#527575"/><path d="m-10-3 6-8 4 7-2 4z" fill="#a9c5a9"/><path d="m-2 0 2-4 7-5 5 9-5-1-2 5z" fill="#739596"/><path d="m-10-3 8 3 7 4 2 4-11 2z" fill="#254952"/></g>`).join('')}
  <g transform="translate(485 100) rotate(-18)">
    <path d="M-78 2l60-9 16 6-16 5z" fill="url(#jet)"/><path d="m-62 2 48-5 9 3-13 2z" fill="#cbffe2"/>
    <path d="m-18-1-9-13 20 8L9-6l20 7-28 4-26 13 6-13-6-4z" fill="url(#ship)" stroke="#142f3c" stroke-width="1.2"/>
    <path d="m-9-2 16-3 8 3-17 2z" fill="#36626d"/><path d="m-23 14 18-10 5 1-11 6zm-2-25 15 9-2 1-9-4z" fill="#dd7f54"/>
  </g>`
}

function stack() {
  const tiles = [
    [0,0,29,'#7755bd','#41376e','#392753'],[4,-1,22,'#976bd7','#5e448c','#483262'],
    [-4,-3,19,'#7b74c8','#545898','#3e417e'],[-1,0,17,'#a98ae0','#775bab','#614487'],
    [5,0,16,'#a978d7','#805698','#68407f'],[2,1,15,'#8b83d9','#655f9c','#4c4b85'],
    [-2,0,14,'#d49bcf','#aa739a','#915c89'],[4,1,13,'#b29bdc','#8a74a7','#6e5b91'],
  ]
  function block(cx,cy,span,depth,thick,top,left,right,topDetail=true){
    const p=[cx-span,cy],q=[cx + depth*.60,cy-depth*.22],r=[cx+span,cy+1],s=[cx-depth*.60,cy+depth*.22]
    const pts=(...points)=>points.map(p=>p.join(',')).join(' ')
    const down=a=>[a[0],a[1]+thick]
    return `<polygon points="${pts(p,s,down(s),down(p))}" fill="${left}"/><polygon points="${pts(s,r,down(r),down(s))}" fill="${right}"/><polygon points="${pts(p,q,r,s)}" fill="${top}"/><path d="M${p}L${s}L${r}" fill="none" stroke="#f0dcf8" opacity=".5" stroke-width="1.2"/>${topDetail?`<path d="M${p[0]+8},${p[1]+thick-3}L${s[0]},${s[1]+thick-3}L${r[0]-6},${r[1]+thick-3}" fill="none" stroke="#211632" opacity=".38" stroke-width="1"/>`:''}`
  }
  let cy=232
  let tower=''
  tiles.forEach(([dx,dy,height,top,left,right],i)=>{
    cy-=height-3
    tower+=block(324+dx,cy+dy,103-i*3,100-i*3,height,top,left,right)
  })
  const dust=Array.from({length:54},(_,i)=>`<circle cx="${(i*137+19)%640}" cy="${(i*i*29+31)%300}" r="${i%5?.7:1.4}" fill="#ebc9fa" opacity="${i%3?.43:.68}"/>`).join('')
  return `<defs><radialGradient id="violet" cx=".53" cy=".48" r=".76"><stop stop-color="#83609e"/><stop offset=".35" stop-color="#62477a"/><stop offset="1" stop-color="#211d36"/></radialGradient><linearGradient id="fog" x2="0" y2="1"><stop stop-color="#d4a3d9" stop-opacity=".5"/><stop offset="1" stop-color="#78679f" stop-opacity="0"/></linearGradient><filter id="haze"><feGaussianBlur stdDeviation="4"/></filter></defs>
  <rect width="640" height="300" fill="url(#violet)"/>${dust}
  <g fill="url(#fog)" opacity=".44"><path d="M0 210v-10l53-32 57 32v-21l42-25 43 25v-35l32-16 33 18v65zM426 210v-53l55-29 47 26v-46l50-28 62 35v95z"/></g>
  <g fill="none" stroke="#e7b9e7" opacity=".12" stroke-width="1">${Array.from({length:23},(_,i)=>`<path d="M${i*56-380} 310l545-157M${i*56-120} 310l-545-157"/>`).join('')}</g>
  <ellipse cx="329" cy="251" rx="152" ry="25" fill="#281c3f" opacity=".67" filter="url(#haze)"/>
  ${block(325,233,124,120,19,'#6e5a86','#40334f','#30273f',false)}
  ${tower}
  <g stroke="#f3d5ee" opacity=".40" fill="none" stroke-dasharray="2 6"><path d="M258 ${cy-12}v-32m131 32v-32"/></g>
  ${block(345,cy-40,76,75,12,'#fad3b9','#d69ca2','#ae7e9f')}
  <g fill="#e9c2eb" opacity=".72"><path d="m203 72 4-6 2 7-5 2zm210 75 3 3-4 6-3-4zM252 52l2-5 2 3-1 4z"/></g>`
}

const illustrations = { drive: nightDrive, orbit, stack }

export function mountArcadeArt(container, { kind = 'hero' } = {}) {
  if (kind === 'hero') {
    const image = document.createElement('img')
    image.src = '/art/night-drive-hero.webp'
    image.alt = ''
    image.decoding = 'async'
    image.fetchPriority = 'high'
    Object.assign(image.style, {
      width: '100%', height: '100%', display: 'block', objectFit: 'cover',
      objectPosition: 'var(--arcade-hero-position, 65% 50%)', pointerEvents: 'none',
    })
    container.append(image)
    return () => image.remove()
  }
  if (!Object.hasOwn(illustrations, kind)) return () => {}
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox','0 0 640 300')
  svg.setAttribute('preserveAspectRatio','xMidYMid slice')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('focusable','false')
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:hidden;pointer-events:none'
  const prefix = `arcade-art-${++sequence}-`
  svg.innerHTML = illustrations[kind]().replace(/id="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${prefix}${id})`)
  container.append(svg)
  return () => svg.remove()
}
