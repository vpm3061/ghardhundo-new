create extension if not exists pg_net with schema extensions;
create schema if not exists orenzaa_social;
revoke all on schema orenzaa_social from public;
grant usage on schema orenzaa_social to anon, authenticated;

create table orenzaa_social.connection (
  id boolean primary key default true check (id),
  author text not null,
  display_name text not null,
  token text not null,
  worker_key text not null check (length(worker_key)=64),
  expires_at timestamptz not null,
  auto_post boolean not null default true,
  connected_at timestamptz not null default now()
);
create table orenzaa_social.jobs (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  automatic boolean not null default false,
  state text not null default 'queued' check (state in ('queued','processing','submitting','posted','failed','unknown','cancelled')),
  post_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index linkedin_once_per_property on orenzaa_social.jobs(property_id) where automatic;
create index linkedin_jobs_created on orenzaa_social.jobs(created_at desc);
alter table orenzaa_social.connection enable row level security;
alter table orenzaa_social.jobs enable row level security;
revoke all on all tables in schema orenzaa_social from public, anon, authenticated;

create function orenzaa_social.dispatch(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare secret text;
begin
  select worker_key into secret from orenzaa_social.connection where id;
  if secret is not null then
    perform net.http_post(url := 'https://orenzaa.com/api/linkedin/worker',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||secret),
      body := jsonb_build_object('id',p_id), timeout_milliseconds := 1000);
  end if;
exception when others then
  -- The queued job is retained; publication itself must not fail on network issues.
  return;
end $$;
revoke all on function orenzaa_social.dispatch(uuid) from public, anon, authenticated;

create function orenzaa_social.on_publish() returns trigger
language plpgsql security definer set search_path='' as $$
declare job_id uuid;
begin
  if not new.is_active or new.media_review_status is distinct from 'approved' then return new; end if;
  if tg_op='UPDATE' then
    if old.is_active and old.media_review_status='approved' then return new; end if;
  end if;
  if not exists(select 1 from orenzaa_social.connection where auto_post and expires_at>now()) then return new; end if;
  insert into orenzaa_social.jobs(property_id,automatic) values(new.id,true)
    on conflict do nothing returning id into job_id;
  if job_id is not null then perform orenzaa_social.dispatch(job_id); end if;
  return new;
end $$;
revoke all on function orenzaa_social.on_publish() from public, anon, authenticated;
create trigger linkedin_on_publish after insert or update of is_active,media_review_status on public.properties
for each row execute function orenzaa_social.on_publish();

create function orenzaa_social.admin(p_action text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare job_id uuid; result jsonb; row_job record;
begin
  if not exists(select 1 from auth.users where id=auth.uid() and email='tellitorg1@gmail.com' and email_confirmed_at is not null) then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  if p_action='save' then
    if (p_data->>'author') !~ '^urn:li:person:[A-Za-z0-9_-]+$' then raise exception 'Invalid author'; end if;
    update orenzaa_social.jobs set state='cancelled',error='Connection replaced',updated_at=now() where state in ('queued','processing');
    insert into orenzaa_social.connection(id,author,display_name,token,worker_key,expires_at)
      values(true,p_data->>'author',left(p_data->>'name',200),p_data->>'token',p_data->>'worker_key',(p_data->>'expires_at')::timestamptz)
      on conflict(id) do update set author=excluded.author,display_name=excluded.display_name,token=excluded.token,worker_key=excluded.worker_key,expires_at=excluded.expires_at,connected_at=now();
  elsif p_action='disconnect' then
    delete from orenzaa_social.connection;
    update orenzaa_social.jobs set state='cancelled',error='Disconnected',updated_at=now() where state in ('queued','processing');
  elsif p_action='toggle' then
    update orenzaa_social.connection set auto_post=(p_data->>'enabled')::boolean;
    if not (p_data->>'enabled')::boolean then
      update orenzaa_social.jobs set state='cancelled',error='Auto-post paused',updated_at=now() where automatic and state in ('queued','processing');
    end if;
  elsif p_action='share' then
    perform pg_advisory_xact_lock(hashtextextended('linkedin-share:'||(p_data->>'property_id'),0));
    if not exists(select 1 from orenzaa_social.connection where expires_at>now()) then raise exception 'Reconnect LinkedIn'; end if;
    if not exists(select 1 from public.properties where id=(p_data->>'property_id')::uuid and is_active and media_review_status='approved' and cardinality(photos)>0) then raise exception 'An approved active listing with a photo is required'; end if;
    -- A double click cannot publish twice. Deliberate later shares remain possible.
    select id into job_id from orenzaa_social.jobs where property_id=(p_data->>'property_id')::uuid and created_at>now()-interval '2 minutes' order by created_at desc limit 1;
    if job_id is null then
      insert into orenzaa_social.jobs(property_id) values((p_data->>'property_id')::uuid) returning id into job_id;
      perform orenzaa_social.dispatch(job_id);
    end if;
    return jsonb_build_object('id',job_id);
  elsif p_action='drain' then
    for row_job in select id from orenzaa_social.jobs where state='queued' order by created_at limit 10 loop
      perform orenzaa_social.dispatch(row_job.id);
    end loop;
  elsif p_action<>'status' then raise exception 'Unknown action';
  end if;
  select jsonb_build_object('connected',true,'name',display_name,'expires_at',expires_at,'auto_post',auto_post) into result from orenzaa_social.connection;
  return jsonb_build_object('connection',coalesce(result,'{"connected":false}'::jsonb),
    'jobs',coalesce((select jsonb_agg(j) from (select x.id,x.property_id,x.state,x.post_id,x.error,x.created_at,x.updated_at,p.title from orenzaa_social.jobs x join public.properties p on p.id=x.property_id order by x.created_at desc limit 50) j),'[]'::jsonb));
end $$;
revoke all on function orenzaa_social.admin(text,jsonb) from public,anon;
grant execute on function orenzaa_social.admin(text,jsonb) to authenticated;
create function public.linkedin_admin(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select orenzaa_social.admin(p_action,p_data) $$;
revoke all on function public.linkedin_admin(text,jsonb) from public,anon;
grant execute on function public.linkedin_admin(text,jsonb) to authenticated;

create function orenzaa_social.worker(p_key text,p_action text,p_id uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c orenzaa_social.connection; j orenzaa_social.jobs; p jsonb;
begin
  select * into c from orenzaa_social.connection where worker_key=p_key and length(p_key)=64;
  if c.id is null then raise exception 'Forbidden' using errcode='42501'; end if;
  select * into j from orenzaa_social.jobs where id=p_id for update;
  if j.id is null then return null; end if;
  if p_action='claim' then
    if j.state<>'queued' then return null; end if;
    if j.automatic and not c.auto_post then return null; end if;
    update orenzaa_social.jobs set state='processing',updated_at=now() where id=p_id;
    select jsonb_build_object('id',id,'title',title,'price_min',price_min,'monthly_rent',monthly_rent,'listing_intent',listing_intent,'super_area',super_area,'carpet_area',carpet_area,'locality',locality,'sector',sector,'city',city,'bestForBadge',"bestForBadge",'rera_number',rera_number,'photos',photos,'is_active',is_active,'media_review_status',media_review_status) into p from public.properties where id=j.property_id;
    return jsonb_build_object('property',p,'token',c.token,'author',c.author,'expires_at',c.expires_at);
  elsif p_action='submitting' then
    if j.state<>'processing' or (j.automatic and not c.auto_post) or c.expires_at<=now() or not exists(select 1 from public.properties where id=j.property_id and is_active and media_review_status='approved') then return 'false'::jsonb; end if;
    update orenzaa_social.jobs set state='submitting',updated_at=now() where id=p_id;
    return 'true'::jsonb;
  elsif p_action='finish' then
    if j.state not in ('processing','submitting') or (p_data->>'state') not in ('posted','failed','unknown') then return null; end if;
    update orenzaa_social.jobs set state=p_data->>'state',post_id=p_data->>'post_id',error=left(p_data->>'error',250),updated_at=now() where id=p_id;
  else raise exception 'Unknown action'; end if;
  return null;
end $$;
revoke all on function orenzaa_social.worker(text,text,uuid,jsonb) from public;
grant execute on function orenzaa_social.worker(text,text,uuid,jsonb) to anon,authenticated;
create function public.linkedin_worker(p_key text,p_action text,p_id uuid,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select orenzaa_social.worker(p_key,p_action,p_id,p_data) $$;
revoke all on function public.linkedin_worker(text,text,uuid,jsonb) from public;
grant execute on function public.linkedin_worker(text,text,uuid,jsonb) to anon,authenticated;
