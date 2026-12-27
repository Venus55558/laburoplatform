-- LABURO | Ajuste de permisos para perfiles ya creados
-- Ejecutar en Supabase > SQL Editor después de haber aplicado schema.sql.

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

grant insert on public.profiles to authenticated;
grant update (display_name, account_type, bio, avatar_url, province, locality)
  on public.profiles to authenticated;
