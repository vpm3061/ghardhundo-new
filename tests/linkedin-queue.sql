-- Run in a rollback transaction. No tokens or real posts are created.
begin;
create or replace function orenzaa_social.dispatch(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$ begin return; end $$;
do $$
declare p uuid; j uuid; value jsonb; admin_id uuid;
begin
  if exists(select 1 from orenzaa_social.connection) then raise exception 'Run before a real account is connected'; end if;
  begin
    perform public.linkedin_admin('status');
    raise exception 'Missing admin authorization check';
  exception when insufficient_privilege then null; end;
  begin
    perform public.linkedin_worker('wrong','claim',gen_random_uuid());
    raise exception 'Missing worker authorization check';
  exception when insufficient_privilege then null; end;
  select id into admin_id from auth.users where email='tellitorg1@gmail.com';
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  perform public.linkedin_admin('save',jsonb_build_object('author','urn:li:person:test','name','Test','token','encrypted-test','worker_key',repeat('f',64),'expires_at',now()+interval '1 hour'));
  select id into p from public.properties where is_active and media_review_status='approved' and cardinality(photos)>0 limit 1;
  if p is null then raise exception 'No approved fixture available'; end if;
  update public.properties set is_active=false where id=p;
  update public.properties set is_active=true where id=p;
  select id into j from orenzaa_social.jobs where property_id=p and automatic;
  if j is null then raise exception 'Publication did not enqueue'; end if;
  update public.properties set is_active=false where id=p;
  update public.properties set is_active=true where id=p;
  if (select count(*) from orenzaa_social.jobs where property_id=p and automatic)<>1 then raise exception 'Duplicate automatic post'; end if;
  value:=public.linkedin_worker(repeat('f',64),'claim',j);
  if value->'property'->>'id'<>p::text or value->'property' ? 'owner_contact' then raise exception 'Invalid worker payload'; end if;
  if public.linkedin_worker(repeat('f',64),'claim',j) is not null then raise exception 'Duplicate claim'; end if;
  if public.linkedin_worker(repeat('f',64),'submitting',j)<>'true'::jsonb then raise exception 'Submit transition failed'; end if;
  perform public.linkedin_worker(repeat('f',64),'finish',j,'{"state":"posted","post_id":"urn:li:share:123"}'::jsonb);
  if (select state from orenzaa_social.jobs where id=j)<>'posted' then raise exception 'Post result not saved'; end if;
  value:=public.linkedin_admin('status');
  if (value->'connection') ? 'token' or (value->'connection') ? 'worker_key' then raise exception 'Status leaks secrets'; end if;
  perform public.linkedin_admin('disconnect');
  if exists(select 1 from orenzaa_social.connection) then raise exception 'Disconnect retained connection'; end if;
end $$;
rollback;
