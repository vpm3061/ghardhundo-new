import assert from 'node:assert/strict'
import {test} from 'node:test'
import {safeReturnPath} from '../lib/auth-redirect.ts'
import {confirmedPayout,PARTNER_CITIES,PARTNER_BACKGROUNDS,PARTNER_STAGES,partnerStage} from '../lib/partner.ts'
import {propertyShareMessage} from '../lib/property-sharing.ts'
test('auth returns to portal and property drafts without permitting external redirects',()=>{
 for(const path of ['/partner','/properties/test--id?ref=ORZ-GDD-1043','/ai'])assert.equal(safeReturnPath(path,'https://orenzaa.com'),path)
 for(const path of ['https://evil.com','//evil.com','/\\evil.com',null,'javascript:alert(1)'])assert.equal(safeReturnPath(path,'https://orenzaa.com'),null)
})
test('partner sharing includes canonical tracked URL and explicit project details',()=>{
 const message=propertyShareMessage({id:'test-id',title:'Ganpati Office',price:'₹96 Lakh',location:'Lucknow',rera:'UPRERA123',partnerId:'ORZ-GDD-1043'},'https://orenzaa.com')
 for(const text of ['Ganpati Office','Lucknow','UPRERA123','https://orenzaa.com/properties/ganpati-office--test-id?ref=ORZ-GDD-1043'])assert.ok(message.includes(text))
})
test('unknown payout is never estimated; onboarding choices and tracker remain bounded',()=>{
 assert.equal(confirmedPayout(null),'Awaiting Admin confirmation');assert.equal(confirmedPayout(10000),'₹10,000');assert.equal(confirmedPayout(0),'₹0')
 assert.equal(PARTNER_CITIES.length,6);assert.equal(PARTNER_BACKGROUNDS.length,6);assert.equal(PARTNER_STAGES.length,5)
})

test('payout bookkeeping maps to the five buyer-friendly reward stages',()=>{
 assert.equal(partnerStage('Payout Pending'),'Deal Closed');assert.equal(partnerStage('Paid'),'Reward Paid');assert.equal(partnerStage('Reward Paid'),'Reward Paid')
})
