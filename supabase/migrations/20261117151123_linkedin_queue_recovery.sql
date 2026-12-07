create extension if not exists pg_cron with schema pg_catalog;
create or replace function orenzaa_social.dispatch(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare secret text;
begin
  select worker_key into secret from orenzaa_social.connection where id;
  if secret is not null then
    perform net.http_post(url := 'https://orenzaa.com/api/linkedin/worker',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||secret),
      body := jsonb_build_object('id',p_id), timeout_milliseconds := 10000);
  end if;
exception when others then return;
end $$;
revoke all on function orenzaa_social.dispatch(uuid) from public,anon,authenticated;

create function orenzaa_social.recover_queue() returns void
language plpgsql security definer set search_path='' as $$
declare job record;
begin
  if not exists(select 1 from orenzaa_social.connection) then return; end if;
  -- Do not retry jobs that might already have reached LinkedIn.
  update orenzaa_social.jobs set state='unknown',error='Worker interrupted. Check LinkedIn before sharing again.',updated_at=now()
    where state in ('processing','submitting') and updated_at<now()-interval '5 minutes';
  for job in select id from orenzaa_social.jobs where state='queued' and updated_at<now()-interval '1 minute' order by created_at limit 10 for update skip locked loop
    update orenzaa_social.jobs set updated_at=now() where id=job.id;
    perform orenzaa_social.dispatch(job.id);
  end loop;
end $$;
revoke all on function orenzaa_social.recover_queue() from public,anon,authenticated;
select cron.schedule('orenzaa-linkedin-queue','* * * * *','select orenzaa_social.recover_queue()');
