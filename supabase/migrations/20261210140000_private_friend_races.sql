create table arcade.races (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references arcade.rooms on delete cascade,
  host uuid not null references arcade.players,
  guest uuid references arcade.players check (guest <> host),
  host_run uuid unique references arcade.runs,
  guest_run uuid unique references arcade.runs,
  seed integer not null default floor(random() * 2147483647)::integer,
  starts_at timestamptz,
  expires_at timestamptz not null default clock_timestamp() + interval '5 minutes',
  host_claimed boolean not null default false,
  guest_claimed boolean not null default false,
  left_by uuid references arcade.players
);
alter table arcade.races enable row level security;
revoke all on arcade.races from public, anon, authenticated;

create function arcade.race_view(r arcade.races, viewer uuid, at_time timestamptz) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  host_name text;
  guest_name text;
  hs integer;
  gs integer;
  state text;
  winner text;
begin
  select p.handle, run.score into host_name, hs from arcade.players p
    left join arcade.runs run on run.id = r.host_run where p.id = r.host;
  select p.handle, run.score into guest_name, gs from arcade.players p
    left join arcade.runs run on run.id = r.guest_run where p.id = r.guest;
  if r.left_by is not null then
    if r.guest is null then state := 'cancelled';
    else state := 'forfeit'; winner := case when r.left_by = r.host then 'guest' else 'host' end;
    end if;
  elsif hs is not null and gs is not null then
    state := 'finished';
    winner := case when hs > gs then 'host' when gs > hs then 'guest' end;
  elsif at_time >= r.expires_at then
    if hs is null and gs is null then state := 'expired';
    else state := 'forfeit'; winner := case when hs is not null then 'host' else 'guest' end;
    end if;
  elsif r.guest is null then state := 'waiting';
  elsif at_time < r.starts_at then state := 'countdown';
  else state := 'racing';
  end if;
  return jsonb_build_object('id',r.id,'status',state,
    'me',case when viewer = r.host then 'host' when viewer = r.guest then 'guest' end,
    'host',jsonb_build_object('handle',host_name,'claimed',r.host_claimed,'score',hs),
    'guest',case when r.guest is not null then jsonb_build_object('handle',guest_name,'claimed',r.guest_claimed,'score',gs) end,
    'seed',r.seed,'startsAt',r.starts_at,'expiresAt',r.expires_at,'serverTime',at_time,
    'winner',winner,'tie',state = 'finished' and hs = gs);
end;
$$;
revoke all on function arcade.race_view(arcade.races,uuid,timestamptz) from public, anon, authenticated;

-- Normal finishRun remains authoritative. The guard additionally enforces the live race window.
create function arcade.guard_race_score() returns trigger
language plpgsql set search_path = '' as $$
declare r arcade.races;
begin
  select * into r from arcade.races where host_run = new.id or guest_run = new.id for update;
  if r.id is null then return new; end if;
  if r.left_by is not null or clock_timestamp() < r.starts_at or clock_timestamp() >= r.expires_at then
    raise exception 'This race is closed for scoring.';
  end if;
  if not (case when r.host_run = new.id then r.host_claimed else r.guest_claimed end) then
    raise exception 'Claim your race start before submitting a score.';
  end if;
  return new;
end;
$$;
revoke all on function arcade.guard_race_score() from public, anon, authenticated;
create trigger arcade_race_score before update of score on arcade.runs
  for each row when (old.score is null and new.score is not null) execute function arcade.guard_race_score();

create function public.club_race(p_token text, p_code text, p_action text, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  room uuid;
  r arcade.races;
  view jsonb;
  ts timestamptz;
  start_time timestamptz;
  host_id uuid;
  guest_id uuid;
  is_host boolean;
begin
  if p_code is null then raise exception 'Join a private club to race.'; end if;
  room := arcade.room_for(player,p_code);
  if p_action = 'create' then
    insert into arcade.races(room_id,host) values(room,player) returning * into r;
    return arcade.race_view(r,player,clock_timestamp());
  end if;
  if p_action = 'read' then
    select * into r from arcade.races where id = p_id and room_id = room;
  else
    select * into r from arcade.races where id = p_id and room_id = room for update;
  end if;
  if r.id is null then raise exception 'This club race is unavailable.'; end if;
  ts := clock_timestamp();
  view := arcade.race_view(r,player,ts);
  if p_action = 'read' then return view; end if;
  is_host := player = r.host;

  if p_action = 'join' then
    if is_host then raise exception 'Invite another club member to race you.'; end if;
    if r.guest = player then return view; end if;
    if view->>'status' <> 'waiting' then raise exception 'This race is no longer accepting players.'; end if;
    start_time := ts + interval '5 seconds';
    insert into arcade.runs(player_id,room_id,game,started_at)
      values(r.host,room,'drive',start_time) returning id into host_id;
    insert into arcade.runs(player_id,room_id,game,started_at)
      values(player,room,'drive',start_time) returning id into guest_id;
    update arcade.races set guest=player, starts_at=start_time, expires_at=start_time+interval '90 seconds',
      host_run=host_id,guest_run=guest_id where id=r.id returning * into r;
    return arcade.race_view(r,player,clock_timestamp());
  end if;

  if not is_host and player is distinct from r.guest then raise exception 'Only race participants can do that.'; end if;
  if p_action = 'leave' then
    if view->>'status' in ('waiting','countdown','racing') and
      ((view -> (case when is_host then 'host' else 'guest' end)) ->> 'score') is null then
      update arcade.races set left_by=player where id=r.id returning * into r;
    end if;
    return arcade.race_view(r,player,clock_timestamp());
  end if;
  if p_action <> 'claim' or p_action is null then raise exception 'Unknown race action.'; end if;
  if view->>'status' not in ('countdown','racing') or ts > r.starts_at + interval '10 seconds' then
    raise exception 'The race start window has closed.';
  end if;
  if (case when is_host then r.host_claimed else r.guest_claimed end) then
    raise exception 'Your race start was already claimed.';
  end if;
  if is_host then update arcade.races set host_claimed=true where id=r.id;
  else update arcade.races set guest_claimed=true where id=r.id;
  end if;
  return jsonb_build_object('run',jsonb_build_object('id',case when is_host then r.host_run else r.guest_run end,
    'game','drive','code',upper(btrim(p_code)),'startedAt',r.starts_at),'seed',r.seed,
    'startsAt',r.starts_at,'serverTime',ts);
end;
$$;
revoke all on function public.club_race(text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.club_race(text,text,text,uuid) to anon, authenticated;
notify pgrst, 'reload schema';
