do $$ declare definition text; begin
 select pg_get_functiondef('orenzaa_private.get_expert_workspace()'::regprocedure) into definition;
 definition:=replace(definition,'then ''closed'' else a.stage end','then ''cancelled'' when l.status in (''Closed'',''Deal Done'') then ''closed'' else a.stage end');
 definition:=replace(definition,'from public.leads l join public.properties p','from public.leads l left join public.properties p');
 definition:=replace(definition,'''propertyTitle'',p.title','''propertyTitle'',coalesce(p.title,l.project_name,''General enquiry'')');
 execute definition;
 select pg_get_functiondef('orenzaa_private.expert_lead_action(uuid,text,text,text,date,boolean)'::regprocedure) into definition;
 definition:=replace(definition,'not exists(select 1 from public.properties p where p.id=l.property_id and coalesce(l.assigned_expert_id,p.listed_by,p.created_by)=auth.uid())','not (l.assigned_expert_id=auth.uid() or (l.assigned_expert_id is null and exists(select 1 from public.properties p where p.id=l.property_id and coalesce(p.listed_by,p.created_by)=auth.uid())))');
 -- Coalesce the authorization expression so a null assignment never grants access.
 definition:=replace(definition,'not (l.assigned_expert_id=auth.uid() or','not (coalesce(l.assigned_expert_id=auth.uid(),false) or');
 execute definition;
end $$;
