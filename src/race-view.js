import QRCode from 'qrcode'
import { createRace, readRace, joinRace, claimRace, leaveRace } from './race-api.js'
import './race-view.css'

const endStates = new Set(['finished', 'forfeit', 'expired', 'cancelled'])
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c])
const number = value => Number(value).toLocaleString()

export function startRaceView({ container, room, raceId = null, onClose, onPlay, onReady }) {
  const code = room?.code
  let id = raceId
  let state
  let pendingRun
  let stopped = false
  let launched = false
  let busy = false
  let leaving = false
  let requestedAction
  let timer
  let timeOffset = Date.now() - performance.now()
  let message = ''
  let signature
  let qrUrl
  let qrImage
  let notified = false
  const serverNow = () => performance.now() + timeOffset
  const storageKey = () => 'hop.race.launch.' + id
  function recall() {
    try { return JSON.parse(sessionStorage.getItem(storageKey())) } catch { return null }
  }
  function remember(value) {
    try { sessionStorage.setItem(storageKey(), JSON.stringify(value)) } catch { /* The server also gates each claim. */ }
  }
  function snapshot(data, began) {
    state = data
    id = data.id
    timeOffset = Date.parse(data.serverTime) - (began + performance.now()) / 2
    if (!notified) { notified = true; onReady?.(id) }
    if (endStates.has(state.status)) {
      pendingRun = null
      try { sessionStorage.removeItem(storageKey()) } catch { /* optional */ }
    }
  }
  function shareUrl() {
    const url = new URL(location.pathname, location.origin)
    url.searchParams.set('club', code)
    url.searchParams.set('race', id)
    return url.href
  }
  function drawInvite() {
    const image = container.querySelector('[data-race-qr]')
    if (!image) return
    const url = shareUrl()
    if (qrUrl !== url) {
      qrUrl = url
      qrImage = QRCode.toDataURL(url, { margin: 3, width: 180, errorCorrectionLevel: 'M' }).catch(() => null)
    }
    qrImage.then(src => { if (src && !stopped && image.isConnected) { image.src = src; image.hidden = false } })
  }
  function participant(person, side) {
    const isMe = state.me === side
    const detail = !person ? 'Open seat' : person.score != null ? number(person.score) + ' pts' : person.claimed ? 'In the race' : 'On the grid'
    return '<div class="race-seat"><small>' + (side === 'host' ? '01 · HOST' : '02 · CHALLENGER') + '</small><strong>' + esc(person?.handle ?? 'Waiting for a friend') +
      (isMe ? ' <em>YOU</em>' : '') + '</strong><span>' + detail + '</span></div>'
  }
  function render() {
    if (stopped || launched) return
    const phase = state?.status
    const result = endStates.has(phase)
    const mine = state?.me && state[state.me]
    const countdown = state?.startsAt ? Math.max(0, Math.ceil((Date.parse(state.startsAt) - serverNow()) / 1000)) : 0
    const missed = !!mine && !mine.claimed && state.startsAt && serverNow() > Date.parse(state.startsAt) + 10000
    const statusKey = JSON.stringify([phase, state?.me, state?.host, state?.guest, state?.winner, state?.tie, countdown, missed, message, !!pendingRun])
    if (statusKey === signature) return
    signature = statusKey
    let heading = 'Opening race…'
    let text = ''
    let action = ''
    if (phase === 'waiting') {
      heading = mine ? 'Invite a rival' : 'Take the other lane'
      text = mine ? 'Send your friend the pass. The five-second countdown starts when they accept.' : 'Race the same Night Drive course. The higher score wins.'
      action = mine ? '<div class="race-invite"><img hidden data-race-qr alt="Scan to join this private race"><div><button type="button" class="button secondary" data-race-action="copy">Copy race invite</button><input hidden class="race-copy-field" aria-label="Race invite link" readonly></div></div>' :
        '<button type="button" class="button primary" data-race-action="accept">Accept race</button>'
    } else if (phase === 'countdown' && countdown > 0) {
      heading = 'Lights out in ' + countdown
      text = 'Steer with ← → or tap either side. Collect cyan rings for 45 points.'
    } else if (phase === 'countdown' || phase === 'racing') {
      heading = mine?.score != null ? 'Score locked in' : missed ? 'Missed the start' : mine && !mine.claimed ? 'Starting engines…' : 'Race in progress'
      text = mine?.score != null ? 'Your rival’s result will appear here.' : missed ? 'The start window closed. You can forfeit this race and challenge your friend again.' : 'The finish board updates as each driver crosses the line.'
    } else if (result) {
      if (phase === 'expired') heading = 'Race expired'
      else if (phase === 'cancelled') heading = 'Race cancelled'
      else if (state.tie) heading = 'Dead heat'
      else if (state.winner) heading = state.winner === state.me ? 'You won the race!' : (state[state.winner]?.handle ?? 'Your rival') + ' wins!'
      else heading = 'Race complete'
      text = phase === 'forfeit' ? 'Result by forfeit.' : state.tie ? 'Both drivers finished with the same score.' : phase === 'finished' ? 'Final standings · Night Drive' : 'Return to the club to start a fresh race.'
    }
    const leave = mine && mine.score == null && !result ? '<button type="button" class="link-btn race-leave" data-race-action="leave">' + (phase === 'waiting' ? 'Cancel race' : 'Forfeit race') + '</button>' : ''
    container.innerHTML = '<section class="race-view"><div class="eyebrow"><span class="beam"></span> PRIVATE RACE / NIGHT DRIVE</div><h2>' + esc(heading) + '</h2>' +
      (text ? '<p class="race-copy">' + esc(text) + '</p>' : '') +
      (state ? '<div class="race-grid">' + participant(state.host, 'host') + participant(state.guest, 'guest') + '</div>' : '') +
      action + '<div class="race-feedback" role="status">' + esc(message) + '</div><div class="race-actions">' + leave +
      (result || (!state && message) ? '<button type="button" class="button secondary" data-race-action="close">Back to club</button>' : '') +
      (!state && message ? '<button type="button" class="button primary" data-race-action="retry">Try again</button>' : '') + '</div></section>'
    drawInvite()
  }
  function cancelTimer() { clearTimeout(timer) }
  function queue(delay = 1250) {
    cancelTimer()
    if (!stopped && !launched && !endStates.has(state?.status)) timer = setTimeout(refresh, delay)
  }
  async function refresh(action = 'read') {
    if (stopped || busy || launched) return
    busy = true
    cancelTimer()
    const began = performance.now()
    try {
      const data = action === 'accept' ? await joinRace(code,id) : action === 'leave' ? await leaveRace(code,id) : id ? await readRace(code,id) : await createRace(code)
      if (stopped) return
      message = ''
      snapshot(data, began)
      const mine = state.me && state[state.me]
      if (mine && state.startsAt && ['countdown','racing'].includes(state.status) && mine.score == null) {
        const stored = recall()
        if (!pendingRun && stored?.run && !stored.launched) pendingRun = stored
        const start = Date.parse(state.startsAt)
        if (!pendingRun && !mine.claimed && !stored?.launched && serverNow() <= start + 10000) {
          const beforeClaim = performance.now()
          const claim = await claimRace(code,id)
          remember(claim)
          if (stopped) return
          pendingRun = claim
          timeOffset = Date.parse(claim.serverTime) - (beforeClaim + performance.now()) / 2
        }
      }
    } catch (error) { if (!stopped) message = error.message || 'Race temporarily unavailable.' }
    finally {
      busy = false
      if (action === 'leave') leaving = false
      if (!stopped) {
        if (requestedAction) {
          const next = requestedAction
          requestedAction = null
          void refresh(next)
          return
        }
        clock()
        if (id && !launched && !endStates.has(state?.status)) queue()
      }
    }
  }
  function clock() {
    if (stopped || launched) return
    if (pendingRun && !leaving && Date.parse(pendingRun.startsAt) <= serverNow()) {
      const late = serverNow() - Date.parse(pendingRun.startsAt)
      if (late <= 10000 && !endStates.has(state?.status)) {
        launched = true
        remember({ launched: true })
        cancelTimer()
        const raceStartTime = Date.parse(pendingRun.startsAt) - timeOffset
        onPlay({ run: pendingRun.run, seed: pendingRun.seed, raceId: id, raceStartTime })
        return
      }
      remember({ launched: true })
      pendingRun = null
    }
    render()
  }
  async function click(event) {
    const button = event.target.closest('[data-race-action]')
    if (!button || stopped) return
    const action = button.dataset.raceAction
    if (action === 'close') { onClose?.(); return }
    if (action === 'copy') {
      const url = shareUrl()
      try {
        await navigator.clipboard.writeText(url)
        if (!stopped) container.querySelector('.race-feedback').textContent = 'Race invite copied.'
      } catch {
        const input = container.querySelector('.race-copy-field')
        if (input) { input.hidden = false; input.value = url; input.focus(); input.select() }
      }
      return
    }
    if (action === 'leave') leaving = true
    if (busy) { requestedAction = action; button.disabled = true; signature = null; return }
    button.disabled = true
    await refresh(action)
    if (button.isConnected) button.disabled = false
  }
  container.addEventListener('click', click)
  render()
  const ticker = setInterval(clock, 130)
  void refresh()
  return () => {
    stopped = true
    clearInterval(ticker)
    cancelTimer()
    container.removeEventListener('click', click)
  }
}
