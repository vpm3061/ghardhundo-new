-- Run in a disposable database with four registered experts and no existing wallet events.
begin;
do $$ declare a uuid;begin select id into a from public.profiles limit 1; perform set_config('request.jwt.claim.sub',a::text,true);perform public.marketplace('view');perform public.marketplace('submit','{"role":"owner","intent":"rent","category":"flat","price":25000,"Title":"Test owner","City":"Lucknow","photos":["https://example.com/test.jpg","https://example.com/test2.jpg"]}');perform public.marketplace('enquire','{"phone":"9000000000","name":"Test","timeline":"Exploring","funding":"Need Loan","consent":true}');end $$;do $$ begin
 if not exists(select from public.properties where title='Test owner' and not is_active and media_review_status='pending') then raise exception 'Approval bypassed';end if;
 if not exists(select from orenzaa_private.market where kind='lead' and body->>'name'='Test' and body->>'tier'='COLD') then raise exception 'Exploring must be cold';end if;
end $$;rollback;
begin;
do $$ declare a uuid; l uuid; countx int:=0;begin
 perform public.marketplace('enquire','{"phone":"9000000000","name":"Test","timeline":"Within 15 Days","funding":"Ready Capital","consent":true}');
 select id into l from orenzaa_private.market where body->>'name'='Test' and kind='lead' and body->>'tier'='HOT';
 if l is null then raise exception 'Missing lead';end if;
 update orenzaa_private.market set state='approved' where id=l;
 for a in select id from public.profiles where expert_registered limit 4 loop
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into orenzaa_private.market(kind,uid,amount,body) values('payment',a,500,'{"product":"recharge"}');
 begin
 perform public.marketplace('unlock',jsonb_build_object('id',l,'price',399));
 perform public.marketplace('unlock',jsonb_build_object('id',l,'price',399));
 if (public.marketplace('view')->>'balance')::int<>101 then raise exception 'Wallet error';end if;
 countx:=countx+1;
 exception when others then if sqlerrm<>'All three places are taken' then raise;end if;end;
 end loop;
 if countx<>3 then raise exception 'Too many unlocks';end if;
 end $$;select count(*) from orenzaa_private.market where kind='unlock';rollback;
