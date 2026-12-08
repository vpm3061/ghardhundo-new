-- Partner enrollment and payout identities stay outside the public Data API.
create table orenzaa_private.partner_members (
 user_id uuid primary key references public.profiles(id), full_name text not null, phone text not null,
 whatsapp_number text not null, city text not null, background text not null,
 terms_version text not null default '2026-12-08', terms_text text not null,
 terms_accepted_at timestamptz not null default now(), joined_at timestamptz not null default now()
);
create table orenzaa_private.partner_kyc (
 user_id uuid primary key references public.profiles(id), pan text not null,
 account_holder text, account_number text, ifsc text, upi text,
 status text not null default 'submitted' check(status in ('submitted','verified')),
 submitted_at timestamptz not null default now(), verified_at timestamptz, verified_by uuid references public.profiles(id),
 revision integer not null default 1
);
create table orenzaa_private.partner_payouts (
 lead_id uuid primary key references public.leads(id), partner_user_id uuid not null references public.profiles(id),
 amount numeric(14,2) check(amount>=0 and amount<1000000000000), status text not null default 'pending' check(status in ('pending','paid')),
 platform_share_received boolean not null default false, receipt_reference text, payout_reference text,
 confirmed_by uuid references public.profiles(id), confirmed_at timestamptz, paid_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(status<>'paid' or (amount is not null and platform_share_received and nullif(trim(payout_reference),'') is not null and paid_at is not null))
);
create table orenzaa_private.partner_admin_history (
 id bigint generated always as identity primary key, partner_user_id uuid not null references public.profiles(id),
 lead_id uuid references public.leads(id), action text not null, actor uuid not null, details jsonb not null default '{}', created_at timestamptz not null default now()
);
alter table orenzaa_private.partner_members enable row level security;
alter table orenzaa_private.partner_kyc enable row level security;
alter table orenzaa_private.partner_payouts enable row level security;
alter table orenzaa_private.partner_admin_history enable row level security;
revoke all on orenzaa_private.partner_members,orenzaa_private.partner_kyc,orenzaa_private.partner_payouts,orenzaa_private.partner_admin_history from public,anon,authenticated;
create index partner_payout_owner_idx on orenzaa_private.partner_payouts(partner_user_id);
create index if not exists leads_partner_lookup_idx on public.leads(partner_id,created_at desc) where partner_id is not null;

create or replace function orenzaa_private.assign_partner_code() returns trigger language plpgsql security definer set search_path='' as $$
declare allowed boolean;
begin
 allowed := (auth.uid() is null and coalesce(current_setting('role',true),'none') not in ('anon','authenticated')) or orenzaa_private.expert_admin();
 -- Only a validated private enrollment allows self-activation; direct profile updates cannot create one.
 if not allowed and auth.uid()=new.id and new.is_partner and exists(select 1 from orenzaa_private.partner_members where user_id=auth.uid()) then
   allowed:=TG_OP='UPDATE' and not coalesce(old.is_partner,false) and old.partner_id is null and new.partner_id is null;
 end if;
 if TG_OP='INSERT' then
   if (coalesce(new.is_partner,false) or new.partner_id is not null) and not allowed then raise exception 'Partner approval requires admin or completed enrollment'; end if;
 else
   if (new.is_partner,new.partner_id) is distinct from (old.is_partner,old.partner_id) and not allowed then raise exception 'Partner approval requires admin or completed enrollment'; end if;
   if old.partner_id is not null then new.partner_id:=old.partner_id; end if;
 end if;
 if new.is_partner and new.partner_id is null then
   new.partner_id:='ORZ-'||case lower(coalesce(new.city,'')) when 'lucknow' then 'LKO' when 'ayodhya' then 'AYD' when 'gonda' then 'GDD' when 'gorakhpur' then 'GKP' when 'delhi-ncr' then 'DEL' when 'delhi' then 'DEL' when 'gurugram' then 'GGN' when 'gurgaon' then 'GGN' else 'IND' end||'-'||nextval('orenzaa_private.partner_number'::regclass)::text;
 end if;
 return new;
end $$;

