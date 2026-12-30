-- Freeze the existing partner cohort once, before applying new monthly terms.
create table orenzaa_private.legacy_bonus(uid uuid primary key);
insert into orenzaa_private.legacy_bonus select id from public.profiles where is_partner;
revoke all on orenzaa_private.legacy_bonus from public,anon,authenticated;

create function orenzaa_private.pool(r orenzaa_private.market)
returns table(dealer uuid, delay_minutes int) language sql stable set search_path='' as $$
with eligible as (
 select a.id,
 case when a.id::text in (to_jsonb(p)->>'listed_by',to_jsonb(p)->>'created_by') then 0
 when lower(trim(r.body->>'city'))=any(regexp_split_to_array(lower(concat_ws(',',a.city,a.operating_locations)),'\s*[,;]\s*')) and length(trim(to_jsonb(p)->>'locality'))>1 and position(lower(trim(to_jsonb(p)->>'locality')) in lower(a.operating_locations))>0 then 1
 when nullif(lower(trim(r.body->>'city')),'')=any(regexp_split_to_array(lower(concat_ws(',',a.city,a.operating_locations)),'\s*[,;]\s*')) then 2 end as rank
 from public.profiles a left join public.properties p on p.id::text=r.body->>'property'
 where a.expert_registered and a.verification_status='verified' and a.id is distinct from r.uid
 and (r.body->>'partner' is null or a.partner_id is distinct from r.body->>'partner')
 and not exists(select from orenzaa_private.market where uid=a.id and kind in ('block','archived'))
 and not exists(select from orenzaa_private.removed_experts where profile_id=a.id)
 and (r.body->>'property' is null or (p.is_active and p.media_review_status is distinct from 'rejected'))
) select id,15*(dense_rank() over(order by rank)-1)::int from eligible where rank is not null
$$;
create function orenzaa_private.routed(r orenzaa_private.market) returns setof uuid language sql stable set search_path='' as $$
 select dealer from orenzaa_private.pool(r)
 where r.state='approved' and r.body->>'consent'='true'
 and coalesce((r.body->>'routed')::timestamptz,r.created)+delay_minutes*interval '1 minute'<=now()
 and (r.body->>'order' is null or r.body->>'paid'='true')
 and r.body->>'exclusive' is distinct from 'true'
 and (select count(*) from orenzaa_private.market where kind='unlock' and body->>'lead'=r.id::text)<3
 and (r.body->>'tier' is distinct from 'HOT' or (r.body->>'paid'='true' and exists(
 select from orenzaa_private.market where kind='payment' and body->>'lead'=r.id::text and state='captured' and amount=99)))
