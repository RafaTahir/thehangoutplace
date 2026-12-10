import { rpc } from './club.js';

const race = (action, code, id = null) => rpc('race', { p_action: action, p_code: code, p_id: id });

export const createRace = code => race('create', code);
export const readRace = (code, id) => race('read', code, id);
export const joinRace = (code, id) => race('join', code, id);
export const claimRace = (code, id) => race('claim', code, id);
export const leaveRace = (code, id) => race('leave', code, id);
