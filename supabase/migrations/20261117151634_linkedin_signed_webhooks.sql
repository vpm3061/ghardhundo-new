-- pg_net is a platform-managed schema. Use a job-specific HMAC, never a reusable
-- credential, in its transient request queue. Duplicate deliveries are safe.
create or replace function orenzaa_social.dispatch(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare secret text; signature text;
begin
  select worker_key into secret from orenzaa_social.connection where id;
  if secret is not null then
    signature := encode(extensions.hmac(p_id::text, secret, 'sha256'),'hex');
    perform net.http_post(url := 'https://orenzaa.com/api/linkedin/worker',
      headers := jsonb_build_object('Content-Type','application/json','X-Orenzaa-Signature',signature),
      body := jsonb_build_object('id',p_id), timeout_milliseconds := 10000);
  end if;
exception when others then return;
end $$;
revoke all on function orenzaa_social.dispatch(uuid) from public,anon,authenticated;
