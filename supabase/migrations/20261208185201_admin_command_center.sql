create sequence orenzaa_private.deal_number_seq start 1001;
create table orenzaa_private.deal_records (
 id uuid primary key default gen_random_uuid(),code text not null unique default ('DEAL-'||nextval('orenzaa_private.deal_number_seq')::text),
 lead_id uuid not null unique references public.leads(id),deal_value numeric(14,2) check(deal_value>=0),
 expert_commission numeric(14,2) check(expert_commission>=0),expert_status text not null default 'pending' check(expert_status in ('pending','under_settlement','paid')),
 platform_share numeric(14,2) check(platform_share>=0),received boolean not null default false,receipt_reference text,received_date date,
 partner_reward numeric(14,2) check(partner_reward>=0),partner_paid boolean not null default false,payout_reference text,payout_date date,
 revision integer not null default 1,updated_at timestamptz not null default now(),updated_by uuid references public.profiles(id),
 check(not received or (platform_share is not null and nullif(trim(receipt_reference),'') is not null and received_date is not null)),
 check(not partner_paid or (received and partner_reward is not null and nullif(trim(payout_reference),'') is not null and payout_date is not null)),
 check(expert_status='pending' or expert_commission is not null)
);
alter table orenzaa_private.deal_records enable row level security;
create table orenzaa_private.command_history (
 id bigint generated always as identity primary key,lead_id uuid references public.leads(id),property_id uuid references public.properties(id),
 actor uuid references public.profiles(id),action text not null,details jsonb not null default '{}',created_at timestamptz not null default now()
);
alter table orenzaa_private.command_history enable row level security;
revoke all on orenzaa_private.deal_records,orenzaa_private.command_history from anon,authenticated;

create function orenzaa_private.sync_command_lead() returns trigger language plpgsql security definer set search_path='' as $$
declare expert uuid; acceptance orenzaa_private.expert_acceptances;
begin
 select coalesce(new.sold_to_dealer,p.listed_by,p.created_by) into expert from public.properties p where p.id=new.property_id;
 expert:=coalesce(new.sold_to_dealer,expert);
 if tg_op='UPDATE' then
  if old.status in ('Closed','Deal Done') and new.status not in ('Closed','Deal Done') then raise exception 'Closed deals cannot be reopened through lead status'; end if;
  if new.sold_to_dealer is distinct from old.sold_to_dealer then
   if old.status in ('Closed','Deal Done') and old.sold_to_dealer is not null then raise exception 'Closed deal assignment is locked'; end if;
   select * into acceptance from orenzaa_private.expert_acceptances where lead_id=new.id;
   if acceptance.lead_id is not null and acceptance.expert_id is distinct from expert then
    insert into orenzaa_private.command_history(lead_id,actor,action,details) values(new.id,auth.uid(),'acceptance_archived',to_jsonb(acceptance));
    delete from orenzaa_private.expert_acceptances where lead_id=new.id;
   end if;
  end if;
 end if;
 update public.vip_passes set dealer_id=expert where lead_id=new.id;
 update orenzaa_private.expert_acceptances set stage=case new.status when 'Visit Fixed' then 'scheduled' when 'Visited' then 'visited' when 'Deal Done' then 'closed' when 'Closed' then 'closed' else 'accepted' end where lead_id=new.id and expert_id=expert;
 if new.status in ('Closed','Deal Done') then
  insert into orenzaa_private.deal_records(lead_id) values(new.id) on conflict(lead_id) do nothing;
  if expert is not null then insert into public.expert_deals(lead_id,expert_id) values(new.id,expert) on conflict(lead_id) do nothing; end if;
 end if;
 if tg_op='INSERT' or new.status is distinct from old.status or new.sold_to_dealer is distinct from old.sold_to_dealer then
  insert into orenzaa_private.command_history(lead_id,actor,action,details) values(new.id,auth.uid(),'lead_updated',jsonb_build_object('status',new.status,'expert',expert));
 end if;
 return new;
end $$;
create trigger zz_command_lead after insert or update of status,sold_to_dealer on public.leads for each row execute function orenzaa_private.sync_command_lead();
insert into orenzaa_private.deal_records(lead_id) select id from public.leads where status in ('Closed','Deal Done') on conflict do nothing;