$$;
create function orenzaa_private.month_stats(who uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('legacy',exists(select from orenzaa_private.legacy_bonus where uid=who),
 'buyers',count(distinct l.body->>'phone') filter(where t.kind='payment'),
 'revenue',coalesce(sum(abs(t.amount)),0),
 'visits',(select count(*) from orenzaa_private.referral_tokens where partner_id=a.partner_id))
 from public.profiles a left join orenzaa_private.market l on l.kind='lead' and l.body->>'partner'=a.partner_id
 left join orenzaa_private.market t on t.body->>'lead'=l.id::text and
 ((t.kind='payment' and t.body->>'product'='dossier' and t.state='captured') or t.kind='unlock')
 and to_char(t.created at time zone 'Asia/Kolkata','YYYY-MM')=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM')
 where a.id=who and a.is_partner group by a.partner_id
$$;
revoke all on function orenzaa_private.pool(orenzaa_private.market),orenzaa_private.routed(orenzaa_private.market),orenzaa_private.month_stats(uuid) from public,anon,authenticated;

do $patch$
declare src text:=pg_get_functiondef('orenzaa_private.marketplace(text,jsonb)'::regprocedure);
begin
 if position('monthkey)=5 then' in src)=0 then raise exception 'Unexpected reward logic'; end if;
 execute replace(src,'monthkey)=5 then','monthkey)=5 and exists(select from orenzaa_private.legacy_bonus where uid=payee) then');
end $patch$;
alter function orenzaa_private.marketplace(text,jsonb) rename to previous_market;
revoke all on function orenzaa_private.previous_market(text,jsonb) from public,anon,authenticated;
create unique index market_event_id on orenzaa_private.market(kind,(body->>'reference')) where kind in ('refund','bank','ads');
create function orenzaa_private.marketplace(op text,b jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); adm boolean:=coalesce(orenzaa_private.expert_admin(),false);
 trusted boolean:=coalesce(encode(sha256(convert_to(b->>'secret','UTF8')),'hex')='df3e632b88bfc2c3e66bf26deb7da90b72becddcaf37a42674e1bc9564511a92',false);
 r orenzaa_private.market; v jsonb; who uuid; stats jsonb; i uuid; ref text; amt numeric;
begin
 if op in ('bank','ads') then
  ref:=trim(b->>'reference'); amt:=(b->>'amount')::numeric;
  if not adm or coalesce(length(ref),0) not between 3 and 100 or not coalesce(amt>0 and amt<100000000 and amt=round(amt,2),false) then raise exception 'Enter a valid reference and amount';end if;
  insert into orenzaa_private.market(kind,uid,amount,state,body) values(op,u,amt,'completed',jsonb_build_object('reference',ref));return 'true';
 end if;
 if op in ('paid','payment','refund') then
  if not trusted or nullif(b->>'payment','') is null then raise exception 'Invalid payment';end if;
  perform pg_advisory_xact_lock(hashtextextended(b->>'payment',82));
  select * into r from orenzaa_private.market where kind='payment' and body->>'payment'=b->>'payment';
  if op='refund' then
   if r.id is null then raise exception 'Missing capture';end if;
   insert into orenzaa_private.market(kind,uid,amount,state,body) values('refund',r.uid,(b->>'amount')::numeric,'review',
    jsonb_build_object('reference',b->>'reference','lead',r.body->>'lead','payment',b->>'payment','product',r.body->>'product')) on conflict do nothing;
   update orenzaa_private.market set state='refund_review' where id=r.id or (id::text=r.body->>'lead' and kind='lead');
   return 'true';
  end if;
  if r.id is not null then return 'true';end if;
  if op='payment' and b ? 'payer' then
   who:=(b->>'payer')::uuid;amt:=(b->>'amount')::numeric;
   if who is null or not exists(select from auth.users where id=who) then raise exception 'Invalid payer';end if;
   if b->>'product'='boost' and amt=299 then
    update public.properties set featured_until=greatest(now(),featured_until)+interval '7 days' where created_by=who and id::text=b->>'id';
    if not found then raise exception 'Listing unavailable';end if;
   elsif not coalesce((b->>'product'='agreement' and amt=799) or (b->>'product'='recharge' and amt in (1000,2500,5000)),false) then raise exception 'Invalid amount'; end if;
   insert into orenzaa_private.market(kind,uid,amount,state,body) values('payment',who,amt,'captured',b-'secret'-'payer');return 'true';
  end if;
 end if;
 if op in ('unlock','reserve','qualify','skip','paid') then
  i:=(b->>'id')::uuid;
  select * into r from orenzaa_private.market where id=i and kind='lead' for update;
  if op='unlock' and exists(select from orenzaa_private.market where uid=u and kind='unlock' and body->>'lead'=i::text) then return 'true';end if;
  if op='unlock' and (select count(*) from orenzaa_private.market where kind='unlock' and body->>'lead'=i::text)>=3 then raise exception 'No places available';end if;
  if op='unlock' and not exists(select from orenzaa_private.routed(r) d where d=u) then raise exception 'This lead is unavailable in your area or requires dealer verification';end if;
  if op='reserve' and not exists(select from orenzaa_private.pool(r)) then raise exception 'Priority unavailable';end if;
 end if;
 if op='unlock' and exists(select from orenzaa_private.market where kind='refund' and uid=u and body->>'product'='recharge' and state='review') then raise exception 'Wallet refund under review';end if;
 if op='withdraw' or (op='admin' and b->>'action'='complete') then
  who:=case when op='withdraw' then u else (select uid from orenzaa_private.market where id::text=b->>'id' and kind='withdraw') end;
  if exists(select from orenzaa_private.market f join orenzaa_private.market c on c.body->>'lead'=f.body->>'lead' where f.kind='refund' and f.state='review' and c.kind='credit' and c.uid=who) then raise exception 'Reward refund under review';end if;
 end if;
 if op='admin' and b->>'action'='verify' and exists(select from public.profiles where id::text=b->>'id' and expert_registered) then raise exception 'Use Dealer Review for this account';end if;
 if op='admin' and b->>'action'='approve' and exists(select from orenzaa_private.market where id::text=b->>'id' and kind='lead' and (body->>'order' is not null or body->>'phase'='checkout')) then raise exception 'Reconcile payment before approval';end if;
 if op='view' and (adm or exists(select from public.profiles where id=u and expert_registered and verification_status='verified')) then
  update orenzaa_private.market m set state='approved',body=body||jsonb_build_object('routed',now())
  where kind='lead' and state='pending' and body->>'consent'='true' and body->>'order' is null
  and (body->>'phase'='normal' or (body->>'phase' in ('contact','qualified') and created<now()-interval '30 minutes'))
  and exists(select from orenzaa_private.pool(m));
 end if;
 v:=orenzaa_private.previous_market(op,b);
 if op='admin' and adm and b->>'action'='approve' then
  update orenzaa_private.market set body=body||jsonb_build_object('routed',now()) where kind='lead' and id::text=b->>'id' and state='approved' and not body ? 'routed';
 end if;
 if op='paid' and r.body->>'paid' is distinct from 'true' then
  update orenzaa_private.market set body=body||jsonb_build_object('routed',now()) where id=i;
 end if;
 if op='qualify' and not exists(select from orenzaa_private.pool(r)) then
  update orenzaa_private.market set body=body-'document' where id=i;
  return '{"ready":false}';
 elsif op in ('paid','unlock') then
  select id into who from public.profiles where partner_id=r.body->>'partner' and is_partner;
  if who is not null then
   perform pg_advisory_xact_lock(hashtextextended(who::text,73));
   stats:=orenzaa_private.month_stats(who);
   if stats->>'legacy'='false' and (stats->>'buyers')::int>=5 and (stats->>'revenue')::numeric>=2500 then
    insert into orenzaa_private.market(kind,uid,amount,state,body) values('credit',who,500,'completed',jsonb_build_object('source','milestone','month',to_char(now() at time zone 'Asia/Kolkata','YYYY-MM'))) on conflict do nothing;
   end if;
  end if;
 elsif op='view' then
  v:=v||jsonb_build_object('verifiedDealer',exists(select from public.profiles where id=u and expert_registered and verification_status='verified'),'progress',orenzaa_private.month_stats(u),'leads',coalesce((
  select jsonb_agg(x||jsonb_build_object('review',adm and ((m.body->>'tier'='HOT' and not exists(select from orenzaa_private.market where kind='payment' and state='captured' and amount=99 and body->>'lead'=m.id::text)) or (m.state='pending' and (m.body->>'phase'='checkout' or m.body->>'order' is not null))),
  'eligible',case when adm then (select count(*) from orenzaa_private.routed(m)) end,
  'earned',(select sum(amount) from orenzaa_private.market where kind='credit' and uid=u and body->>'lead'=m.id::text)) order by m.created desc)
  from jsonb_array_elements(v->'leads') x join orenzaa_private.market m on m.id::text=x->>'id'
  where adm or (x->>'partner' is not null and exists(select from public.profiles where id=u and is_partner and partner_id=x->>'partner')) or u in (select orenzaa_private.routed(m)) or
  (x->>'phone' is not null and exists(select from public.profiles where id=u and verification_status='verified'))),'[]'));
 end if;
 return v;
end $$;
revoke all on function orenzaa_private.marketplace(text,jsonb) from public;
grant execute on function orenzaa_private.marketplace(text,jsonb) to anon,authenticated;
create or replace function public.marketplace(op text,b jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.marketplace(op,b) $$;
