const HEIGHT = .51
const COLORS = ['#ff9288', '#ffb78d', '#f7d891', '#cce49a', '#8dd7b6', '#7dd1d5', '#a8bce4', '#c2a1de', '#e99bc3']
const INITIAL = { x: 0, z: 0, w: 3.4, d: 3.4, y: .12, color: '#515578' }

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
  function next() {
    const top = tower.at(-1)
    const axis = tower.length % 2 === 1 ? 'x' : 'z'
    active = {
      ...top, axis, born: time, y: top.y + HEIGHT, direction: turn++ % 3 === 1 ? -1 : 1,
      speed: Math.min(1.83, 1.10 + tower.length * .042),
      color: COLORS[(tower.length - 1) % COLORS.length],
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
      if (!lives) { finish(score); return }
    } else if (Math.abs(delta) < .17) {
      tower.push({ ...slab, [axis]: top[axis] })
      score += 125
      label = 'Perfect +125'
    } else {
      const kept = { ...slab, [axis]: top[axis] + delta / 2, [dimension]: overlap }
      const size = Math.abs(delta)
      scraps.push({ ...slab, [axis]: kept[axis] + sign * (overlap + size) / 2, [dimension]: size, born: time, spin: sign })
      tower.push(kept)
      score += 75
      label = 'Landed +75'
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
    // A ring of pylons and a checker-edged plinth anchor the moving tower.
    for (let i = 0; i < 7; i++) {
      const bx = -12 + i * 3.6
      const h = 1.1 + (i * 3.91 % 3.5)
      s('box', '#34314f', bx, h / 2 - .72, -9.5, 1.1, h, 1.4)
      s('box', '#9685bb', bx, h - .7, -9.5, 1.12, .09, 1.42, 0, 0, 0, true)
    }
    s('box', '#52506d', 0, -.34, 0, 4.35, .6, 4.35)
    s('box', '#b9cdb3', 0, -.10, 0, 4.38, .07, 4.38, 0, 0, 0, true)
    const start = Math.max(0, tower.length - 18)
    function block(b, y, spin = 0) {
      s('box', b.color, b.x, y, b.z, b.w, HEIGHT * .91, b.d, spin, 0, spin * .47)
      if (spin === 0) s('box', '#514762', b.x, y - HEIGHT * .40, b.z, b.w + .015, .055, b.d + .015)
    }
    for (let i = start; i < tower.length; i++) block(tower[i], tower[i].y)
    const slab = moving()
    block(slab, slab.y)
    // An inset on the moving slab makes top and front faces instantly readable.
    s('box', '#ffdfaf', slab.x, slab.y + HEIGHT * .46, slab.z, Math.max(.02, slab.w * .7), .018, Math.max(.02, slab.d * .07), 0, 0, 0, true)
    for (const piece of scraps) {
      const age = time - piece.born
      block(piece, piece.y - age * age * 9.5, age * piece.spin * 2.6)
    }
  }
  return { update, render, pointer: drop, key(code) { if (code === 'Space' || code === 'Enter') drop() } }
}
