grant insert, update, delete on public.user_roles to authenticated;
create policy "admin define papeis ins" on public.user_roles for insert to authenticated
  with check (public.is_admin(auth.uid()));
create policy "admin define papeis del" on public.user_roles for delete to authenticated
  using (public.is_admin(auth.uid()));
create policy "admin define papeis upd" on public.user_roles for update to authenticated
  using (public.is_admin(auth.uid()));
