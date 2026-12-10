create table arcade.floor_presence (
  player_id uuid primary key references arcade.players on delete cascade,
  room_id uuid not null references arcade.rooms on delete cascade,
  x real not null check (x between -5.9 and 5.9),
  z real not null check (z between -0.11 and 6.96),
  facing real not null check (facing between -3.142 and 3.142),
  seen_at timestamptz not null default clock_timestamp()
);
create index floor_presence_recent on arcade.floor_presence (room_id, seen_at desc);
alter table arcade.floor_presence enable row level security;
revoke all on arcade.floor_presence from public, anon, authenticated;

create function public.club_presence(p_token text, p_code text, p_x real, p_z real, p_facing real)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := arcade.player_for(p_token);
  target uuid;
  snapshot jsonb;
begin
  if p_code is null then raise exception 'Private club membership is required.'; end if;
  target := arcade.room_for(player, p_code);
  if p_x is null or p_z is null or p_facing is null
     or p_x not between -5.9 and 5.9 or p_z not between -0.11 and 6.96
     or p_facing not between -3.142 and 3.142 then
    raise exception 'The avatar position is outside the arcade.';
  end if;
  insert into arcade.floor_presence (player_id, room_id, x, z, facing)
  values (player, target, p_x, p_z, p_facing)
  on conflict (player_id) do update set room_id = excluded.room_id, x = excluded.x,
    z = excluded.z, facing = excluded.facing, seen_at = clock_timestamp();
  with nearby as materialized (
    select p.player_id as id, names.handle, p.x, p.z, p.facing from arcade.floor_presence p
    join arcade.players names on names.id = p.player_id
    join arcade.members m on m.player_id = p.player_id and m.room_id = p.room_id
    where p.room_id = target and p.seen_at > clock_timestamp() - interval '12 seconds'
      and p.player_id <> player
  ), visible as (
    select n.* from nearby n
    order by (n.x - p_x)^2 + (n.z - p_z)^2, n.id limit 16
  )
  select jsonb_build_object('online', 1 + (select count(*) from nearby),
    'peers', coalesce((select jsonb_agg(to_jsonb(v)) from visible v), '[]'::jsonb)) into snapshot;
  return snapshot;
end;
$$;
revoke all on function public.club_presence(text,text,real,real,real) from public, anon, authenticated;
grant execute on function public.club_presence(text,text,real,real,real) to anon, authenticated;
notify pgrst, 'reload schema';
