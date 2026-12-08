-- Four-choice flow scoring is enforced at the database boundary.
create or replace function orenzaa_private.validate_requirement() returns trigger
language plpgsql set search_path='' as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; expected date;
begin
 if new.purpose is null or new.purpose not in ('Self-Use / Family','Long-Term Investment','Commercial / Rental Income') then raise exception 'Choose a valid purpose'; end if;
 if new.loan_status is null or new.loan_status not in ('Self-Funded (No Loan)','Loan Approved / In Process','Need Loan Help (we will do that)') then raise exception 'Choose a valid funding option'; end if;
 expected:=case new.urgency_timeline when 'Tomorrow Morning' then today+1 when 'Tomorrow Evening' then today+1 when 'Day After Tomorrow Morning' then today+2 when 'Day After Tomorrow Evening' then today+2 end;
 if expected is null or new.preferred_visit_date is distinct from expected then raise exception 'Choose a current visit slot'; end if;
 if new.disclaimer_accepted_at is null then raise exception 'Contact consent required'; end if;
 if new.budget is not null and new.budget not in ('Under ₹50L','₹50L–₹1Cr','₹1Cr–₹5Cr','₹5Cr+','Not decided yet') then raise exception 'Choose a budget option'; end if;
 new.timeline:=null;
 new.visit_date:=case when new.property_id is not null then expected end;
 new.whatsapp_consent:=false;
 new.ai_score:=case new.loan_status when 'Self-Funded (No Loan)' then 40 when 'Loan Approved / In Process' then 30 else 15 end
 +case new.urgency_timeline when 'Tomorrow Morning' then 40 when 'Tomorrow Evening' then 35 when 'Day After Tomorrow Morning' then 30 else 25 end
 +case new.purpose when 'Long-Term Investment' then 15 else 20 end;
 new.tier:=case when new.ai_score>=70 then 'HOT' when new.ai_score>=40 then 'WARM' else 'COLD' end;
 return new;
end $$;

update public.properties set is_active=false where title='Shalimar Corp Limited Projects in Lucknow';
do $$ declare expert uuid; begin
 select coalesce(listed_by,created_by) into expert from public.properties where title ilike 'Emaar ELARA%' limit 1;
 if expert is null then raise exception 'Emaar expert must exist'; end if;
 update public.properties set listed_by=expert,created_by=expert where title ilike '%Ganpati%';
 update public.vip_passes set dealer_id=expert where property_id in (select id from public.properties where title ilike '%Ganpati%');
end $$;
alter table public.properties add column photo_metadata jsonb not null default '{}' check(jsonb_typeof(photo_metadata)='object');
update public.properties p set photo_metadata=coalesce((select jsonb_object_agg(url,jsonb_build_object('is_actual_photo',lower(trim(p.city))='prayagraj')) from unnest(p.photos) url),'{}');

