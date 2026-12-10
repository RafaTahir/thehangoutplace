import { createStage } from './game-stage.js'
import { createDrive, createDriveRaceClock, NIGHT_DRIVE_SECONDS } from './game-drive.js'
import { createOrbit } from './game-orbit.js'
import { createStack } from './game-stack.js'
import { createPinball } from './game-pinball.js'
import { createSlalom } from './game-slalom.js'
import { createGates } from './game-gates.js'
import { loadModel } from './game-models.js'
import { loadStudioLight } from './game-lighting.js'

const artwork = {
  drive: ['night-coupe','night-barrier','night-expressway','night-skyline','night-last-light','night-road-light'],
  pinball: ['roof-board','roof-ball','roof-terrace','roof-paddle-coral','roof-paddle-mint','roof-pop-0','roof-pop-1','roof-pop-2'],
  orbit: ['orbit-aurelia','orbit-deep-field','orbit-manta','orbit-surveyor','orbit-trident'],
  stack: ['stack-plinth','stack-skyline','stack-floor-lilac','stack-floor-jade','stack-floor-amber','stack-floor-rose'],
  slalom: ['slalom-skier','slalom-massif','slalom-lodge','slalom-boulder','slalom-fir-a','slalom-fir-b','slalom-piste','slalom-gate-blue','slalom-gate-red'],
  gates: ['pulse-accelerator','pulse-interceptor'],
}

export function prepareCabinet(id) {
  if (!artwork[id] || !window.WebGL2RenderingContext) return Promise.resolve()
  return Promise.all([loadStudioLight(), ...artwork[id].map(name => loadModel(name).ready)])
}

const cabinets = {
  pinball: { create: createPinball, background: '#151329', haze: .012 },
  slalom: { create: createSlalom, background: '#a7cbdb', haze: .009 },
  gates: { create: createGates, background: '#101530', haze: .012 },
  drive: { create: createDrive, background: '#21142b', haze: .012 },
  orbit: { create: createOrbit, background: '#100f24', haze: .012 },
  stack: { create: createStack, background: '#252138', haze: .024 },
}
const gameplayKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'KeyA', 'KeyD', 'KeyW', 'KeyS'])

export function startGame({ id, canvas, seed, raceStartTime, onCue = () => {}, onHud = () => {}, onFinish = () => {} }) {
  const cabinet = cabinets[id]
  if (!cabinet) throw new Error('Unknown arcade cabinet: ' + id)
  const stage = createStage(canvas, cabinet.background, cabinet.haze)
  const keys = new Set()
  let disposed = false
  let ended = false
  let frame = 0
  let deadlineTimer
  let batchingHud = false
  let queuedHud
  let previousTime
  let lastScore = -1
  let lastDetail = ''
  const oldTouchAction = canvas.style.touchAction
  const oldTabIndex = canvas.getAttribute('tabindex')
  canvas.style.touchAction = 'none'
  canvas.tabIndex = 0
  canvas.focus({ preventScroll: true })
  const bounded = score => Math.max(0, Math.min(9999, Math.floor(score)))
  function hud(value, detail) {
    if (batchingHud) { queuedHud = { value, detail }; return }
    const score = bounded(value)
    if (score === lastScore && detail === lastDetail) return
    lastScore = score
    lastDetail = detail
    onHud({ score, detail })
  }
  function finish(value) {
    if (disposed || ended) return
    ended = true
    keys.clear()
    onFinish({ score: bounded(value) })
  }
  const game = cabinet.create(stage, hud, finish, seed, onCue)
  const fixedStep = id === 'drive' && seed != null
  const raceEpoch = Number.isFinite(raceStartTime) ? raceStartTime : performance.now()
  const runRaceClock = fixedStep && createDriveRaceClock(raceEpoch, dt => {
    game.update(dt, keys)
    return !ended && !disposed
  })
  function advanceRace(now) {
    if (!fixedStep || ended || disposed) return
    batchingHud = true
    runRaceClock(now)
    batchingHud = false
    if (queuedHud && !disposed) hud(queuedHud.value, queuedHud.detail)
    queuedHud = undefined
  }
  function tick(now) {
    if (disposed || ended) return
    if (!fixedStep && document.hidden) {
      previousTime = undefined
      frame = requestAnimationFrame(tick)
      return
    }
    // Forty-five seconds covers the longest cabinet. A delayed visible frame
    // catches up once, and a hidden solo game resumes from the paused state.
    const dt = previousTime === undefined ? 0 : Math.min(45, Math.max(0, (now - previousTime) / 1000))
    previousTime = now
    stage.begin()
    if (fixedStep) advanceRace(now)
    else {
      // A slow frame advances in short physics steps so flippers and narrow
      // timing windows behave consistently on phones. Blur resets previousTime.
      const steps = Math.max(1, Math.ceil(dt * 60))
      batchingHud = true
      for (let i = 0; i < steps && !ended && !disposed; i++) game.update(dt / steps, keys)
      batchingHud = false
      if (queuedHud && !disposed) hud(queuedHud.value, queuedHud.detail)
      queuedHud = undefined
    }
    if (disposed || ended) return
    game.render()
    stage.end()
    frame = requestAnimationFrame(tick)
  }
  function coords(event) {
    const box = canvas.getBoundingClientRect()
    return { x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)) }
  }
  function press(event) {
    if (disposed || ended || (event.button !== undefined && event.button !== 0)) return
    event.preventDefault()
    advanceRace(performance.now())
    if (ended || disposed) return
    game.pointer(coords(event))
  }
  function move(event) {
    if (!ended && !disposed && game.move) game.move(coords(event))
  }
  function keyDown(event) {
    const target = event.target
    if (disposed || ended || event.altKey || event.ctrlKey || event.metaKey || !gameplayKeys.has(event.code)) return
    if (target?.matches?.('input, textarea, select, [contenteditable="true"]')) return
    if ((event.code === 'Enter' || event.code === 'Space') && target?.closest?.('button,a[href]') && !canvas.contains(target)) return
    event.preventDefault()
    advanceRace(performance.now())
    if (ended || disposed) return
    if (!keys.has(event.code)) game.key(event.code)
    keys.add(event.code)
  }
  function keyUp(event) { keys.delete(event.code) }
  function blur() { keys.clear(); previousTime = undefined }
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointermove', move)
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', blur)
  if (fixedStep) {
    // Hidden tabs can stop requesting frames. A one-shot wakeup also settles
    // the race when timers are available; the next frame covers a frozen tab.
    deadlineTimer = setTimeout(() => advanceRace(performance.now()), Math.max(0, raceEpoch + NIGHT_DRIVE_SECONDS * 1000 - performance.now()) + 30)
  }
  tick(performance.now())
  return function cleanup() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(frame)
    clearTimeout(deadlineTimer)
    canvas.removeEventListener('pointerdown', press)
    canvas.removeEventListener('pointermove', move)
    canvas.style.touchAction = oldTouchAction
    if (oldTabIndex === null) canvas.removeAttribute('tabindex')
    else canvas.setAttribute('tabindex', oldTabIndex)
    window.removeEventListener('keydown', keyDown)
    window.removeEventListener('keyup', keyUp)
    window.removeEventListener('blur', blur)
    document.removeEventListener('visibilitychange', blur)
    stage.dispose()
  }
}
