import { createClient } from '@supabase/supabase-js'
import { projectUrl, publishableKey } from './club-config.js'

let client
let serial = 0
const games = new Set(['drive', 'orbit', 'stack'])

export function subscribeBoard(game, _roomCode, onChange) {
  if (!games.has(game) || typeof onChange !== 'function') return () => {}
  client ??= createClient(projectUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  let active = true
  let timer
  let running = false
  let pending = false

  // A single authorized fetch consumes a burst of signals; changes during it get one follow-up.
  function schedule() {
    if (!active) return
    pending = true
    if (timer || running) return
    timer = setTimeout(async () => {
      timer = undefined
      if (!active) return
      pending = false
      running = true
      try {
        await onChange()
      } catch {
        // The board owns its fetch error UI and periodic recovery.
      } finally {
        running = false
        if (pending) schedule()
      }
    }, 320)
  }

  const channel = client.channel('arcade-board-' + game + '-' + ++serial)
    .on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'arcade_board_revisions', filter: 'game=eq.' + game,
    }, schedule)
    .subscribe(status => {
      // Also catch commits made between the initial board read and a successful join or rejoin.
      if (status === 'SUBSCRIBED') schedule()
    })

  return () => {
    if (!active) return
    active = false
    clearTimeout(timer)
    void client.removeChannel(channel)
  }
}
