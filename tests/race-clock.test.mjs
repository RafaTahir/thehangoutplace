import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDrive, createDriveRaceClock, NIGHT_DRIVE_SECONDS } from '../src/game-drive.js'

const start = 1700
const end = start + NIGHT_DRIVE_SECONDS * 1000

function driveCourse(frames) {
  let score
  let hud
  let ticks = 0
  let finishCount = 0
  // This course lets a player staying in the middle reach the finish line.
  const game = createDrive({}, (_, detail) => { hud = detail }, value => {
    score = value
    finishCount++
  }, 1624)
  const advance = createDriveRaceClock(start, dt => {
    ticks++
    game.update(dt)
    return score === undefined
  })
  for (const frame of frames) advance(frame)
  return { score, hud, ticks, finishCount }
}

test('3, 5 and 8 FPS yield the same real finish time and score as 60 FPS', () => {
  for (const fps of [3, 5, 8, 60]) {
    const frames = Array.from({length: NIGHT_DRIVE_SECONDS * fps}, (_, i) => start + i * 1000 / fps)
    assert.equal(driveCourse([...frames, end - 1]).finishCount, 0)
    const result = driveCourse([...frames, end, end + 1000])
    assert.equal(result.score, 858)
    assert.equal(result.finishCount, 1)
    assert.equal(result.ticks, NIGHT_DRIVE_SECONDS * 60)
    assert.match(result.hud, /·  0s$/)
  }
})

test('a cold first frame and suspended frames catch up once to the same course', () => {
  const delayed = driveCourse([start + 2200, start + 12000, start + 36000, end])
  const suspended = driveCourse([start, start + 2600, end + 15000, end + 3_600_000])
  assert.deepEqual(suspended, delayed)
  assert.equal(suspended.finishCount, 1)
  assert.equal(suspended.score, 858)
  assert.equal(suspended.ticks, NIGHT_DRIVE_SECONDS * 60)
})

test('pre-start and repeated wakeups neither advance nor rewind the simulation', () => {
  let simulated = 0
  const advance = createDriveRaceClock(start, dt => { simulated += dt })
  advance(start - 1234)
  assert.equal(simulated, 0)
  advance(start + 10000)
  advance(start + 8000)
  advance(start + 10000)
  assert.equal(simulated, 10)
  advance(end + 3_600_000)
  assert.equal(simulated, NIGHT_DRIVE_SECONDS)
})
