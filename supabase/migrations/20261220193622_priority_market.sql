-- Keep amounts in rupees with paise precision, including percentage credits.
alter table orenzaa_private.market alter column amount type numeric(16,2);
create unique index priority_one_payment on orenzaa_private.market((body->>'lead')) where kind='payment' and body->>'product'='dossier';
create unique index monthly_reward on orenzaa_private.market(uid,(body->>'month')) where kind='credit' and body->>'source'='milestone';
create index lead_events on orenzaa_private.market((body->>'lead'),kind);
create table orenzaa_private.role_access(uid uuid references public.profiles on delete cascade,kind text,primary key(uid,kind));
alter table orenzaa_private.role_access enable row level security;
revoke all on orenzaa_private.role_access from public,authenticated,anon;
insert into orenzaa_private.role_access select id,signup_role from public.profiles where signup_role is not null;
insert into orenzaa_private.role_access select id,'owner' from public.profiles where role='builder' on conflict do nothing;
create function orenzaa_private.record_role() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.signup_role is not null then
 insert into orenzaa_private.role_access values(new.id,new.signup_role) on conflict do nothing;
 end if;
 if not coalesce(new.expert_registered,false) then delete from orenzaa_private.role_access where uid=new.id and kind='expert';end if;
 return new;
end $$;
revoke all on function orenzaa_private.record_role() from public,anon,authenticated;
create trigger market_record_role after update of signup_role,expert_registered on public.profiles for each row execute function orenzaa_private.record_role();
do $$ declare s text:=pg_get_functiondef('orenzaa_private.finish_signup(jsonb)'::regprocedure);begin
 s:=replace(s,'I agree to share verified Orenzaa listings honestly without false promises, and understand that my reward is paid once the property deal closes and Orenzaa receives its platform share (bank/PAN details required only at payout).','I agree to share verified listings honestly, disclose referral rewards and make no false promises. Rewards depend on paid dossiers and dealer unlocks. Withdrawals require verified KYC and a balance of at least ₹500.');
 s:=replace(s,'2026-12-18','2026-12-21');
 execute replace(s,'''Banker'',''CA'',''Loan Agent'',''Homemaker'',''Other''','''Bank Manager'',''CA'',''Loan Agent'',''Homemaker'',''Freelancer''');
end $$;
alter function orenzaa_private.marketplace(text,jsonb) rename to market_core;
revoke all on function orenzaa_private.market_core(text,jsonb) from public,authenticated,anon;
create function orenzaa_private.marketplace(op text,b jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); adm boolean:=coalesce(orenzaa_private.expert_admin(),false);
 i uuid:=(b->>'id')::uuid; a public.profiles; p public.properties; r orenzaa_private.market;
 v jsonb; doc jsonb; profile jsonb; ref text; payee uuid; category text; total numeric; price numeric;
 exclusive boolean:=coalesce((b->>'exclusive')::boolean,false); n int; monthkey text:=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM');
 trusted boolean:=coalesce(encode(sha256(convert_to(b->>'secret','UTF8')),'hex')='df3e632b88bfc2c3e66bf26deb7da90b72becddcaf37a42674e1bc9564511a92',false);
