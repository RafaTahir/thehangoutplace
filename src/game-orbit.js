const stars = Array.from({ length: 64 }, (_, i) => ({
  x: Math.sin(i * 423.73) * 22,
  y: Math.cos(i * 819.21) * 13,
  z: -9 - (i * 7 % 14),
  size: .025 + (i % 5) * .018,
}))

const droneModels = ['orbit-manta', 'orbit-surveyor', 'orbit-trident'];

export function createOrbit(stage, hud, finish) {
  let time = 0
  let lastShot = -5
  let score = 0
  let combo = 0
  let hits = 0
  let serial = 0
  let aim = { x: .5, y: .5 }
  let lastSuccess = false
  let lastAward = 0
  let impact = { x: 0, y: 0 }
  const drones = []
  const particles = []
  const bursts = []
  function spawn(slot) {
    const sequence = serial++
    return {
      phase: slot * 1.48 + sequence * .27, speed: .33 + (slot % 3) * .1,
      radius: 3.15 + (slot % 2) * 1.12, z: -.3 + (slot % 3) * .34,
      center: slot === 1 ? .5 : -.3, activeAt: time, slot,
    }
  }
  for (let i = 0; i < 5; i++) drones.push(spawn(i))
  function position(d) {
    const angle = time * d.speed * (d.slot % 2 ? -1 : 1) + d.phase
    return { x: Math.cos(angle) * d.radius, y: d.center + Math.sin(angle) * (1.78 + .25 * (d.slot % 2)), z: d.z }
  }
  function aimTarget() {
    let best = -1
    let bestDistance = Infinity
    for (let i = 0; i < drones.length; i++) {
      if (time < drones[i].activeAt) continue
      const p = position(drones[i])
      const pt = stage.screen(p.x, p.y, p.z)
      const edge = stage.screen(p.x + .74, p.y, p.z)
      const dx = aim.x - pt.x
      const dy = (aim.y - pt.y) / stage.aspect
      const distance = Math.hypot(dx, dy)
      if (distance < Math.max(Math.abs(edge.x - pt.x), 17 / stage.width) && distance < bestDistance) {
        best = i
        bestDistance = distance
      }
    }
    return best
  }
  function fire() {
    if (time - lastShot < .22) return
    lastShot = time
    const best = aimTarget()
    impact = stage.plane(aim.x, aim.y)
    lastSuccess = best !== -1
    if (best === -1) { combo = 0; lastAward = 0; return }
    const hit = position(drones[best])
    combo++
    hits++
    lastAward = 80 + Math.min(4, combo - 1) * 20
    score += lastAward
    bursts.push({ ...hit, born: time })
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.39996 + hit.x
      const speed = 1.8 + (i % 4) * .60
      particles.push({ ...hit, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        vz: Math.sin(i * 3.1) * .8 + .5, color: ['#ffd1a2', '#c8ffe9', '#f48b61'][i % 3], born: time, angle })
    }
    drones[best] = spawn(best)
    drones[best].activeAt = time + .78
  }
  function update(dt, keys) {
    time = Math.min(35, time + dt)
    let dx = 0
    let dy = 0
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dx--
    if (keys.has('ArrowRight') || keys.has('KeyD')) dx++
    if (keys.has('ArrowUp') || keys.has('KeyW')) dy--
    if (keys.has('ArrowDown') || keys.has('KeyS')) dy++
    aim.x = Math.max(.01, Math.min(.99, aim.x + dx * dt * .53))
    aim.y = Math.max(.01, Math.min(.99, aim.y + dy * dt * .53 * stage.aspect))
    while (particles.length && time - particles[0].born > .57) particles.shift()
    while (bursts.length && time - bursts[0].born > .45) bursts.shift()
    if (keys.has('Space')) fire()
    const detail = time - lastShot < .55 && lastSuccess ? '+' + lastAward + (combo > 1 ? ' · ' + combo + ' hit streak' : ' · Direct hit') : hits + ' hits'
    hud(score, detail + '  ·  ' + Math.ceil(35 - time) + 's')
    if (time >= 35) finish(score)
  }
  function render() {
    stage.view(0, 0, 11.7, 0, 0, 0, 43, 1.3)
    const s = stage.shape
    if (!stage.model?.('orbit-deep-field', 0, 0, -38, 106, 68, 1)) {
      for (const star of stars) s('box', '#a8b5d8', star.x, star.y, star.z, star.size, star.size, star.size, 0, 0, time * .1, true)
    }
    // A textured gas giant and its translucent-looking ring divisions sit behind the near-field targets.
    if (!stage.model?.('orbit-aurelia', -5.3, -5.05, -12, 7.1, 7.1, 7.1, -.04, 0, .035)) {
      s('ball', '#9d716f', -5.3, -5.05, -12, 14.2, 14.2, 14.2)
      s('ring', '#af8586', -5.3, -5.05, -12, 25, 25, .29, 1.19, .23, 0)
      s('hoop', '#dab5a1', -5.3, -5.05, -12, 26.5, 26.5, .18, 1.19, .23, 0)
      s('ball', '#a99888', 6.7, 3.4, -11, 1.15, 1.15, 1.15, .1, time * .035)
    }
    const hovered = aimTarget()
    for (let index = 0; index < drones.length; index++) {
      const d = drones[index]
      if (time < d.activeAt) continue
      const p = position(d)
      const bank = Math.sin(time * .71 + d.phase) * .22
      const yaw = Math.sin(time * .59 + d.phase) * .55
      const size = d.slot % 3 === 2 ? 1.08 : .92
      if (!stage.model?.(droneModels[d.slot % 3], p.x, p.y, p.z, size, size, size, .15, yaw, bank)) {
        s('crystal','#acbab2',p.x,p.y,p.z,.95,.82,.61,.3,yaw,bank)
        s('ball','#9dffcf',p.x,p.y,p.z+.29,.32,.32,.23,0,0,0,true)
        for(const side of [-1,1]) {
          s('box','#677980',p.x+side*.54,p.y,p.z,.48,.19,.20,0,0,side*.23+bank)
          s('box','#ffbc81',p.x+side*.71,p.y,p.z+.1,.075,.11,.05,0,0,0,true)
        }
      }
      if (index === hovered) {
        const span = .91 + .025 * Math.sin(time * 9)
        for (const side of [-1, 1]) {
          s('box', '#b5ffe4', p.x + side * span, p.y, p.z + .46, .035, .225, .023, 0,0,0,true)
          s('box', '#b5ffe4', p.x + side * (span - .065), p.y + .101, p.z + .46, .16, .028, .023, 0,0,0,true)
        }
      }
    }
    for (const p of particles) {
      const age = time - p.born
      const life = Math.max(0, 1 - age / .57)
      s('box', p.color, p.x + p.vx * age, p.y + p.vy * age, p.z + age*p.vz, .19*life, .037*life, .03*life, 0, 0, p.angle, true)
    }
    for (const b of bursts) {
      const age = time - b.born
      const flash = Math.max(0, 1 - age/.20)
      if (flash > 0) s('ball','#fff3ca',b.x,b.y,b.z+.16,.72*flash,.72*flash,.50*flash,0,0,0,true)
      s('hoop', age < .20 ? '#ffe3b8' : '#6cb6a4', b.x,b.y,b.z+.17, .45+age*3.6,.45+age*3.6,.28,0,0,0,true)
    }
    const pt = stage.plane(aim.x, aim.y)
    const color = time - lastShot < .16 ? (lastSuccess ? '#bfff9f' : '#ff8179') : hovered >= 0 ? '#b5ffe4' : '#ffd6a0'
    for (const side of [-1, 1]) {
      s('box', color, pt.x + side * .285, pt.y, .05, .14, .035, .035, 0, 0, 0, true)
      s('box', color, pt.x, pt.y + side * .285, .05, .035, .14, .035, 0, 0, 0, true)
    }
    if (time - lastShot < .14) {
      const fraction = (time - lastShot) / .14
      const scale = .7 + fraction * .6
      s('ring', color, impact.x, impact.y, .09, scale, scale, .25, 0, 0, 0, true)
      const muzzle = stage.plane(hits % 2 ? .18 : .82, .97)
      const dx = impact.x - muzzle.x, dy = impact.y - muzzle.y
      s('box', color, muzzle.x + dx * .5, muzzle.y + dy * .5, .12, Math.hypot(dx,dy), .034 * (1-fraction) + .007, .018, 0, 0, Math.atan2(dy,dx), true)
    }
  }
  return { update, render, move(p) { aim = p }, pointer(p) { aim = p; fire() }, key(code) {
    if (code === 'Space' || code === 'Enter') fire()
  } }
}
