create or replace function public.club_profile(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare player uuid;
begin
  player := arcade.player_for(p_token);
  return arcade.profile(player);
end;
$$;
