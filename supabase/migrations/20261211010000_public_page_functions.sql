-- Funções usadas pela página pública do pet (/p/[codigo]), chamadas com a chave pública.
-- Cada uma valida os dados e limita o volume por tag para evitar abuso.

-- A página pública pode ler os dados seguros do pet
grant execute on function public.get_public_pet(text) to anon, authenticated;

-- Registra um escaneamento (no máximo 30 por tag por hora)
create or replace function public.register_scan(
  _code text, _user_agent text default null, _ip_hash text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  t public.tags%rowtype;
  scan_id uuid;
begin
  select * into t from public.tags where code = upper(trim(_code));
  if not found then
    return null;
  end if;
  if (select count(*) from public.scans s
       where s.tag_id = t.id and s.scanned_at > now() - interval '1 hour') >= 30 then
    return null;
  end if;
  insert into public.scans (tag_id, pet_id, user_agent, ip_hash)
  values (t.id, t.pet_id, left(_user_agent, 300), left(_ip_hash, 64))
  returning id into scan_id;
  return scan_id;
end $$;

-- Mensagem de quem encontrou o pet (no máximo 10 por tag por hora)
create or replace function public.send_finder_message(
  _code text, _finder_name text, _finder_phone text, _message text default null,
  _lat double precision default null, _lng double precision default null, _scan_id uuid default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  t public.tags%rowtype;
  msg_id uuid;
  clean_phone text := regexp_replace(coalesce(_finder_phone, ''), '\D', '', 'g');
begin
  select * into t from public.tags where code = upper(trim(_code));
  if not found or t.status <> 'ativada' then
    raise exception 'Tag não encontrada ou ainda não ativada';
  end if;
  if char_length(trim(coalesce(_finder_name, ''))) < 2 then
    raise exception 'Informe seu nome';
  end if;
  if char_length(clean_phone) < 10 or char_length(clean_phone) > 13 then
    raise exception 'Informe um telefone com DDD';
  end if;
  if _lat is not null and (_lat < -90 or _lat > 90) then _lat := null; end if;
  if _lng is not null and (_lng < -180 or _lng > 180) then _lng := null; end if;
  if (select count(*) from public.finder_messages m
       where m.tag_id = t.id and m.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas mensagens para esta tag. Tente de novo mais tarde.';
  end if;
  insert into public.finder_messages (scan_id, tag_id, pet_id, finder_name, finder_phone, message, lat, lng)
  values (_scan_id, t.id, t.pet_id, left(trim(_finder_name), 80), clean_phone, left(_message, 500), _lat, _lng)
  returning id into msg_id;
  if _lat is not null and _lng is not null and _scan_id is not null then
    update public.scans set lat = _lat, lng = _lng where id = _scan_id and tag_id = t.id;
  end if;
  return msg_id;
end $$;

-- WhatsApp do tutor, só para montar o botão "Chamar no WhatsApp" de uma tag ativada.
-- O número não é exibido na página; ele só aparece quando quem achou toca no botão.
create or replace function public.get_contact_whatsapp(_code text)
returns text language sql stable security definer set search_path = ''
as $$
  select regexp_replace(coalesce(pr.whatsapp, ''), '\D', '', 'g')
    from public.tags t
    join public.profiles pr on pr.id = t.owner_id
   where t.code = upper(trim(_code)) and t.status = 'ativada'
     and pr.whatsapp is not null and pr.whatsapp <> '';
$$;

revoke execute on function public.register_scan(text, text, text) from public;
grant execute on function public.register_scan(text, text, text) to anon, authenticated;
revoke execute on function public.send_finder_message(text, text, text, text, double precision, double precision, uuid) from public;
grant execute on function public.send_finder_message(text, text, text, text, double precision, double precision, uuid) to anon, authenticated;
revoke execute on function public.get_contact_whatsapp(text) from public;
grant execute on function public.get_contact_whatsapp(text) to anon, authenticated;

-- Bucket de fotos dos pets: leitura pública, envio só pelo dono na própria pasta
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pet-photos', 'pet-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "fotos: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: dono atualiza" on storage.objects for update to authenticated
  using (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
