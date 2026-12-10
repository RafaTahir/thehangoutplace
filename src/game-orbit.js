const stars = Array.from({ length: 64 }, (_, i) => ({
  x: Math.sin(i * 423.73) * 22,
  y: Math.cos(i * 819.21) * 13,
  z: -9 - (i * 7 % 14),
  size: .025 + (i % 5) * .018,
}))

export function createOrbit(stage, hud, finish) {
  let time = 0
  let lastShot = -5
  let score = 0
  let combo = 0
  let hits = 0
  let serial = 0
  let aim = { x: .5, y: .5 }
  let lastSuccess = false
  let impact = { x: 0, y: 0 }
  const drones = []
  const particles = []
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
  function fire() {
    if (time - lastShot < .22) return
    lastShot = time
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
    impact = stage.plane(aim.x, aim.y)
    lastSuccess = best !== -1
    if (best === -1) { combo = 0; return }
    const hit = position(drones[best])
    combo++
    hits++
    score += 80 + Math.min(4, combo - 1) * 20
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI * .25 + hit.x
      particles.push({ ...hit, vx: Math.cos(angle) * 2.4, vy: Math.sin(angle) * 2.4, born: time })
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
    while (particles.length && time - particles[0].born > .43) particles.shift()
    hud(score, hits + ' hits  ·  ' + Math.ceil(35 - time) + 's')
    if (time >= 35) finish(score)
  }
  function render() {
    stage.view(0, 0, 11.7, 0, 0, 0, 43, 1.3)
    const s = stage.shape
    for (const star of stars) s('box', '#ada7d2', star.x, star.y, star.z, star.size, star.size, star.size, 0, 0, time * .1, true)
    // The gas giant sits behind the playable flight paths.
    s('ball', '#593b78', -4.3, -9.9, -12, 14.9, 14.9, 14.9, .14, time * .018, .2)
    s('ring', '#a87ca1', -4.3, -9.9, -12, 21, 21, 3, 1.18, .13, -.38)
    s('ring', '#d09f9f', -4.3, -9.9, -12, 23.5, 23.5, .9, 1.18, .13, -.38)
    s('ball', '#d89987', 6.4, 3.4, -10, 1.6, 1.6, 1.6, .1, time * .035)
    for (const d of drones) {
      if (time < d.activeAt) continue
      const p = position(d)
      const spin = time * 1.5 + d.phase
      s('ring', '#b5ffc6', p.x, p.y, p.z - .03, 1.57, 1.57, .48, .14, 0, spin, true)
      s('crystal', '#c8fe85', p.x, p.y, p.z, .93, .91, .8, .48, spin)
      s('crystal', '#ecfff3', p.x, p.y, p.z + .33, .35, .40, .30, .25, -spin, 0, true)
      for (const side of [-1, 1]) {
        s('box', '#8472a5', p.x + side * .65, p.y, p.z, .42, .13, .22, 0, 0, side * .3)
        s('box', '#ff9c7f', p.x + side * .78, p.y + .01, p.z + .09, .08, .20, .13, 0, 0, 0, true)
      }
    }
    for (const p of particles) {
      const age = time - p.born
      const size = .17 * (1 - age / .44)
      s('crystal', '#eaff9e', p.x + p.vx * age, p.y + p.vy * age, p.z + age, size, size, size, time, time, 0, true)
    }
    const pt = stage.plane(aim.x, aim.y)
    const color = time - lastShot < .16 ? (lastSuccess ? '#bfff9f' : '#ff8179') : '#ffdc97'
    for (const side of [-1, 1]) {
      s('box', color, pt.x + side * .285, pt.y, .05, .14, .035, .035, 0, 0, 0, true)
      s('box', color, pt.x, pt.y + side * .285, .05, .035, .14, .035, 0, 0, 0, true)
    }
    if (time - lastShot < .14) {
      const fraction = (time - lastShot) / .14
      const scale = .7 + fraction * .6
      s('ring', color, impact.x, impact.y, .09, scale, scale, .25, 0, 0, 0, true)
    }
  }
  return { update, render, move(p) { aim = p }, pointer(p) { aim = p; fire() }, key(code) {
    if (code === 'Space' || code === 'Enter') fire()
  } }
}
