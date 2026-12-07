alter table public.profiles add column partner_id text unique;
create sequence orenzaa_private.partner_number start 1001;
create or replace function orenzaa_private.assign_partner_code() returns trigger
language plpgsql security definer set search_path='' as $$
declare allowed boolean;
begin
  allowed := (auth.uid() is null and coalesce(current_setting('role',true),'none') not in ('anon','authenticated'))
    or exists(select 1 from auth.users where id=auth.uid() and email='tellitorg1@gmail.com' and email_confirmed_at is not null);
  if TG_OP='INSERT' then
    if (coalesce(new.is_partner,false) or new.partner_id is not null) and not allowed then raise exception 'Partner approval requires admin'; end if;
  else
    if (new.is_partner,new.partner_id) is distinct from (old.is_partner,old.partner_id) and not allowed then raise exception 'Partner approval requires admin'; end if;
    if old.partner_id is not null then new.partner_id:=old.partner_id; end if;
  end if;
  if new.is_partner and new.partner_id is null then
    new.partner_id:='ORZ-' || case lower(coalesce(new.city,'')) when 'lucknow' then 'LKO' when 'delhi' then 'DEL' when 'gurugram' then 'GGN' when 'gurgaon' then 'GGN' else 'IND' end || '-' || nextval('orenzaa_private.partner_number'::regclass)::text;
  end if;
  return new;
end $$;
revoke all on function orenzaa_private.assign_partner_code() from public,anon,authenticated;
create trigger assign_partner_code before insert or update on public.profiles for each row execute function orenzaa_private.assign_partner_code();
update public.profiles set is_partner=true where is_partner=true;

create table orenzaa_private.referral_tokens (
  token uuid primary key default gen_random_uuid(), partner_id text not null references public.profiles(partner_id),
  expires_at timestamptz not null default now()+interval '90 days'
);
create table orenzaa_private.buyer_attribution (
  buyer_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null references orenzaa_private.referral_tokens(token)
);
alter table orenzaa_private.referral_tokens enable row level security;
alter table orenzaa_private.buyer_attribution enable row level security;
revoke all on orenzaa_private.referral_tokens, orenzaa_private.buyer_attribution from public,anon,authenticated;

create or replace function orenzaa_private.capture_partner_referral(code text, previous_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare chosen orenzaa_private.referral_tokens; partner uuid;
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended('ref:'||auth.uid()::text,0));
    select t.* into chosen from orenzaa_private.buyer_attribution a join orenzaa_private.referral_tokens t using(token)
      join public.profiles p on p.partner_id=t.partner_id and p.is_partner and p.id<>auth.uid()
      where a.buyer_id=auth.uid() and t.expires_at>now();
  end if;
  if chosen.token is null then
    select t.* into chosen from orenzaa_private.referral_tokens t join public.profiles p on p.partner_id=t.partner_id and p.is_partner
      where t.token=previous_token and t.expires_at>now() and (auth.uid() is null or p.id<>auth.uid());
  end if;
  if chosen.token is null then
    select id into partner from public.profiles where partner_id=code and is_partner and (auth.uid() is null or id<>auth.uid());
    if partner is null then return null; end if;
    insert into orenzaa_private.referral_tokens(partner_id) values(code) returning * into chosen;
  end if;
  if auth.uid() is not null then
    insert into orenzaa_private.buyer_attribution values(auth.uid(),chosen.token) on conflict(buyer_id) do update set token=excluded.token;
  end if;
  return jsonb_build_object('token',chosen.token,'partnerId',chosen.partner_id,'expiresAt',chosen.expires_at);
end $$;
revoke all on function orenzaa_private.capture_partner_referral(text,uuid) from public;
grant usage on schema orenzaa_private to anon,authenticated;
grant execute on function orenzaa_private.capture_partner_referral(text,uuid) to anon,authenticated;
create or replace function public.capture_partner_referral(code text default null, previous_token uuid default null) returns jsonb
language sql security invoker set search_path='' as $$ select orenzaa_private.capture_partner_referral(code,previous_token) $$;
revoke all on function public.capture_partner_referral(text,uuid) from public;
grant execute on function public.capture_partner_referral(text,uuid) to anon,authenticated;