-- Explicit lead assignment takes priority over property ownership.
do $$ declare definition text; begin
 select pg_get_functiondef('orenzaa_private.get_expert_workspace()'::regprocedure) into definition;
 definition:=replace(definition,'coalesce(p.listed_by,p.created_by)=auth.uid()','coalesce(l.sold_to_dealer,p.listed_by,p.created_by)=auth.uid()');
 definition:=replace(definition,'''stage'',a.stage','''stage'',case when l.status in (''Not Interested'',''Lost'') then ''closed'' else a.stage end');
 execute definition;
 select pg_get_functiondef('orenzaa_private.expert_lead_action(uuid,text,text,text,date,boolean)'::regprocedure) into definition;
 definition:=replace(definition,'coalesce(p.listed_by,p.created_by)=auth.uid()','coalesce(l.sold_to_dealer,p.listed_by,p.created_by)=auth.uid()');
 definition:=replace(definition,'select * into a from orenzaa_private.expert_acceptances','if l.status in (''Closed'',''Deal Done'',''Not Interested'',''Lost'') then raise exception ''Lead is closed''; end if; select * into a from orenzaa_private.expert_acceptances');
 execute definition;
end $$;
create function orenzaa_private.admin_lead_update(target uuid,new_status text,expert uuid,assign_expert boolean default true) returns void language plpgsql security definer set search_path='' as $$
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 if new_status is null or new_status not in ('New','Visit Fixed','Visited','Deal Done','Not Interested') then raise exception 'Choose a valid status'; end if;
 if assign_expert and expert is not null and not exists(select 1 from public.profiles where id=expert and (expert_registered or role in ('expert','dealer'))) then raise exception 'Choose a Property Expert'; end if;
 if assign_expert and exists(select 1 from public.leads where id=target and status in ('Closed','Deal Done') and sold_to_dealer is distinct from expert) then raise exception 'Closed deal assignment is locked'; end if;
 update public.leads set status=new_status,sold_to_dealer=case when assign_expert then expert else sold_to_dealer end where id=target;
 if not found then raise exception 'Lead not found'; end if;
end $$;
create function orenzaa_private.admin_property_expert(target uuid,expert uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 if expert is null or not exists(select 1 from public.profiles where id=expert and (expert_registered or role in ('expert','dealer'))) then raise exception 'Choose a Property Expert'; end if;
 update public.leads l set sold_to_dealer=coalesce(l.sold_to_dealer,p.listed_by,p.created_by) from public.properties p where l.property_id=target and p.id=target and l.status in ('Closed','Deal Done') and l.sold_to_dealer is null;
 update public.leads set sold_to_dealer=expert where property_id=target and status not in ('Closed','Deal Done');
 update public.properties set listed_by=expert where id=target;
 if not found then raise exception 'Property not found'; end if;
 insert into orenzaa_private.command_history(property_id,actor,action,details) values(target,auth.uid(),'property_expert_assigned',jsonb_build_object('expert',expert));
end $$;
create function orenzaa_private.save_command_deal(target uuid,expected_revision integer,ledger jsonb) returns void language plpgsql security definer set search_path='' as $$
declare d orenzaa_private.deal_records; l public.leads; expert uuid; partner uuid; kyc_status text;
 value_amount numeric:=(ledger->>'deal_value')::numeric; commission numeric:=(ledger->>'expert_commission')::numeric; share numeric:=(ledger->>'platform_share')::numeric; reward numeric:=(ledger->>'partner_reward')::numeric;
 commission_status text:=coalesce(ledger->>'expert_status','pending'); bank_received boolean:=coalesce((ledger->>'received')::boolean,false); paid boolean:=coalesce((ledger->>'partner_paid')::boolean,false);
 receipt text:=nullif(trim(ledger->>'receipt_reference'),''); utr text:=nullif(trim(ledger->>'payout_reference'),''); received_on date:=(ledger->>'received_date')::date; paid_on date:=(ledger->>'payout_date')::date;
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 select * into d from orenzaa_private.deal_records where id=target for update;
 if not found then raise exception 'Deal not found'; end if;
 if d.revision is distinct from expected_revision then raise exception 'Deal changed. Refresh before saving'; end if;
 select * into l from public.leads where id=d.lead_id for update;
 if l.status not in ('Closed','Deal Done') then raise exception 'Close the sale before settlement'; end if;
 if exists(select 1 from unnest(array[value_amount,commission,share,reward]) n where n<0 or n>=1000000000000 or n<>round(n,2)) then raise exception 'Enter exact non-negative amounts with at most two decimal places'; end if;
 if commission_status not in ('pending','under_settlement','paid') or (commission_status<>'pending' and commission is null) then raise exception 'Confirm expert commission first'; end if;
 select coalesce(l.sold_to_dealer,p.listed_by,p.created_by) into expert from public.properties p where p.id=l.property_id;
 expert:=coalesce(l.sold_to_dealer,expert);
 select id into partner from public.profiles where partner_id=l.partner_id;
 if expert is null and commission is not null then raise exception 'Assign an expert before recording commission'; end if;
 if partner is null and (reward is not null or paid) then raise exception 'No attributed Partner for this deal'; end if;
 if bank_received and (share is null or receipt is null or received_on is null) then raise exception 'Confirmed platform share, bank reference and date required'; end if;
 if received_on>(now() at time zone 'Asia/Kolkata')::date or paid_on>(now() at time zone 'Asia/Kolkata')::date or length(receipt)>150 or length(utr)>150 then raise exception 'Use a valid payment reference and date, not a future date'; end if;
 if d.received and (not bank_received or (share,receipt,received_on) is distinct from (d.platform_share,d.receipt_reference,d.received_date)) then raise exception 'Recorded bank receipt is locked'; end if;
 if d.partner_paid and (not paid or (reward,utr,paid_on) is distinct from (d.partner_reward,d.payout_reference,d.payout_date)) then raise exception 'Paid Partner reward is locked'; end if;
 if d.expert_status='paid' and (commission_status<>'paid' or commission is distinct from d.expert_commission) then raise exception 'Paid expert commission is locked'; end if;
 if paid and not d.partner_paid then
  select status into kyc_status from orenzaa_private.partner_kyc where user_id=partner for update;
  if kyc_status is distinct from 'verified' or not bank_received or reward is null or utr is null or paid_on is null then raise exception 'Verified KYC, received platform share, reward amount, UTR and date required before Paid'; end if;
  if paid_on<received_on then raise exception 'Partner payout cannot precede platform share receipt'; end if;
 end if;
 update orenzaa_private.deal_records set deal_value=value_amount,expert_commission=commission,expert_status=commission_status,platform_share=share,received=bank_received,receipt_reference=case when bank_received then receipt end,received_date=case when bank_received then received_on end,partner_reward=reward,partner_paid=paid,payout_reference=case when paid then utr end,payout_date=case when paid then paid_on end,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=target;
 if expert is not null then
  insert into public.expert_deals(lead_id,expert_id) values(l.id,expert) on conflict(lead_id) do nothing;
  update public.expert_deals set expert_id=expert,commission_amount=commission,status=commission_status,confirmed_by=case when commission is not null then auth.uid() end,confirmed_at=case when commission is not null then now() end,updated_at=now() where lead_id=l.id;
 end if;
 if partner is not null then
  insert into orenzaa_private.partner_payouts(lead_id,partner_user_id) values(l.id,partner) on conflict(lead_id) do nothing;
  update orenzaa_private.partner_payouts set amount=reward,status=case when paid then 'paid' else 'pending' end,platform_share_received=bank_received,receipt_reference=case when bank_received then receipt end,payout_reference=case when paid then utr end,paid_at=case when paid then (paid_on+time '12:00') at time zone 'Asia/Kolkata' end,confirmed_by=case when reward is not null then auth.uid() end,confirmed_at=case when reward is not null then now() end,updated_at=now() where lead_id=l.id;
 end if;
 insert into orenzaa_private.command_history(lead_id,actor,action,details) values(l.id,auth.uid(),'settlement_saved',jsonb_build_object('before',to_jsonb(d),'after',ledger));
end $$;
create or replace function orenzaa_private.confirm_expert_deal(deal_id uuid,amount numeric,settlement_status text) returns void language plpgsql security definer set search_path='' as $$ begin if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if; raise exception 'Use Deals & Settlements to update the Single Deal Record'; end $$;
create or replace function orenzaa_private.confirm_partner_payout(target_lead uuid,confirmed_amount numeric,mark_paid boolean,share_received boolean,receipt_ref text default null,payout_ref text default null) returns void language plpgsql security definer set search_path='' as $$ begin if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if; raise exception 'Use Deals & Settlements to update the Single Deal Record'; end $$;
create function orenzaa_private.get_admin_command() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 return jsonb_build_object(
 'overview',jsonb_build_object(
 'hotToday',(select count(*) from public.leads where tier='HOT' and (created_at at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date),
 'activeVisits',(select count(*) from public.vip_passes v join public.leads l on l.id=v.lead_id where l.status in ('New','Tagged','Called','Visit Fixed')),
 'closedDeals',(select count(*) from public.leads where status in ('Closed','Deal Done')),
 'recorded',(select coalesce(sum(platform_share),0) from orenzaa_private.deal_records),
 'pending',(select coalesce(sum(platform_share) filter(where not received),0) from orenzaa_private.deal_records),
 'received',(select coalesce(sum(platform_share) filter(where received),0) from orenzaa_private.deal_records),
 'rewardPending',(select coalesce(sum(partner_reward) filter(where not partner_paid),0) from orenzaa_private.deal_records),
 'rewardPaid',(select coalesce(sum(partner_reward) filter(where partner_paid),0) from orenzaa_private.deal_records),
 'unconfirmed',(select count(*) from orenzaa_private.deal_records where platform_share is null)),
 'experts',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',coalesce(full_name,email,'Property Expert'),'verification',verification_status)) from public.profiles where expert_registered or role in ('expert','dealer')),'[]'),
 'leads',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'phone',l.phone,'tier',l.tier,'status',l.status,'propertyTitle',coalesce(p.title,l.project_name,'Property enquiry'),'propertyId',l.property_id,'expertId',coalesce(l.sold_to_dealer,p.listed_by,p.created_by),'partnerId',l.partner_id,'passId',v.pass_id,'slot',coalesce(v.urgency_timeline,l.urgency_timeline),'visitDate',coalesce((v.visit_timestamp at time zone 'Asia/Kolkata')::date,l.preferred_visit_date),'createdAt',l.created_at) order by l.created_at desc) from public.leads l left join public.properties p on p.id=l.property_id left join public.vip_passes v on v.lead_id=l.id),'[]'),
 'deals',coalesce((select jsonb_agg(to_jsonb(d)||jsonb_build_object('propertyTitle',coalesce(p.title,l.project_name,'Property enquiry'),'buyerReference','User #'||upper(right(l.id::text,4)),'passId',v.pass_id,'expertId',coalesce(l.sold_to_dealer,p.listed_by,p.created_by),'expertName',e.full_name,'acceptedAt',a.accepted_at,'agreement',a.agreement,'partnerId',l.partner_id,'kycStatus',k.status,'netProfit',(case when d.received then coalesce(d.platform_share,0) else 0 end)-(case when d.partner_paid then coalesce(d.partner_reward,0) else 0 end),
 'history',coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'at',h.created_at,'actor',h.actor) order by h.created_at desc,h.id desc) from orenzaa_private.command_history h where h.lead_id=l.id),'[]')) order by d.updated_at desc)
 from orenzaa_private.deal_records d join public.leads l on l.id=d.lead_id left join public.properties p on p.id=l.property_id left join public.vip_passes v on v.lead_id=l.id left join public.profiles e on e.id=coalesce(l.sold_to_dealer,p.listed_by,p.created_by) left join orenzaa_private.expert_acceptances a on a.lead_id=l.id and a.expert_id=e.id left join public.profiles partner on partner.partner_id=l.partner_id left join orenzaa_private.partner_kyc k on k.user_id=partner.id),'[]'));
end $$;
create function public.get_admin_command() returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.get_admin_command() $$;
create function public.admin_lead_update(target uuid,new_status text,expert uuid,assign_expert boolean default true) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.admin_lead_update(target,new_status,expert,assign_expert) $$;
create function public.admin_property_expert(target uuid,expert uuid) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.admin_property_expert(target,expert) $$;
create function public.save_command_deal(target uuid,expected_revision integer,ledger jsonb) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.save_command_deal(target,expected_revision,ledger) $$;
revoke all on function orenzaa_private.sync_command_lead() from public,anon,authenticated;
do $$ declare signature text; schema_name text; begin
 foreach schema_name in array array['public','orenzaa_private'] loop
  foreach signature in array array['get_admin_command()','admin_lead_update(uuid,text,uuid,boolean)','admin_property_expert(uuid,uuid)','save_command_deal(uuid,integer,jsonb)'] loop
   execute 'revoke all on function '||schema_name||'.'||signature||' from public,anon';
   execute 'grant execute on function '||schema_name||'.'||signature||' to authenticated';
  end loop;
 end loop;
end $$;
