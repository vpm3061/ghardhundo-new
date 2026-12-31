-- Isolated test fixture only. The test runner substitutes a local payment guard.
begin;
do $$ declare u uuid:=gen_random_uuid(); adm uuid; tok uuid:=gen_random_uuid(); prop uuid:=gen_random_uuid();l uuid; x jsonb;agent uuid; k int;begin
select id into adm from auth.users where email='tellitorg1@gmail.com';
insert into orenzaa_private.legacy_bonus values(u);
insert into profiles(id,is_partner,partner_id)values(u,true,'ORZ-QA-1000');
insert into orenzaa_private.referral_tokens values(tok,'ORZ-QA-1000',now()+interval '90 days');
insert into properties(id,title,listing_intent,is_active,price_min,rera_number)values(prop,'Demo','sale',true,30000000,'QA');
perform set_config('request.jwt.claim.sub',adm::text,true);
update properties set city='Lucknow',super_area=800,property_pillar='commercial' where id=prop;
for k in 1..6 loop
 perform set_config('request.jwt.claim.sub','',true);
 x:=jsonb_build_object('id',prop,'mobile','900000000'||k,'name','Tester','consent',true,'ticket',repeat('a',64),'token',case when k<6 then tok end);
 l:=(public.marketplace('capture',x)->>'id')::uuid;
 x:=x||jsonb_build_object('id',l,'timeline','Within 15 Days','funding','Self-Funded / Ready Capital','purpose','Investment','order','test'||k,'payment','pay'||k,'secret','local-test');
 perform public.edit_callback((x-'purpose'-'funding')||'{"action":"progress"}');
 if not exists(select from orenzaa_private.market where id=l and body->>'timeline'='Within 15 Days' and body->>'tier'='COLD') then raise exception 'Progress missing';end if;
 perform public.edit_callback(x||'{"action":"answers"}');
 perform public.edit_callback(x||'{"action":"contact","name":"Edited Buyer","whatsapp":"9888888888"}');
 perform public.edit_callback(x||'{"action":"answers","purpose":"Self-Use"}');
 if not exists(select from orenzaa_private.market where id=l and body->>'purpose'='Self-Use' and body->>'name'='Edited Buyer' and body->>'whatsapp'='9888888888') then raise exception 'Edits failed';end if;
 begin
  perform public.edit_callback(x||jsonb_build_object('ticket',repeat('c',64)));
  raise exception 'Invalid ticket accepted';
 exception when others then if sqlerrm<>'This request can no longer be edited.' then raise;end if;end;
 begin
  perform public.marketplace('receipt',x);
  raise exception 'Early receipt';
 exception when others then if sqlerrm<>'Request expired or unavailable' then raise;end if;end;
 perform public.marketplace('reserve',x);
 perform public.marketplace('bind',x);
 perform public.marketplace('paid',x);
 if public.marketplace('receipt',x)->>'super' is distinct from '800' then raise exception 'Missing area';end if;
 if k=1 then
  begin
   perform public.upload_price_sheet(prop,encode(convert_to('%PDF-1.4 %%EOF','UTF8'),'base64'));
   raise exception 'Guest upload accepted';
  exception when others then if sqlerrm<>'Listing access required' then raise;end if;end;
  perform set_config('request.jwt.claim.sub',adm::text,true);
  perform public.upload_price_sheet(prop,encode(convert_to('%PDF-1.4 %%EOF','UTF8'),'base64'));
  perform set_config('request.jwt.claim.sub','',true);
  begin
   perform public.marketplace('download',x||jsonb_build_object('ticket',repeat('e',64),'file','official'));
   raise exception 'Wrong browser downloaded attachment';
  exception when others then if sqlerrm<>'Request unavailable' then raise;end if;end;
  if public.marketplace('download',x||'{"file":"official"}') is null then raise exception 'Missing optional PDF';end if;
 end if;
 perform public.marketplace('paid',x);
 perform public.marketplace('download',x);
 if k=1 then
 select id into agent from public.profiles where expert_registered limit 1;
 perform set_config('request.jwt.claim.sub',agent::text,true);
 insert into orenzaa_private.market(kind,uid,body,amount)values('payment',agent,'{"product":"recharge"}',2500);
 perform public.marketplace('unlock',jsonb_build_object('id',l,'price',1537.8,'exclusive',true));
 end if;