create function orenzaa_private.expert_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users where id=auth.uid() and email='tellitorg1@gmail.com' and email_confirmed_at is not null)
$$;
create function orenzaa_private.set_photo_authenticity(property_id uuid,photo_url text,is_actual_photo boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 update public.properties p set photo_metadata=jsonb_set(p.photo_metadata,array[photo_url],jsonb_build_object('is_actual_photo',is_actual_photo))
 where p.id=property_id and photo_url=any(p.photos) and is_actual_photo is not null
 and (p.listed_by=auth.uid() or p.created_by=auth.uid() or orenzaa_private.expert_admin());
 if not found then raise exception 'Photo unavailable or permission denied'; end if;
end $$;
create function public.set_photo_authenticity(property_id uuid,photo_url text,is_actual_photo boolean) returns void
language sql security invoker set search_path='' as $$ select orenzaa_private.set_photo_authenticity(property_id,photo_url,is_actual_photo) $$;

create table orenzaa_private.expert_acceptances (
 lead_id uuid primary key references public.leads(id) on delete cascade,
 expert_id uuid not null references public.profiles(id),
 accepted_at timestamptz not null default now(),
 agreement text not null default 'platform share as agreed with Orenzaa; amount subject to Admin confirmation',
 stage text not null default 'accepted' check(stage in ('accepted','scheduled','visited','reschedule','closed')),
 feedback text, slot text, visit_date date
);
alter table orenzaa_private.expert_acceptances enable row level security;
create table orenzaa_private.expert_status_history (
 id bigint generated always as identity primary key,
 lead_id uuid not null references public.leads(id) on delete cascade,
 expert_id uuid not null references public.profiles(id),action text not null,feedback text,slot text,visit_date date,
 created_at timestamptz not null default now()
);
alter table orenzaa_private.expert_status_history enable row level security;
create table public.expert_deals (
 id uuid primary key default gen_random_uuid(),lead_id uuid not null unique references public.leads(id),
 expert_id uuid not null references public.profiles(id),
 commission_amount numeric(14,2) check(commission_amount>=0),
 status text not null default 'pending' check(status in ('pending','under_settlement','paid')),
 confirmed_by uuid references public.profiles(id), confirmed_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check ((commission_amount is null and confirmed_by is null and confirmed_at is null) or (commission_amount is not null and confirmed_by is not null and confirmed_at is not null)),
 check (status='pending' or commission_amount is not null)
);
alter table public.expert_deals enable row level security;
create policy expert_deals_read on public.expert_deals for select to authenticated using(expert_id=auth.uid() or orenzaa_private.expert_admin());
grant select on public.expert_deals to authenticated;
revoke insert,update,delete on public.expert_deals from anon,authenticated;

create function orenzaa_private.get_expert_workspace() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 return jsonb_build_object('leads',coalesce((select jsonb_agg(jsonb_build_object(
 'id',l.id,'propertyTitle',p.title,'budget',l.budget,'funding',l.loan_status,'tier',l.tier,'partnerId',l.partner_id,
 'slot',coalesce(a.slot,l.urgency_timeline),'visitDate',coalesce(a.visit_date,l.preferred_visit_date),'stage',a.stage,
 'phone',case when a.expert_id=auth.uid() then l.phone end,'acceptedAt',a.accepted_at,'agreement',a.agreement,
 'history',coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'feedback',h.feedback,'slot',h.slot,'date',h.visit_date,'at',h.created_at) order by h.created_at desc,h.id desc) from orenzaa_private.expert_status_history h where h.lead_id=l.id),'[]')
 ) order by l.created_at desc) from public.leads l join public.properties p on p.id=l.property_id
 left join orenzaa_private.expert_acceptances a on a.lead_id=l.id and a.expert_id=auth.uid()
 where coalesce(p.listed_by,p.created_by)=auth.uid()),'[]'),
 'deals',coalesce((select jsonb_agg(to_jsonb(d)) from public.expert_deals d where d.expert_id=auth.uid()),'[]'));
end $$;
create function public.get_expert_workspace() returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.get_expert_workspace() $$;

