create function public.club_challenge(p_token text, p_code text, p_run uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  room uuid := arcade.room_for(player, p_code);
  result jsonb;
begin
  if room is null then
    raise exception 'Join this club with its invite first.';
  end if;

  select jsonb_build_object('game', r.game, 'score', r.score, 'handle', p.handle)
    into result
    from arcade.runs r
    join arcade.players p on p.id = r.player_id
    where r.id = p_run and r.room_id = room
      and r.finished_at is not null and r.score is not null;

  if result is null then
    raise exception 'This score challenge is unavailable.';
  end if;
  return result;
end;
$$;

revoke all on function public.club_challenge(text,text,uuid) from public, anon, authenticated;
grant execute on function public.club_challenge(text,text,uuid) to anon, authenticated;
notify pgrst, 'reload schema';
