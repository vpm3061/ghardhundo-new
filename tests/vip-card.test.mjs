import assert from 'node:assert/strict'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DigitalVipPass from '../components/DigitalVipPass.tsx'
test('VIP card renders QR, two actions, public status and no internal fields',()=>{
  const html=renderToStaticMarkup(React.createElement(DigitalVipPass,{pass:{id:'VIP-123456ABCDEF',name:'QA Buyer',project:'Oxford Street',builder:'Ganpati Infra',location:'Lucknow',maskedPhone:'+91 XXXXX-3210',visitDate:'2026-12-09',urgencyTimeline:'Tomorrow Morning',status:'New',verificationCode:'aaaaaaaa-1234-4234-8234-123456789abc',partner_id:'ORZ-LKO-1042',tier:'HOT',ai_score:100}}))
  for(const text of ['<svg','Verification code:','Request Received','Download VIP Pass (PDF)','Share Visit Pass on WhatsApp','Zero-Spam Promise','Ganpati Infra','Lucknow']) assert.ok(html.includes(text))
  assert.doesNotMatch(html,/ORZ-LKO|HOT|ai_score/)
  assert.match(html,/https:\/\/wa.me\/\?text=/)
})
