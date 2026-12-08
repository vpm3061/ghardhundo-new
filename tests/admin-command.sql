-- Rollback-only integration test: no QA registrations, contacts or payments persist.
begin;
do $$ declare ids uuid[]; begin
 select array_agg(id) into ids from (select id from public.profiles where role='buyer' and not is_partner and not expert_registered order by id limit 3) p;
 if array_length(ids,1)<>3 then raise exception 'QA profiles unavailable';end if;
 perform set_config('qa.partner',ids[1]::text,true);perform set_config('qa.expert2',ids[2]::text,true);perform set_config('qa.buyer',ids[3]::text,true);
 perform set_config('qa.admin',(select id::text from auth.users where email='tellitorg1@gmail.com'),true);
 perform set_config('qa.expert',(select coalesce(listed_by,created_by)::text from public.properties where title ilike 'Emaar ELARA%' limit 1),true);
 update public.profiles set expert_registered=true where id=ids[2];
end $$;
select set_config('request.jwt.claim.sub',current_setting('qa.partner'),true);
set local role authenticated;
do $$ declare code text;begin
 code:=public.join_partner('QA Partner','9876543210','9876543210','Lucknow','Business / Trader',true);perform set_config('qa.code',code,true);
 perform public.save_partner_kyc('ABCDE1234F',upi=>'qa@bank');
 begin perform public.get_admin_command();raise exception 'Admin access bypass';exception when others then if sqlerrm<>'Admin required' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.buyer'),true);
set local role authenticated;
do $$ declare ref jsonb;target uuid;begin
 ref:=public.capture_partner_referral(current_setting('qa.code'),null);
 insert into public.leads(name,phone,request_id,user_id,property_id,purpose,loan_status,urgency_timeline,preferred_visit_date,disclaimer_accepted_at,attribution_token)
 values('QA Buyer','9999999999',gen_random_uuid(),auth.uid(),(select id from public.properties where title ilike 'Emaar ELARA%' limit 1),'Self-Use / Family','Self-Funded (No Loan)','Tomorrow Morning',(now() at time zone 'Asia/Kolkata')::date+1,now(),(ref->>'token')::uuid) returning id into target;
 perform set_config('qa.lead',target::text,true);
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.expert'),true);
set local role authenticated;
select public.expert_lead_action(current_setting('qa.lead')::uuid,'accept',agree=>true);
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.admin'),true);
set local role authenticated;
select public.admin_lead_update(current_setting('qa.lead')::uuid,'Visit Fixed',current_setting('qa.expert2')::uuid);
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.expert'),true);
set local role authenticated;
do $$ begin
 if exists(select 1 from jsonb_array_elements(public.get_expert_workspace()->'leads') x where x->>'id'=current_setting('qa.lead')) then raise exception 'Old expert still sees reassigned lead';end if;
 begin perform public.expert_lead_action(current_setting('qa.lead')::uuid,'accept',agree=>true);raise exception 'Old expert action bypass';exception when others then if sqlerrm<>'Lead unavailable' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.expert2'),true);
set local role authenticated;
do $$ declare row jsonb;begin
 select x into row from jsonb_array_elements(public.get_expert_workspace()->'leads') x where x->>'id'=current_setting('qa.lead');
 if row is null or row->>'phone' is not null then raise exception 'Reassigned expert must accept before contact unlock';end if;
 perform public.expert_lead_action(current_setting('qa.lead')::uuid,'accept',agree=>true);
 select x into row from jsonb_array_elements(public.get_expert_workspace()->'leads') x where x->>'id'=current_setting('qa.lead');
 if row->>'stage'<>'scheduled' then raise exception 'Acceptance lost Admin visit confirmation';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.admin'),true);