alter table public.leads add column partner_id text references public.profiles(partner_id), add column attribution_token uuid;
create or replace function orenzaa_private.attach_partner_attribution() returns trigger
language plpgsql security definer set search_path='' as $$
declare attribution jsonb;
begin
  if TG_OP='UPDATE' then
    if (new.partner_id,new.referrer_id,new.attribution_token) is distinct from (old.partner_id,old.referrer_id,old.attribution_token) then raise exception 'Referral attribution is locked'; end if;
    return new;
  end if;
  if auth.uid() is null or new.user_id is distinct from auth.uid() then raise exception 'Authenticated buyer required'; end if;
  attribution:=orenzaa_private.capture_partner_referral(null,new.attribution_token);
  new.partner_id:=attribution->>'partnerId';
  new.attribution_token:=(attribution->>'token')::uuid;
  new.referrer_id:=null;
  if new.partner_id is not null then select id into new.referrer_id from public.profiles where partner_id=new.partner_id and is_partner and id<>new.user_id; end if;
  return new;
end $$;
revoke all on function orenzaa_private.attach_partner_attribution() from public,anon,authenticated;
create trigger ab_partner_attribution before insert or update on public.leads for each row execute function orenzaa_private.attach_partner_attribution();

alter table public.vip_passes drop constraint vip_passes_pass_id_check;
alter table public.vip_passes add constraint vip_passes_pass_id_check check(pass_id ~ '^(ORZ-VIP-[0-9]{8}-[A-F0-9]{4}|VIP-[A-F0-9]{12})$');
alter table public.vip_passes add column builder_name text, add column property_location text, add column property_name text,
  add column partner_id text references public.profiles(partner_id), add column verification_code uuid not null default gen_random_uuid() unique;
update public.vip_passes v set builder_name=p.builder, property_location=concat_ws(', ',p.locality,p.sector,p.city), property_name=p.title
from public.properties p where p.id=v.property_id;
create or replace function orenzaa_private.finalize_vip_pass() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.visit_date is null then return new; end if;
  if new.disclaimer_accepted_at is null then raise exception 'Buyer safety disclaimer acceptance is required'; end if;
  new.vip_pass_id:='VIP-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  return new;
end $$;
revoke all on function orenzaa_private.finalize_vip_pass() from public,anon,authenticated;
create or replace function orenzaa_private.enrich_vip_pass() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or new.buyer_user_id is distinct from auth.uid() then raise exception 'Authenticated buyer required'; end if;
  select builder,concat_ws(', ',locality,sector,city),title into new.builder_name,new.property_location,new.property_name from public.properties where id=new.property_id;
  select partner_id into new.partner_id from public.leads where id=new.lead_id;
  return new;
end $$;
revoke all on function orenzaa_private.enrich_vip_pass() from public,anon,authenticated;
create trigger enrich_vip_pass before insert on public.vip_passes for each row execute function orenzaa_private.enrich_vip_pass();

-- Public verification exposes only pass authenticity and project/status, never buyer or partner data.
create or replace function orenzaa_private.verify_visit_pass(code uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',v.pass_id,'project',v.property_name,'status',
    case l.status when 'Visit Fixed' then 'Visit Slot Confirmed' when 'Visited' then 'Visited' when 'Closed' then 'Deal Done' when 'Deal Done' then 'Deal Done' when 'Lost' then 'Enquiry Closed' when 'Not Interested' then 'Enquiry Closed' else 'Request Received' end)
  from public.vip_passes v join public.leads l on l.id=v.lead_id where v.verification_code=code
$$;
revoke all on function orenzaa_private.verify_visit_pass(uuid) from public;
grant execute on function orenzaa_private.verify_visit_pass(uuid) to anon,authenticated;
create or replace function public.verify_visit_pass(code uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select orenzaa_private.verify_visit_pass(code) $$;
revoke all on function public.verify_visit_pass(uuid) from public;
grant execute on function public.verify_visit_pass(uuid) to anon,authenticated;
