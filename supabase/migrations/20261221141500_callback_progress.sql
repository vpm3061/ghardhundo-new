-- Keep phone as the call destination. Reveal WhatsApp only when the call number is unlocked.
do $migration$
declare
 src text:=pg_get_functiondef('orenzaa_private.marketplace(text,jsonb)'::regprocedure);
 edit_src text:=pg_get_functiondef('orenzaa_private.edit_callback(jsonb)'::regprocedure);
begin
 if position($a$'phone',b->>'mobile','ticket'$a$ in src)=0 or position($a$'purpose',m.body->>'purpose'$a$ in src)=0
 or position($a$if b->>'action'='answers' then$a$ in edit_src)=0 then raise exception 'Unexpected callback version'; end if;
 src:=replace(src,$a$if op='capture' then$a$,$b$if op='capture' then
  if coalesce(b->>'whatsapp',b->>'mobile')!~'^[6-9][0-9]{9}$' then raise exception 'Check your WhatsApp number';end if;$b$);
 src:=replace(src,$a$'phone',b->>'mobile','ticket'$a$,$b$'phone',b->>'mobile','whatsapp',coalesce(b->>'whatsapp',b->>'mobile'),'ticket'$b$);
 src:=replace(src,$a$'purpose',m.body->>'purpose'$a$,$b$'purpose',m.body->>'purpose','whatsapp',case when x->>'phone' is not null then coalesce(m.body->>'whatsapp',x->>'phone') end$b$);
 edit_src:=replace(edit_src,$a$if b->>'action'='answers' then$a$,$b$
 if b->>'action'='progress' then
  if r.body->>'phase'<>'contact' then raise exception 'Complete all three answers';end if;
  if r.body->>'category'='Rent' then
   if b->>'timeline' not in ('Within 7 Days','Within 30 Days') or b->>'funding' not in ('Family','Corporate Office','Retail Shop / Clinic') or b->>'purpose' not in ('Yes, Ready','Flexible') then raise exception 'Invalid rental choice';end if;
  elsif b->>'timeline' not in ('Within 15 Days','15–30 Days','Just Exploring') or b->>'funding' not in ('Self-Funded / Ready Capital','Home Loan Pre-Approved','Need Home Loan Assistance') or b->>'purpose' not in ('Self-Use','Investment','Commercial Setup') then raise exception 'Invalid purchase choice';end if;
  update orenzaa_private.market set body=body||jsonb_strip_nulls(jsonb_build_object('timeline',b->>'timeline','funding',b->>'funding','purpose',b->>'purpose')) where id=r.id;
  return '{}'::jsonb;
 end if;
 if b->>'action'='answers' then$b$);
 edit_src:=replace(edit_src,$a$if coalesce(b->>'mobile','')!~$a$,$b$if coalesce(b->>'whatsapp',b->>'mobile')!~'^[6-9][0-9]{9}$' or coalesce(b->>'mobile','')!~$b$);
 edit_src:=replace(edit_src,$a$'phone',b->>'mobile') where id=r.id$a$,$b$'phone',b->>'mobile','whatsapp',coalesce(b->>'whatsapp',b->>'mobile')) where id=r.id$b$);
 if position('whatsapp' in edit_src)=0 then raise exception 'Contact patch failed';end if;
 execute src;
 execute edit_src;
end $migration$;
