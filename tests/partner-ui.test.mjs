import assert from 'node:assert/strict'
import {test} from 'node:test'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {AppRouterContext} from 'next/dist/shared/lib/app-router-context.shared-runtime.js'
import PartnerClient from '../app/partner/PartnerClient.tsx'
import {PAYOUT_POLICY} from '../lib/partner.ts'
const render=props=>renderToStaticMarkup(React.createElement(AppRouterContext.Provider,{value:{refresh(){}}},React.createElement(PartnerClient,props)))
test('onboarding has six city choices, four backgrounds and no blocking KYC',()=>{
 const html=render({portal:{member:null,partnerId:null,leads:[],kyc:null},profile:null,properties:[]})
 for(const s of ['Full Name','Phone Number','WhatsApp Number','Same as Phone','Gonda','Gorakhpur','Delhi-NCR','CA / Finance / Banker','Join &amp; Get Partner ID',PAYOUT_POLICY])assert.ok(html.includes(s),s)
 assert.equal((html.match(/type="radio"/g)||[]).length,4)
 assert.doesNotMatch(html,/PAN Number|Account Number|Purchase Timeline|commission rate/i)
})
test('partner dashboard includes tracked shares, masked tracker, optional KYC and confirmed-only payouts',()=>{
 const html=render({portal:{member:{full_name:'Test Partner',city:'Lucknow',background:'Business / Trader'},partnerId:'ORZ-LKO-1042',kyc:null,leads:[{id:'test-1234',buyerLabel:'User #1234',propertyTitle:'Office',stage:'Lead Captured',amount:null,visitDate:'2026-12-09',slot:'Tomorrow Morning',passId:'VIP-1234'}]},profile:null,properties:[{id:'test',title:'Verified Office',is_active:true,orenzaa_verified:true,rera_number:'RERA123',city:'Lucknow',price_min:9600000,photos:[]}]})
 for(const s of ['Copy Tracked Link','Share on WhatsApp','ORZ-LKO-1042','User #1234','Awaiting Admin confirmation','Payout &amp; KYC Details','Not Submitted'])assert.ok(html.includes(s),s)
 assert.match(html,/ref%3DORZ-LKO-1042/)
 assert.doesNotMatch(html,/HOT|WARM|COLD|ai_score/)
})
