create function orenzaa_private.discovery_report(days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare since_at timestamptz;
begin
 if not coalesce(orenzaa_private.expert_admin(),false) or exists(select from orenzaa_private.market where uid=auth.uid() and kind='block') then raise exception 'Admin access required';end if;
 if days is null or days not in (1,7,30,90) then raise exception 'Invalid period';end if;
 since_at:=((now() at time zone 'Asia/Kolkata')::date-(days-1))::timestamp at time zone 'Asia/Kolkata';
 return (with events as (
 select property_id::text pid,'impression' event,count(*) n from public.property_impressions where impressed_at>=since_at group by 1
 union all select property_id::text,'view',count(*) from public.property_views where viewed_at>=since_at group by 1
 union all select body->>'property','lead',count(*) from orenzaa_private.market where kind='lead' and created>=since_at group by 1
 union all select body->>'property','referred',count(*) from orenzaa_private.market where kind='lead' and created>=since_at and body->>'partner' is not null group by 1
 union all select l.body->>'property','paid',count(*) from orenzaa_private.market t join orenzaa_private.market l on l.id::text=t.body->>'lead' where t.kind='payment' and t.body->>'product'='dossier' and t.state='captured' and t.created>=since_at group by 1
 union all select l.body->>'property','unlocks',count(*) from orenzaa_private.market t join orenzaa_private.market l on l.id::text=t.body->>'lead' where t.kind='unlock' and t.created>=since_at group by 1
 ), totals as (select pid,jsonb_object_agg(event,n) metrics from events group by pid)
 select coalesce(jsonb_agg(metrics||jsonb_build_object('title',coalesce(p.title,case when pid is null then 'General enquiries' else 'Removed listing' end),'id',coalesce(pid,'general')) order by (metrics->>'lead')::int desc nulls last,(metrics->>'view')::int desc nulls last),'[]') from totals left join public.properties p on p.id::text=pid);
end $$;
create function public.discovery_report(days integer) returns jsonb language sql stable security invoker set search_path='' as $$ select orenzaa_private.discovery_report(days) $$;
revoke all on function public.discovery_report(integer),orenzaa_private.discovery_report(integer) from public,anon;
grant execute on function public.discovery_report(integer),orenzaa_private.discovery_report(integer) to authenticated;
