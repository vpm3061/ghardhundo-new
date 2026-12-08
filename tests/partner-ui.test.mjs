import assert from 'node:assert/strict'
import {test} from 'node:test'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {AppRouterContext} from 'next/dist/shared/lib/app-router-context.shared-runtime.js'
import PartnerClient from '../app/partner/PartnerClient.tsx'
import {PAYOUT_POLICY} from '../lib/partner.ts'
import PartnerProgress from '../components/PartnerProgress.tsx'
import WhatsAppButton from '../components/WhatsAppButton.tsx'
const render=props=>renderToStaticMarkup(React.createElement(AppRouterContext.Provider,{value:{refresh(){}}},React.createElement(PartnerClient,props)))
test('public property share is immediately available without referral tags',()=>{
 const html=renderToStaticMarkup(React.createElement(WhatsAppButton,{propertyId:'test',propertyTitle:'Office',price:'Price on request',location:'Lucknow',verifiedForPartner:true}))
 assert.match(html,/wa.me/)
 assert.doesNotMatch(html,/ref%3D|aria-disabled|Copy Promo/)
})
test('onboarding has six city choices, six backgrounds and no blocking KYC',()=>{
 const html=render({portal:{member:null,partnerId:null,leads:[],kyc:null},profile:null,properties:[]})
 for(const s of ['Full Name','Phone Number','WhatsApp Number','Same as Phone','Gonda','Gorakhpur','Delhi-NCR','Homemaker / Community Connector','Social Club / Kitty Group Lead','CA / Finance / Banker','Join &amp; Get Partner ID',PAYOUT_POLICY])assert.ok(html.includes(s),s)
 assert.equal((html.match(/type="radio"/g)||[]).length,6)
 assert.doesNotMatch(html,/PAN Number|Account Number|Purchase Timeline|commission rate/i)
})
test('optional onboarding KYC can be skipped and includes an optional Aadhaar field',()=>{
 const html=render({kycSetup:true,portal:{member:{full_name:'Partner'},partnerId:'ORZ-LKO-1042',kyc:null,leads:[]},properties:[]})
 assert.match(html,/type="button"[^>]*>Skip for Now/)
 assert.match(html,/Aadhaar Number \(optional\)/)
 assert.match(html,/Save &amp; Continue/)
})
test('progress maps settlement stages to five connected steps',()=>{
 for(const [stage,index] of [['Lead Captured',1],['Visit Scheduled',2],['Visited',3],['Payout Pending',4],['Paid',5]]){
  const html=renderToStaticMarkup(React.createElement(PartnerProgress,{stage}))
  assert.match(html,new RegExp(`aria-valuenow="${index}"`))
  assert.equal((html.match(/<li /g)||[]).length,5)
  assert.match(html,/Reward Paid/)
 }
})
test('partner dashboard includes tracked shares, masked tracker, optional KYC and confirmed-only payouts',()=>{
 const html=render({portal:{member:{full_name:'Test Partner',city:'Lucknow',background:'Business / Trader'},partnerId:'ORZ-LKO-1042',kyc:null,leads:[{id:'test-1234',buyerLabel:'User #1234',propertyTitle:'Office',stage:'Lead Captured',amount:null,visitDate:'2026-12-09',slot:'Tomorrow Morning',passId:'VIP-1234'}]},profile:null,properties:[{id:'test',title:'Verified Office',is_active:true,orenzaa_verified:true,rera_number:'RERA123',city:'Lucknow',price_min:9600000,photos:['https://example.com/property.jpg']}]})
 for(const s of ['Save Image','Catalogue photo preview','Copy Promo Text &amp; Link','Share on WhatsApp','ORZ-LKO-1042','User #1234','Awaiting Admin confirmation','Payout &amp; KYC Details','Not Submitted'])assert.ok(html.includes(s),s)
 assert.match(html,/ref%3DORZ-LKO-1042/)
 assert.doesNotMatch(html,/HOT|WARM|COLD|ai_score/)
})
