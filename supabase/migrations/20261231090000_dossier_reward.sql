-- Adjust future referred dossier captures only. Payment history remains immutable.
do $migration$
declare
 src text:=pg_get_functiondef('orenzaa_private.previous_market(text,jsonb)'::regprocedure);
begin
 if position('payee,15,''completed''' in src)=0 or position('payee is null then 99 else 84 end' in src)=0 then
   raise exception 'Unexpected dossier reward definition';
 end if;
 src:=replace(src,'payee,15,''completed''','payee,70,''completed''');
 execute replace(src,'payee is null then 99 else 84 end','payee is null then 99 else 29 end');
end $migration$;