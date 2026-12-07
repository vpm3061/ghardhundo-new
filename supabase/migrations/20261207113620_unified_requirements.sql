alter table public.leads add column if not exists preferred_visit_date date;
alter table public.leads drop constraint if exists leads_urgency_timeline_check;
alter table public.leads add constraint leads_urgency_timeline_check check (urgency_timeline is null or urgency_timeline in ('today_tomorrow','next_3_7_days','next_15_days','This Sunday (11 AM)','Monday (11 AM)','Next Weekend (11 AM)'));

create or replace function orenzaa_private.validate_requirement() returns trigger
language plpgsql security invoker set search_path='' as $$
declare local_now timestamp := now() at time zone 'Asia/Kolkata'; sunday date; monday date; expected date; days integer;
begin
  if new.purpose is null or new.purpose not in ('Self-Use / Family','Long-Term Investment','Commercial / Rental Income') then raise exception 'Choose a valid purpose'; end if;
  if new.timeline is null or new.timeline not in ('Immediate (Within 1 Month)','1–3 Months','3–6+ Months') then raise exception 'Choose a valid purchase timeline'; end if;
  if new.loan_status is null or new.loan_status not in ('Self-Funded (No Loan)','Loan Approved / In Process','Need Loan Help') then raise exception 'Choose a valid funding option'; end if;
  days := (7-extract(dow from local_now)::integer)%7;
  if days=0 and local_now::time >= time '11:00' then days:=7; end if;
  sunday:=local_now::date+days;
  days := (8-extract(dow from local_now)::integer)%7;
  if days=0 and local_now::time >= time '11:00' then days:=7; end if;
  monday:=local_now::date+days;
  expected:=case new.urgency_timeline when 'This Sunday (11 AM)' then sunday when 'Monday (11 AM)' then monday when 'Next Weekend (11 AM)' then sunday+6 else null end;
  if expected is null or new.preferred_visit_date is distinct from expected then raise exception 'Choose a current visit slot'; end if;
  if new.disclaimer_accepted_at is null then raise exception 'Contact consent and buyer safety acceptance required'; end if;
  if new.budget is not null and new.budget not in ('Under ₹50L','₹50L–₹1Cr','₹1Cr–₹5Cr','₹5Cr+','Not decided yet') then raise exception 'Choose a budget option'; end if;
  new.visit_date:=case when new.property_id is not null then expected else null end;
  new.whatsapp_consent:=false;
  new.ai_score:=case new.timeline when 'Immediate (Within 1 Month)' then 35 when '1–3 Months' then 25 else 10 end
    +case new.loan_status when 'Self-Funded (No Loan)' then 30 when 'Loan Approved / In Process' then 25 else 10 end
    +case new.urgency_timeline when 'This Sunday (11 AM)' then 25 when 'Monday (11 AM)' then 15 else 10 end
    +case new.purpose when 'Long-Term Investment' then 8 else 10 end;
  new.tier:=case when new.ai_score>=70 then 'HOT' when new.ai_score>=40 then 'WARM' else 'COLD' end;
  return new;
end $$;
revoke all on function orenzaa_private.validate_requirement() from public,anon,authenticated;
create trigger aa_validate_requirement before insert on public.leads for each row execute function orenzaa_private.validate_requirement();

-- Preserve the existing VIP creation function and its access checks; new slots are 11 AM IST.
do $$ declare definition text; begin
  select pg_get_functiondef('orenzaa_private.create_vip_pass()'::regprocedure) into definition;
  definition := replace(definition, '(new.visit_date::timestamp at time zone ''Asia/Kolkata'')', '((new.visit_date + time ''11:00'') at time zone ''Asia/Kolkata'')');
  execute definition;
end $$;
