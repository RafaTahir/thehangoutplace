create table public.arcade_board_revisions (
  game text primary key check (game in ('drive', 'orbit', 'stack')),
  revision bigint not null default 0
);
alter table public.arcade_board_revisions enable row level security;
revoke all on public.arcade_board_revisions from public, anon, authenticated;
grant select on public.arcade_board_revisions to anon, authenticated;
create policy "Arcade visitors can read revision numbers"
  on public.arcade_board_revisions for select to anon, authenticated using (true);
insert into public.arcade_board_revisions (game) values ('drive'), ('orbit'), ('stack');

-- All rooms share the same three counters. No player or club data enters the publication.
create function arcade.bump_score_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.arcade_board_revisions set revision = revision + 1 where game = new.game::text;
  return null;
end;
$$;
create trigger arcade_score_improved after update of score on arcade.runs
  for each row when (new.was_improved and old.score is distinct from new.score)
  execute function arcade.bump_score_revision();

create function arcade.bump_handle_revisions() returns trigger
language plpgsql set search_path = '' as $$
declare affected_game text;
begin
  for affected_game in select distinct r.game::text from arcade.runs r
    where r.player_id = new.id and r.score is not null order by 1
  loop
    update public.arcade_board_revisions set revision = revision + 1 where game = affected_game;
  end loop;
  return null;
end;
$$;
create trigger arcade_handle_changed after update of handle on arcade.players
  for each row when (old.handle is distinct from new.handle)
  execute function arcade.bump_handle_revisions();
revoke all on function arcade.bump_score_revision(), arcade.bump_handle_revisions() from public, anon, authenticated;
alter publication supabase_realtime add table public.arcade_board_revisions;
