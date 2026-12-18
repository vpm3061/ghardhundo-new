create table orenzaa_private.removed_experts(
 profile_id uuid primary key, removed_by uuid not null, removed_at timestamptz not null default now()
);
alter table orenzaa_private.removed_experts enable row level security;
revoke all on orenzaa_private.removed_experts from public, anon, authenticated;

create function orenzaa_private.guard_removed_expert() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (new.expert_registered or new.role='expert' or new.signup_role='expert')
 and exists(select from orenzaa_private.removed_experts where profile_id=new.id) then
  raise exception 'Expert access was removed. Contact Orenzaa support.';
 end if;
 return new;
end $$;
revoke all on function orenzaa_private.guard_removed_expert() from public,anon,authenticated;
create trigger guard_removed_expert before insert or update on public.profiles
for each row execute function orenzaa_private.guard_removed_expert();

create function orenzaa_private.admin_experts(target uuid, operation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
 if not coalesce(orenzaa_private.expert_admin(),false) then raise exception 'Admin access required';end if;
 if operation='list' then
  return coalesce((select jsonb_agg(jsonb_build_object(
   'id',a.id,'full_name',a.full_name,'email',u.email,'phone',a.phone,'city',a.city,
   'rera_number',a.rera_number,'verification_status',a.verification_status,
   'agency',a.business_name,'removed',d.profile_id is not null) order by a.created_at desc)
   from public.profiles a join auth.users u on u.id=a.id
   left join orenzaa_private.removed_experts d on d.profile_id=a.id
   where a.expert_registered or a.role='expert' or d.profile_id is not null),'[]'::jsonb);
 end if;
 select * into p from public.profiles where id=target for update;
 if not found or target=auth.uid() or p.role='admin' then raise exception 'Account unavailable';end if;
 if operation='restore' then
  delete from orenzaa_private.removed_experts where profile_id=target;
  if not found then raise exception 'Expert was not removed';end if;
  update public.profiles set expert_registered=true,role=case when role='buyer' then 'expert' else role end,
   signup_role=case when signup_role='customer' then 'expert' else signup_role end where id=target;
  return 'true';
 end if;
 if not (coalesce(p.expert_registered,false) or coalesce(p.role='expert',false)) then raise exception 'Expert unavailable';end if;
 if operation='remove' then
  if exists(select from public.properties where is_active and (expert_id=target or (listed_by=target and listing_type='expert' and expert_id is null)))
   or exists(select from public.leads where assigned_expert_id=target and coalesce(status,'') not in ('Closed','Deal Done','Not Interested')) then
   raise exception 'Reassign active listings and open leads before deleting this expert.';
  end if;
  insert into orenzaa_private.removed_experts(profile_id,removed_by) values(target,auth.uid());
  update public.profiles set expert_registered=false, role=case when role='expert' then 'buyer' else role end,
   signup_role=case when signup_role='expert' then case when is_partner then 'partner' else 'customer' end else signup_role end,
   verification_status='none',verification_requested=false where id=target;
 elsif operation in ('verified','rejected') then
  update public.profiles set verification_status=operation where id=target;
 else raise exception 'Invalid operation';end if;
 return 'true';
end $$;
create function public.admin_experts(target uuid default null,operation text default 'list') returns jsonb
language sql security invoker set search_path='' as $$ select orenzaa_private.admin_experts(target,operation) $$;
revoke all on function public.admin_experts(uuid,text),orenzaa_private.admin_experts(uuid,text) from public,anon;
grant execute on function public.admin_experts(uuid,text),orenzaa_private.admin_experts(uuid,text) to authenticated;