begin
 select * into a from public.profiles where id=u;
 if op='blocked' then return orenzaa_private.market_core(op,b);end if;
 if op='store' then
  v:=orenzaa_private.market_core(op,b);
  if v is null then return null;end if;
  return v||jsonb_build_object('verified',exists(select from public.profiles where partner_id=v->>'code' and verification_status='verified'));
 end if;
 if op not in ('payment','paid') and exists(select from orenzaa_private.market where kind='block' and uid=u) then raise exception 'Account suspended';end if;
 if op='capture' then
  if coalesce(b->>'mobile','')!~'^[6-9][0-9]{9}$' or length(trim(coalesce(b->>'name',''))) not between 2 and 80 or b->>'consent' is distinct from 'true' or length(coalesce(b->>'ticket',''))<>64 then raise exception 'Check your contact details and consent';end if;
  perform pg_advisory_xact_lock(hashtextextended(b->>'mobile',42));
  if (select count(*) from orenzaa_private.market where kind='lead' and body->>'phone'=b->>'mobile' and created>now()-interval '1 hour')>=5 then raise exception 'Please try again later';end if;
  select * into p from public.properties where id=i and is_active and media_review_status is distinct from 'rejected';
  if i is not null and p.id is null then raise exception 'Listing unavailable';end if;
  select t.partner_id into ref from orenzaa_private.referral_tokens t join public.profiles x on x.partner_id=t.partner_id where t.token=(b->>'token')::uuid and t.expires_at>now() and x.is_partner and x.id is distinct from u and not exists(select from orenzaa_private.market where uid=x.id and kind='block');
  category:=case when p.listing_intent='rent' or (i is null and b->>'category'='Rent') then 'Rent' when p.price_min>=30000000 or (i is null and b->>'category'='Luxury') then 'Luxury' else 'Sale' end;
  insert into orenzaa_private.market(kind,uid,body) values('lead',u,jsonb_build_object('tier','COLD','property',i,'name',trim(b->>'name'),'phone',b->>'mobile','ticket',b->>'ticket','partner',ref,'category',category,'city',coalesce(p.city,left(b->>'city',60)),'title',coalesce(p.title,'Buyer requirement'),'budget',left(b->>'budget',32),'consent',true,'phase','contact')) returning id into i;
  return jsonb_build_object('id',i,'category',category);
 elsif op in ('qualify','skip','reserve','bind','paid','download','receipt') then
  select * into r from orenzaa_private.market where id=i and kind='lead' for update;
  if not found or not (coalesce(r.uid=u,false) or (r.body ? 'ticket' and coalesce(r.body->>'ticket'=b->>'ticket',false)) or (trusted and op='paid')) then raise exception 'Request unavailable';end if;
  select d.body into doc from orenzaa_private.market d join public.properties pp on pp.id::text=d.body->>'property' where d.kind='document' and pp.id::text=r.body->>'property' and pp.is_active and pp.media_review_status is distinct from 'rejected' and pp.rera_number=d.body->>'rera' and coalesce(pp.monthly_rent,pp.price_min)=(d.body->>'base')::numeric order by d.created desc limit 1;
  if op='qualify' and r.body->>'phase'='contact' and r.state='pending' then
   if not coalesce(case when r.body->>'category'='Rent' then b->>'timeline' in ('Within 7 Days','Within 30 Days') and b->>'funding' in ('Family','Corporate Office','Retail Shop / Clinic') and b->>'purpose' in ('Yes, Ready','Flexible')
    else b->>'timeline' in ('Within 15 Days','15–30 Days','Just Exploring') and b->>'funding' in ('Self-Funded / Ready Capital','Home Loan Pre-Approved','Need Home Loan Assistance') and b->>'purpose' in ('Self-Use','Investment','Commercial Setup') end,false) then raise exception 'Choose all three answers';end if;
   update orenzaa_private.market set body=body||jsonb_build_object('phase','qualified','tier','WARM','timeline',b->>'timeline','funding',b->>'funding','purpose',b->>'purpose','document',doc) where id=i;
   return jsonb_build_object('ready',doc is not null);
  elsif op='skip' and r.body->>'phase' in ('qualified','normal','checkout') then
   update orenzaa_private.market set body=body||'{"phase":"normal"}' where id=i;return 'true';
  elsif op='reserve' and trusted and r.state='pending' and r.body->>'phase' in ('qualified','checkout') and jsonb_typeof(r.body->'document')='object' then
   if r.body->>'phase'='checkout' and r.body->>'order' is null and (r.body->>'reserved')::timestamptz>now()-interval '60 seconds' then raise exception 'Checkout in progress';end if;
   update orenzaa_private.market set body=body||jsonb_build_object('phase','checkout','reserved',now()) where id=i;
   return jsonb_build_object('order',r.body->>'order');
  elsif op='bind' and trusted and r.body->>'phase'='checkout' and r.body->>'order' is null then
   update orenzaa_private.market set body=body||jsonb_build_object('order',b->>'order') where id=i;return 'true';
  elsif op='paid' and trusted and r.body->>'order'=b->>'order' and b->>'payment' is not null then
   if r.body->>'paid'='true' then return 'true';end if;
   if r.body->>'unlocked'='true' or r.body->>'phase' not in ('checkout','normal') then raise exception 'Invalid checkout';end if;
   select id into payee from public.profiles where partner_id=r.body->>'partner' and is_partner;
   if payee is not null then
    perform pg_advisory_xact_lock(hashtextextended(payee::text,73));
    insert into orenzaa_private.market(kind,uid,amount,state,body) values('credit',payee,15,'completed',jsonb_build_object('source','dossier','lead',i,'month',monthkey));
    if (select count(*) from orenzaa_private.market where kind='credit' and uid=payee and body->>'source'='dossier' and body->>'month'=monthkey)=5 then
     insert into orenzaa_private.market(kind,uid,amount,state,body) values('credit',payee,500,'completed',jsonb_build_object('source','milestone','month',monthkey));
    end if;
   end if;
   insert into orenzaa_private.market(kind,uid,amount,state,body) values('payment',r.uid,99,'captured',jsonb_build_object('product','dossier','lead',i,'payment',b->>'payment','order',b->>'order','platform',case when payee is null then 99 else 84 end));
   update orenzaa_private.market set state='approved',body=body||'{"tier":"HOT","phase":"paid","paid":true}' where id=i;return 'true';
  elsif op in ('receipt','download') and r.body->>'paid'='true' then
   if op='download' then update orenzaa_private.market set body=body||'{"downloaded":true}' where id=i;end if;
   return r.body->'document'||jsonb_build_object('property',r.body->>'property','title',r.body->>'title','city',r.body->>'city');
  end if;
  raise exception 'Request expired or unavailable';
 end if;
 if op='cancel' and trusted then
 update orenzaa_private.market set body=(body-'order')||'{"phase":"qualified"}' where id=i and kind='lead' and body->>'ticket'=b->>'ticket' and body->>'phase'='checkout' and body->>'order' is null;
 return 'true';end if;
 if op='enquire' then raise exception 'Refresh and submit the new form';end if;
 if u is null then raise exception 'Sign in required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,91));
 if op='unlock' then
  select * into r from orenzaa_private.market where kind='lead' and id=i and state='approved' for update;
  if not found or not coalesce(a.expert_registered,false) or r.uid=u or r.body->>'partner'=a.partner_id then raise exception 'Lead unavailable';end if;
  if exists(select from orenzaa_private.market where kind='unlock' and uid=u and body->>'lead'=i::text) then return 'true';end if;
  if r.body->>'paid'='true' and (not exclusive or a.verification_status is distinct from 'verified') then raise exception 'Priority callbacks require one verified expert';end if;
  select count(*) into n from orenzaa_private.market where kind='unlock' and body->>'lead'=i::text;
  if n>=3 or (exclusive and n>0) or r.body->>'exclusive'='true' then raise exception 'No places available';end if;
  select amount into price from orenzaa_private.market where kind='rate' and body->>'tier'=r.body->>'tier' and body->>'category'=r.body->>'category' order by created desc limit 1;
  price:=round(coalesce(price,case r.body->>'category' when 'Rent' then 199 when 'Luxury' then 699 else 399 end)*(case when r.body->>'tier'='COLD' then 0.5 else 1 end)*(case when exclusive then 2.2 else 1 end),2);
  select coalesce(sum(amount),0) into total from orenzaa_private.market where uid=u and (kind='unlock' or (kind='payment' and body->>'product'='recharge'));
  if price is distinct from (b->>'price')::numeric or total<price then raise exception 'Refresh prices or top up your wallet';end if;
  insert into orenzaa_private.market(kind,uid,amount,body,state) values('unlock',u,-price,jsonb_build_object('lead',i,'exclusive',exclusive),'completed');
  select id into payee from public.profiles where partner_id=r.body->>'partner' and is_partner;
  if payee is not null then
   insert into orenzaa_private.market(kind,uid,amount,body,state) values('credit',payee,round(price*0.30,2),jsonb_build_object('source','unlock','lead',i),'completed');
  end if;
  update orenzaa_private.market set body=body||jsonb_build_object('exclusive',exclusive,'unlocked',true) where id=i;
  return 'true';
 end if;
 if op='withdraw' and (b->>'amount')::numeric<>trunc((b->>'amount')::numeric) then raise exception 'Enter whole rupees';end if;
 if op='admin' and adm then
  if b->>'action'='document' then
   select * into p from public.properties where id=i and is_active;
   if not found or nullif(trim(p.rera_number),'') is null or coalesce(p.price_min,p.monthly_rent,0)<=0 or coalesce((b->>'charges')::numeric,-1)<0 or length(trim(coalesce(b->>'summary','')))<10 or length(trim(coalesce(b->>'source','')))<3 then raise exception 'Provide price, RERA, charges and reviewed documents';end if;
   insert into orenzaa_private.market(kind,uid,body) values('document',u,jsonb_build_object('property',i,'charges',b->>'charges','source',left(b->>'source',120),'summary',left(b->>'summary',500),'reviewed',current_date,'base',coalesce(p.monthly_rent,p.price_min),'rera',p.rera_number,'intent',p.listing_intent));return 'true';
  elsif b->>'action'='approve' then
   select * into r from orenzaa_private.market where id=i and kind='lead' for update;
   if (r.body->>'phase'='checkout' and (r.body->>'reserved')::timestamptz>now()-interval '30 minutes') or (r.body->>'phase' in ('contact','qualified') and r.created>now()-interval '30 minutes') then raise exception 'Allow the buyer to finish before releasing this lead';end if;
  elsif b->>'action'='editTip' then
   update orenzaa_private.market set body=jsonb_build_object('title',left(b->>'title',500),'video',left(b->>'video',200)) where id=i and kind='tip';return 'true';
  elsif b->>'action'='delete' then
   if i=u or not exists(select from public.profiles where id=i and role is distinct from 'admin') then raise exception 'Account unavailable';end if;
   perform orenzaa_private.market_core('admin',jsonb_build_object('action','block','id',i,'blocked',true));
   insert into orenzaa_private.market(kind,uid,body) values('archived',i,jsonb_build_object('admin',u));return 'true';
  elsif b->>'action'='block' and b->>'blocked'='false' then delete from orenzaa_private.market where kind='archived' and uid=i;
  elsif b->>'action'='complete' and exists(select from orenzaa_private.market where id=i and kind='withdraw' and amount<500) then raise exception 'Minimum withdrawal is ₹500';
  end if;
 elsif op='submit' then
  if b->>'intent'='sale' and (b->>'price')::numeric<15000000 then raise exception 'Sale price must be at least ₹1.5 Cr';end if;
 elsif op='payment' and b->>'product'='recharge' and b->>'amount' not in ('1000','2500','5000') then raise exception 'Choose a wallet pack';
 elsif op='profile' then
  if b->>'kind'='expert' and a.expert_registered and length(trim(b->>'business'))>0 and length(trim(b->>'city'))>0 and length(trim(b->>'locations'))>0 then
   update public.profiles set business_name=trim(b->>'business'),city=trim(b->>'city'),operating_locations=trim(b->>'locations'),rera_number=nullif(trim(b->>'rera'),'') where id=u;
  elsif b->>'kind' in ('owner','builder') and exists(select from orenzaa_private.role_access where uid=u and kind in ('owner','builder')) then
   if b->>'kind'='builder' and (coalesce(trim(b->>'business'),'')='' or coalesce(trim(b->>'rera'),'')='') then raise exception 'Company and RERA required';end if;
   update public.profiles set business_name=trim(b->>'business'),rera_number=trim(b->>'rera'),signup_role=b->>'kind' where id=u;
  else raise exception 'Check your profile fields';end if;
  return 'true';
 end if;
 if op='roles' then
  return jsonb_build_object('admin',adm,'expert',coalesce(a.expert_registered,false),'partner',coalesce(a.is_partner,false),'customer',exists(select from orenzaa_private.role_access where uid=u and kind='customer'),'owner',exists(select from orenzaa_private.role_access where uid=u and kind in ('owner','builder')));
 end if;
 if op<>'view' then return orenzaa_private.market_core(op,b);end if;
 v:=orenzaa_private.market_core('view','{}');
 return v||jsonb_build_object(
 'rows',coalesce((select jsonb_agg(jsonb_set(x,'{body}',(x->'body')-'ticket')) from jsonb_array_elements(v->'rows') x),'[]'),
 'roles',orenzaa_private.marketplace('roles','{}'),
 'balance',(select coalesce(sum(amount),0) from orenzaa_private.market where uid=u and (kind='unlock' or (kind='payment' and body->>'product'='recharge'))),
 'users',case when adm then (select jsonb_agg(x||jsonb_build_object('archived',exists(select from orenzaa_private.market where kind='archived' and uid=(x->>'id')::uuid))) from jsonb_array_elements(v->'users') x) end,
 'enquiries',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',body->>'title','state',state,'paid',body->'paid','downloaded',body->'downloaded') order by created desc) from orenzaa_private.market where kind='lead' and uid=u),'[]'),
 'counts',(select jsonb_object_agg(z.property,z.n) from (select p1.id property,count(*) n from orenzaa_private.market m join public.properties p1 on m.body->>'property'=p1.id::text where m.kind='lead' and p1.created_by=u group by p1.id) z),
 'leads',coalesce((select jsonb_agg(x||jsonb_build_object('paid',m.body->'paid','exclusive',m.body->'exclusive','purpose',m.body->>'purpose','funding',m.body->>'funding','timeline',m.body->>'timeline','credited',exists(select from orenzaa_private.market c where c.kind='credit' and c.uid=u and c.body->>'lead'=x->>'id')) order by m.created desc) from jsonb_array_elements(v->'leads') x join orenzaa_private.market m on m.id=(x->>'id')::uuid),'[]'));
end $$;
revoke all on function orenzaa_private.marketplace(text,jsonb) from public;
grant execute on function orenzaa_private.marketplace(text,jsonb) to anon,authenticated;
create or replace function public.marketplace(op text,b jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.marketplace(op,b) $$;
