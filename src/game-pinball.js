const DURATION = 45
const BALL_RADIUS = .205
const FLIPPER_LENGTH = 1.43
const PIVOT_Z = 3.35
const BEACONS = [
  { x: -1.10, z: -2.15, color: '#ff907c' },
  { x: 1.07, z: -2.28, color: '#78f0d7' },
  { x: -.06, z: -.53, color: '#ffd275' },
]
const RAILS = [
  [-2.40, -4.38, 2.40, -4.38],
  [-3.07, -3.53, -2.40, -4.38], [2.40, -4.38, 3.07, -3.53],
  [-3.07, -3.53, -3.07, 2.37], [3.07, -3.53, 3.07, 2.37],
  [-3.07, 2.37, -2.6, 2.98], [3.07, 2.37, 2.6, 2.98],
  [-2.60, 2.98, -1.81, PIVOT_Z], [2.60, 2.98, 1.81, PIVOT_Z],
]
const SLINGS = [
  [-2.59, .49, -2.15, 1.82], [2.59, .49, 2.15, 1.82],
]

export function createPinball(stage, hud, finish, _seed, sound = () => {}) {
  const ball = { x: 2.43, z: 2.35, vx: 0, vz: 0 }
  const flippers = [-1, 1].map(side => ({ side, angle: .40, omega: 0, pressedUntil: 0 }))
  const trail = []
  const lit = new Set()
  const flashes = BEACONS.map(() => 0)
  let time = 0, score = 0, serves = 1, launchAt = .85, lastAward = -2, lastTrail = 0
  let feedback = '', feedbackUntil = 0
  let lastFlipSound = -1

  function launch(aim = 0) {
    launchAt = null
    ball.vx = -2.62 + aim * .80 + Math.sin(serves * .91) * .28
    ball.vz = -11.10
    trail.length = 0
  }
  function press(side) {
    if (time - lastFlipSound > .08) {
      sound(side < 0 ? 120 : 157, .035, 'triangle')
      lastFlipSound = time
    }
    flippers[side < 0 ? 0 : 1].pressedUntil = time + .20
    if (launchAt !== null) launch(side)
  }
  function flipperTip(f) {
    return [f.side * (1.81 - FLIPPER_LENGTH * Math.cos(f.angle)), PIVOT_Z + FLIPPER_LENGTH * Math.sin(f.angle)]
  }
  function bounce(nx, nz, depth, elasticity, surfaceX = 0, surfaceZ = 0) {
    ball.x += nx * (depth + .001)
    ball.z += nz * (depth + .001)
    const incoming = (ball.vx - surfaceX) * nx + (ball.vz - surfaceZ) * nz
    if (incoming >= 0) return false
    ball.vx -= (1 + elasticity) * incoming * nx
    ball.vz -= (1 + elasticity) * incoming * nz
    return true
  }
  function segment(x1, z1, x2, z2, radius, elasticity, flipper = null) {
    const dx = x2 - x1, dz = z2 - z1
    const u = Math.max(0, Math.min(1, ((ball.x - x1) * dx + (ball.z - z1) * dz) / (dx * dx + dz * dz)))
    const px = ball.x - (x1 + u * dx), pz = ball.z - (z1 + u * dz)
    const distance = Math.hypot(px, pz)
    const overlap = BALL_RADIUS + radius - distance
    if (overlap <= 0 || distance < .00001) return
    const arm = u * FLIPPER_LENGTH
    const vx = flipper ? flipper.side * arm * Math.sin(flipper.angle) * flipper.omega : 0
    const vz = flipper ? arm * Math.cos(flipper.angle) * flipper.omega : 0
    bounce(px / distance, pz / distance, overlap, elasticity, vx, vz)
  }
  function bumper(b, index) {
    const dx = ball.x - b.x, dz = ball.z - b.z
    const distance = Math.hypot(dx, dz)
    if (distance >= .51 + BALL_RADIUS || distance < .00001) return
    const nx = dx / distance, nz = dz / distance
    if (!bounce(nx, nz, .51 + BALL_RADIUS - distance, .95)) return
    const outward = nx * ball.vx + nz * ball.vz
    const boost = Math.max(0, 7.4 - outward)
    ball.vx += nx * boost
    ball.vz += nz * boost
    flashes[index] = time + .30
    if (time - lastAward < .22) return
    lastAward = time
    lit.add(index)
    const bonus = lit.size === BEACONS.length
    sound(bonus ? 990 : [420, 560, 715][index], bonus ? .16 : .075, 'sine')
    score = Math.min(6000, score + (bonus ? 125 : 25))
    feedback = bonus ? 'Rooftop lit! +125' : 'Beacon +25'
    feedbackUntil = time + .76
    if (bonus) lit.clear()
  }
  function step(dt, keys) {
    for (const f of flippers) {
      const held = f.side < 0 ? keys.has('ArrowLeft') || keys.has('KeyA') : keys.has('ArrowRight') || keys.has('KeyD')
      const on = time < f.pressedUntil || held || keys.has('Space')
      const target = on ? -.67 : .40
      const previous = f.angle
      f.angle += Math.sign(target - previous) * Math.min(Math.abs(target - previous), (on ? 14 : 8) * dt)
      f.omega = (f.angle - previous) / dt
    }
    if (launchAt !== null) {
      if (time < launchAt) return
      launch()
    }
    ball.vz += 4.25 * dt
    const drag = Math.exp(-.085 * dt)
    ball.vx *= drag
    ball.vz *= drag
    ball.x += ball.vx * dt
    ball.z += ball.vz * dt
    for (const rail of RAILS) segment(...rail, .095, .88)
    for (const sling of SLINGS) segment(...sling, .16, 1.12)
    for (const f of flippers) segment(f.side * 1.81, PIVOT_Z, ...flipperTip(f), .14, .94, f)
    BEACONS.forEach(bumper)
    const speed = Math.hypot(ball.vx, ball.vz)
    if (speed > 15) { ball.vx *= 15 / speed; ball.vz *= 15 / speed }
    if (ball.z > 4.68 || Math.abs(ball.x) > 3.7) {
      serves++
      Object.assign(ball, { x: 2.43, z: 2.35, vx: 0, vz: 0 })
      trail.length = 0
      launchAt = time + .85
      feedback = 'Next ball'
      feedbackUntil = launchAt
    }
  }
  function update(dt, keys) {
    const remaining = Math.min(dt, DURATION - time)
    const steps = Math.ceil(remaining * 180)
    for (let i = 0; i < steps; i++) {
      time = Math.min(DURATION, time + remaining / steps)
      step(remaining / steps, keys)
    }
    if (time - lastTrail > .028 && launchAt === null) {
      trail.push({ x: ball.x, z: ball.z })
      if (trail.length > 5) trail.shift()
      lastTrail = time
    }
    const detail = launchAt !== null ? 'Choose a flipper to aim your serve' : time < feedbackUntil ? feedback : 'Ball ' + serves + ' · ' + lit.size + '/3 lit'
    hud(score, detail + '  ·  ' + Math.max(0, Math.ceil(DURATION - time)) + 's')
    if (time >= DURATION - 1e-8) finish(score)
  }
  function render() {
    const s = stage.shape
    stage.view(0, 11.4, 6.65, 0, .04, -.05, 46, .81)
    if (stage.model?.('roof-board', 0, 0, 0, 1, 1, 1)) {
      if (!stage.model('roof-terrace', 0, 0, 0, 1, 1, 1)) s('box', '#303038', 0, -.82, 0, 13, .65, 15)
      for (let i = 0; i < BEACONS.length; i++) {
        const b = BEACONS[i], hit = flashes[i] > time
        const capY = .37 + (hit ? .055 : 0)
        if (!stage.model('roof-pop-' + i, b.x, capY, b.z, 1, 1, 1)) s('disc', b.color, b.x, capY, b.z, .96, .23, .96)
        if (hit || lit.has(i)) s('ring', b.color, b.x, capY + .172, b.z, .96, .96, .16, Math.PI / 2, 0, 0, true)
        s('disc', lit.has(i) || hit ? '#ffdc89' : '#60513a', (i - 1) * .48, .085, -3.69, .21, .021, .21, 0, 0, 0, lit.has(i))
      }
      for (const f of flippers) {
        const x = f.side * 1.81, angle = f.side < 0 ? -f.angle : Math.PI + f.angle
        const loaded = stage.model(f.side < 0 ? 'roof-paddle-coral' : 'roof-paddle-mint', x, .266, PIVOT_Z, 1, 1, 1, 0, angle, 0)
        if (!loaded) {
          const [tx, tz] = flipperTip(f)
          s('box', '#eee6d2', (x + tx) / 2, .266, (PIVOT_Z + tz) / 2, FLIPPER_LENGTH, .22, .28, 0, angle, 0)
        }
      }
      s('disc', '#342d36', ball.x + .048, .09, ball.z + .062, .43, .010, .36)
      if (!stage.model('roof-ball', ball.x, .285, ball.z, 1, 1, 1)) s('ball', '#fff6e2', ball.x, .285, ball.z, .41, .41, .41)
      return
    }
    const bar = (x1, z1, x2, z2, color, y, width, height, glow = false) => {
      const dx = x2 - x1, dz = z2 - z1
      s('box', color, (x1 + x2) / 2, y, (z1 + z2) / 2, Math.hypot(dx, dz), height, width, 0, -Math.atan2(dz, dx), 0, glow)
    }
    // Rooftop HVAC units, rooftop obstruction lamps, and distant lit windows.
    s('box', '#22263d', 0, -.88, 0, 12.6, .65, 13.6)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const h = 1.7 + (i * 13 % 5) * .58
        const x = side * (6.9 + (i % 2) * 1.65), z = 3 - i * 2
        s('box', '#333351', x, h / 2 - 2.4, z, 1.55, h, 1.40)
        s('box', i % 2 ? '#a4b8ff' : '#f2a091', x - side * .79, h - 2.8, z, .05, .09, .98, 0, 0, 0, true)
      }
      s('box', '#45445d', side * 4.3, -.11, .7, 1.05, .85, 2.2)
      for (const z of [.15, 1.23]) s('disc', '#26293e', side * 4.3, .34, z, .80, .09, .80)
      s('box', '#858496', side * 4.65, .7, -3.9, .09, 2.6, .09)
      s('ball', '#ff9d80', side * 4.65, 2.01, -3.9, .24, .24, .24, 0, 0, 0, true)
    }
    s('box', '#58435c', 0, -.32, 0, 6.74, .62, 9.84)
    s('box', '#352d4d', 0, .008, 0, 6.48, .10, 9.54)
    // Printed circuits link the three rooftop beacons to their indicator lamps.
    for (let i = 0; i < BEACONS.length; i++) {
      const a = BEACONS[i], b = BEACONS[(i + 1) % BEACONS.length]
      bar(a.x, a.z, b.x, b.z, '#655277', .074, .045, .01, true)
      bar(a.x, a.z, a.x, -3.47, '#564764', .072, .033, .012, true)
    }
    const skyline = [[-1.33,1.08],[-.95,1.08],[-.95,.74],[-.69,.74],[-.69,.95],[-.41,.95],[-.41,.56],[-.15,.56],[-.15,.31],[.07,.31],[.07,.81],[.37,.81],[.37,.60],[.66,.60],[.66,1.03],[1.31,1.03]]
    for (let i = 1; i < skyline.length; i++) bar(...skyline[i-1], ...skyline[i], '#847290', .077, .035, .012, true)
    for (const rail of RAILS) {
      bar(...rail, '#646275', .18, .23, .30)
      bar(...rail, '#b0a6ed', .345, .12, .04, true)
    }
    for (const sling of SLINGS) {
      bar(...sling, '#e4778b', .22, .30, .27)
      bar(...sling, '#ffb681', .38, .12, .05, true)
    }
    for (const side of [-1, 1]) {
      bar(side * .55, 2.3, side * 1.25, 1.67, '#ad7da6', .09, .055, .025, true)
      bar(side * 1.25, 1.67, side * 1.53, .97, '#ad7da6', .09, .055, .025, true)
      for (let i = 0; i < 4; i++) s('disc', '#877aaa', side * 2.8, .07, i * .81 - 2.8, .11, .024, .11, 0, 0, 0, true)
    }
    for (let i = 0; i < BEACONS.length; i++) {
      const b = BEACONS[i], hit = flashes[i] > time, raised = hit ? .10 : 0
      s('ring', lit.has(i) || hit ? b.color : '#6c5976', b.x, .089, b.z, 1.50, 1.50, .19, Math.PI / 2, 0, 0, true)
      s('disc', '#9d8290', b.x, .15, b.z, 1.08, .20, 1.08)
      s('disc', b.color, b.x, .32 + raised, b.z, .95, .23, .95, 0, 0, 0, true)
      s('disc', '#40364e', b.x, .475 + raised, b.z, .73, .09, .73)
      s('crystal', hit || lit.has(i) ? '#fff8dd' : b.color, b.x, .62 + raised, b.z, .46, .38, .46, 0, time * .65 + i, 0, true)
      s('disc', lit.has(i) || hit ? '#ffedba' : '#69566e', (i-1) * .48, .082, -3.69, .26, .055, .26, 0, 0, 0, true)
    }
    for (const f of flippers) {
      const x = f.side * 1.81, [tx,tz] = flipperTip(f), color = f.side < 0 ? '#ff8a80' : '#76ebd0'
      bar(x, PIVOT_Z, tx, tz, color, .27, .28, .22, true)
      s('disc', color, tx, .27, tz, .28, .22, .28, 0, 0, 0, true)
      s('disc', '#d4c6bc', x, .26, PIVOT_Z, .50, .27, .50)
      s('disc', '#48405e', x, .415, PIVOT_Z, .24, .06, .24)
    }
    trail.forEach((p,i) => s('disc', '#8ca6b2', p.x, .116, p.z, .065 + .015*i, .016, .065 + .015*i, 0, 0, 0, true))
    s('disc', '#231e31', ball.x + .035, .083, ball.z + .045, .45, .02, .43)
    s('ball', '#fff1d9', ball.x, .33, ball.z, BALL_RADIUS*2, BALL_RADIUS*2, BALL_RADIUS*2)
    s('ball', '#ffffff', ball.x - .065, .445, ball.z + .073, .13, .13, .13, 0, 0, 0, true)
  }
  return { update, render, pointer(p) { press(p.x < .5 ? -1 : 1) }, key(code) {
    if (code === 'ArrowLeft' || code === 'KeyA') press(-1)
    if (code === 'ArrowRight' || code === 'KeyD') press(1)
    if (code === 'Space' || code === 'Enter') { press(-1); press(1) }
  } }
}
