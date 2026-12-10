import { getChallenge } from './club.js';

const clubCode = /^[0-9a-f]{32}$/i;
const runId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function validate(code, run) {
  if (!clubCode.test(code) || !runId.test(run)) {
    throw new Error('This score challenge link is incomplete.');
  }
}

export function makeChallengeLink(code, run) {
  validate(code, run);
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('club', code.toUpperCase());
  url.searchParams.set('challenge', run);
  return url.href;
}

export async function readChallenge(code, run) {
  validate(code, run);
  return getChallenge(code, run);
}
