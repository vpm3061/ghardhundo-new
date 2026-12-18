-- Keep names for historical ledger entries. Exclude only removed experts with no remaining role.
do $migration$
declare
 source text:=pg_get_functiondef('orenzaa_private.marketplace(text,jsonb)'::regprocedure);
 original text:=$old$'role',a.role,'partner',a.partner_id$old$;
 replacement text:=$new$'role',coalesce(a.signup_role,a.role),'partner',a.partner_id,
 'accountState',case
 when coalesce(a.expert_registered,false) or coalesce(a.is_partner,false)
      or a.role in ('admin','builder','expert') or a.signup_role is not null then 'registered'
 when exists(select from orenzaa_private.removed_experts d where d.profile_id=a.id) then 'removed'
 else 'pending' end$new$;
begin
 if position(original in source)=0 then raise exception 'Review marketplace user fields';end if;
 execute replace(source,original,replacement);
end $migration$;
