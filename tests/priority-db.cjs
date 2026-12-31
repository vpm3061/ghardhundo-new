// Requires @electric-sql/pglite 0.6.3. Uses only a fresh in-memory database.
const { PGlite } = require('@electric-sql/pglite')
const fs = require('fs')
const read = (f) =>
  fs.readFileSync('supabase/migrations/' + f + '.sql', 'utf8').trim()
;(async () => {
  const db = new PGlite()
  await db.exec(`create schema auth;create schema orenzaa_private;create role anon;create role authenticated;
create table auth.users(id uuid,email text);
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function orenzaa_private.expert_admin() returns boolean language sql as $$select exists(select from auth.users where id=auth.uid() and email='tellitorg1@gmail.com')$$;
create table profiles(id uuid primary key,role text,signup_role text,is_partner boolean,partner_id text,expert_registered boolean,full_name text,email text,verification_status text,city text,operating_locations text,business_name text,rera_number text);
create table properties(id uuid primary key default gen_random_uuid(),title text,listing_intent text,is_active boolean,price_min numeric,monthly_rent numeric,rera_number text,city text,created_by uuid,listed_by uuid,status text,property_pillar text,property_category text,locality text,sector text,super_area numeric,carpet_area numeric,plot_area_sqyard numeric,maintenance_estimate numeric,legal_fees_estimate numeric,government_charges_estimate numeric,other_charges_estimate numeric,security_deposit_amount numeric,media_review_status text);
create table orenzaa_private.partner_members(user_id uuid,full_name text);
create table orenzaa_private.partner_kyc(user_id uuid,status text);
create table orenzaa_private.referral_tokens(token uuid,partner_id text,expires_at timestamptz);
create table orenzaa_private.removed_experts(profile_id uuid);
create function orenzaa_private.finish_signup(form jsonb) returns text language sql as $$ select 'test' $$;
insert into auth.users values(gen_random_uuid(),'tellitorg1@gmail.com');
insert into public.profiles(id,expert_registered,verification_status) select gen_random_uuid(),true,'verified' from generate_series(1,4);
`)
  await db.exec(read('20261218112701_marketplace'))
  const core = read('20261218113338_market_workflow')
  await db.exec(
    core.slice(
      core.indexOf('create or replace function orenzaa_private.marketplace'),
    ),
  )
  await db.exec(read('20261218154459_admin_account_counts'))
  await db.exec(
    read('20261220193622_priority_market').replace(
      /'df3e632b[0-9a-f]+'/g,
      "encode(sha256(convert_to('local-test','UTF8')),'hex')",
    ),
  )
  await db.exec(`begin;do $$ declare u uuid; l uuid; adm uuid; x jsonb; k int;begin
select id into adm from auth.users where email='tellitorg1@gmail.com';
x:=jsonb_build_object('mobile','9000000000','name','Tester','consent',true,'ticket',repeat('a',64));
l:=(public.marketplace('capture',x)->>'id')::uuid;
x:=x||jsonb_build_object('id',l,'timeline','Within 15 Days','funding','Self-Funded / Ready Capital','purpose','Investment');
perform public.marketplace('qualify',x);
perform public.marketplace('skip',x);
perform set_config('request.jwt.claim.sub',adm::text,true);
perform public.marketplace('admin',jsonb_build_object('action','approve','id',l));
perform public.marketplace('view');
for u in select id from public.profiles where expert_registered limit 1 loop
 perform set_config('request.jwt.claim.sub',u::text,true);
 insert into orenzaa_private.market(kind,uid,body,amount) values('payment',u,'{"product":"recharge"}',1000);
 perform public.marketplace('unlock',jsonb_build_object('price',877.8,'id',l,'exclusive',true));
 if (public.marketplace('view')->>'balance')::numeric<>122.2 then raise exception 'wrong debit';end if;
end loop;
end $$;select true ok;rollback;`)
  console.log('Guest and exclusive pricing passed')
  await db.exec(read('20261221121500_edit_callback'))
  await db.exec(read('20261221124500_auto_dossier'))
  await db.exec(read('20261221141500_callback_progress'))
  await db.exec(read('20261230090000_routing_ledger').replace(/'df3e632b[0-9a-f]+'/g,"encode(sha256(convert_to('local-test','UTF8')),'hex')"))
  await db.exec("update profiles set city='Lucknow' where expert_registered")
  await db.exec(read('20261231090000_dossier_reward'))
  await db.exec(fs.readFileSync('tests/priority.sql', 'utf8').trim())
  console.log('Referral splits, dealer cap and monthly reward passed')
  await db.exec('create table property_views(property_id uuid,viewed_at timestamptz);create table property_impressions(property_id uuid,impressed_at timestamptz)')
  await db.exec(read('20261230120000_discovery_report'))
  await db.exec(`do $check$ begin
    begin
      perform public.discovery_report(7);
      raise exception 'Unexpected non-admin access';
    exception when others then if sqlerrm<>'Admin access required' then raise;end if;end;
    perform set_config('request.jwt.claim.sub',(select id::text from auth.users limit 1),true);
    insert into property_views values(gen_random_uuid(),now()),(gen_random_uuid(),now()-interval '10 days');
    if jsonb_array_length(public.discovery_report(7))<>1 or jsonb_array_length(public.discovery_report(30))<>2 then raise exception 'Period error';end if;
  end $check$;`)
  console.log('Report periods and admin guard passed')
  await db.close()
})().catch((e) => {
  console.log(e.message, e.where?.slice(0, 400), e.position)
  process.exitCode = 1
})
