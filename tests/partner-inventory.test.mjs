import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isPartnerShareable} from '../lib/partner-inventory.ts'
test('active inventory is independent of optional verification flags',()=>{for(const flag of [false,null,undefined,true])assert.equal(isPartnerShareable({is_active:true,orenzaa_verified:flag,status:'Under Construction'}),true)})
test('explicitly hidden or rejected inventory is excluded',()=>{for(const status of ['Draft','inactive','unpublished','Rejected','archived'])assert.equal(isPartnerShareable({is_active:true,status}),false);assert.equal(isPartnerShareable({is_active:false,status:'Under Construction'}),false);assert.equal(isPartnerShareable({is_active:true,media_review_status:'rejected'}),false)})
