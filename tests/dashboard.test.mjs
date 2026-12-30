import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import Dashboard from '../components/Dashboard.tsx'
import {accountHome,dashboardFor,roleGate} from '../lib/account-home.ts'

const blank={role:'buyer',signup_role:null,expert_registered:false,is_partner:false}
const dbFor=profile=>({from(){return this},select(){return this},eq(){return this},single(){return {data:profile}}})
test('Google login and property links never silently register a customer',async()=>{
 const user={email:'new@example.invalid',user_metadata:{onboarding:{kind:'expert'}}}
 for(const path of [null,'/','/profile','/properties/office','/visits','/onboarding']){
  assert.equal(await accountHome(dbFor(blank),user,path),'/onboarding')
 }
 assert.equal(await accountHome(dbFor(blank),user,'/expert'),'/onboarding?role=expert')
 assert.equal(await accountHome(dbFor(blank),user,'/owner'),'/onboarding?role=owner')
 assert.equal(roleGate(blank,'/profile'),'/onboarding')
})
test('removed experts cannot replay the original signup or bypass the role form',async()=>{
 const db={...dbFor(blank),rpc:async name=>{assert.equal(name,'my_expert_removed');return {data:true}}}
 assert.equal(await accountHome(db,{user_metadata:{onboarding:{kind:'expert'}}},null,true),'/onboarding')
 assert.equal(dashboardFor({...blank,signup_role:'expert'}),'/onboarding')
 assert.equal(dashboardFor({...blank,is_partner:true}),'/partner')
 assert.equal(dashboardFor({...blank,role:'builder'}),'/owner')
 assert.equal(dashboardFor({...blank,expert_registered:true}),'/expert')
 assert.equal(roleGate({...blank,signup_role:'customer'},'/expert'),'/onboarding?role=expert')
})

for(const [role,label,tab,path] of [
 ['admin','Admin Panel','Overview','/admin'],
 ['customer','Customer','Saved','/profile'],
 ['expert','Property Dealer','Leads','/expert'],
 ['owner','Owner / Builder','Listings','/owner'],
 ['partner','Seller Partner','Share','/partner']
]){
 test(role+' dashboard layout and landing route',async()=>{
 const html=renderToStaticMarkup(React.createElement(Dashboard,{mode:role,nav:{current:tab},stats:[['A',1],['B',2],['C',3]]}))
 assert.ok(html.includes(label))
 assert.equal(html.match(/<article/g).length,3)
 assert.equal(html.match(/aria-pressed=/g).length,['owner','customer'].includes(role)?4:5)
 assert.ok(html.includes('aria-pressed="true"'))
 assert.doesNotMatch(html,/<details/)
 const db={from(){return this},select(){return this},eq(){return this},single(){return {data:{signup_role:role,expert_registered:role==='expert',is_partner:role==='partner'}}}}
 assert.equal(await accountHome(db,{email:role==='admin'?'tellitorg1@gmail.com':'qa@example.invalid'}),path)
 if(role==='owner')assert.equal(await accountHome({...db,single:()=>({data:{signup_role:'builder'}})},{}),'/owner')
 })
}

test('ad entry keeps partner intent and buyer save returns to the selected property',async()=>{
 const user={email:'buyer@example.invalid'}
 assert.equal(await accountHome(dbFor(blank),user,'/partner'),'/onboarding?role=partner')
 assert.equal(await accountHome(dbFor({...blank,is_partner:true,signup_role:'customer'}),user,'/partner'),'/partner')
 const path='/property/185a564c-7cd2-4dd2-ad1e-690184584170?save=1'
 assert.equal(await accountHome(dbFor(blank),user,path),path)
 assert.equal(await accountHome(dbFor(blank),user,path+'&redirect=/admin'),'/onboarding')
})
