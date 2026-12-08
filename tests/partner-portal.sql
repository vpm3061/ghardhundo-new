-- All synthetic registrations, KYC details, leads, notifications and payouts roll back.
begin;
do $$ declare ids uuid[]; begin
 select array_agg(id) into ids from (select id from public.profiles where not coalesce(is_partner,false) and not coalesce(expert_registered,false) and role='buyer' and email is distinct from 'tellitorg1@gmail.com' order by id limit 3) p;
 if array_length(ids,1)<>3 then raise exception 'Three ordinary profiles needed for rollback QA'; end if;
 perform set_config('qa.partner',ids[1]::text,true);perform set_config('qa.other',ids[2]::text,true);perform set_config('qa.buyer',ids[3]::text,true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('qa.partner'),true);
set local role authenticated;
do $$ declare code text; data jsonb; begin
 begin update public.profiles set is_partner=true where id=auth.uid();raise exception 'Self approval bypass';exception when others then if sqlerrm not like 'Partner approval requires admin%' then raise;end if;end;
 begin perform public.join_partner('QA Partner','9876543210','9876543210','Gonda','Homemaker / Community Connector',false);raise exception 'Consent bypass';exception when others then if sqlerrm<>'Accept the partner terms' then raise;end if;end;
 code:=public.join_partner('QA Partner','9876543210','9123456789','Gonda','Homemaker / Community Connector',true);
 if code!~'^ORZ-GDD-[0-9]{4,}$' then raise exception 'City code mismatch';end if;
 if public.join_partner('QA Partner','9876543210','9123456789','Gonda','Homemaker / Community Connector',true)<>code then raise exception 'Enrollment not idempotent';end if;
 perform set_config('qa.code',code,true);
 if not exists(select 1 from public.profiles where id=auth.uid() and role='buyer' and not expert_registered) then raise exception 'Partner registration escalated expert role';end if;
 data:=public.get_partner_portal();
 if data->>'partnerId'<>code or data->>'kyc' is not null then raise exception 'KYC blocking or registration missing';end if;
 begin perform public.submit_partner_kyc('ABCDE1234F');raise exception 'Missing destination accepted';exception when others then if sqlerrm<>'Enter bank details or a UPI ID' then raise;end if;end;
 perform public.save_partner_kyc('ABCDE1234F',upi=>'qatest@bank',aadhaar=>'234567890123');
 data:=public.get_partner_portal();
 if data->'kyc'->>'status'<>'submitted' or data::text like '%ABCDE1234F%' or data::text like '%qatest@bank%' then raise exception 'KYC masking failed';end if;
 begin perform public.review_partner_kyc(auth.uid(),1,true);raise exception 'Self KYC verification';exception when others then if sqlerrm<>'Admin required' then raise;end if;end;
 begin perform * from orenzaa_private.partner_kyc;raise exception 'Raw KYC accessible';exception when insufficient_privilege then null;end;
 begin perform public.get_admin_partner_portal();raise exception 'Admin records exposed';exception when others then if sqlerrm<>'Admin required' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.other'),true);
set local role authenticated;
do $$ declare code text; begin
 code:=public.join_partner('Other Partner','9876543211','9876543211','Delhi-NCR','Social Club / Kitty Group Lead',true);
 if code!~'^ORZ-DEL-[0-9]{4,}$' or code=current_setting('qa.code') then raise exception 'Unique partner ID failed';end if;
 perform set_config('qa.other_code',code,true);
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.buyer'),true);
set local role authenticated;
do $$ declare ref jsonb; l public.leads; prop uuid; begin
 ref:=public.capture_partner_referral(current_setting('qa.code'),null);
 if (ref->>'expiresAt')::timestamptz<>now()+interval '90 days' then raise exception 'Attribution expiry mismatch';end if;
 if public.capture_partner_referral(current_setting('qa.other_code'),(ref->>'token')::uuid)->>'partnerId'<>current_setting('qa.code') then raise exception 'First attribution lock lost';end if;
 select id into prop from public.properties where is_active and title ilike 'Emaar ELARA%' limit 1;
 insert into public.leads(name,phone,request_id,user_id,property_id,purpose,loan_status,urgency_timeline,preferred_visit_date,disclaimer_accepted_at,attribution_token)
 values('Private QA Buyer','+919999999999',gen_random_uuid(),auth.uid(),prop,'Self-Use / Family','Self-Funded (No Loan)','Tomorrow Morning',(now() at time zone 'Asia/Kolkata')::date+1,now(),(ref->>'token')::uuid) returning * into l;
 perform set_config('qa.lead',l.id::text,true);
 if not exists(select 1 from public.vip_passes where lead_id=l.id and partner_id=current_setting('qa.code')) then raise exception 'VIP attribution missing';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.partner'),true);
