import {test} from 'node:test'
import assert from 'node:assert/strict'
import {partnerPropertyPromo,partnerCataloguePromo,partnerFooter} from '../lib/partner-sharing.ts'
const partner={name:'Sam Partner',id:'ORZ-LKO-1042'}
const office={id:'office',title:'Business Suite',city:'Lucknow',property_category:'commercial',price_min:10500000,rera_number:'RERA-123',is_active:true,orenzaa_verified:true,carpet_area:365,builder:'Developer',status:'Under Construction'}
test('property promo includes exactly three factual highlights and exact referral footer',()=>{
 const text=partnerPropertyPromo(office,partner)
 assert.match(text,/^CURATED VERIFIED PROPERTY RECOMMENDATION/)
 assert.equal(text.split('\n').filter(l=>l.startsWith('• ')).length,3)
 assert.match(text,/365 sq.ft. carpet area/)
 assert.match(text,/https:\/\/www.orenzaa.com\/properties\/business-suite--office\?ref=ORZ-LKO-1042/)
 assert.ok(text.endsWith(partnerFooter(partner)))
})
test('catalogue groups all eligible properties and excludes inactive or rejected ones',()=>{
 const text=partnerCataloguePromo([office,{...office,id:'home',title:'Family Home',property_category:'flat'},{...office,title:'Inactive',is_active:false},{...office,title:'Published Unreviewed',orenzaa_verified:false},{...office,title:'Rejected',media_review_status:'rejected'}],partner)
 assert.match(text,/COMMERCIAL[\s\S]*Business Suite[\s\S]*RESIDENTIAL[\s\S]*Family Home/)
 assert.doesNotMatch(text,/Inactive|Rejected/);assert.match(text,/Published Unreviewed/)
 assert.match(text,/https:\/\/www.orenzaa.com\/properties\?ref=ORZ-LKO-1042/)
 assert.ok(text.endsWith(partnerFooter(partner)))
})

test('published unverified promos never claim a completed verification',()=>{const text=partnerPropertyPromo({...office,orenzaa_verified:false},partner);assert.match(text,/^CURATED PROPERTY RECOMMENDATION/);assert.doesNotMatch(text,/Listing reviewed by Orenzaa/)})
