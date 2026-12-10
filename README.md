# The Hang Out Place

[Play the arcade](https://the-hang-out-place.vercel.app)

A browser arcade where you can walk between six 3D cabinets, post a personal best, and challenge friends inside an invite-only club. The public floor opens without an account. The guest pass is stored in the browser, so returning players can keep their name, memberships, and scores on the same device.

| Cabinet | How to play |
| --- | --- |
| **Night Drive** | Dodge roadblocks and collect cyan rings. Use the arrow keys or tap either side of the road to steer. |
| **Orbit Break** | Tap orbiting drones to build a combo. Keyboard players aim with the arrows and fire with Space. |
| **Stack Attack** | Tap or press Space to drop a moving floor. The surviving overlap becomes the foundation for the next one. |
| **Rooftop Pinball** | Tap each side to flip. Light all three bumpers for a bonus. |
| **Alpine Slalom** | Carve between sixteen gates. Clean consecutive passes and center lines earn extra points. |
| **Pulse Gates** | Tap when the moving cyan ring meets the amber sights on your ship. A perfect pulse earns 100 points. |

Choose **Explore in 3D** to walk through the Godot arcade and launch a cabinet. The games are also available directly from the home screen, with WebGL rendering and a projected Canvas fallback.

## Play with friends

For a head-to-head game, open **Night Drive** and choose **Race a friend**. Share the race link or QR. When your friend accepts, a five-second countdown starts both players on the same course. Choose **View race result** after the finish to see both scores. Your private race room is available again on the same browser.

1. Open **Player pass** to set the name that appears on your scores.
2. Open **Private clubs**, create a club, and copy its invite link or show friends the **Invite friends** QR. Anyone holding the link can join.
3. Play a cabinet while the club name appears above the floor. Club scores have their own leaderboard.
4. After a ranked club run, choose **Challenge a friend**. The recipient can join and play the same cabinet against that exact score.

Open **Explore in 3D** while your club is selected to share the walkable room. Each connected member appears as a little arcade robot with their callsign. Room positions are available only to members, and idle presences disappear from the room after 12 seconds.

## How scores work

Supabase Postgres stores guest identities, memberships, games, and runs. The browser starts a run through an RPC and submits its result using the returned run ID. Database functions verify ownership, club membership, elapsed-time score bounds, and whether the run has already been scored. Finishing a run twice counts once. These are lightweight checks for a casual arcade; the simulation takes place in the browser.

Each cabinet shows the ten highest personal scores with three-character initials and shared ranks for ties. Players can enter initials after a personal best, expand the board to 50 entries, and see their own standing. Supabase Realtime sends a game revision when rankings change. Clients fetch authorized rows for their selected board. The public change feed contains no player data or club invite codes.

## Run locally

Use Node.js 22 and run:

```sh
npm ci
npm run dev
```

`npm run build` produces the static site in `dist/`. The checked-in Supabase configuration contains the public browser key and project URL. For a separate backend, apply the SQL migrations under `supabase/migrations` in timestamp order to a fresh Supabase project and point `src/club-config.js` at its URL and publishable key.

## Game and art sources

- `godot/` contains the walkable arcade project. Its web export loads on demand.
- `art/night-drive.blend` is the editable Blender cabinet scene. `scripts/build-arcade-art.py` generates its artwork.
- `src/game-*.js` contains the original cabinet simulations and shared rendering code.
- `public/models/` holds the playable glTF models. The scripts in `scripts/` generate the arcade’s original models and artwork.
- Metallic surfaces use the [Studio Small 09 environment map from Poly Haven](https://polyhaven.com/a/studio_small_09), distributed under [CC0](https://polyhaven.com/license).
- Alpine Slalom uses the [Lago d’Isola winter panorama from Poly Haven](https://polyhaven.com/a/lago_disola) under the same license.

Built for Supabase Builder Day, Singapore.

