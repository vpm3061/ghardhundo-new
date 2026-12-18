alter table public.profiles add column signup_role text check (signup_role in ('partner','expert','owner','builder','customer')), add column business_name text, add column operating_locations text;
create function orenzaa_private.finish_signup(form jsonb) returns text language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 p public.profiles;
 kind text:=form->>'kind';
 person text:=trim(form->>'name');
 mobile text:=form->>'mobile';
 business text:=nullif(trim(form->>'business'),'');
 locations text:=nullif(trim(form->>'locations'),'');
 registration text:=nullif(trim(form->>'registration'),'');
 profession text:=form->>'profession';
 place text:=nullif(trim(form->>'city'),'');
begin
 select * into p from public.profiles where id=u for update;
 if not found or p.role='admin' or exists(select from orenzaa_private.market m where m.kind='block' and uid=u) then raise exception 'Account unavailable';end if;
 if coalesce(kind,'') not in ('partner','expert','builder','owner','customer') or length(coalesce(person,'')) not between 2 and 90 or coalesce(mobile,'') !~ '^[6-9][0-9]{9}$' then raise exception 'Check your name, WhatsApp number and role.';end if;
 if kind='partner' then
 if coalesce(profession,'') not in ('Retired Officer','Banker','CA','Loan Agent','Homemaker','Other') or place is null or coalesce(form->>'terms','')<>'on' then raise exception 'Choose your profession, city and accept the partner terms.';end if;
 insert into orenzaa_private.partner_members(user_id,full_name,phone,whatsapp_number,city,background,terms_text,terms_version)
 values(u,person,'+91'||mobile,'+91'||mobile,place,profession,'I agree to share verified Orenzaa listings honestly without false promises, and understand that my reward is paid once the property deal closes and Orenzaa receives its platform share (bank/PAN details required only at payout).','2026-12-18') on conflict(user_id) do nothing;
 elsif kind='expert' and (business is null or locations is null) then raise exception 'Enter agency and operating locations.';
 elsif kind='builder' and (business is null or registration is null) then raise exception 'Enter company name and RERA ID.';
 end if;
 update public.profiles set signup_role=kind,profile_complete=true,full_name=person,phone='+91'||mobile,whatsapp_number='+91'||mobile,
 role=case when kind in ('expert','builder') then kind else role end,
 expert_registered=coalesce(expert_registered,false) or kind='expert',is_partner=coalesce(is_partner,false) or kind='partner',
 city=case when kind='partner' then place when kind='expert' then trim(split_part(locations,',',1)) else city end,
 business_name=case when kind in ('expert','builder') then business else business_name end,
 operating_locations=case when kind='expert' then locations else operating_locations end,
 rera_number=case when kind in ('expert','builder') then registration else rera_number end where id=u;
 return case kind when 'partner' then '/partner' when 'expert' then '/expert' when 'customer' then '/profile' else '/owner' end;
end $$;
create function public.finish_signup(form jsonb) returns text language sql security invoker set search_path='' as $$ select orenzaa_private.finish_signup(form) $$;
revoke all on function public.finish_signup(jsonb),orenzaa_private.finish_signup(jsonb) from public,anon;
grant execute on function public.finish_signup(jsonb),orenzaa_private.finish_signup(jsonb) to authenticated;
