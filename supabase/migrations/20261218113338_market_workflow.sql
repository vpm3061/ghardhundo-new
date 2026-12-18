do $$ declare src text:=pg_get_functiondef('orenzaa_private.guard_property_media_and_publication()'::regprocedure);begin
src:=replace(replace(src,'rent_price < 50000','rent_price < 25000'),'INR 50,000 per month','INR 25,000 per month');
execute replace(src,'new.media_review_status := ''approved'';', $guard$if current_user in ('authenticated','anon') and not coalesce(orenzaa_private.expert_admin(),false) then
 if tg_op='INSERT' then new.is_featured:=false;new.featured_until:=null;
 else new.is_featured:=old.is_featured;new.featured_until:=old.featured_until;
 if not old.is_active and new.is_active then raise exception 'Approval required';end if;end if;
 end if;
 if tg_op='INSERT' and (not new.is_active or not coalesce(orenzaa_private.expert_admin(),false)) then
 new.is_active:=false; new.media_review_status:='pending';new.featured_until:=null;
 elsif tg_op='UPDATE' and old.media_review_status='pending' and not coalesce(orenzaa_private.expert_admin(),false) then
 new.is_active:=false; new.media_review_status:='pending';
 else new.media_review_status:='approved';end if;$guard$);
end $$;
create or replace function orenzaa_private.marketplace(op text,b jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); adm boolean:=coalesce(orenzaa_private.expert_admin(),false); p public.properties; r orenzaa_private.market; i uuid:=(b->>'id')::uuid; tier text; cat text; ref text; cost bigint; balance bigint; expert boolean; partner boolean; result jsonb;
begin
 if op='blocked' then return to_jsonb(exists(select from orenzaa_private.market where uid=u and kind='block'));end if;
 if op='store' then
 select jsonb_build_object('name',m.full_name,'code',a.partner_id) into result from public.profiles a join orenzaa_private.partner_members m on m.user_id=a.id where a.is_partner and a.partner_id=upper(b->>'slug') and not exists(select from orenzaa_private.market where kind='block' and uid=a.id);
 return result;
 end if;
 if op<>'payment' and u is not null and exists(select from orenzaa_private.market where kind='block' and uid=u) then raise exception 'Account suspended';end if;
 if op='enquire' then
 if coalesce(b->>'phone','')!~'^[6-9][0-9]{9}$' or length(trim(coalesce(b->>'name',''))) not between 2 and 80 or coalesce(b->>'consent','')<>'true' or coalesce(b->>'timeline','') not in ('Within 15 Days','15-30 Days','Exploring') or coalesce(b->>'funding','') not in ('Ready Capital','Pre-Approved Loan','Need Loan') then raise exception 'Check your details and consent';end if;
 perform pg_advisory_xact_lock(hashtextextended(b->>'phone',42));
 if (select count(*) from orenzaa_private.market where kind='lead' and body->>'phone'=b->>'phone' and created>now()-interval '1 hour')>=5 then raise exception 'Please try again later';end if;
 select * into p from public.properties where id=i and is_active and media_review_status is distinct from 'rejected';
 if i is not null and p.id is null then raise exception 'Listing unavailable';end if;
 select partner_id into ref from orenzaa_private.referral_tokens where token=(b->>'token')::uuid and expires_at>now();
 tier:=case when b->>'timeline'='Exploring' then 'COLD' when b->>'timeline'='15-30 Days' or b->>'funding'='Need Loan' then 'WARM' else 'HOT' end;
 cat:=case when p.listing_intent='rent' then 'Rent' when p.price_min>=15000000 then 'Luxury' when i is null and b->>'category' in ('Rent','Luxury') then b->>'category' else 'Sale' end;
 insert into orenzaa_private.market(kind,uid,body) values('lead',u,jsonb_build_object('property',i,'title',coalesce(p.title,'Buyer requirement'),'name',b->>'name','phone',b->>'phone','timeline',b->>'timeline','funding',b->>'funding','tier',tier,'category',cat,'partner',ref,'consent',true,'city',coalesce(p.city,left(b->>'city',60)),'budget',left(b->>'budget',40)));
 return 'true';
 end if;
 if u is null then raise exception 'Sign in required';end if;
 select expert_registered,is_partner,partner_id into expert,partner,ref from public.profiles where id=u;
 perform pg_advisory_xact_lock(hashtextextended(u::text,91));
 select coalesce(sum(amount),0) into balance from orenzaa_private.market where uid=u and kind in ('unlock','payment') and (kind='unlock' or body->>'product'='recharge');
 if op='submit' then
 if coalesce(b->>'role','') not in ('owner','builder') or coalesce(b->>'intent','') not in ('rent','sale') or coalesce(b->>'category','') not in ('flat','commercial') or coalesce((b->>'price')::bigint,0)<(case when b->>'intent'='rent' then 25000 else 5000000 end) or length(trim(coalesce(b->>'Title','')))<3 or coalesce(jsonb_array_length(b->'photos'),0) not between 2 and 4 or exists(select from jsonb_array_elements_text(b->'photos') x where x not like 'https://%') then raise exception 'Add a title, two to four photos and price (minimum ₹25,000 rent or ₹50 lakh sale)';end if;
 insert into public.properties(title,city,locality,listing_type,listing_intent,property_category,property_pillar,created_by,listed_by,is_active,media_review_status,price_min,monthly_rent,photos,rera_number)
 values(b->>'Title',b->>'City',b->>'Locality',b->>'role',b->>'intent',b->>'category',case when b->>'category'='flat' then 'residential' else 'commercial' end,u,u,false,'pending',case when b->>'intent'='sale' then (b->>'price')::bigint end,case when b->>'intent'='rent' then (b->>'price')::bigint end,array(select jsonb_array_elements_text(b->'photos')),nullif(b->>'RERA','')) returning id into i;
 return to_jsonb(i);
 elsif op='admin' and adm then
 case b->>'action'
 when 'credit' then
 if (b->>'amount')::int not between 1 and 10000000 or not exists(select from public.profiles where id=i and is_partner) then raise exception 'Choose a Partner and confirmed amount';end if;
 insert into orenzaa_private.market(kind,uid,amount,body,state) values('credit',i,(b->>'amount')::int,jsonb_build_object('admin',u),'completed');
 when 'block' then if i=u then raise exception 'Cannot block yourself';end if;delete from orenzaa_private.market where kind='block' and uid=i;if (b->>'blocked')::boolean then insert into orenzaa_private.market(kind,uid) values('block',i);end if;
 when 'verify' then update public.profiles set verification_status='verified' where id=i;
 when 'advance' then update orenzaa_private.market set state=case state when 'approved' then 'scheduled' when 'scheduled' then 'visited' else 'closed' end where kind='lead' and id=i and state in ('approved','scheduled','visited');
 when 'approve' then update orenzaa_private.market set state='approved' where kind='lead' and id=i and state='pending';
 when 'publish' then update public.properties set is_active=true,media_review_status='approved',featured_until=case when featured_until is not null then greatest(featured_until,now()+interval '7 days') end where id=i and not is_active and media_review_status='pending';
 when 'tip','notify' then insert into orenzaa_private.market(kind,uid,body) values('tip',u,jsonb_build_object('title',left(b->>'title',500),'video',left(b->>'video',200)));
 when 'rate' then if (b->>'amount')::int not between 1 and 100000 then raise exception 'Invalid price';end if;insert into orenzaa_private.market(kind,uid,body,amount) values('rate',u,b,(b->>'amount')::int);
 when 'complete' then
 if exists(select from orenzaa_private.market w where w.id=i and w.kind='withdraw' and not exists(select from orenzaa_private.partner_kyc k where k.user_id=w.uid and k.status='verified')) then raise exception 'Verify payout KYC first'; end if;
 if nullif(trim(b->>'reference'),'') is null then raise exception 'Reference required';end if;update orenzaa_private.market set state='completed',body=body||jsonb_build_object('reference',b->>'reference') where id=i and state in ('pending','captured') and (kind='withdraw' or (kind='payment' and body->>'product'='agreement'));
 else raise exception 'Unknown action';end case;
 return 'true';
 elsif op='unlock' and expert then
 select * into r from orenzaa_private.market where id=i and kind='lead' and state='approved' for update;
 if not found or r.uid=u or (ref is not null and r.body->>'partner'=ref) then raise exception 'Lead unavailable';end if;
 if exists(select from orenzaa_private.market where kind='unlock' and uid=u and body->>'lead'=i::text) then return 'true';end if;
 if (select count(*) from orenzaa_private.market where kind='unlock' and body->>'lead'=i::text)>=3 then raise exception 'All three places are taken';end if;
 select amount into cost from orenzaa_private.market where kind='rate' and body->>'tier'=r.body->>'tier' and body->>'category'=r.body->>'category' order by created desc limit 1;
 cost:=coalesce(cost,case r.body->>'category' when 'Rent' then 199 when 'Luxury' then 699 else 399 end);
 if cost is distinct from (b->>'price')::bigint or balance<cost then raise exception 'Refresh prices or recharge your wallet';end if;
 insert into orenzaa_private.market(kind,uid,body,amount,state) values('unlock',u,jsonb_build_object('lead',i),-cost,'completed');
 return 'true';
 elsif op='catalog' and expert then
 if not exists(select from public.properties where id=i and is_active and media_review_status='approved' and listing_type in ('owner','builder')) then raise exception 'Listing unavailable';end if;
 insert into orenzaa_private.market(kind,uid,body) values('catalog',u,jsonb_build_object('property',i));return 'true';
 elsif op='withdraw' and partner then
 cost:=(b->>'amount')::bigint;
 if cost is null or cost<500 or not exists(select from orenzaa_private.partner_kyc where user_id=u and status='verified') then raise exception 'Verified KYC and at least ₹500 required';end if;
 -- Only separate Admin-confirmed wallet credits may be withdrawn.
 if cost>(select coalesce(sum(amount),0) from orenzaa_private.market where uid=u and kind='credit')-(select coalesce(sum(amount),0) from orenzaa_private.market where uid=u and kind='withdraw') then raise exception 'Insufficient available rewards';end if;
 insert into orenzaa_private.market(kind,uid,amount) values('withdraw',u,cost);return 'true';
 elsif op='payment' and encode(sha256(convert_to(b->>'secret','UTF8')),'hex')='df3e632b88bfc2c3e66bf26deb7da90b72becddcaf37a42674e1bc9564511a92' then
 if exists(select from orenzaa_private.market where kind='payment' and body->>'payment'=b->>'payment') then return 'true';end if;
 cost:=(b->>'amount')::bigint;
 if b->>'product'='boost' and cost=299 then
 update public.properties set featured_until=greatest(now(),featured_until)+interval '7 days' where id=i and created_by=u;
 if not found then raise exception 'Listing unavailable';end if;
 elsif not ((b->>'product'='agreement' and cost=799) or (b->>'product'='recharge' and cost between 1 and 100000)) then raise exception 'Invalid order';end if;
 insert into orenzaa_private.market(kind,uid,body,amount,state) values('payment',u,b-'secret',cost,'captured');return 'true';
 elsif op='view' then
 return jsonb_build_object('balance',balance,'reward',(select coalesce(sum(case when kind='credit' then amount else -amount end),0) from orenzaa_private.market where uid=u and kind in ('credit','withdraw')),
 'users',case when adm then (select jsonb_agg(jsonb_build_object('id',a.id,'name',coalesce(a.full_name,a.email),'role',a.role,'partner',a.partner_id,'kyc',a.verification_status,'blocked',exists(select from orenzaa_private.market where uid=a.id and kind='block'))) from public.profiles a) end,
 'rows',coalesce((select jsonb_agg(to_jsonb(m) order by created desc) from orenzaa_private.market m where (adm or (m.uid=u and kind<>'lead') or (partner and kind='tip')) and kind<>'block'),'[]'),
 'rates',(select jsonb_object_agg((body->>'category')||(body->>'tier'),amount order by created) from orenzaa_private.market where kind='rate'),
 'leads',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'state',m.state,'partner',case when adm or body->>'partner'=ref then body->>'partner' end,'title',body->>'title','city',body->>'city','budget',body->>'budget','category',body->>'category','tier',case when expert or adm then body->>'tier' end,'unlocks',(select count(*) from orenzaa_private.market x where x.kind='unlock' and x.body->>'lead'=m.id::text),'phone',case when expert and exists(select from orenzaa_private.market x where x.kind='unlock' and x.uid=u and x.body->>'lead'=m.id::text) then body->>'phone' end) order by created desc) from orenzaa_private.market m where kind='lead' and (adm or (expert and (state='approved' or exists(select from orenzaa_private.market x where x.kind='unlock' and x.uid=u and x.body->>'lead'=m.id::text))) or (partner and body->>'partner'=ref))),'[]'));
 end if;
 raise exception 'Action unavailable';
end $$;
