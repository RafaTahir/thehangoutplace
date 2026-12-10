const HEIGHT = .51
const COLORS = ['#ff9288', '#ffb78d', '#f7d891', '#cce49a', '#8dd7b6', '#7dd1d5', '#a8bce4', '#c2a1de', '#e99bc3']
const INITIAL = { x: 0, z: 0, w: 3.4, d: 3.4, y: .12, color: '#515578' }
const FACADES = ['stack-floor-rose', 'stack-floor-amber', 'stack-floor-jade', 'stack-floor-lilac']

export function createStack(stage, hud, finish) {
  const tower = [{ ...INITIAL }]
  const scraps = []
  let time = 0
  let lastDrop = -.4
  let score = 0
  let lives = 3
  let cameraY = 0
  let label = ''
  let labelUntil = 0
  let turn = 0
  let active
  let lastImpact
  let perfectRun = 0
  function next() {
    const top = tower.at(-1)
    const axis = tower.length % 2 === 1 ? 'x' : 'z'
    active = {
      ...top, axis, born: time, y: top.y + HEIGHT, direction: turn++ % 3 === 1 ? -1 : 1,
      speed: Math.min(1.83, 1.10 + tower.length * .042),
      color: COLORS[(tower.length - 1) % COLORS.length],
      facade: FACADES[(tower.length - 1) % FACADES.length],
    }
  }
  function moving() {
    const base = tower.at(-1)
    const offset = Math.cos((time - active.born) * active.speed) * (3.25 + Math.min(tower.length * .025, .6)) * active.direction
    return { ...active, [active.axis]: base[active.axis] + offset }
  }
  next()
  function drop() {
    if (time - lastDrop <= .35) return
    lastDrop = time
    const slab = moving()
    const top = tower.at(-1)
    const axis = slab.axis
    const dimension = axis === 'x' ? 'w' : 'd'
    const delta = slab[axis] - top[axis]
    const overlap = slab[dimension] - Math.abs(delta)
    const sign = Math.sign(delta) || 1
    labelUntil = time + .85
    if (overlap <= 0) {
      scraps.push({ ...slab, born: time, spin: sign })
      if (time >= 10) lives--
      label = time < 10 ? 'Net caught it' : 'Miss'
      perfectRun = 0
      lastImpact = { time, slab: top, color: '#ff877a', missed: true }
      if (!lives) { finish(score); return }
    } else if (Math.abs(delta) < .17) {
      const landed = { ...slab, [axis]: top[axis] }
      tower.push(landed)
      score += 125
      perfectRun++
      label = perfectRun > 1 ? perfectRun + ' perfect in a row +125' : 'Perfect +125'
      lastImpact = { time, slab: landed, color: '#fff0aa' }
    } else {
      const kept = { ...slab, [axis]: top[axis] + delta / 2, [dimension]: overlap }
      const size = Math.abs(delta)
      scraps.push({ ...slab, [axis]: kept[axis] + sign * (overlap + size) / 2, [dimension]: size, born: time, spin: sign })
      tower.push(kept)
      score += 75
      label = 'Landed +75'
      perfectRun = 0
      lastImpact = { time, slab: kept, color: '#b3edcf' }
    }
    next()
  }
  function update(dt) {
    time = Math.min(40, time + dt)
    const top = tower.at(-1)
    cameraY += (Math.max(0, top.y - 1.8) - cameraY) * (1 - Math.exp(-4 * dt))
    while (scraps.length && time - scraps[0].born > .78) scraps.shift()
    const health = time < 10 ? 'Net ' + Math.ceil(10 - time) + 's' : lives + ' lives'
    const floors = tower.length - 1
    hud(score, (time < labelUntil ? label + '  ·  ' : '') + floors + (floors === 1 ? ' floor' : ' floors') + '  ·  ' + health + '  ·  ' + Math.ceil(40 - time) + 's')
    if (time >= 40) finish(score)
  }
  function render() {
    stage.view(8.4, cameraY + 6.95, 9.5, 0, cameraY + 1.3, 0, 41, 1.24)
    const s = stage.shape
    s('box', '#28243d', 0, -1.0, 0, 46, .6, 46)
    for (let i = -6; i <= 6; i++) {
      s('box', '#54506d', i * 2, -.687, 0, .027, .01, 25, 0, 0, 0, true)
      s('box', '#54506d', 0, -.687, i * 2, 25, .01, .027, 0, 0, 0, true)
    }
    // Windows and antenna beacons give the tower a skyline to climb against.
    const skyline = stage.model?.('stack-skyline', 0, -.72, 0, 1, 1, 1)
    for (let i = 0; !skyline && i < 7; i++) {
      const bx = -12 + i * 3.6
      const h = 1.1 + (i * 3.91 % 3.5)
      s('box', '#34314f', bx, h / 2 - .72, -9.5, 1.1, h, 1.4)
      s('box', '#9685bb', bx, h - .7, -9.5, 1.12, .09, 1.42, 0, 0, 0, true)
      for (let row = 0; row < Math.floor(h / .65); row++) {
        s('box', (i + row) % 3 ? '#68638d' : '#deac8d', bx + .04, row * .54 - .32, -8.79, .62, .10, .025, 0, 0, 0, true)
      }
      if (i % 3 === 0) {
        s('box', '#6d6386', bx, h - .33, -9.5, .045, .72, .045)
        s('ball', '#ed9277', bx, h + .03, -9.5, .13, .13, .13, 0, 0, 0, true)
      }
    }
    if (!stage.model?.('stack-plinth', 0, 0, 0, 1, 1, 1)) {
      s('box', '#52506d', 0, -.34, 0, 4.35, .6, 4.35)
      s('box', '#b9cdb3', 0, -.10, 0, 4.38, .07, 4.38, 0, 0, 0, true)
    }
    const start = Math.max(0, tower.length - 18)
    function block(b, y, spin = 0) {
      if (stage.model?.(b.facade || 'stack-floor-lilac', b.x, y, b.z, b.w, HEIGHT * .91, b.d,
        spin, 0, spin * .47)) return
      s('box', b.color, b.x, y, b.z, b.w, HEIGHT * .91, b.d, spin, 0, spin * .47)
      if (spin === 0) s('box', '#514762', b.x, y - HEIGHT * .40, b.z, b.w + .015, .055, b.d + .015)
    }
    for (let i = start; i < tower.length; i++) block(tower[i], tower[i].y)
    const slab = moving()
    const top = tower.at(-1)
    const surface = top.y + HEIGHT * .46 + .012
    const left = Math.max(top.x - top.w / 2, slab.x - slab.w / 2)
    const right = Math.min(top.x + top.w / 2, slab.x + slab.w / 2)
    const back = Math.max(top.z - top.d / 2, slab.z - slab.d / 2)
    const front = Math.min(top.z + top.d / 2, slab.z + slab.d / 2)
    const centred = Math.abs(slab[slab.axis] - top[slab.axis]) < .17
    // Highlight only the area that would survive this drop. Raising the moving
    // slab a little leaves the guide visible from the camera above the tower.
    if (right > left && front > back) {
      s('box', centred ? '#f6dea0' : '#b7b8dc', (left + right) / 2, surface, (back + front) / 2,
        right - left, .018, front - back, 0, 0, 0, true)
    }
    const lift = .26
    block(slab, slab.y + lift)
    const mark = centred ? '#ffffc1' : '#f4cfb6'
    s('box', mark, slab.x, slab.y + lift + HEIGHT * .46, slab.z, Math.max(.02, slab.w * .68), .018, Math.max(.02, slab.d * .07), 0, 0, 0, true)
    if (lastImpact && time - lastImpact.time < .55) {
      const t = (time - lastImpact.time) / .55
      const b = lastImpact.slab
      const gap = .03 + t * (lastImpact.missed ? .13 : .42)
      const y = b.y + HEIGHT * .45 + .06 + t * .18
      const w = .055 * (1 - t) + .006
      for (const side of [-1, 1]) {
        s('box', lastImpact.color, b.x, y, b.z + side * (b.d / 2 + gap), b.w + gap * 2, w, w, 0, 0, 0, true)
        s('box', lastImpact.color, b.x + side * (b.w / 2 + gap), y, b.z, w, w, b.d + gap * 2, 0, 0, 0, true)
      }
    }
    for (const piece of scraps) {
      const age = time - piece.born
      block(piece, piece.y - age * age * 9.5, age * piece.spin * 2.6)
    }
  }
  return { update, render, pointer: drop, key(code) { if (code === 'Space' || code === 'Enter') drop() } }
}
