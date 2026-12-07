-- Every mutation, including partner approvals and notification rows, is rolled back.
begin;
do $$ declare ids uuid[]; c1 text; c2 text; begin
  select array_agg(id) into ids from (select id from public.profiles where email is distinct from 'tellitorg1@gmail.com' order by id limit 4) p;
  if array_length(ids,1)<4 then raise exception 'Four test-capable profiles required'; end if;
  update public.profiles set is_partner=true where id in (ids[1],ids[2]);
  select partner_id into c1 from public.profiles where id=ids[1];
  select partner_id into c2 from public.profiles where id=ids[2];
  perform set_config('qa.partner1',c1,true); perform set_config('qa.partner2',c2,true);
  perform set_config('qa.buyer',ids[3]::text,true); perform set_config('qa.other',ids[4]::text,true);
end $$;
set local role anon;
do $$ declare first_ref jsonb; second_ref jsonb; begin
  first_ref:=public.capture_partner_referral(current_setting('qa.partner1'),null);
  if first_ref is null or (first_ref->>'expiresAt')::timestamptz<>now()+interval '90 days' then raise exception '90-day token missing'; end if;
  second_ref:=public.capture_partner_referral(current_setting('qa.partner2'),(first_ref->>'token')::uuid);
  if second_ref<>first_ref then raise exception 'First referral lock replaced'; end if;
  if public.capture_partner_referral('ORZ-FAKE-0000',null) is not null then raise exception 'Forged partner accepted'; end if;
  perform set_config('qa.token',first_ref->>'token',true);
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.buyer'),true);
set local role authenticated;
do $$ declare lead public.leads; pass public.vip_passes; prop uuid; data jsonb; begin
  select id into prop from public.properties where is_active=true limit 1;
  insert into public.leads(name,phone,request_id,user_id,property_id,purpose,timeline,loan_status,urgency_timeline,preferred_visit_date,disclaimer_accepted_at,attribution_token,partner_id)
  values ('Rollback Buyer','+919876543210',gen_random_uuid(),auth.uid(),prop,'Self-Use / Family','Right Now / Immediate','Self-Funded (No Loan)','Tomorrow Evening',(now() at time zone 'Asia/Kolkata')::date+1,now(),current_setting('qa.token')::uuid,current_setting('qa.partner2')) returning * into lead;
  if lead.partner_id<>current_setting('qa.partner1') then raise exception 'Lead attribution mismatch'; end if;
  select * into pass from public.vip_passes where lead_id=lead.id;
  if pass.partner_id<>lead.partner_id or pass.pass_id !~ '^VIP-[A-F0-9]{12}$' or pass.property_name is null or pass.property_location is null or pass.verification_code is null then raise exception 'Pass identity/snapshot/attribution missing'; end if;
  data:=public.verify_visit_pass(pass.verification_code);
  if data is null or (select count(*) from jsonb_object_keys(data))<>3 or data ? 'buyer_name' or data ? 'partner_id' then raise exception 'Public verification exposes private data'; end if;
  perform set_config('qa.pass',pass.pass_id,true);
  perform set_config('qa.verify',pass.verification_code::text,true);
  data:=public.capture_partner_referral(current_setting('qa.partner2'),null);
  if data->>'partnerId'<>current_setting('qa.partner1') then raise exception 'Account attribution lock replaced'; end if;
  begin
    update public.profiles set is_partner=true where id=auth.uid();
    raise exception 'Self approval accepted';
  exception when others then if sqlerrm not like 'Partner approval requires admin%' then raise; end if; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.other'),true);
set local role authenticated;
do $$ begin
  if exists(select 1 from public.vip_passes where pass_id=current_setting('qa.pass')) then raise exception 'Other buyer can read full pass'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
  if public.verify_visit_pass(current_setting('qa.verify')::uuid) is null then raise exception 'Anonymous verification unavailable'; end if;
  if public.verify_visit_pass(gen_random_uuid()) is not null then raise exception 'Invalid verification accepted'; end if;
end $$;
reset role;
update orenzaa_private.referral_tokens set expires_at=now()-interval '1 second' where token=current_setting('qa.token')::uuid;
set local role anon;
do $$ declare data jsonb; begin
  data:=public.capture_partner_referral(current_setting('qa.partner2'),current_setting('qa.token')::uuid);
  if data->>'partnerId'<>current_setting('qa.partner2') then raise exception 'Expired attribution did not release'; end if;
end $$;
rollback;
