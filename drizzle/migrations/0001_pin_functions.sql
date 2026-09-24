-- PIN seguro (hash bcrypt via pgcrypto), usado apenas pelo servidor
create or replace function public.set_pin(_user_id uuid, _pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if _pin !~ '^[0-9]{4}$' and _pin !~ '^[0-9]{6}$' then
    raise exception 'PIN deve ter 4 ou 6 dígitos';
  end if;
  update public.profiles
     set pin_hash = extensions.crypt(_pin, extensions.gen_salt('bf', 10)),
         pin_length = length(_pin),
         pin_failed_attempts = 0,
         pin_locked_until = null
   where id = _user_id;
end;
$$;

create or replace function public.verify_pin(_user_id uuid, _pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  p record;
begin
  select * into p from public.profiles where id = _user_id;
  if p is null or not p.ativo then
    return jsonb_build_object('ok', false, 'motivo', 'INATIVO');
  end if;
  if p.pin_hash is null then
    return jsonb_build_object('ok', false, 'motivo', 'SEM_PIN');
  end if;
  if p.pin_locked_until is not null and p.pin_locked_until > now() then
    return jsonb_build_object('ok', false, 'motivo', 'BLOQUEADO', 'ate', p.pin_locked_until);
  end if;
  if p.pin_hash = extensions.crypt(_pin, p.pin_hash) then
    update public.profiles set pin_failed_attempts = 0, pin_locked_until = null where id = _user_id;
    return jsonb_build_object('ok', true, 'email', p.email);
  end if;
  update public.profiles
     set pin_failed_attempts = p.pin_failed_attempts + 1,
         pin_locked_until = case when p.pin_failed_attempts + 1 >= 5 then now() + interval '5 minutes' else null end
   where id = p.id;
  return jsonb_build_object('ok', false, 'motivo', 'PIN_INVALIDO', 'tentativas', p.pin_failed_attempts + 1);
end;
$$;

revoke all on function public.set_pin(uuid, text) from public, anon, authenticated;
revoke all on function public.verify_pin(uuid, text) from public, anon, authenticated;
grant execute on function public.set_pin(uuid, text) to service_role;
grant execute on function public.verify_pin(uuid, text) to service_role;
