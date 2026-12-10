alter type arcade.game add value 'pinball';
alter type arcade.game add value 'slalom';
alter type arcade.game add value 'gates';

alter table public.arcade_board_revisions drop constraint arcade_board_revisions_game_check;
alter table public.arcade_board_revisions add constraint arcade_board_revisions_game_check
  check (game in ('drive', 'orbit', 'stack', 'pinball', 'slalom', 'gates'));
insert into public.arcade_board_revisions (game) values ('pinball'), ('slalom'), ('gates');
