import assert from 'node:assert/strict'
import { test } from 'node:test'
import { propertyCosts } from '../lib/property-costs.ts'
import { propertyShareMessage } from '../lib/property-sharing.ts'
import { buyerStatus } from '../lib/buyer-status.ts'
import { visitShareMessage } from '../lib/trust.ts'
import { generateVipPassPdf } from '../lib/pdf/vipPassGenerator.ts'
import { toVipPass } from '../lib/vip-pass.ts'

test('missing charges never become zero or a confirmed total',()=>{
  const input={price_min:12200000,stamp_duty_estimate:850000,legal_fees_estimate:20000,total_on_road_valuation:13070000}
  assert.equal(propertyCosts(input).total,null)
  assert.equal(propertyCosts(input).rows.length,6)
  assert.equal(propertyCosts({...input,gst_estimate:0,maintenance_estimate:50000,other_charges_estimate:0}).total,13120000)
})
test('visitor shares have no attribution; partner shares include only their public code',()=>{
  const input={id:'aaaaaaaa-1234-4234-8234-123456789abc',title:'Oxford Street',location:'Lucknow',price:'₹1.22 Cr',rera:'UPRERAPRJ126611/06/2026'}
  assert.doesNotMatch(propertyShareMessage(input,'https://orenzaa.com'),/\?ref=/)
  const partner=propertyShareMessage({...input,partnerId:'ORZ-LKO-1042'},'https://orenzaa.com')
  assert.match(partner,/\?ref=ORZ-LKO-1042/); assert.match(partner,/RERA ID: UPRERAPRJ/)
  assert.doesNotMatch(propertyShareMessage({...input,partnerId:'<script>'},'https://orenzaa.com'),/script/)
})
test('pass response excludes partner attribution and lead scores',()=>{
  const pass=toVipPass({pass_id:'VIP-123456ABCDEF',buyer_name:'Buyer',buyer_phone_masked:'******3210',property_name:'Oxford Street',builder_name:'Ganpati Infra',property_location:'Lucknow',verification_code:'aaaaaaaa-1234-4234-8234-123456789abc',visit_timestamp:'2026-12-09T12:30:00Z',purpose:'Self-Use / Family',urgency_timeline:'Tomorrow Evening',micro_market:null,leads:{status:'New',tier:'HOT',ai_score:100},partner_id:'ORZ-LKO-1042'})
  assert.equal(pass.visitDate,'2026-12-09')
  assert.doesNotMatch(JSON.stringify(pass),/ORZ-LKO|ai_score|HOT/)
  const share=visitShareMessage(pass)
  assert.match(share,/Tomorrow Evening/); assert.doesNotMatch(share,/3210|Buyer|ORZ-LKO/)
  const pdf=new TextDecoder().decode(generateVipPassPdf(pass))
  assert.ok(pdf.startsWith('%PDF-1.4'))
  for(const text of ['Ganpati Infra','Lucknow','Tomorrow Evening','Verification code','Zero-Spam Promise','VIP-123456ABCDEF']) assert.ok(pdf.includes(text))
  assert.doesNotMatch(pdf,/HOT|ORZ-LKO/)
})
test('buyer statuses preserve clear stages without exposing internal labels',()=>{
  assert.equal(buyerStatus('New').label,'Request Received')
  assert.equal(buyerStatus('Visit Fixed').label,'Visit Slot Confirmed')
  assert.equal(buyerStatus('Visited').label,'Visited')
  assert.equal(buyerStatus('Closed').label,'Deal Done')
  assert.equal(buyerStatus('COLD').label,'Request Received')
})
