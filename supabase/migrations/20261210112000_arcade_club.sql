create schema arcade;
revoke all on schema arcade from public, anon, authenticated;

create table arcade.players (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  handle text not null check (char_length(handle) between 2 and 24)
);
create table arcade.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(replace(gen_random_uuid()::text, '-', '')),
  name text not null check (char_length(name) between 2 and 48)
);
create table arcade.members (
  player_id uuid not null references arcade.players,
  room_id uuid not null references arcade.rooms,
  primary key (player_id, room_id)
);
create type arcade.game as enum ('drive', 'orbit', 'stack');
create table arcade.runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references arcade.players,
  room_id uuid references arcade.rooms,
  game arcade.game not null,
  started_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  score integer check (score between 0 and 9999),
  was_improved boolean
);
create index runs_board on arcade.runs (game, room_id, player_id, score desc) where score is not null;
create index runs_player_start on arcade.runs (player_id, started_at desc);
alter table arcade.players enable row level security;
alter table arcade.rooms enable row level security;
alter table arcade.members enable row level security;
alter table arcade.runs enable row level security;

create function arcade.player_for(token text) returns uuid
language plpgsql set search_path = '' as $$
declare
  digest bytea;
  player uuid;
begin
  if token is null or token !~ '^[0-9a-f]{64}$' then
    raise exception 'This guest pass is invalid.';
  end if;
  digest := sha256(convert_to(token, 'UTF8'));
  select id into player from arcade.players where token_hash = digest;
  if player is null then
    insert into arcade.players (token_hash, handle)
    values (digest, 'Guest ' || upper(left(gen_random_uuid()::text, 5)))
    on conflict (token_hash) do nothing returning id into player;
    if player is null then
      select id into strict player from arcade.players where token_hash = digest;
    end if;
  end if;
  return player;
end;
$$;

create function arcade.profile(player uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'handle', p.handle, 'rooms', coalesce((
    select jsonb_agg(jsonb_build_object('name', r.name, 'code', r.code) order by r.name, r.id)
    from arcade.members m join arcade.rooms r on r.id = m.room_id where m.player_id = p.id
  ), '[]'::jsonb)) from arcade.players p where p.id = player;
$$;

create function arcade.room_for(player uuid, invite text) returns uuid
language plpgsql stable set search_path = '' as $$
declare room uuid;
begin
  if invite is null then return null; end if;
  select r.id into room from arcade.rooms r join arcade.members m on m.room_id = r.id
    where m.player_id = player and r.code = upper(btrim(invite));
  if room is null then raise exception 'Join this club with its invite first.'; end if;
  return room;
end;
$$;

create function public.club_profile(p_token text) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select arcade.profile(arcade.player_for(p_token));
$$;

create function public.club_set_handle(p_token text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare player uuid := arcade.player_for(p_token);
begin
  if p_name is null or char_length(btrim(p_name)) not between 2 and 24
    or p_name ~ '[[:cntrl:]]' then
    raise exception 'Use 2 to 24 characters for your handle.';
  end if;
  update arcade.players set handle = btrim(p_name) where id = player;
  return arcade.profile(player);
end;
$$;

create function public.club_create_room(p_token text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare player uuid := arcade.player_for(p_token); room arcade.rooms;
begin
  if p_name is null or char_length(btrim(p_name)) not between 2 and 48
    or p_name ~ '[[:cntrl:]]' then
    raise exception 'Use 2 to 48 characters for the club name.';
  end if;
  insert into arcade.rooms (name) values (btrim(p_name)) returning * into room;
  insert into arcade.members values (player, room.id);
  return jsonb_build_object('code', room.code, 'name', room.name);
end;
$$;

create function public.club_join_room(p_token text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare player uuid := arcade.player_for(p_token); room arcade.rooms;
begin
  select * into room from arcade.rooms where code = upper(btrim(p_code));
  if room.id is null then raise exception 'That club invite is invalid.'; end if;
  insert into arcade.members values (player, room.id) on conflict do nothing;
  return jsonb_build_object('code', room.code, 'name', room.name);
end;
$$;

create function public.club_board(p_token text, p_game text, p_code text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  target uuid := arcade.room_for(player, p_code);
  game_id arcade.game := p_game::arcade.game;
  result jsonb;
begin
  with best as (
    select r.player_id, max(r.score) as score from arcade.runs r
    where r.game = game_id and r.room_id is not distinct from target and r.score is not null
    group by r.player_id
  ), leaders as (
    select p.id, p.handle, b.score, rank() over (order by b.score desc) as position
    from best b join arcade.players p on p.id = b.player_id
    order by b.score desc, p.id limit 50
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'rank', position, 'handle', handle, 'score', score, 'isMe', id = player
  ) order by position, id), '[]'::jsonb) into result from leaders;
  return result;
end;
$$;

create function public.club_begin_run(p_token text, p_game text, p_code text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  target uuid := arcade.room_for(player, p_code);
  new_run arcade.runs;
begin
  perform id from arcade.players where id = player for update;
  if exists (select from arcade.runs where player_id = player and started_at > clock_timestamp() - interval '750 milliseconds') then
    raise exception 'Give it a moment before starting another run.';
  end if;
  insert into arcade.runs (player_id, room_id, game) values (player, target, p_game::arcade.game)
    returning * into new_run;
  return jsonb_build_object('id', new_run.id, 'game', new_run.game, 'code', upper(btrim(p_code)), 'startedAt', new_run.started_at);
end;
$$;

create function public.club_finish_run(p_token text, p_run uuid, p_score integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  snapshot arcade.runs;
  previous_best integer;
  elapsed numeric;
  max_rate integer;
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
  max_rate := case snapshot.game when 'drive' then 70 when 'orbit' then 800 when 'stack' then 375 end;
  if elapsed > 1800 then raise exception 'This run has expired. Start a new game to rank again.'; end if;
  if p_score > ceil(max_rate * (elapsed + 1)) then raise exception 'This score exceeds the possible pace for this game.'; end if;
  improved := previous_best is null or p_score > previous_best;
  update arcade.runs set score = p_score, finished_at = clock_timestamp(), was_improved = improved where id = snapshot.id;
  return jsonb_build_object('score', p_score, 'best', greatest(previous_best, p_score), 'improved', improved);
end;
$$;

revoke all on all functions in schema arcade from public, anon, authenticated;
revoke all on all tables in schema arcade from public, anon, authenticated;
revoke all on function public.club_profile(text), public.club_set_handle(text,text),
  public.club_create_room(text,text), public.club_join_room(text,text), public.club_board(text,text,text),
  public.club_begin_run(text,text,text), public.club_finish_run(text,uuid,integer) from public, anon, authenticated;
grant execute on function public.club_profile(text), public.club_set_handle(text,text),
  public.club_create_room(text,text), public.club_join_room(text,text), public.club_board(text,text,text),
  public.club_begin_run(text,text,text), public.club_finish_run(text,uuid,integer) to anon, authenticated;
notify pgrst, 'reload schema';
