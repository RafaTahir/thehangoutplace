import { cabinets } from './cabinets.js';
import { getProfile, updatePresence } from './club.js';
import './floor3d.css';

export async function startFloor({ container, onPlay, onClose, roomCode = null }) {
  const root = document.createElement('div');
  root.className = 'walk-floor';
  root.innerHTML = `
    <iframe class="walk-floor__frame" title="Walkable 3D arcade room"></iframe>
    <div class="walk-floor__top">
      <button type="button" class="walk-floor__exit" aria-label="Leave arcade floor">← Lobby</button>
      <span class="walk-floor__engine">GODOT 3D</span>
    </div>
    <div class="walk-floor__loading" role="status"><span class="walk-floor__status">Opening the arcade floor…</span><progress max="100"></progress></div>
    <div class="walk-floor__hud">
      <div class="walk-floor__cabinet">
        <button type="button" class="walk-floor__previous" aria-label="Previous cabinet">‹</button>
        <button type="button" class="walk-floor__play"><small>PLAY CABINET</small><strong></strong></button>
        <button type="button" class="walk-floor__next" aria-label="Next cabinet">›</button>
      </div>
      <span class="walk-floor__hint">WASD to walk · Drag to look · Enter to play</span>
    </div>
    <div class="walk-floor__pad" aria-label="Walk controls">
      <button type="button" data-x="0" data-z="1" aria-label="Walk forward">↑</button>
      <button type="button" data-x="-1" data-z="0" aria-label="Walk left">←</button>
      <button type="button" data-x="0" data-z="-1" aria-label="Walk backward">↓</button>
      <button type="button" data-x="1" data-z="0" aria-label="Walk right">→</button>
    </div>`;
  container.append(root);
  const frame = root.querySelector('iframe');
  const play = root.querySelector('.walk-floor__play');
  const loading = root.querySelector('.walk-floor__loading');
  const progress = root.querySelector('progress');
  const controller = new AbortController();
  const listen = (element, type, handler) => element.addEventListener(type, handler, { signal: controller.signal });
  const held = new Set();
  let selected = 1;
  let closed = false;
  let ready = false;
  const send = (type, value = {}) => frame.contentWindow?.postMessage({ floor: true, type, ...value }, location.origin);

  const badge = root.querySelector('.walk-floor__engine');
  let presenceTimer;
  let latestPose;
  let lastSnapshot = 0;

  async function refreshPresence() {
    if (closed) return;
    if (latestPose && !document.hidden) {
      try {
        const snapshot = await updatePresence(roomCode, latestPose);
        if (closed) return;
        send('peers', { peers: snapshot.peers });
        lastSnapshot = Date.now();
        badge.textContent = snapshot.online === 1 ? '1 IN CLUB' : snapshot.online + ' IN CLUB';
      } catch {
        if (closed) return;
        badge.textContent = 'CLUB CONNECTION PAUSED';
        if (Date.now() - lastSnapshot > 12000) send('peers', { peers: [] });
      }
    }
    if (!closed) presenceTimer = setTimeout(refreshPresence, 1500);
  }

  async function startPresence() {
    if (!roomCode) return;
    badge.textContent = 'CONNECTING TO CLUB';
    badge.setAttribute('role', 'status');
    let spawn = 0;
    try {
      const profile = await getProfile();
      spawn = parseInt(profile.id.slice(0, 8), 16);
    } catch {
      // A later heartbeat can reconnect with the saved guest pass.
    }
    if (closed) return;
    send('shared', { x: ((spawn % 17) - 8) * 0.38, z: 3.0 + (Math.floor(spawn / 17) % 8) * 0.35 });
    refreshPresence();
  }

  function select(index) {
    if (!Number.isInteger(index) || !cabinets[index]) return;
    selected = index;
    root.style.setProperty('--cabinet-light', cabinets[index].accent);
    play.querySelector('strong').textContent = cabinets[index].title;
    play.setAttribute('aria-label', 'Play ' + cabinets[index].title);
  }

  function cycle(direction) {
    select((selected + direction + cabinets.length) % cabinets.length);
    send('focus', { index: selected });
  }

  function launch(index = selected) {
    if (!closed && cabinets[index]) onPlay(cabinets[index].id);
  }

  function fail() {
    if (closed || ready) return;
    loading.hidden = false;
    root.querySelector('.walk-floor__status').textContent = 'The 3D room could not open. Choose a cabinet below to play.';
    progress.hidden = true;
    root.classList.add('walk-floor--unavailable');
  }

  listen(window, 'message', event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow || !event.data?.floor) return;
    const { type, index, percent } = event.data;
    if (type === 'progress' && Number.isFinite(percent)) progress.value = Math.min(100, percent);
    if (type === 'error') fail();
    if (type === 'ready') {
      ready = true;
      loading.hidden = true;
      root.classList.remove('walk-floor--unavailable');
      root.dataset.ready = 'true';
      startPresence();
    }
    if (type === 'pose' && roomCode) {
      const { x, z, facing } = event.data;
      if ([x,z,facing].every(Number.isFinite)) {
        latestPose = { x: Math.min(5.9, Math.max(-5.9, x)), z: Math.min(6.96, Math.max(-0.11, z)), facing };
      }
    }
    if (type === 'select') select(index);
    if (type === 'play') launch(index);
    if (type === 'close') onClose();
  });
  listen(frame, 'error', fail);
  listen(root.querySelector('.walk-floor__exit'), 'click', onClose);
  listen(root.querySelector('.walk-floor__previous'), 'click', () => cycle(-1));
  listen(root.querySelector('.walk-floor__next'), 'click', () => cycle(1));
  listen(play, 'click', () => launch());
  for (const button of root.querySelectorAll('.walk-floor__pad button')) {
    listen(button, 'pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      send('move', { x: Number(button.dataset.x), z: Number(button.dataset.z) });
    });
    listen(button, 'lostpointercapture', () => send('move', { x: 0, z: 0 }));
  }

  function keyboardMove() {
    const down = (...keys) => Number(keys.some(key => held.has(key)));
    send('move', { x: down('d','arrowright') - down('a','arrowleft'), z: down('w','arrowup') - down('s','arrowdown') });
  }
  const directions = ['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
  listen(window, 'keydown', event => {
    const key = event.key.toLowerCase();
    if (closed || event.metaKey || event.ctrlKey || event.altKey) return;
    if (directions.includes(key)) {
      event.preventDefault();
      held.add(key);
      keyboardMove();
    } else if (key === 'e' || (key === 'enter' && !event.target.closest?.('button'))) {
      event.preventDefault();
      if (!event.repeat) launch();
    } else if (key === 'escape') {
      event.preventDefault();
      onClose();
    }
  });
  listen(window, 'keyup', event => {
    if (held.delete(event.key.toLowerCase())) keyboardMove();
  });
  listen(window, 'blur', () => { held.clear(); keyboardMove(); });
  select(selected);
  frame.src = '/floor3d/floor.html';
  const timeout = setTimeout(fail, 75000);
  return () => {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    clearTimeout(presenceTimer);
    controller.abort();
    root.remove();
  };
}
