const LANES = [-2.65, 0, 2.65]
const PLAYER_Z = 3.8
const CITY_PALETTE = ['#211c3e', '#161c37', '#301d3e']
export const NIGHT_DRIVE_SECONDS = 42

export function createDriveRaceClock(epoch, step) {
  const ticksPerSecond = 60
  let completed = 0
  let stopped = false
  return now => {
    const elapsed = Math.max(0, Math.min(NIGHT_DRIVE_SECONDS, (now - epoch) / 1000))
    const due = Math.floor(elapsed * ticksPerSecond)
    // The absolute tick count preserves course timing at low FPS and bounds
    // the amount of catch-up work after a suspended tab returns.
    while (!stopped && completed < due) {
      const before = completed / ticksPerSecond
      completed++
      stopped = step(completed / ticksPerSecond - before) === false
    }
  }
}

function courseRandom(seed) {
  if (seed == null) return Math.random
  let state = 2166136261
  for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function createDrive(stage, hud, finish, seed, sound = () => {}) {
  const random = courseRandom(seed)
  let targetLane = 1
  let x = 0
  let time = 0
  let road = 0
  let spawn = 0.1
  let wave = 0
  let lives = 3
  let coins = 0
  let invincible = 0
  let roll = 0
  let signal = ''
  let signalAt = -5
  let signalX = 0
  const objects = []
  const score = () => Math.floor(time * 14) + coins * 45
  function steer(direction) { targetLane = Math.max(0, Math.min(2, targetLane + direction)) }
  function update(dt) {
    time = Math.min(NIGHT_DRIVE_SECONDS, time + dt)
    const speed = 15.5 + time * 0.12
    road += speed * dt
    invincible = Math.max(0, invincible - dt)
    const goal = LANES[targetLane]
    roll += (Math.max(-0.19, Math.min(0.19, (x - goal) * 0.14)) - roll) * Math.min(1, dt * 10)
    x += (goal - x) * (1 - Math.exp(-11 * dt))
    spawn -= dt
    if (spawn <= 0) {
      const blocked = Math.floor(random() * 3)
      const free = (blocked + 1 + Math.floor(random() * 2)) % 3
      objects.push({ x: LANES[blocked], z: -51, coin: false })
      if (wave % 2 === 0) objects.push({ x: LANES[free], z: -51, coin: true })
      if (wave % 4 === 3) objects.push({ x: LANES[3 - blocked - free], z: -51, coin: false })
      wave++
      spawn = Math.max(1.2, 1.87 - time * 0.01)
    }
    for (const item of objects) {
      item.z += speed * dt
      if (item.used || Math.abs(item.z - PLAYER_Z) > 1.35 || Math.abs(item.x - x) > 1.03) continue
      item.used = true
      if (item.coin) {
        coins++
        signal = 'Ring +45'
        signalAt = time
        signalX = x
      }
      else if (!invincible) {
        if (time >= 10) lives--
        sound(time < 10 ? 184 : 91, .085, 'sawtooth')
        invincible = 1.35
        signal = time < 10 ? 'Shield absorbed hit' : 'Hull hit'
        signalAt = time
        signalX = x
      }
    }
    while (objects.length && objects[0].z > 11) objects.shift()
    const hull = time < 10 ? 'Shield ' + Math.ceil(10 - time) + 's' : 'Hull ' + lives + '/3'
    const event = time - signalAt < .8 ? signal + '  ·  ' : ''
    hud(score(), event + hull + '  ·  ' + Math.ceil(NIGHT_DRIVE_SECONDS - time) + 's')
    if (!lives || time >= NIGHT_DRIVE_SECONDS) finish(score())
  }
  function render() {
    const s = stage.shape
    stage.view(x * .28, 3.84, 10.78, x * .14, .52, -5.25, 51, 1.0)
    // Haze, silhouettes and horizontal light bars create an unfolding outrun horizon.
    if (!stage.model?.('night-last-light', 0, 13, -88, 1, 1, 1)) {
      s('ball', '#ffab80', 0, 11.2, -65, 13, 13, 3, 0, 0, 0, true)
      for (let j = 0; j < 4; j++) s('box', '#291733', 0, 7.2 + j * .85, -62.9, 14, .33 - j * .04, .13, 0, 0, 0, true)
    }
    // A continuous matte city apron holds the dusk horizon on both sides of the viaduct.
    s('box', '#171b29', 0, -.365, -70, 410, .40, 390, 0, 0, 0, true)
    const cityZ = (road % 47.5) - 19
    const cityReady = stage.model?.('night-skyline', 0, 0, cityZ, 1, 1, 1)
    if (cityReady) stage.model('night-skyline', 0, 0, cityZ - 47.5, 1, 1, 1)
    if (!cityReady) for (let i = 0; i < 11; i++) {
      for (const side of [-1, 1]) {
        const seed = i * 19 + (side + 1) * 7
        const z = 4 - i * 5.8 + ((road * .22) % 5.8)
        const bx = side * (8.5 + (seed * 5 % 13))
        const h = 3.3 + (seed * 23 % 95) / 10
        s('box', CITY_PALETTE[seed % 3], bx, h / 2 - .3, z, 2.3, h, 3.4)
        s('box', i % 3 ? '#8c4b93' : '#42b9b8', bx - side * 1.17, h * .6, z + .28, .05, h * .57, .08, 0, 0, 0, true)
      }
    }
    const firstSegment = (road % 24) + 1
    const highwayReady = stage.model?.('night-expressway', 0, 0, firstSegment, 1, 1, 1)
    if (highwayReady) {
      for (let i = 1; i <= 4; i++) stage.model('night-expressway', 0, 0, firstSegment - i * 24, 1, 1, 1)
    } else {
      s('box', '#282037', 0, -.12, -30, 8.8, .28, 100)
      // Passing roadside marker lights give the driver a closer speed reference.
      for (let i = 0; i < 5; i++) {
        const z = 6 - i * 11 + (road % 11)
        for (const side of [-1, 1]) {
          s('box', '#39364e', side * 4.73, .42, z, .13, .84, .22)
          s('box', side < 0 ? '#58decf' : '#ff739b', side * 4.73, .81, z, .14, .16, .23, 0, 0, 0, true)
        }
      }
      for (const side of [-1, 1]) {
        s('box', '#ff428f', side * 4.36, .04, -30, .10, .05, 100, 0, 0, 0, true)
        s('box', '#296884', side * 5.4, -.10, -30, .12, .05, 100, 0, 0, 0, true)
        for (let j = 0; j < 13; j++) {
          const z = 7 - j * 5.9 + (road % 5.9)
          s('box', '#7672ae', side * 1.32, .035, z, .08, .03, 2.8, 0, 0, 0, true)
        }
      }
    }
    for (const item of objects) {
      if (item.used || item.z > 9.5) continue
      if (item.coin) {
        s('ring', '#6fffe1', item.x, 1.06 + .13 * Math.sin(time * 4), item.z, 1.15, 1.15, 1.15, 0, Math.sin(time * 2) * .65, 0, true)
        s('crystal', '#dcfff3', item.x, 1.06, item.z, .33, .56, .33, 0, time * 3, 0, true)
      } else if (!stage.model?.('night-barrier', item.x, 0, item.z, 1, 1, 1)) {
        s('box', '#c13951', item.x, .57, item.z, 1.76, 1.14, 1.08)
        s('box', '#ff825c', item.x, 1.14, item.z, 1.89, .11, 1.15, 0, 0, 0, true)
        for (const side of [-1, 1]) s('box', '#ffe6a6', item.x + side * .39, .66, item.z + .553, .17, .58, .04, 0, 0, -.52, true)
      }
    }
    const burstAge = time - signalAt
    if (burstAge >= 0 && burstAge < .35) {
      const size = .7 + burstAge * 6.7
      const color = signal === 'Ring +45' ? '#84ffe5' : '#ffba88'
      s('ring', color, signalX, .18, PLAYER_Z + burstAge * 2.7, size, size, .32, Math.PI / 2, 0, 0, true)
      for (const side of [-1, 1]) s('crystal', color, signalX + side * (.62 + burstAge * 2), .74 + burstAge, PLAYER_Z + burstAge * 3, .14, .26, .14, 0, 0, side * burstAge * 3, true)
    }
    if (invincible <= 0 || (Math.floor(invincible * 13) % 2 === 0)) {
      stage.model?.('night-road-light', x, .022, PLAYER_Z, 1, 1, 1, 0, roll * .63, 0)
      const coupe = stage.model?.('night-coupe', x, .016, PLAYER_Z, 1, 1, 1, 0, roll * .63, roll * .40)
      if (coupe) return
      s('box', '#824aad', x, .48, PLAYER_Z, 1.54, .45, 2.37, 0, 0, roll)
      s('box', '#e066b5', x, .65, PLAYER_Z + .11, 1.49, .21, 2.05, 0, 0, roll)
      s('box', '#363b67', x, .85, PLAYER_Z + .03, 1.12, .38, 1.06, .13, 0, roll)
      s('box', '#8bf5f1', x, .89, PLAYER_Z - .30, 1.13, .26, .09, -.35, 0, roll, true)
      s('box', '#ea8bc7', x, .87, PLAYER_Z + 1.0, 1.72, .10, .28, 0, 0, roll)
      for (const side of [-1, 1]) {
        s('box', '#ff537c', x + side * .49, .54, PLAYER_Z + 1.20, .42, .12, .07, 0, 0, 0, true)
        for (const dz of [-.66, .67]) s('box', '#181221', x + side * .76, .31, PLAYER_Z + dz, .28, .46, .53)
      }
    }
  }
  return { update, render, pointer(p) { steer(p.x < .5 ? -1 : 1) }, key(code) {
    if (code === 'ArrowLeft' || code === 'KeyA') steer(-1)
    if (code === 'ArrowRight' || code === 'KeyD') steer(1)
  } }
}