set local role authenticated;
do $$ declare d jsonb; ledger jsonb; data jsonb;begin
 perform public.admin_lead_update(current_setting('qa.lead')::uuid,'Visited',null,false);
 perform public.admin_lead_update(current_setting('qa.lead')::uuid,'Deal Done',null,false);
 data:=public.get_admin_command(); select x into d from jsonb_array_elements(data->'deals') x where x->>'lead_id'=current_setting('qa.lead');
 if d is null or d->>'code'!~'^DEAL-[0-9]+$' or d->>'acceptedAt' is null then raise exception 'Missing unified deal/acceptance';end if;
 if d->>'platform_share' is not null or (d->>'netProfit')::numeric<>0 then raise exception 'Estimated financial amount';end if;
 perform set_config('qa.deal',d->>'id',true);
 ledger:='{"deal_value":10000000,"expert_commission":100000,"expert_status":"under_settlement","platform_share":50000,"received":false,"partner_reward":10000,"partner_paid":false}'::jsonb;
 perform public.save_command_deal((d->>'id')::uuid,1,ledger);
 begin perform public.save_command_deal((d->>'id')::uuid,1,ledger);raise exception 'Stale overwrite';exception when others then if sqlerrm not like 'Deal changed%' then raise;end if;end;
 data:=public.get_admin_command();if (data->'overview'->>'pending')::numeric<50000 then raise exception 'Pending KPI missing';end if;
 select x into d from jsonb_array_elements(data->'deals') x where x->>'id'=current_setting('qa.deal');if (d->>'netProfit')::numeric<>0 then raise exception 'Pending counted as bank cash';end if;
 ledger:=ledger||jsonb_build_object('received',true,'receipt_reference','BANK-QA','received_date',(now() at time zone 'Asia/Kolkata')::date,'partner_paid',true,'payout_reference','UTR-QA','payout_date',(now() at time zone 'Asia/Kolkata')::date);
 begin perform public.save_command_deal((d->>'id')::uuid,2,ledger);raise exception 'Paid without KYC';exception when others then if sqlerrm not like 'Verified KYC%' then raise;end if;end;
 perform public.review_partner_kyc(current_setting('qa.partner')::uuid,1,true);
 perform public.save_command_deal((d->>'id')::uuid,2,ledger);
 data:=public.get_admin_command();select x into d from jsonb_array_elements(data->'deals') x where x->>'id'=current_setting('qa.deal');
 if (d->>'netProfit')::numeric<>40000 or not (d->>'partner_paid')::boolean then raise exception 'Paid ledger mismatch';end if;
 begin perform public.save_command_deal((d->>'id')::uuid,3,ledger||'{"received":false}');raise exception 'Receipt reversal allowed';exception when others then if sqlerrm<>'Recorded bank receipt is locked' then raise;end if;end;
 begin perform public.admin_lead_update(current_setting('qa.lead')::uuid,'New',null,false);raise exception 'Closed deal reopened';exception when others then if sqlerrm not like 'Closed deals cannot%' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.partner'),true);
set local role authenticated;
do $$ declare row jsonb;begin
 select x into row from jsonb_array_elements(public.get_partner_portal()->'leads') x where x->>'id'=current_setting('qa.lead');
 if row->>'stage'<>'Paid' or row->>'payoutReference'<>'UTR-QA' or (row->>'amount')::numeric<>10000 then raise exception 'Partner projection not synchronized';end if;
 begin perform * from orenzaa_private.deal_records;raise exception 'Private ledger exposed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.expert2'),true);
set local role authenticated;
do $$ declare row jsonb;begin
 select x into row from jsonb_array_elements(public.get_expert_workspace()->'deals') x where x->>'lead_id'=current_setting('qa.lead');
 if (row->>'commission_amount')::numeric<>100000 or row->>'status'<>'under_settlement' then raise exception 'Expert earnings not synchronized';end if;
end $$;
reset role;
set local role anon;
do $$ begin begin perform public.get_admin_command();raise exception 'Anonymous access';exception when insufficient_privilege then null;end;end $$;
rollback;