end loop;
if (select sum(amount) from orenzaa_private.market where kind='credit' and uid=u)<>1311.34 then raise exception 'Reward mismatch';end if;
if (select count(*) from orenzaa_private.market where kind='credit' and body->>'source'='dossier' and amount=70)<>5 or (select count(*) from orenzaa_private.market where kind='payment' and body->>'platform'='29')<>5 or (select count(*) from orenzaa_private.market where kind='payment' and body->>'platform'='99')<>1 then raise exception 'Wrong partner or direct payment split';end if;
if (select sum((body->>'platform')::numeric) from orenzaa_private.market where kind='payment' and body->>'product'='dossier')<>244 then raise exception 'Split mismatch';end if;

perform set_config('request.jwt.claim.sub','',true);
x:=jsonb_build_object('mobile','9000000001','name','Cold buyer','city','Lucknow','consent',true,'ticket',repeat('b',64),'category','Rent');
l:=(public.marketplace('capture',x)->>'id')::uuid;
update orenzaa_private.market set created=now()-interval '45 minutes' where id=l;
perform set_config('request.jwt.claim.sub',adm::text,true);
perform public.marketplace('admin',jsonb_build_object('action','approve','id',l));
k:=0;
for agent in select id from profiles where expert_registered limit 4 loop
 k:=k+1;
 perform set_config('request.jwt.claim.sub',agent::text,true);
 insert into orenzaa_private.market(kind,uid,body,amount)values('payment',agent,'{"product":"recharge"}',1000);
 begin
  perform public.marketplace('unlock',jsonb_build_object('id',l,'price',99.50));
  if k>3 then raise exception 'Exceeded dealer limit';end if;
 exception when others then
  if k<=3 or sqlerrm<>'No places available' then raise;end if;
 end;
end loop;
perform set_config('request.jwt.claim.sub',adm::text,true);
perform public.marketplace('view');
perform public.marketplace('ads','{"amount":20,"reference":"test-ad"}');
delete from orenzaa_private.legacy_bonus where uid=u;
if (orenzaa_private.month_stats(u)->>'buyers')::int<>5 then raise exception 'Buyer count';end if;
if (orenzaa_private.month_stats(u)->>'revenue')::numeric<>2032.80 then raise exception 'Revenue mismatch';end if;
select id into l from orenzaa_private.market where kind='lead' and body->>'partner'='ORZ-QA-1000' and body->>'exclusive' is distinct from 'true' limit 1;
delete from orenzaa_private.market where uid=u and body->>'source'='milestone';
update profiles set verification_status='pending' where id=agent;
perform set_config('request.jwt.claim.sub',agent::text,true);
if exists(select from jsonb_array_elements(public.marketplace('view')->'leads') j where j->>'id'=l::text) then raise exception 'Unverified dealer saw lead';end if;
update profiles set verification_status='verified' where id=agent;
insert into orenzaa_private.market(kind,uid,body,amount)values('payment',agent,'{"product":"recharge"}',2500);
perform public.marketplace('unlock',jsonb_build_object('id',l,'price',1537.8,'exclusive',true));
perform public.marketplace('unlock',jsonb_build_object('id',l,'price',1537.8,'exclusive',true));
if (select count(*) from orenzaa_private.market where uid=u and body->>'source'='milestone')<>1 then raise exception 'Missing monthly bonus';end if;
perform public.marketplace('refund','{"secret":"local-test","payment":"pay1","reference":"rfnd1","amount":99}');
perform public.marketplace('refund','{"secret":"local-test","payment":"pay1","reference":"rfnd1","amount":99}');
if (select count(*) from orenzaa_private.market where kind='refund')<>1 then raise exception 'Duplicate refund';end if;
if k<>4 then raise exception 'Missing dealers';end if;
end $$;
rollback;
