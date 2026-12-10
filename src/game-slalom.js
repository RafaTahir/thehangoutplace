const FINISH_SECONDS = 34
const GATE_INTERVAL = 2
const SPEED = 14
const PLAYER_Z = 3.6
const LIMIT = 5.2
const SLOPE = .052
const SLOPE_ANGLE = -Math.atan(SLOPE)
const CENTRES = [0, -2.15, 2.6, 3.45, -.7, -3.5, -.55, 3.8, 1.3, -3.25, -.5, 3.55, .3, -3.85, 1.45, 0]
const snowLevel = z => (z - PLAYER_Z) * SLOPE
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))

export function createSlalom(stage, hud, finish) {
  let time = 0
  let skierX = 0
  let velocity = 0
  let lean = 0
  let target = 0
  let pointerMode = false
  let nextGate = 0
  let score = 0
  let streak = 0
  let made = 0
  let message = ''
  let messageEnd = -1
  let nextTrack = 0
  const tracks = []
  const outcomes = []
  const halfWidth = index => 1.58 - index * .032

  function point(p) {
    // The same camera that drew the piste defines which point a finger selects.
    const left = stage.screen(-LIMIT, 0, PLAYER_Z).x
    const right = stage.screen(LIMIT, 0, PLAYER_Z).x
    if (right > left) target = clamp(-LIMIT + 2 * LIMIT * (p.x - left) / (right - left), -LIMIT, LIMIT)
  }
  function cross(index, crossingX) {
    const offset = Math.abs(crossingX - CENTRES[index])
    const passed = offset <= halfWidth(index)
    outcomes[index] = passed
    if (passed) {
      const centred = offset <= halfWidth(index) * .42
      streak++
      made++
      const points = 100 + (centred ? 25 : 0) + Math.min(3, streak - 1) * 25
      score += points
      message = (centred ? 'Clean carve +' : 'Gate +') + points
    } else {
      streak = 0
      message = 'Missed gate'
    }
    messageEnd = time + 1.18
  }
  function update(dt, keys) {
    if (time >= FINISH_SECONDS) return
    const before = time
    const beforeX = skierX
    time = Math.min(FINISH_SECONDS, time + dt)
    const step = time - before
    const direction = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'))
    const desiredVelocity = pointerMode ? clamp((target - skierX) * 7, -8, 8) : direction * 7.25
    velocity += (desiredVelocity - velocity) * (1 - Math.exp(-9 * step))
    skierX = clamp(skierX + velocity * step, -LIMIT, LIMIT)
    if ((skierX === LIMIT && velocity > 0) || (skierX === -LIMIT && velocity < 0)) velocity = 0
    lean += (velocity / 8 - lean) * (1 - Math.exp(-8 * step))
    while (nextGate < CENTRES.length && time >= (nextGate + 1) * GATE_INTERVAL) {
      const fraction = ((nextGate + 1) * GATE_INTERVAL - before) / step
      cross(nextGate, beforeX + (skierX - beforeX) * fraction)
      nextGate++
    }
    if (time >= nextTrack) {
      tracks.push({ x: skierX, time, lean })
      nextTrack = time + .10
    }
    while (tracks.length && time - tracks[0].time > .62) tracks.shift()
    const detail = time < messageEnd ? message : made + '/' + CENTRES.length + ' gates'
    hud(score, detail + (streak > 1 ? '  ·  ' + streak + ' streak' : '') + '  ·  ' + Math.ceil(FINISH_SECONDS - time) + 's')
    if (time === FINISH_SECONDS) finish(score)
  }
  function render() {
    const s = stage.shape
    const trackLength = time * SPEED
    stage.view(skierX * .24, 3.95, 11.5, skierX * .16, -.14, -9, 49, 1.04)

    // Layered peaks and the low morning sun form the stationary horizon.
    const panorama = stage.sky?.('alpine-panorama', 2.4)
    if (!panorama) s('ball', '#ffde9a', -18, 10.2, -69, 10, 10, 3, 0, 0, 0, true)
    const horizon = panorama || stage.model?.('slalom-massif', 0, 0, 0, 1, .81, 1)
    for (let i = 0; !horizon && i < 9; i++) {
      const x = -52 + i * 13
      const z = -65 - (i % 3) * 3.8
      const height = 14 + (i * 7 % 13)
      const width = 21 + (i % 4) * 4
      const top = -7 + height
      const azimuth = i * 1.8
      s('cone', i % 2 ? '#667e9e' : '#8198b2', x, -7 + height * .46, z, width, height * .92, 20, 0, azimuth)
      s('cone', '#f3f9f6', x, top - height * .075, z, width * .31, height * .30, 6.9, 0, azimuth)
    }
    // Continuous corduroy follows the incline. Its boundary and snowbank
    // elevations meet at the same height on both ends of every 14 m tile.
    const tileOffset = trackLength % 14
    const piste = stage.model?.('slalom-piste', 0, snowLevel(9 + tileOffset) - .032,
      9 + tileOffset, 1, 1, 1, SLOPE_ANGLE)
    if (piste) {
      for (let i = 1; i < 7; i++) {
        const z = 9 + tileOffset - 14 * i
        stage.model('slalom-piste', 0, snowLevel(z) - .032, z, 1, 1, 1.0015, SLOPE_ANGLE)
      }
    }
    // Short snow tiles keep the same course playable on Canvas devices.
    const cycle = trackLength % 3
    for (let i = 0; !piste && i < 26; i++) {
      const z = 10 - i * 3 + cycle
      const y = snowLevel(z)
      s('box', '#f1f5ed', 0, y - .12, z, 13.6, .18, 3.012, SLOPE_ANGLE)
      for (const side of [-1, 1]) {
        s('box', '#cadde4', side * 22.1, y - .12, z, 30.6, .18, 3.012, SLOPE_ANGLE)
        if (i % 2 === 0) s('box', '#b7d1dc', side * 6.55, y + .035, z, .13, .022, 1.8, SLOPE_ANGLE)
      }
    }
    const hutZ = -46 + (trackLength + 17) % 68
    if (hutZ < 10) {
      const y = snowLevel(hutZ)
      if (!stage.model?.('slalom-lodge', -9.4, y, hutZ, 1.2, 1.2, 1.2, 0, .21)) {
        s('box', '#a25946', -9.4, y + .81, hutZ, 3.1, 1.65, 2.5)
        for (const side of [-1, 1]) {
          s('box', '#f8f6e7', -9.4 + side * .86, y + 1.99, hutZ, 1.92, .17, 3.02, 0, 0, -side * .35)
          s('box', '#f2be70', -9.4 + side * .8, y + .95, hutZ + 1.27, .49, .51, .038, 0, 0, 0, true)
        }
        s('box', '#654d50', -9.3, y + .58, hutZ + 1.29, .48, 1.15, .056)
      }
    }
    const treeCycle = Math.floor(trackLength / 9)
    for (let i = 0; i < 8; i++) {
      const z = 7 - i * 9 + trackLength % 9
      for (const side of [-1, 1]) {
        const n = i + treeCycle + (side === 1 ? 5 : 0)
        const x = side * (9 + ((n * 11) % 7))
        const position = z - (side === 1 ? 2.6 : 0)
        const y = snowLevel(position)
        const height = 2.35 + (n * 13 % 6) * .4
        if (n % 3 === 0) {
          const bankX = side * (7.7 + n % 3.3)
          stage.model?.('slalom-boulder', bankX, snowLevel(position + 2.3), position + 2.3,
            1.15, .78 + (n % 5) * .085, 1.05, 0, n * 1.7)
        }
        const scale = height / 3.2
        if (stage.model?.(n % 2 ? 'slalom-fir-a' : 'slalom-fir-b', x, y, position,
          scale * 1.19, scale, scale * 1.10, 0, n * 1.4)) continue
        s('box', '#53635c', x, y + .38, position, .25, .76, .25)
        s('cone', '#346b6d', x, y + height * .55, position, height * .78, height, height * .70, 0, n)
        s('cone', '#d6e7df', x, y + height * .80, position, height * .41, height * .52, height * .38, 0, n)
      }
    }
    for (let i = Math.max(0, nextGate - 1); i < CENTRES.length; i++) {
      const z = PLAYER_Z + (time - (i + 1) * GATE_INTERVAL) * SPEED
      if (z > 10) continue
      if (z < -63) break
      const y = snowLevel(z)
      const tint = i % 2 ? '#2c74ba' : '#e9503c'
      for (const side of [-1, 1]) {
        const x = CENTRES[i] + side * halfWidth(i)
        if (stage.model?.(i % 2 ? 'slalom-gate-blue' : 'slalom-gate-red',
          x, y, z, side, 1, 1, 0, Math.sin(time * 3 + i) * .065)) continue
        s('disc', '#a4c2ce', x, y + .042, z, .44, .07, .39)
        s('box', '#203f53', x, y + .35, z, .085, .62, .085)
        s('box', tint, x, y + 1.22, z, .095, 1.25, .095, 0, 0, 0, true)
        s('box', tint, x + side * .32, y + 1.55, z, .65, .53, .054, 0, Math.sin(time * 4 + i) * .10, 0, true)
        s('box', '#fff4ce', x + side * .23, y + 1.59, z + .036, .18, .28, .017, 0, 0, -.26, true)
      }
      s('box', outcomes[i] == null ? '#89c1cd' : outcomes[i] ? '#68bd8a' : '#e89183', CENTRES[i], y + .039, z, halfWidth(i) * 2, .024, .115, SLOPE_ANGLE, 0, 0, true)
    }
    const finishZ = PLAYER_Z + (time - FINISH_SECONDS) * SPEED
    if (finishZ > -55) {
      const y = snowLevel(finishZ)
      for (const side of [-1, 1]) s('box', '#264653', side * 5.5, y + 2.45, finishZ, .19, 4.9, .19)
      for (let i = 0; i < 14; i++) {
        for (let j = 0; j < 2; j++) s('box', (i + j) % 2 ? '#29444d' : '#fff6d9', -5.1 + i * .785, y + 4.1 + j * .35, finishZ, .788, .35, .12, 0, 0, 0, true)
      }
    }
    for (const track of tracks) {
      const age = time - track.time
      const z = PLAYER_Z + age * SPEED + .46
      for (const side of [-1, 1]) s('box', '#bbd0d8', track.x + side * .21, snowLevel(z) + .037, z, .056, .018, 1.40, SLOPE_ANGLE, -track.lean * .35)
    }
    const roll = -lean * .28
    if (stage.model?.('slalom-skier', skierX, .035, PLAYER_Z, 1.16, 1.16, 1.16,
      -.04, -lean * .225, roll)) return
    const hip = skierX + lean * .12
    const shoulder = skierX + lean * .30
    s('disc', '#a4bcc7', skierX, .055, PLAYER_Z, 1.0, .022, 1.4)
    for (const side of [-1, 1]) {
      const x = skierX + side * .24
      s('box', '#244755', x, .11, PLAYER_Z, .15, .095, 1.63, 0, -lean * .20)
      s('box', '#f47447', x + lean * .13, .18, PLAYER_Z - .72, .155, .11, .27, -.38, -lean * .20)
      s('box', '#243f52', x, .27, PLAYER_Z, .22, .24, .40)
      s('box', '#197a87', hip + side * .18, .50, PLAYER_Z - .04, .22, .48, .27, -.22, 0, roll)
    }
    s('box', '#ea613c', shoulder, .85, PLAYER_Z - .07, .65, .48, .43, -.20, 0, roll)
    s('box', '#f9b54b', shoulder, .95, PLAYER_Z + .123, .53, .15, .061, -.20, 0, roll, true)
    for (const side of [-1, 1]) {
      const handX = shoulder + side * .44
      s('box', '#ed7446', handX, .76, PLAYER_Z -.04, .19, .40, .19, -.35, 0, side * .32 + roll)
      s('ball', '#294b5a', handX, .57, PLAYER_Z - .09, .20, .20, .21)
      s('box', '#5f7281', handX + side * .08, .37, PLAYER_Z + .20, .039, .81, .039, -.75, 0, side * .12)
    }
    s('ball', '#fff2d0', shoulder + lean * .07, 1.24, PLAYER_Z - .17, .48, .49, .50)
    s('box', '#2d596b', shoulder + lean * .07, 1.24, PLAYER_Z + .039, .39, .085, .077, 0, 0, roll)
  }
  return {
    update, render,
    pointer(p) { pointerMode = true; point(p) },
    move(p) { if (pointerMode) point(p) },
    key(code) {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code)) pointerMode = false
    },
  }
}
