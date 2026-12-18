import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import Dashboard from '../components/Dashboard.tsx'
import {accountHome} from '../lib/account-home.ts'

for(const [role,label,tab,path] of [
 ['admin','Admin Panel','Overview','/admin'],
 ['customer','Customer','Saved','/profile'],
 ['expert','Property Expert','Leads','/expert'],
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
 const db={from(){return this},select(){return this},eq(){return this},single(){return {data:{signup_role:role}}}}
 assert.equal(await accountHome(db,{email:role==='admin'?'tellitorg1@gmail.com':'qa@example.invalid'}),path)
 if(role==='owner')assert.equal(await accountHome({...db,single:()=>({data:{signup_role:'builder'}})},{}),'/owner')
 })
}
