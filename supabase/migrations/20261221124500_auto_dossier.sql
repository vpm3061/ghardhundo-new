-- Keep uploaded files outside public listing rows. Access goes through a paid receipt.
create table orenzaa_private.price_sheets (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties on delete cascade,
 admin_override boolean not null,
 uploaded_at timestamptz not null default clock_timestamp(),
 pdf bytea not null check(octet_length(pdf) between 12 and 3145728)
);
alter table orenzaa_private.price_sheets enable row level security;
revoke all on orenzaa_private.price_sheets from public,anon,authenticated;
create index price_sheets_lookup on orenzaa_private.price_sheets(property_id,admin_override desc,uploaded_at desc);

create function orenzaa_private.upload_price_sheet(listing uuid, payload text)
returns void language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 admin_upload boolean:=coalesce(orenzaa_private.expert_admin(),false);
 data bytea;
begin
 if actor is null or exists(select from orenzaa_private.market where kind='block' and uid=actor)
 or not exists(select from public.properties where id=listing and (admin_upload or created_by=actor or listed_by=actor))
 then raise exception 'Listing access required'; end if;
 if length(payload)>4194304 then raise exception 'PDF too large'; end if;
 data:=decode(payload,'base64');
 if substring(data from 1 for 5)<>convert_to('%PDF-','UTF8') or position(convert_to('%%EOF','UTF8') in data)=0 then raise exception 'Invalid PDF'; end if;
 perform pg_advisory_xact_lock(hashtextextended(listing::text,43));
 if not admin_upload and exists(select from orenzaa_private.price_sheets where property_id=listing and admin_override)
 then raise exception 'An admin manages the official price sheet for this property.';end if;
 delete from orenzaa_private.price_sheets where property_id=listing;
 insert into orenzaa_private.price_sheets(property_id,admin_override,pdf) values(listing,admin_upload,data);
end $$;
create function public.upload_price_sheet(listing uuid,payload text) returns void language sql security invoker set search_path='' as $$
 select orenzaa_private.upload_price_sheet(listing,payload)
$$;
revoke all on function public.upload_price_sheet(uuid,text),orenzaa_private.upload_price_sheet(uuid,text) from public,anon;
grant execute on function public.upload_price_sheet(uuid,text),orenzaa_private.upload_price_sheet(uuid,text) to authenticated;

-- Snapshot only public listing details, never owner contact data.
create function orenzaa_private.dossier_snapshot(p public.properties) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
 'base',case when p.listing_intent='rent' then p.monthly_rent else p.price_min end,
 'intent',p.listing_intent,'rera',p.rera_number,'status',p.status,
 'pillar',p.property_pillar,'category',p.property_category,
 'location',concat_ws(', ',nullif(p.locality,''),nullif(p.sector,''),p.city),
 'super',p.super_area,'carpet',p.carpet_area,'yards',p.plot_area_sqyard,
 'maintenance',p.maintenance_estimate,'legal',p.legal_fees_estimate,
 'government',p.government_charges_estimate,'other',p.other_charges_estimate,
 'deposit',p.security_deposit_amount)
$$;
revoke all on function orenzaa_private.dossier_snapshot(public.properties) from public,anon,authenticated;

-- Retain existing checkout signature, eligibility, referral and payment checks.
do $migration$
declare
 src text:=pg_get_functiondef('orenzaa_private.marketplace(text,jsonb)'::regprocedure);
 old_receipt text:=$needle$return r.body->'document'||jsonb_build_object('property',r.body->>'property','title',r.body->>'title','city',r.body->>'city');$needle$;
begin
 if position(old_receipt in src)=0 or position('select d.body into doc' in src)=0 then raise exception 'Unexpected marketplace version';end if;
 src:=regexp_replace(src,'select d\.body into doc [^;]+;', $snapshot$
 select orenzaa_private.dossier_snapshot(pp) into doc from public.properties pp
 where pp.id::text=r.body->>'property' and pp.is_active and pp.media_review_status is distinct from 'rejected'
 and (case when pp.listing_intent='rent' then pp.monthly_rent else pp.price_min end)>0;
 $snapshot$);
 src:=replace(src,old_receipt,$receipt$
 if b->>'file'='official' then
  return (select to_jsonb(encode(pdf,'base64')) from orenzaa_private.price_sheets where property_id::text=r.body->>'property' order by uploaded_at desc limit 1);
 end if;
 return r.body->'document'||jsonb_build_object('property',r.body->>'property','title',r.body->>'title','city',r.body->>'city',
 'official',exists(select from orenzaa_private.price_sheets where property_id::text=r.body->>'property'));
 $receipt$);
 src:=replace(src,'''downloaded'',body->''downloaded''','''downloaded'',body->''downloaded'',''official'',exists(select from orenzaa_private.price_sheets s where s.property_id::text=body->>''property'')');
 if position('select d.body into doc' in src)>0 then raise exception 'Snapshot installation failed';end if;
 execute src;
end $migration$;
