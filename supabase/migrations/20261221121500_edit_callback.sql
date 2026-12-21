create function orenzaa_private.edit_callback(b jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r orenzaa_private.market;
 cat text;
begin
 select * into r from orenzaa_private.market
 where id=(b->>'id')::uuid and kind='lead' and state='pending'
 and body->>'phase' in ('contact','qualified','checkout')
 and body->>'ticket'=b->>'ticket' and length(b->>'ticket')=64
 and (uid is null or uid=auth.uid()) for update;
 if not found or exists(select from orenzaa_private.market where kind='block' and uid=auth.uid()) then
  raise exception 'This request can no longer be edited.';
 end if;
 if b->>'action'='answers' then
  update orenzaa_private.market set body=jsonb_set(body,'{phase}','"contact"') where id=r.id;
  perform orenzaa_private.marketplace('qualify',b);
  if r.body->>'phase'='checkout' then
   update orenzaa_private.market set body=body||jsonb_build_object('phase','checkout','document',r.body->'document') where id=r.id;
  end if;
  return jsonb_build_object('ready',(select body->>'document' is not null from orenzaa_private.market where id=r.id));
 end if;
 if coalesce(b->>'mobile','')!~'^[6-9][0-9]{9}$' or length(trim(coalesce(b->>'name',''))) not between 2 and 80 or b->>'consent' is distinct from 'true' then
  raise exception 'Check your contact details and consent.';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(b->>'mobile',42));
 if (select count(*) from orenzaa_private.market where kind='lead' and id<>r.id and body->>'phone'=b->>'mobile' and created>now()-interval '1 hour')>=5 then raise exception 'Please try again later';end if;
 cat:=r.body->>'category';
 if r.body->>'property' is null then
  cat:=b->>'category';
  if coalesce(cat,'') not in ('Sale','Luxury','Rent') or length(trim(coalesce(b->>'city',''))) not between 1 and 60 then raise exception 'Choose a requirement and city.';end if;
  if cat<>r.body->>'category' then
   r.body:=(r.body-'timeline'-'funding'-'purpose')||'{"tier":"COLD","phase":"contact"}';
  end if;
  r.body:=r.body||jsonb_build_object('category',cat,'city',trim(b->>'city'));
 end if;
 update orenzaa_private.market set body=r.body||jsonb_build_object('name',trim(b->>'name'),'phone',b->>'mobile') where id=r.id;
 return jsonb_build_object('category',cat);
end $$;
revoke all on function orenzaa_private.edit_callback(jsonb) from public;
grant execute on function orenzaa_private.edit_callback(jsonb) to anon,authenticated;
create function public.edit_callback(b jsonb) returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.edit_callback(b) $$;
revoke all on function public.edit_callback(jsonb) from public;
grant execute on function public.edit_callback(jsonb) to anon,authenticated;
