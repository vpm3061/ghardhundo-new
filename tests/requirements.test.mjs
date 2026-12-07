import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PURPOSES, TIMELINES, FUNDING, SLOTS, scoreRequirement, visitSlots } from '../lib/requirements.ts'
import { builderOptions, matchesBuilder, normalizeCity } from '../lib/builders.ts'

test('all 108 closed-choice combinations have exact weights and classification', () => {
  const scores=[]
  PURPOSES.forEach((purpose,p)=>TIMELINES.forEach((timeline,t)=>FUNDING.forEach((loan_status,f)=>SLOTS.forEach((urgency_timeline,s)=>{
    const expected=[10,8,10][p]+[35,25,20][t]+[30,25,15][f]+[25,22,20,18][s]
    const result=scoreRequirement({purpose,timeline,loan_status,urgency_timeline,city:'Delhi'})
    assert.deepEqual(result,{score:expected,tier:expected>=70?'HOT':expected>=40?'WARM':'COLD'})
    scores.push(result.score)
  }))))
  assert.equal(scores.length,108); assert.equal(Math.min(...scores),61); assert.equal(Math.max(...scores),100)
  assert.deepEqual(scoreRequirement({city:'Mumbai'}),{score:0,tier:'COLD'})
})
test('four visit windows use the IST calendar, midnight rollover and year boundaries',()=>{
  assert.deepEqual(visitSlots(new Date('2026-12-07T05:30:00Z')).map(s=>s.date),['2026-12-08','2026-12-08','2026-12-09','2026-12-09'])
  assert.deepEqual(visitSlots(new Date('2026-12-07T18:29:59Z')).map(s=>s.date),['2026-12-08','2026-12-08','2026-12-09','2026-12-09'])
  assert.deepEqual(visitSlots(new Date('2026-12-07T18:30:00Z')).map(s=>s.date),['2026-12-09','2026-12-09','2026-12-10','2026-12-10'])
  assert.deepEqual(visitSlots(new Date('2026-12-31T10:00:00Z')).map(s=>s.date),['2027-01-01','2027-01-01','2027-01-02','2027-01-02'])
  assert.deepEqual(visitSlots().map(s=>s.time),['Morning','Evening','Morning','Evening'])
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
