-- No test buyer, acceptance, pass, deal, or notification survives.
begin;
do $$ declare expert uuid; buyer uuid; prop uuid; partner uuid; code text; begin
 select listed_by,id into expert,prop from public.properties where title ilike 'Emaar ELARA%' limit 1;
 select id into buyer from public.profiles where id<>expert and email is distinct from 'tellitorg1@gmail.com' limit 1;
 select id into partner from public.profiles where id not in (expert,buyer) and email is distinct from 'tellitorg1@gmail.com' limit 1;
 update public.profiles set is_partner=true where id=partner;
 select partner_id into code from public.profiles where id=partner;
 perform set_config('qa.expert',expert::text,true);perform set_config('qa.buyer',buyer::text,true);perform set_config('qa.property',prop::text,true);perform set_config('qa.partner',code,true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('qa.buyer'),true);
set local role authenticated;
do $$ declare l public.leads; token jsonb; begin
 token:=public.capture_partner_referral(current_setting('qa.partner'),null);
 insert into public.leads(name,phone,request_id,user_id,property_id,purpose,loan_status,urgency_timeline,preferred_visit_date,disclaimer_accepted_at,attribution_token)
 values('Rollback Workflow Buyer','+919876543210',gen_random_uuid(),auth.uid(),current_setting('qa.property')::uuid,'Self-Use / Family','Self-Funded (No Loan)','Tomorrow Morning',(now() at time zone 'Asia/Kolkata')::date+1,now(),(token->>'token')::uuid) returning * into l;
 perform set_config('qa.lead',l.id::text,true);
 begin perform public.expert_lead_action(l.id,'accept',agree=>true);raise exception 'Unauthorized action succeeded';exception when others then if sqlerrm<>'Lead unavailable' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.expert'),true);
set local role authenticated;
do $$ declare target uuid:=current_setting('qa.lead')::uuid; data jsonb; rec jsonb; begin
 if exists(select 1 from public.leads where id=target) then raise exception 'Raw contact leaked via RLS';end if;
 data:=public.get_expert_workspace();select value into rec from jsonb_array_elements(data->'leads') where value->>'id'=target::text;
 if rec is null or rec->>'phone' is not null or rec->>'partnerId'<>current_setting('qa.partner') then raise exception 'Masked workspace mismatch';end if;
 begin perform public.expert_lead_action(target,'schedule');raise exception 'Skipped acceptance';exception when others then if sqlerrm<>'Accept the agreement first' then raise;end if;end;
 begin perform public.expert_lead_action(target,'accept');raise exception 'Missing agreement allowed';exception when others then if sqlerrm<>'Accept the platform share agreement' then raise;end if;end;
 perform public.expert_lead_action(target,'accept',agree=>true);
 perform public.expert_lead_action(target,'accept',agree=>true);
 select value into rec from jsonb_array_elements(public.get_expert_workspace()->'leads') where value->>'id'=target::text;
 if rec->>'phone'<>'+919876543210' or rec->>'agreement'<>'platform share as agreed with Orenzaa; amount subject to Admin confirmation' or jsonb_array_length(rec->'history')<>1 then raise exception 'Agreement/contact/idempotence mismatch';end if;
 if exists(select 1 from public.leads where id=target) then raise exception 'Raw contact table permission broadened';end if;
 begin perform public.expert_lead_action(target,'close');raise exception 'Skipped visit';exception when others then if sqlerrm<>'Action is not available at this stage' then raise;end if;end;
 perform public.expert_lead_action(target,'schedule');
 begin perform public.expert_lead_action(target,'visit');raise exception 'Missing feedback accepted';exception when others then if sqlerrm<>'Select visit feedback' then raise;end if;end;
 perform public.expert_lead_action(target,'reschedule',slot=>'Day After Tomorrow Evening',slot_date=>(now() at time zone 'Asia/Kolkata')::date+2);
 perform public.expert_lead_action(target,'schedule');
 perform public.expert_lead_action(target,'visit',feedback=>'Interested / Negotiating');
 perform public.expert_lead_action(target,'close');
 perform public.expert_lead_action(target,'close');
 if (select count(*) from public.expert_deals where lead_id=target and commission_amount is null and status='pending')<>1 then raise exception 'Pending deal mismatch';end if;
 perform set_config('qa.deal',(select id::text from public.expert_deals where lead_id=target),true);
 begin perform public.confirm_expert_deal(current_setting('qa.deal')::uuid,100,'paid');raise exception 'Expert confirmed own commission';exception when others then if sqlerrm<>'Admin required' then raise;end if;end;
 select value into rec from jsonb_array_elements(public.get_expert_workspace()->'leads') where value->>'id'=target::text;
 if jsonb_array_length(rec->'history')<>6 or rec->>'stage'<>'closed' then raise exception 'Status history mismatch';end if;
 perform public.set_photo_authenticity(current_setting('qa.property')::uuid,(select photos[1] from public.properties where id=current_setting('qa.property')::uuid),true);
end $$;
reset role;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='tellitorg1@gmail.com'),true);
set local role authenticated;
select public.confirm_expert_deal(current_setting('qa.deal')::uuid,12500,'under_settlement');
select public.confirm_expert_deal(current_setting('qa.deal')::uuid,12500,'paid');
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.buyer'),true);
set local role authenticated;
do $$ begin
 if exists(select 1 from public.expert_deals where id=current_setting('qa.deal')::uuid) then raise exception 'Buyer can view commission';end if;
 if not exists(select 1 from public.vip_passes where lead_id=current_setting('qa.lead')::uuid and urgency_timeline='Day After Tomorrow Evening' and (visit_timestamp at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date+2) then raise exception 'Pass reschedule did not sync';end if;
 if not exists(select 1 from public.leads where id=current_setting('qa.lead')::uuid and status='Deal Done' and partner_id=current_setting('qa.partner')) then raise exception 'Buyer status or attribution mismatch';end if;
end $$;
rollback;
