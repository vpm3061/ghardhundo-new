import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PURPOSES, TIMELINES, FUNDING, SLOTS, scoreRequirement, visitSlots } from '../lib/requirements.ts'
import { builderOptions, matchesBuilder, normalizeCity } from '../lib/builders.ts'

test('all 81 closed-choice combinations have exact weights and classification', () => {
  const scores=[]
  PURPOSES.forEach((purpose,p)=>TIMELINES.forEach((timeline,t)=>FUNDING.forEach((loan_status,f)=>SLOTS.forEach((urgency_timeline,s)=>{
    const expected=[10,8,10][p]+[35,25,10][t]+[30,25,10][f]+[25,15,10][s]
    const result=scoreRequirement({purpose,timeline,loan_status,urgency_timeline,city:'Delhi'})
    assert.deepEqual(result,{score:expected,tier:expected>=70?'HOT':expected>=40?'WARM':'COLD'})
    scores.push(result.score)
  }))))
  assert.equal(scores.length,81); assert.equal(Math.min(...scores),38); assert.equal(Math.max(...scores),100)
  assert.deepEqual(scoreRequirement({city:'Mumbai'}),{score:0,tier:'COLD'})
})
test('visit slots use IST and roll forward at 11 AM including year boundaries',()=>{
  assert.deepEqual(visitSlots(new Date('2026-12-06T05:29:00Z')).map(s=>s.date),['2026-12-06','2026-12-07','2026-12-12'])
  assert.deepEqual(visitSlots(new Date('2026-12-06T05:30:00Z')).map(s=>s.date),['2026-12-13','2026-12-07','2026-12-19'])
  assert.equal(visitSlots(new Date('2026-12-07T05:30:00Z'))[1].date,'2026-12-14')
  assert.deepEqual(visitSlots(new Date('2026-12-31T20:00:00Z')).map(s=>s.date),['2027-01-03','2027-01-04','2027-01-09'])
})
test('city builder lists, aliases and Others retain unlisted developers',()=>{
  assert.equal(normalizeCity('Gurgaon'),'Gurugram')
  assert.ok(builderOptions(['Delhi']).includes('Experion'))
  assert.ok(!builderOptions(['Delhi']).includes('M3M'))
  assert.ok(matchesBuilder('GIDCO / Lucknow Buildwell','Ganpati Infra',['Lucknow']))
  assert.ok(matchesBuilder('Unknown local expert','Others'))
  assert.ok(matchesBuilder(null,'Others'))
  assert.ok(matchesBuilder('M3M','Others',['Lucknow']))
  assert.ok(!matchesBuilder('DLF','Others'))
})
