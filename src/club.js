import { projectUrl, publishableKey } from './club-config.js';
const storageKey = 'hangout.guest.v1';

function guestPass() {
  try {
    let pass = localStorage.getItem(storageKey);
    if (!/^[0-9a-f]{64}$/.test(pass ?? '')) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      pass = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(storageKey, pass);
    }
    return pass;
  } catch {
    throw new Error('Allow browser storage to save a guest pass and rank your scores.');
  }
}

export async function rpc(method, parameters = {}) {
  const token = guestPass();
  let response;
  try {
    response = await fetch(projectUrl + '/rest/v1/rpc/club_' + method, {
      method: 'POST',
      headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token, ...parameters }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error('The club is offline. Check your connection and try again.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = body?.code === 'P0001' && body.message;
    throw new Error(message || 'The club could not complete that request. Please try again.');
  }
  return response.json();
}

export const getProfile = () => rpc('profile');
export const setHandle = name => rpc('set_handle', { p_name: name });
export const setInitials = value => rpc('set_initials', { p_value: value ?? null });
export const createRoom = name => rpc('create_room', { p_name: name });
export const joinRoom = code => rpc('join_room', { p_code: code });
export const getBoard = (game, code = null) => rpc('board', { p_game: game, p_code: code });
export const getStanding = (game, code = null) => rpc('standing', { p_game: game, p_code: code });
export const beginRun = (game, code = null) => rpc('begin_run', { p_game: game, p_code: code });
export const finishRun = (run, score) => rpc('finish_run', { p_run: run.id, p_score: score });
export const getChallenge = (code, id) => rpc('challenge', { p_code: code, p_run: id });
export const updatePresence = (code, { x, z, facing }) => rpc('presence', {
  p_code: code, p_x: x, p_z: z, p_facing: facing,
});
