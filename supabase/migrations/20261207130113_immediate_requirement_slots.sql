-- Retain historical values while requiring the new closed choices on new enquiries.
alter table public.leads drop constraint if exists leads_urgency_timeline_check;
alter table public.leads add constraint leads_urgency_timeline_check check (urgency_timeline is null or urgency_timeline in (
  'today_tomorrow','next_3_7_days','next_15_days','This Sunday (11 AM)','Monday (11 AM)','Next Weekend (11 AM)',
  'Tomorrow Morning','Tomorrow Evening','Day After Tomorrow Morning','Day After Tomorrow Evening'));

create or replace function orenzaa_private.validate_requirement() returns trigger
language plpgsql security invoker set search_path='' as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; expected date;
begin
  if new.purpose is null or new.purpose not in ('Self-Use / Family','Long-Term Investment','Commercial / Rental Income') then raise exception 'Choose a valid purpose'; end if;
  if new.timeline is null or new.timeline not in ('Right Now / Immediate','Within 1 Day','Max Within 2 Days') then raise exception 'Choose a valid purchase timeline'; end if;
  if new.loan_status is null or new.loan_status not in ('Self-Funded (No Loan)','Loan Approved / In Process','Need Loan Help (we will do that)') then raise exception 'Choose a valid funding option'; end if;
  expected:=case new.urgency_timeline when 'Tomorrow Morning' then today+1 when 'Tomorrow Evening' then today+1 when 'Day After Tomorrow Morning' then today+2 when 'Day After Tomorrow Evening' then today+2 else null end;
  if expected is null or new.preferred_visit_date is distinct from expected then raise exception 'Choose a current visit slot'; end if;
  if new.disclaimer_accepted_at is null then raise exception 'Contact consent and buyer safety acceptance required'; end if;
  if new.budget is not null and new.budget not in ('Under ₹50L','₹50L–₹1Cr','₹1Cr–₹5Cr','₹5Cr+','Not decided yet') then raise exception 'Choose a budget option'; end if;
  new.visit_date:=case when new.property_id is not null then expected else null end;
  new.whatsapp_consent:=false;
  new.ai_score:=case new.timeline when 'Right Now / Immediate' then 35 when 'Within 1 Day' then 25 else 20 end
    +case new.loan_status when 'Self-Funded (No Loan)' then 30 when 'Loan Approved / In Process' then 25 else 15 end
    +case new.urgency_timeline when 'Tomorrow Morning' then 25 when 'Tomorrow Evening' then 22 when 'Day After Tomorrow Morning' then 20 else 18 end
    +case new.purpose when 'Long-Term Investment' then 8 else 10 end;
  new.tier:=case when new.ai_score>=70 then 'HOT' when new.ai_score>=40 then 'WARM' else 'COLD' end;
  return new;
end $$;
revoke all on function orenzaa_private.validate_requirement() from public,anon,authenticated;

-- The legacy timestamp is a sorting anchor for a requested window, never a confirmed appointment.
-- Keep morning at 11 AM and anchor evening at 6 PM; buyer-facing views display the chosen window.
do $$ declare definition text; begin
  select pg_get_functiondef('orenzaa_private.create_vip_pass()'::regprocedure) into definition;
  if position('new.visit_date + time ''11:00''' in definition)=0 then raise exception 'Unexpected VIP function definition'; end if;
  definition := replace(definition, 'new.visit_date + time ''11:00''', 'new.visit_date + case when new.urgency_timeline in (''Tomorrow Evening'',''Day After Tomorrow Evening'') then time ''18:00'' else time ''11:00'' end');
  execute definition;
end $$;