set local role authenticated;
do $$ declare data jsonb; begin
 data:=public.get_partner_portal();
 if jsonb_array_length(data->'leads')<>1 or data->'leads'->0->>'stage'<>'Lead Captured' then raise exception 'Lead tracker mismatch';end if;
 if data::text like '%Private QA Buyer%' or data::text like '%9999999999%' or data::text like '%ai_score%' then raise exception 'Buyer privacy failed';end if;
 if exists(select 1 from public.leads where id=current_setting('qa.lead')::uuid) then raise exception 'Partner raw lead access';end if;
 begin perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,99999,true,true,'receipt','utr');raise exception 'Self payout';exception when others then if sqlerrm<>'Admin required' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.other'),true);
set local role authenticated;
do $$ begin if jsonb_array_length(public.get_partner_portal()->'leads')<>0 then raise exception 'Other partner sees leads';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='tellitorg1@gmail.com'),true);
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',auth.uid(),'email','tellitorg1@gmail.com')::text,true);
update public.leads set status='Visit Fixed' where id=current_setting('qa.lead')::uuid;
update public.leads set status='Visited' where id=current_setting('qa.lead')::uuid;
update public.leads set status='Deal Done' where id=current_setting('qa.lead')::uuid;
select set_config('request.jwt.claims','{}',true);
do $$ begin
 begin perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,10000,true,true,'SHARE-QA','UTR-QA');raise exception 'Paid without KYC';exception when others then if sqlerrm not like 'Verified KYC%' then raise;end if;end;
 perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,10000,false,false);
 perform public.review_partner_kyc(current_setting('qa.partner')::uuid,1,true);
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.partner'),true);
set local role authenticated;
do $$ declare data jsonb; begin
 perform public.save_partner_kyc();
 if public.get_partner_portal()->'kyc'->>'status'<>'verified' then raise exception 'No-op KYC edit reset verification';end if;
 data:=public.get_partner_portal();
 if data->'kyc'->>'aadhaarMasked'<>'XXXX XXXX 0123' or data::text like '%234567890123%' then raise exception 'Aadhaar masking failed';end if;
 if data->'leads'->0->>'stage'<>'Payout Pending' or (data->'leads'->0->>'amount')::numeric<>10000 then raise exception 'Confirmed amount not reflected';end if;
 perform public.submit_partner_kyc('ABCDE1234F','QA Account','123456789012','ABCD0123456',null);
 if public.get_partner_portal()->'kyc'->>'status'<>'submitted' then raise exception 'Changed KYC retained verification';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='tellitorg1@gmail.com'),true);
set local role authenticated;
do $$ begin
 begin perform public.review_partner_kyc(current_setting('qa.partner')::uuid,1,true);raise exception 'Stale KYC approval allowed';exception when others then if sqlerrm not like 'KYC changed%' then raise;end if;end;
 perform public.review_partner_kyc(current_setting('qa.partner')::uuid,2,true);
 begin perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,10000,true,false,null,'UTR-QA');raise exception 'Paid without share receipt';exception when others then if sqlerrm not like 'Verified KYC%' then raise;end if;end;
 begin perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,10000,true,true,'SHARE-QA',null);raise exception 'Paid without UTR';exception when others then if sqlerrm not like 'Verified KYC%' then raise;end if;end;
 perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,10000,true,true,'SHARE-QA','UTR-QA');
 begin perform public.confirm_partner_payout(current_setting('qa.lead')::uuid,20000,true,true,'SHARE-QA','UTR-CHANGED');raise exception 'Paid altered';exception when others then if sqlerrm<>'Paid record is locked' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('qa.partner'),true);
set local role authenticated;
do $$ declare data jsonb; begin
 data:=public.get_partner_portal();
 if data->'leads'->0->>'stage'<>'Paid' or data->'leads'->0->>'payoutReference'<>'UTR-QA' then raise exception 'Paid tracker failed';end if;
 if data::text like '%123456789012%' or data::text like '%ABCDE1234F%' then raise exception 'Raw KYC leaked';end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.get_partner_portal();raise exception 'Anonymous portal accessible';exception when insufficient_privilege then null;end;
 begin perform public.get_admin_partner_portal();raise exception 'Anonymous Admin accessible';exception when insufficient_privilege then null;end;
end $$;
rollback;
