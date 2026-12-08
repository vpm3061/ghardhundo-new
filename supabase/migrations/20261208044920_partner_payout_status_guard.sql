do $$ declare definition text; begin
 select pg_get_functiondef('orenzaa_private.confirm_partner_payout(uuid,numeric,boolean,boolean,text,text)'::regprocedure) into definition;
 if position('if current_status not in' in definition)=0 then raise exception 'Unexpected payout function'; end if;
 execute replace(definition,'if current_status not in','if current_status is null or current_status not in');
end $$;