create function orenzaa_private.join_partner(full_name text,phone text,whatsapp_number text,city text,background text,agree boolean) returns text
language plpgsql security definer set search_path='' as $$
declare code text; digits text; wa text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('partner:'||auth.uid()::text,0));
 select partner_id into code from public.profiles where id=auth.uid() and is_partner;
 if code is not null and exists(select 1 from orenzaa_private.partner_members where user_id=auth.uid()) then return code; end if;
 if agree is distinct from true then raise exception 'Accept the partner terms'; end if;
 if full_name is null or length(trim(full_name)) not between 2 and 100 then raise exception 'Enter your full name'; end if;
 digits:=regexp_replace(coalesce(phone,''),'[^0-9]','','g'); wa:=regexp_replace(coalesce(whatsapp_number,''),'[^0-9]','','g');
 if length(digits)=12 and left(digits,2)='91' then digits:=substr(digits,3); end if;
 if length(wa)=12 and left(wa,2)='91' then wa:=substr(wa,3); end if;
 if digits!~'^[6-9][0-9]{9}$' or wa!~'^[6-9][0-9]{9}$' then raise exception 'Enter valid Indian phone and WhatsApp numbers'; end if;
 if city is null or city not in ('Lucknow','Ayodhya','Gonda','Gorakhpur','Delhi-NCR','Others') then raise exception 'Choose a city'; end if;
 if background is null or background not in ('CA / Finance / Banker','Business / Trader','Insurance / Advisor','Creator / Community / Other') then raise exception 'Choose your network or background'; end if;
 insert into orenzaa_private.partner_members(user_id,full_name,phone,whatsapp_number,city,background,terms_text)
 values(auth.uid(),trim(full_name),'+91'||digits,'+91'||wa,city,background,'I will share only verified Orenzaa listings, make no false RERA/pricing promises or unauthorized site-visit commitments, and acknowledge that payout is settled only after property sale closure and Orenzaa receives its platform share, subject to Admin-confirmed amounts, verified payout KYC and applicable TDS rules.');
 update public.profiles set full_name=trim(join_partner.full_name),phone='+91'||digits,whatsapp_number='+91'||wa,city=join_partner.city,is_partner=true where id=auth.uid() returning partner_id into code;
 if code is null then raise exception 'Account profile unavailable'; end if;
 return code;
end $$;

create function orenzaa_private.submit_partner_kyc(pan text,account_holder text default null,account_number text default null,ifsc text default null,upi text default null) returns void
language plpgsql security definer set search_path='' as $$
declare normalized_pan text:=upper(trim(pan)); bank text:=nullif(trim(account_number),''); code text:=upper(nullif(trim(ifsc),'')); holder text:=nullif(trim(account_holder),''); upi_id text:=lower(nullif(trim(upi),''));
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p join orenzaa_private.partner_members m on m.user_id=p.id where p.id=auth.uid() and p.is_partner) then raise exception 'Join the partner portal first'; end if;
 if normalized_pan is null or normalized_pan!~'^[A-Z]{5}[0-9]{4}[A-Z]$' then raise exception 'Enter a valid PAN'; end if;
 if bank is not null or code is not null or holder is not null then
   if bank is null or bank!~'^[0-9]{9,18}$' or code is null or code!~'^[A-Z]{4}0[A-Z0-9]{6}$' or holder is null or length(holder) not between 2 and 100 then raise exception 'Complete all bank account fields correctly'; end if;
 end if;
 if upi_id is not null and (length(upi_id)>100 or upi_id!~'^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$') then raise exception 'Enter a valid UPI ID'; end if;
 if bank is null and upi_id is null then raise exception 'Enter bank details or a UPI ID'; end if;
 insert into orenzaa_private.partner_kyc(user_id,pan,account_holder,account_number,ifsc,upi) values(auth.uid(),normalized_pan,holder,bank,code,upi_id)
 on conflict(user_id) do update set pan=excluded.pan,account_holder=excluded.account_holder,account_number=excluded.account_number,ifsc=excluded.ifsc,upi=excluded.upi,status='submitted',submitted_at=now(),verified_by=null,verified_at=null,revision=orenzaa_private.partner_kyc.revision+1;
 insert into orenzaa_private.partner_admin_history(partner_user_id,action,actor) values(auth.uid(),'kyc_submitted',auth.uid());
end $$;

create function orenzaa_private.partner_closed_deal() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('Closed','Deal Done') and new.partner_id is not null then
  insert into orenzaa_private.partner_payouts(lead_id,partner_user_id) select new.id,id from public.profiles where partner_id=new.partner_id on conflict(lead_id) do nothing;
 end if; return new;
