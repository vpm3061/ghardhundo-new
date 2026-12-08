alter table orenzaa_private.partner_kyc add column aadhaar text check(aadhaar is null or aadhaar ~ '^[2-9][0-9]{11}$');
alter table orenzaa_private.partner_members alter column terms_version set default '2026-12-08-v2';
-- Existing acceptances remain unchanged; new registrations accept the displayed friendly terms.
do $$ declare definition text; begin
 select pg_get_functiondef('orenzaa_private.join_partner(text,text,text,text,text,boolean)'::regprocedure) into definition;
 if position('''CA / Finance / Banker'',''Business / Trader''' in definition)=0 then raise exception 'Unexpected registration choices'; end if;
 definition:=replace(definition,'''CA / Finance / Banker'',''Business / Trader''','''Homemaker / Community Connector'',''Social Club / Kitty Group Lead'',''CA / Finance / Banker'',''Business / Trader''');
 definition:=replace(definition,'I will share only verified Orenzaa listings, make no false RERA/pricing promises or unauthorized site-visit commitments, and acknowledge that payout is settled only after property sale closure and Orenzaa receives its platform share, subject to Admin-confirmed amounts, verified payout KYC and applicable TDS rules.','I agree to share verified Orenzaa listings honestly without false promises, and understand that my reward is paid once the property deal closes and Orenzaa receives its platform share (bank/PAN details required only at payout).');
 execute definition;
 select pg_get_functiondef('orenzaa_private.get_partner_portal()'::regprocedure) into definition;
 if position('''panMasked'',''******''||right(pan,4)' in definition)=0 then raise exception 'Unexpected KYC response'; end if;
 execute replace(definition,'''panMasked'',''******''||right(pan,4)','''panMasked'',''******''||right(pan,4),''aadhaarMasked'',case when aadhaar is not null then ''XXXX XXXX ''||right(aadhaar,4) end');
end $$;

create function orenzaa_private.save_partner_kyc(pan text default null,account_holder text default null,account_number text default null,ifsc text default null,upi text default null,aadhaar text default null) returns void
language plpgsql security definer set search_path='' as $$
declare saved orenzaa_private.partner_kyc; normalized_pan text; bank text; code text; holder text; upi_id text; identity_number text;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p join orenzaa_private.partner_members m on m.user_id=p.id where p.id=auth.uid() and p.is_partner) then raise exception 'Join the partner portal first'; end if;
 perform pg_advisory_xact_lock(hashtextextended('partner-kyc:'||auth.uid()::text,0));
 select * into saved from orenzaa_private.partner_kyc where user_id=auth.uid() for update;
 normalized_pan:=coalesce(upper(nullif(trim(pan),'')),saved.pan);
 bank:=coalesce(nullif(trim(account_number),''),saved.account_number);
 code:=coalesce(upper(nullif(trim(ifsc),'')),saved.ifsc);
 holder:=coalesce(nullif(trim(account_holder),''),saved.account_holder);
 upi_id:=coalesce(lower(nullif(trim(upi),'')),saved.upi);
 identity_number:=coalesce(nullif(regexp_replace(aadhaar,'\s','','g'),''),saved.aadhaar);
 if normalized_pan is null or normalized_pan!~'^[A-Z]{5}[0-9]{4}[A-Z]$' then raise exception 'Enter a valid PAN'; end if;
 if identity_number is not null and identity_number!~'^[2-9][0-9]{11}$' then raise exception 'Enter a 12-digit Aadhaar number'; end if;
 if bank is not null or code is not null or holder is not null then
  if bank is null or bank!~'^[0-9]{9,18}$' or code is null or code!~'^[A-Z]{4}0[A-Z0-9]{6}$' or holder is null or length(holder) not between 2 and 100 then raise exception 'Complete all bank account fields correctly'; end if;
 end if;
 if upi_id is not null and (length(upi_id)>100 or upi_id!~'^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$') then raise exception 'Enter a valid UPI ID'; end if;
 if bank is null and upi_id is null then raise exception 'Enter bank details or a UPI ID'; end if;
 if saved.user_id is not null and (normalized_pan,holder,bank,code,upi_id,identity_number) is not distinct from (saved.pan,saved.account_holder,saved.account_number,saved.ifsc,saved.upi,saved.aadhaar) then return; end if;
 insert into orenzaa_private.partner_kyc(user_id,pan,account_holder,account_number,ifsc,upi,aadhaar) values(auth.uid(),normalized_pan,holder,bank,code,upi_id,identity_number)
 on conflict(user_id) do update set pan=excluded.pan,account_holder=excluded.account_holder,account_number=excluded.account_number,ifsc=excluded.ifsc,upi=excluded.upi,aadhaar=excluded.aadhaar,status='submitted',submitted_at=now(),verified_by=null,verified_at=null,revision=orenzaa_private.partner_kyc.revision+1;
 insert into orenzaa_private.partner_admin_history(partner_user_id,action,actor) values(auth.uid(),'kyc_submitted',auth.uid());
end $$;
create function public.save_partner_kyc(pan text default null,account_holder text default null,account_number text default null,ifsc text default null,upi text default null,aadhaar text default null) returns void
language sql security invoker set search_path='' as $$ select orenzaa_private.save_partner_kyc(pan,account_holder,account_number,ifsc,upi,aadhaar) $$;
revoke all on function public.save_partner_kyc(text,text,text,text,text,text),orenzaa_private.save_partner_kyc(text,text,text,text,text,text) from public,anon;
grant execute on function public.save_partner_kyc(text,text,text,text,text,text),orenzaa_private.save_partner_kyc(text,text,text,text,text,text) to authenticated;
-- Older clients use the same validated update path without clearing saved identity information.
create or replace function orenzaa_private.submit_partner_kyc(pan text,account_holder text default null,account_number text default null,ifsc text default null,upi text default null) returns void
language plpgsql security definer set search_path='' as $$ begin perform orenzaa_private.save_partner_kyc(pan,account_holder,account_number,ifsc,upi,null); end $$;
