import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {AppRouterContext} from 'next/dist/shared/lib/app-router-context.shared-runtime.js'
import {ADMIN_TABS,rewardStage} from '../lib/admin-command.ts'
import DealReview from '../app/admin/deals/DealReview.tsx'
import CommandLeads from '../app/admin/leads/CommandLeads.tsx'
export const deal={id:'deal-1',code:'DEAL-1001',lead_id:'lead-1234',revision:1,propertyTitle:'Test Office',buyerReference:'User #1234',passId:'VIP-1234',expertId:'expert',expertName:'Test Expert',acceptedAt:null,partnerId:'ORZ-LKO-1042',kycStatus:'submitted',deal_value:null,expert_commission:null,expert_status:'pending',platform_share:null,received:false,receipt_reference:null,received_date:null,partner_reward:null,partner_paid:false,payout_reference:null,payout_date:null,netProfit:0,history:[]}
export const render=element=>renderToStaticMarkup(React.createElement(AppRouterContext.Provider,{value:{refresh(){}}},element))
test('five operational navigation tabs exclude legacy clutter',()=>{assert.equal(ADMIN_TABS.length,5);assert.deepEqual(ADMIN_TABS.map(t=>t.href),['/admin','/admin/leads','/admin/properties','/admin/deals','/admin/banners'])})
test('payout readiness requires bank receipt, KYC and confirmed reward',()=>{assert.equal(rewardStage(deal),'Awaiting Platform Share');assert.equal(rewardStage({...deal,received:true}),'KYC Review Required');assert.equal(rewardStage({...deal,received:true,kycStatus:'verified'}),'Awaiting Reward Confirmation');assert.equal(rewardStage({...deal,received:true,kycStatus:'verified',partner_reward:0}),'Ready to Pay');assert.equal(rewardStage({...deal,partnerId:null}),'Not Applicable')})
test('single record keeps unknown figures blank and separates bank status from commission',()=>{const html=render(React.createElement(DealReview,{deal}));for(const text of ['DEAL-1001','VIP-1234','ORZ-LKO-1042','Pending from Expert','Received in Bank','Not confirmed','Orenzaa Net Profit'])assert.ok(html.includes(text),text);assert.equal((html.match(/type="number"/g)||[]).length,4);assert.doesNotMatch(html,/value="NaN"/)})
test('lead cards expose assignment, pass and attribution only in Admin',()=>{const html=render(React.createElement(CommandLeads,{leads:[{id:'1234',name:'Test Buyer',phone:'9999999999',tier:'HOT',status:'New',propertyTitle:'Office',expertId:'expert',partnerId:'ORZ-LKO-1042',passId:'VIP-1234',slot:'Tomorrow Morning',visitDate:'2026-12-10'}],experts:[{id:'expert',name:'Test Expert'}]}));for(const text of ['HOT','Tomorrow Morning','Assigned Property Expert','ORZ-LKO-1042','Visit Scheduled'])assert.ok(html.includes(text),text)})
