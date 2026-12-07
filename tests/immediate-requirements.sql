-- Run in a rollback transaction; no test leads, VIP passes or notifications survive.
begin;
select set_config('request.jwt.claim.sub', (select id::text from public.profiles where role='admin' limit 1), true);
set local role authenticated;
do $$
declare sample record; result public.leads; selected_property uuid; stamp timestamptz; checked integer:=0;
begin
  select id into selected_property from public.properties where is_active=true limit 1;
  if selected_property is null or auth.uid() is null then raise exception 'Test requires an active property and admin profile'; end if;
  for sample in
    select p.label as purpose,t.label as timeline,f.label as funding,s.label as slot,s.days,
      p.points+t.points+f.points+s.points as expected
    from (values ('Self-Use / Family',10),('Long-Term Investment',8),('Commercial / Rental Income',10)) p(label,points)
    cross join (values ('Right Now / Immediate',35),('Within 1 Day',25),('Max Within 2 Days',20)) t(label,points)
    cross join (values ('Self-Funded (No Loan)',30),('Loan Approved / In Process',25),('Need Loan Help (we will do that)',15)) f(label,points)
    cross join (values ('Tomorrow Morning',25,1),('Tomorrow Evening',22,1),('Day After Tomorrow Morning',20,2),('Day After Tomorrow Evening',18,2)) s(label,points,days)
  loop
    begin
      insert into public.leads(name,phone,request_id,user_id,property_id,purpose,timeline,loan_status,urgency_timeline,preferred_visit_date,disclaimer_accepted_at,ai_score,tier,whatsapp_consent)
      values ('Rollback QA','+919876543210',gen_random_uuid(),auth.uid(),selected_property,sample.purpose,sample.timeline,sample.funding,sample.slot,
        (now() at time zone 'Asia/Kolkata')::date+sample.days,now(),0,'COLD',true) returning * into result;
      if result.ai_score<>sample.expected or result.tier<>(case when sample.expected>=70 then 'HOT' when sample.expected>=40 then 'WARM' else 'COLD' end) or result.whatsapp_consent then raise exception 'Score or consent mismatch'; end if;
      select visit_timestamp into stamp from public.vip_passes where lead_id=result.id;
      if stamp is null or (stamp at time zone 'Asia/Kolkata')::date<>result.visit_date
        or (stamp at time zone 'Asia/Kolkata')::time<>(case when sample.slot like '%Evening' then time '18:00' else time '11:00' end) then raise exception 'Visit window mismatch'; end if;
      raise sqlstate 'Z0001' using message='Rollback sample';
    exception when sqlstate 'Z0001' then checked:=checked+1;
    end;
  end loop;
  if checked<>108 then raise exception 'Expected 108 combinations'; end if;
end $$;
rollback;
