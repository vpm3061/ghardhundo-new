alter table public.leads add column assigned_expert_id uuid references public.profiles(id);
create index leads_assigned_expert_idx on public.leads(assigned_expert_id) where assigned_expert_id is not null;
create function orenzaa_private.guard_expert_assignment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then new.assigned_expert_id:=null;
 elsif new.assigned_expert_id is distinct from old.assigned_expert_id and not orenzaa_private.expert_admin() then raise exception 'Admin required to assign an expert'; end if;
 return new;
end $$;
create trigger ac_guard_expert_assignment before insert or update of assigned_expert_id on public.leads for each row execute function orenzaa_private.guard_expert_assignment();
revoke all on function orenzaa_private.guard_expert_assignment() from public,anon,authenticated;
do $$ declare signature text; definition text; begin
 foreach signature in array array['sync_command_lead()','admin_lead_update(uuid,text,uuid,boolean)','admin_property_expert(uuid,uuid)','get_admin_command()','save_command_deal(uuid,integer,jsonb)','get_expert_workspace()','expert_lead_action(uuid,text,text,text,date,boolean)'] loop
  select pg_get_functiondef(('orenzaa_private.'||signature)::regprocedure) into definition;
  definition:=replace(definition,'sold_to_dealer','assigned_expert_id');
  if signature='sync_command_lead()' then definition:=replace(definition,'else ''accepted'' end','when ''New'' then ''accepted'' else stage end'); end if;
  execute definition;
 end loop;
end $$;
drop trigger zz_command_lead on public.leads;
create trigger zz_command_lead after insert or update of status,assigned_expert_id on public.leads for each row execute function orenzaa_private.sync_command_lead();
