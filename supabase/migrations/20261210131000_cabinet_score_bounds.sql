-- The server clock includes loading, background tabs and reconnects. Clamp it to
-- the cabinet's own timer for upper bounds, and allow two seconds of clock slack.
create function arcade.plausible_finish(cabinet arcade.game, points integer, elapsed numeric)
returns boolean language sql immutable strict set search_path = '' as $$
  select points between 0 and 9999 and case cabinet
    when 'drive' then
      -- 14 points/second and 45 per ring. The first ten seconds are shielded.
      -- Rings spawn every other wave. The earliest wave sequence starts at .1
      -- and advances by 1.87 - .01*t. Ring 13 spawns after 40.15s and needs
      -- over 2.5s to traverse the track. At most 12 rings can be collected.
      elapsed + 2 >= 10 and points >= 140 and points <=
        floor(least(42, elapsed + 2) * 14) + 45 *
        least(12, greatest(0, 1 + floor((least(42, elapsed + 2) - 2.5) / 2.9)))
    when 'orbit' then
      -- This cabinet always plays out its 35s. Each hit awards 80..160 by 20.
      elapsed + 2 >= 35 and (points in (0, 9999) or (points >= 80 and points % 20 = 0))
    when 'stack' then
      -- The net lasts 10s. A floor earns either 75 or 125; the first possible
      -- totals below 200 are 0, 75, 125 and 150. A drop less than .75s after
      -- spawning cuts >.6 units off one side (3.25*cos(1.83*.75) > .6).
      -- The two starting sides sum to 6.8, so at most 11 such drops can score.
      -- Each short drop earns 75; each remaining drop costs at least .75s.
      elapsed + 2 >= 10 and
      (points in (0, 75, 125, 150) or (points >= 200 and points % 25 = 0)) and
      points <= 11 * 75 + floor(least(40, elapsed + 2) / .75) * 125
    else false
  end;
$$;
revoke all on function arcade.plausible_finish(arcade.game,integer,numeric) from public, anon, authenticated;

create or replace function public.club_finish_run(p_token text, p_run uuid, p_score integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  snapshot arcade.runs;
  previous_best integer;
  elapsed numeric;
  improved boolean;
begin
  perform id from arcade.players where id = player for update;
  select * into snapshot from arcade.runs where player_id = player and id = p_run for update;
  if snapshot.id is null then raise exception 'This run belongs to a different guest or is unavailable.'; end if;
  if p_score is null or p_score not between 0 and 9999 then raise exception 'This score is outside the game range.'; end if;
  select max(r.score) into previous_best from arcade.runs r where r.player_id = player
    and r.game = snapshot.game and r.room_id is not distinct from snapshot.room_id;
  if snapshot.finished_at is not null then
    if snapshot.score <> p_score then raise exception 'This run has already been scored.'; end if;
    return jsonb_build_object('score', p_score, 'best', previous_best, 'improved', snapshot.was_improved);
  end if;
  elapsed := extract(epoch from clock_timestamp() - snapshot.started_at);
  if not arcade.plausible_finish(snapshot.game, p_score, elapsed) then
    raise exception 'This score or finish time is outside the cabinet''s scoring rules.';
  end if;
  improved := previous_best is null or p_score > previous_best;
  update arcade.runs set score = p_score, finished_at = clock_timestamp(), was_improved = improved where id = snapshot.id;
  return jsonb_build_object('score', p_score, 'best', greatest(previous_best, p_score), 'improved', improved);
end;
$$;
