import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {AppRouterContext} from 'next/dist/shared/lib/app-router-context.shared-runtime.js'
import DealReview from '../app/admin/deals/DealReview.tsx'
import CommandLeads from '../app/admin/leads/CommandLeads.tsx'
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE)
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:375,height:812}}),base=process.env.BASE_URL||'http://localhost:3019'
 await page.goto(`${base}/admin`);await page.waitForURL(url=>url.pathname==='/');assert.equal(new URL(page.url()).pathname,'/')
 const styles=await page.locator('link[rel=stylesheet]').evaluateAll(links=>links.map(l=>l.href))
 const show=async element=>{const html=renderToStaticMarkup(React.createElement(AppRouterContext.Provider,{value:{refresh(){}}},element));await page.setContent(`<html><head>${styles.map(href=>`<link rel="stylesheet" href="${href}">`).join('')}</head><body><main class="p-4">${html}</main></body></html>`);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)}
 await show(React.createElement(DealReview,{deal:{id:'qa',code:'DEAL-1042',lead_id:'qa-lead',revision:1,propertyTitle:'Ganpati Capital Court Business Suite',buyerReference:'User #1234',passId:'VIP-1042',expertName:'Test Expert',partnerId:'ORZ-LKO-1042',kycStatus:'verified',deal_value:10000000,expert_commission:100000,expert_status:'pending',platform_share:50000,received:true,receipt_reference:'BANK-REFERENCE',received_date:'2026-12-09',partner_reward:10000,partner_paid:true,payout_reference:'UTR-1042',payout_date:'2026-12-09',netProfit:40000,history:[]}}))
 assert.equal(await page.getByRole('button',{name:'Save Single Deal Record'}).count(),1)
 await show(React.createElement(CommandLeads,{leads:[{id:'qa',name:'Test Buyer',phone:'9999999999',tier:'HOT',status:'New',propertyTitle:'Ganpati Capital Court',expertId:'expert',partnerId:'ORZ-LKO-1042',passId:'VIP-1042',slot:'Tomorrow Morning',visitDate:'2026-12-10'}],experts:[{id:'expert',name:'Test Expert'}]}))
 assert.equal(await page.getByRole('button',{name:'Save Lead & Visit'}).count(),1)
 console.log('PASS: Admin anonymous access guard and mobile settlement/lead layouts')
}finally{await browser.close()}