end $$;
create trigger partner_closed_deal after insert or update of status on public.leads for each row execute function orenzaa_private.partner_closed_deal();
insert into orenzaa_private.partner_payouts(lead_id,partner_user_id) select l.id,p.id from public.leads l join public.profiles p on p.partner_id=l.partner_id where l.status in ('Closed','Deal Done') on conflict do nothing;

create function orenzaa_private.get_partner_portal() returns jsonb language plpgsql security definer set search_path='' as $$
declare code text; member jsonb; kyc jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select partner_id into code from public.profiles where id=auth.uid() and is_partner;
 select to_jsonb(m) into member from orenzaa_private.partner_members m where user_id=auth.uid();
 if code is null or member is null then return jsonb_build_object('member',null,'partnerId',null,'kyc',null,'leads','[]'::jsonb); end if;
 select jsonb_build_object('status',status,'panMasked','******'||right(pan,4),'bankMasked',case when account_number is not null then 'XXXX'||right(account_number,4) end,'upiMasked',case when upi is not null then left(upi,2)||'***@'||split_part(upi,'@',2) end,'submittedAt',submitted_at) into kyc from orenzaa_private.partner_kyc where user_id=auth.uid();
 return jsonb_build_object('member',member,'partnerId',code,'kyc',kyc,'leads',coalesce((select jsonb_agg(jsonb_build_object(
  'id',l.id,'buyerLabel','User #'||upper(right(l.id::text,4)),'propertyTitle',coalesce(v.property_name,p.title,l.project_name,'Property enquiry'),
  'passId',v.pass_id,'visitDate',coalesce((v.visit_timestamp at time zone 'Asia/Kolkata')::date,l.preferred_visit_date),'slot',coalesce(v.urgency_timeline,l.urgency_timeline),
  'stage',case when pay.status='paid' then 'Paid' when l.status in ('Closed','Deal Done') and pay.confirmed_at is not null then 'Payout Pending' when l.status in ('Closed','Deal Done') then 'Deal Closed' when l.status='Visited' then 'Visited' when l.status='Visit Fixed' then 'Visit Scheduled' else 'Lead Captured' end,
  'enquiryClosed',l.status in ('Lost','Not Interested'),'amount',case when pay.confirmed_at is not null then pay.amount end,'payoutReference',case when pay.status='paid' then pay.payout_reference end,'paidAt',pay.paid_at,'createdAt',l.created_at
 ) order by l.created_at desc) from public.leads l left join public.properties p on p.id=l.property_id left join public.vip_passes v on v.lead_id=l.id left join orenzaa_private.partner_payouts pay on pay.lead_id=l.id and pay.partner_user_id=auth.uid() where l.partner_id=code),'[]'));
end $$;

create function orenzaa_private.get_admin_partner_portal() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 return jsonb_build_object('partners',coalesce((select jsonb_agg(to_jsonb(m)||jsonb_build_object('partner_id',p.partner_id,'kyc',to_jsonb(k)) order by m.joined_at desc) from orenzaa_private.partner_members m join public.profiles p on p.id=m.user_id left join orenzaa_private.partner_kyc k on k.user_id=m.user_id),'[]'),
 'payouts',coalesce((select jsonb_agg(to_jsonb(pay)||jsonb_build_object('partner_id',p.partner_id,'partner_name',coalesce(m.full_name,p.full_name),'project_name',l.project_name,'lead_status',l.status,'kyc_status',k.status) order by pay.created_at desc) from orenzaa_private.partner_payouts pay join public.profiles p on p.id=pay.partner_user_id join public.leads l on l.id=pay.lead_id left join orenzaa_private.partner_members m on m.user_id=p.id left join orenzaa_private.partner_kyc k on k.user_id=p.id),'[]'));
