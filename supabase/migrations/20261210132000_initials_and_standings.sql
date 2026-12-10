alter table arcade.players add column initials text
  check (initials is null or initials collate "C" ~ '^[A-Z0-9]{3}$');

create trigger arcade_initials_changed after update of initials on arcade.players
  for each row when (old.initials is distinct from new.initials)
  execute function arcade.bump_handle_revisions();

create or replace function arcade.profile(player uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'handle', p.handle, 'initials', p.initials, 'rooms', coalesce((
    select jsonb_agg(jsonb_build_object('name', r.name, 'code', r.code) order by r.name, r.id)
    from arcade.members m join arcade.rooms r on r.id = m.room_id where m.player_id = p.id
  ), '[]'::jsonb)) from arcade.players p where p.id = player;
$$;

create function public.club_set_initials(p_token text, p_value text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  value text := nullif(btrim(p_value), '');
begin
  if value is not null and value collate "C" !~ '^[A-Za-z0-9]{3}$' then
    raise exception 'Enter exactly three letters or digits.';
  end if;
  update arcade.players set initials = upper(value collate "C") where id = player;
  return arcade.profile(player);
end;
$$;

-- Rank first, then limit the visible board. Both APIs compare personal bests in one scope.
create function arcade.rankings(game_id arcade.game, target uuid)
returns table (player_id uuid, best integer, place bigint)
language sql stable set search_path = '' as $$
  select r.player_id, max(r.score), rank() over (order by max(r.score) desc)
  from arcade.runs r where r.game = game_id and r.room_id is not distinct from target
    and r.score is not null group by r.player_id;
$$;
revoke all on function arcade.rankings(arcade.game, uuid) from public, anon, authenticated;

create or replace function public.club_board(p_token text, p_game text, p_code text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  target uuid := arcade.room_for(player, p_code);
  result jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('rank', s.place, 'handle', p.handle,
    'initials', p.initials, 'score', s.best, 'isMe', p.id = player) order by s.place, p.id), '[]'::jsonb)
    into result from (
      select * from arcade.rankings(p_game::arcade.game, target)
      order by place, player_id limit 50
    ) s join arcade.players p on p.id = s.player_id;
  return result;
end;
$$;

create function public.club_standing(p_token text, p_game text, p_code text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  target uuid := arcade.room_for(player, p_code);
  result jsonb;
begin
  select jsonb_build_object('rank', max(place) filter (where player_id = player),
    'best', max(best) filter (where player_id = player), 'players', count(*))
  into result from arcade.rankings(p_game::arcade.game, target);
  return result;
end;
$$;

revoke all on function public.club_set_initials(text,text), public.club_standing(text,text,text)
  from public, anon, authenticated;
grant execute on function public.club_set_initials(text,text), public.club_standing(text,text,text)
  to anon, authenticated;
notify pgrst, 'reload schema';