create function orenzaa_private.expert_lead_action(target_lead uuid,action text,feedback text default null,slot text default null,slot_date date default null,agree boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare l public.leads; a orenzaa_private.expert_acceptances; expected date; next_status text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into l from public.leads where id=target_lead for update;
 if not found or not exists(select 1 from public.properties p where p.id=l.property_id and coalesce(p.listed_by,p.created_by)=auth.uid()) then raise exception 'Lead unavailable'; end if;
 select * into a from orenzaa_private.expert_acceptances where lead_id=target_lead;
 if action='accept' then
   if agree is distinct from true then raise exception 'Accept the platform share agreement'; end if;
   if a.lead_id is not null then
     if a.expert_id=auth.uid() then return; else raise exception 'Admin must review reassigned acceptance'; end if;
   end if;
   insert into orenzaa_private.expert_acceptances(lead_id,expert_id,slot,visit_date) values(target_lead,auth.uid(),l.urgency_timeline,l.preferred_visit_date);
   next_status:='Tagged';
 else
   if a.expert_id is distinct from auth.uid() then raise exception 'Accept the agreement first'; end if;
   if action='schedule' and a.stage in ('accepted','reschedule') then
     update orenzaa_private.expert_acceptances set stage='scheduled' where lead_id=target_lead; next_status:='Visit Fixed';
   elsif action='visit' and a.stage='scheduled' then
     if feedback is null or feedback not in ('Interested / Negotiating','Needs Follow-Up','Budget Mismatch','Not Interested') then raise exception 'Select visit feedback'; end if;
     update orenzaa_private.expert_acceptances set stage='visited',feedback=expert_lead_action.feedback where lead_id=target_lead; next_status:='Visited';
   elsif action='reschedule' and a.stage in ('accepted','scheduled','visited','reschedule') then
     expected:=(now() at time zone 'Asia/Kolkata')::date + case slot when 'Tomorrow Morning' then 1 when 'Tomorrow Evening' then 1 when 'Day After Tomorrow Morning' then 2 when 'Day After Tomorrow Evening' then 2 end;
     if expected is null or slot_date is distinct from expected then raise exception 'Choose a current visit slot'; end if;
     update orenzaa_private.expert_acceptances set stage='reschedule',slot=expert_lead_action.slot,visit_date=expected where lead_id=target_lead;
     update public.vip_passes set urgency_timeline=expert_lead_action.slot,visit_timestamp=(expected+case when slot like '%Evening' then time '18:00' else time '11:00' end) at time zone 'Asia/Kolkata' where lead_id=target_lead;
     next_status:='Tagged';
   elsif action='close' and a.stage in ('visited','closed') then
     if a.stage='closed' then return; end if;
     update orenzaa_private.expert_acceptances set stage='closed' where lead_id=target_lead;
     insert into public.expert_deals(lead_id,expert_id) values(target_lead,auth.uid()) on conflict(lead_id) do nothing;
     next_status:='Deal Done';
   else raise exception 'Action is not available at this stage'; end if;
 end if;
 update public.leads set status=next_status where id=target_lead;
 insert into orenzaa_private.expert_status_history(lead_id,expert_id,action,feedback,slot,visit_date) values(target_lead,auth.uid(),action,feedback,slot,slot_date);
end $$;
create function public.expert_lead_action(target_lead uuid,action text,feedback text default null,slot text default null,slot_date date default null,agree boolean default false) returns void
language sql security invoker set search_path='' as $$ select orenzaa_private.expert_lead_action(target_lead,action,feedback,slot,slot_date,agree) $$;

create function orenzaa_private.confirm_expert_deal(deal_id uuid,amount numeric,settlement_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 if amount is null or amount<0 or settlement_status not in ('pending','under_settlement','paid') or settlement_status is null then raise exception 'Enter a confirmed amount and valid status'; end if;
 update public.expert_deals set commission_amount=amount,status=settlement_status,confirmed_by=auth.uid(),confirmed_at=now(),updated_at=now() where id=deal_id;
 if not found then raise exception 'Deal not found'; end if;
end $$;
create function public.confirm_expert_deal(deal_id uuid,amount numeric,settlement_status text) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.confirm_expert_deal(deal_id,amount,settlement_status) $$;

revoke all on function orenzaa_private.expert_admin(),orenzaa_private.set_photo_authenticity(uuid,text,boolean),orenzaa_private.get_expert_workspace(),orenzaa_private.expert_lead_action(uuid,text,text,text,date,boolean),orenzaa_private.confirm_expert_deal(uuid,numeric,text) from public,anon;
grant execute on function orenzaa_private.expert_admin(),orenzaa_private.set_photo_authenticity(uuid,text,boolean),orenzaa_private.get_expert_workspace(),orenzaa_private.expert_lead_action(uuid,text,text,text,date,boolean),orenzaa_private.confirm_expert_deal(uuid,numeric,text) to authenticated;
revoke all on function public.set_photo_authenticity(uuid,text,boolean),public.get_expert_workspace(),public.expert_lead_action(uuid,text,text,text,date,boolean),public.confirm_expert_deal(uuid,numeric,text) from public,anon;
grant execute on function public.set_photo_authenticity(uuid,text,boolean),public.get_expert_workspace(),public.expert_lead_action(uuid,text,text,text,date,boolean),public.confirm_expert_deal(uuid,numeric,text) to authenticated;
