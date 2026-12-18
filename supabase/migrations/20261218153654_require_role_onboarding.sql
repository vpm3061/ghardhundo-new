-- A removed expert keeps independent roles. Never infer customer consent from a deletion.
do $migration$
declare source text:=pg_get_functiondef('orenzaa_private.admin_experts(uuid,text)'::regprocedure);
begin
 if position('when is_partner then ''partner'' else ''customer''' in source)=0 then raise exception 'Check admin role transition';end if;
 source:=replace(source,'when is_partner then ''partner'' else ''customer''','when is_partner then ''partner'' when role=''builder'' then ''builder'' else null');
 source:=replace(source,'when signup_role=''customer'' then ''expert''','when signup_role is null then ''expert''');
 execute source;
end $migration$;

create function orenzaa_private.require_role_form() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('anon','authenticated') and
 (new.signup_role,new.role,new.expert_registered,new.is_partner) is distinct from
 (old.signup_role,old.role,old.expert_registered,old.is_partner) then
  raise exception 'Complete the role form to change your account type.';
 end if;
 return new;
end $$;
revoke all on function orenzaa_private.require_role_form() from public,anon,authenticated;
create trigger require_role_form before update on public.profiles for each row execute function orenzaa_private.require_role_form();

create function orenzaa_private.my_expert_removed() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from orenzaa_private.removed_experts where profile_id=auth.uid())
$$;
create function public.my_expert_removed() returns boolean
language sql stable security invoker set search_path='' as $$ select orenzaa_private.my_expert_removed() $$;
revoke all on function public.my_expert_removed(),orenzaa_private.my_expert_removed() from public,anon;
grant execute on function public.my_expert_removed(),orenzaa_private.my_expert_removed() to authenticated;
