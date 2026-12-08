import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {AppRouterContext} from 'next/dist/shared/lib/app-router-context.shared-runtime.js'
import PartnerClient from '../app/partner/PartnerClient.tsx'
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const base=process.env.BASE_URL||'http://localhost:3016',browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const page=await browser.newPage({viewport:{width:375,height:812}})
 await page.goto(`${base}/partner`)
 await page.waitForURL(url=>url.pathname==='/login')
 assert.equal(new URL(page.url()).searchParams.get('redirect'),'/partner')
 const styles=await page.locator('link[rel=stylesheet]').evaluateAll(links=>links.map(l=>l.href))
 const fixture=props=>renderToStaticMarkup(React.createElement(AppRouterContext.Provider,{value:{refresh(){}}},React.createElement(PartnerClient,props)))
 const show=async props=>{await page.setContent(`<html><head>${styles.map(href=>`<link rel="stylesheet" href="${href}">`).join('')}</head><body><main class="mx-auto max-w-6xl px-4 py-8">${fixture(props)}</main></body></html>`);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)}
 await show({portal:{member:null,partnerId:null,leads:[],kyc:null},profile:null,properties:[]})
 assert.equal(await page.getByRole('radio').count(),6)
 assert.equal(await page.getByRole('combobox').locator('option').count(),7)
 assert.equal(await page.getByRole('textbox',{name:'WhatsApp Number',exact:true}).isDisabled(),true)
 assert.equal(await page.getByText('PAN Number',{exact:true}).count(),0)
 await show({portal:{member:{full_name:'Test Partner',city:'Lucknow',background:'Business / Trader'},partnerId:'ORZ-LKO-1042',kyc:null,leads:[{id:'qa-1234',buyerLabel:'User #1234',propertyTitle:'Ganpati Office',stage:'Paid',amount:10000,payoutReference:'UTR-QA-123456',passId:'VIP-QA1234',visitDate:'2026-12-09',slot:'Tomorrow Morning'}]},profile:null,properties:[{id:'qa-property',title:'Ganpati Office',city:'Lucknow',rera_number:'UPRERAPRJ126611/06/2026',is_active:true,orenzaa_verified:true,price_min:9600000,photos:[]}]})
 const href=await page.getByRole('link',{name:'Share on WhatsApp',exact:true}).getAttribute('href')
 assert.match(new URL(href).searchParams.get('text'),/https:\/\/www.orenzaa.com\/properties\/ganpati-office--qa-property\?ref=ORZ-LKO-1042/)
 await page.getByRole('button',{name:'Copy Promo Text & Link'}).waitFor()
 assert.match(await page.locator('body').innerText(),/UTR-QA-123456/)
 assert.doesNotMatch(await page.locator('body').innerText(),/HOT|WARM|COLD/)
 assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),'5')
 assert.equal(await page.locator('[data-partner-progress] li').count(),5)
 await show({kycSetup:true,portal:{member:{full_name:'Test Partner'},partnerId:'ORZ-LKO-1042',kyc:null,leads:[]},profile:null,properties:[]})
 assert.equal(await page.getByRole('button',{name:'Skip for Now'}).getAttribute('type'),'button')
 assert.equal(await page.getByRole('textbox',{name:'Aadhaar Number (optional)'}).count(),1)
 console.log('PASS: authenticated entry redirect, mobile onboarding and partner dashboard fixtures, verified share URL, masked tracker, KYC separation')
} finally {await browser.close()}
