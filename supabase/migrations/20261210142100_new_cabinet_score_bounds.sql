-- The server clock includes loading, background tabs and reconnects. Clamp it to
-- the cabinet's own timer for upper bounds, and allow two seconds of clock slack.
create or replace function arcade.plausible_finish(cabinet arcade.game, points integer, elapsed numeric)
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
    when 'pinball' then
      elapsed + 2 >= 45 and points <= 6000 and points % 25 = 0
    when 'slalom' then
      elapsed + 2 >= 34 and (points = 0 or points between 100 and 3050) and points % 25 = 0
    when 'gates' then
      elapsed + 2 >= 36 and points <= 2000 and points % 50 = 0
    else false
  end;
$$;