end $$;
create function orenzaa_private.review_partner_kyc(partner_user uuid,revision integer,verified boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 if verified is null then raise exception 'Choose a review outcome'; end if;
 update orenzaa_private.partner_kyc k set status=case when verified then 'verified' else 'submitted' end,verified_at=case when verified then now() end,verified_by=case when verified then auth.uid() end where user_id=partner_user and k.revision=review_partner_kyc.revision;
 if not found then raise exception 'KYC changed. Refresh and review the latest details'; end if;
 insert into orenzaa_private.partner_admin_history(partner_user_id,action,actor,details) values(partner_user,'kyc_review',auth.uid(),jsonb_build_object('verified',verified,'revision',revision));
end $$;
create function orenzaa_private.confirm_partner_payout(target_lead uuid,confirmed_amount numeric,mark_paid boolean,share_received boolean,receipt_ref text default null,payout_ref text default null) returns void
language plpgsql security definer set search_path='' as $$
declare pay orenzaa_private.partner_payouts; kyc_status text; current_status text;
begin
 if not orenzaa_private.expert_admin() then raise exception 'Admin required'; end if;
 select * into pay from orenzaa_private.partner_payouts where lead_id=target_lead for update;
 if not found then raise exception 'Closed attributed deal required'; end if;
 if pay.status='paid' then raise exception 'Paid record is locked'; end if;
 select status into current_status from public.leads where id=target_lead;
 if current_status not in ('Closed','Deal Done') then raise exception 'Sale must be closed'; end if;
 if confirmed_amount is null or confirmed_amount<0 or confirmed_amount>=1000000000000 or mark_paid is null or share_received is null then raise exception 'Enter an Admin-confirmed payout amount'; end if;
 if share_received and (nullif(trim(receipt_ref),'') is null or length(receipt_ref)>150) then raise exception 'Enter platform share receipt reference'; end if;
 select status into kyc_status from orenzaa_private.partner_kyc where user_id=pay.partner_user_id for update;
 if mark_paid and (kyc_status is distinct from 'verified' or not share_received or nullif(trim(payout_ref),'') is null or length(payout_ref)>150) then raise exception 'Verified KYC, received platform share and payout reference are required before Paid'; end if;
 update orenzaa_private.partner_payouts set amount=round(confirmed_amount,2),status=case when mark_paid then 'paid' else 'pending' end,platform_share_received=share_received,receipt_reference=case when share_received then trim(receipt_ref) end,payout_reference=case when mark_paid then trim(payout_ref) end,confirmed_by=auth.uid(),confirmed_at=now(),paid_at=case when mark_paid then now() end,updated_at=now() where lead_id=target_lead;
 insert into orenzaa_private.partner_admin_history(partner_user_id,lead_id,action,actor,details) values(pay.partner_user_id,target_lead,'payout_review',auth.uid(),jsonb_build_object('amount',round(confirmed_amount,2),'paid',mark_paid,'shareReceived',share_received,'receiptRef',receipt_ref,'payoutRef',payout_ref));
end $$;

-- Exposed wrappers invoke narrowly scoped privileged functions; no direct table grants.
create function public.join_partner(full_name text,phone text,whatsapp_number text,city text,background text,agree boolean) returns text language sql security invoker set search_path='' as $$ select orenzaa_private.join_partner(full_name,phone,whatsapp_number,city,background,agree) $$;
create function public.submit_partner_kyc(pan text,account_holder text default null,account_number text default null,ifsc text default null,upi text default null) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.submit_partner_kyc(pan,account_holder,account_number,ifsc,upi) $$;
create function public.get_partner_portal() returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.get_partner_portal() $$;
create function public.get_admin_partner_portal() returns jsonb language sql security invoker set search_path='' as $$ select orenzaa_private.get_admin_partner_portal() $$;
create function public.review_partner_kyc(partner_user uuid,revision integer,verified boolean) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.review_partner_kyc(partner_user,revision,verified) $$;
create function public.confirm_partner_payout(target_lead uuid,confirmed_amount numeric,mark_paid boolean,share_received boolean,receipt_ref text default null,payout_ref text default null) returns void language sql security invoker set search_path='' as $$ select orenzaa_private.confirm_partner_payout(target_lead,confirmed_amount,mark_paid,share_received,receipt_ref,payout_ref) $$;
revoke all on function orenzaa_private.partner_closed_deal() from public,anon,authenticated;
do $$ declare signature text; schema_name text; begin
 foreach schema_name in array array['public','orenzaa_private'] loop
  foreach signature in array array['join_partner(text,text,text,text,text,boolean)','submit_partner_kyc(text,text,text,text,text)','get_partner_portal()','get_admin_partner_portal()','review_partner_kyc(uuid,integer,boolean)','confirm_partner_payout(uuid,numeric,boolean,boolean,text,text)'] loop
   execute 'revoke all on function '||schema_name||'.'||signature||' from public,anon';
   execute 'grant execute on function '||schema_name||'.'||signature||' to authenticated';
  end loop;
 end loop;
end $$;
