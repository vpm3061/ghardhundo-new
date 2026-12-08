do $$ declare definition text; begin
 select pg_get_functiondef('orenzaa_private.expert_lead_action(uuid,text,text,text,date,boolean)'::regprocedure) into definition;
 execute replace(definition,'next_status:=''Tagged'';','next_status:=case when action=''accept'' and l.status in (''Visit Fixed'',''Visited'') then l.status else ''Tagged'' end;');
end $$;
