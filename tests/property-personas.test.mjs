import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { buyerProfile, matchesBuyer, matchesBudget, propertySubtitle } from '../lib/property-personas.ts'

const catalog = JSON.parse(readFileSync(new URL('../lib/data/ganpati-catalog.json', import.meta.url)))

test('missing, zero or invalid areas never leave a dangling sqft label', () => {
  for (const area of [null, undefined, 0, -5, NaN]) {
    assert.equal(propertySubtitle({ property_category: 'commercial', super_area: area, locality: 'Gomti Nagar' }), 'Area on request · Gomti Nagar')
  }
  assert.equal(propertySubtitle({ property_category: 'commercial', carpet_area: 1446.44 }), '1,446.44 sq.ft.')
  assert.equal(propertySubtitle({ property_category: 'plot' }), 'Area on request')
})

test('legacy homes get a family badge; commercial properties do not invent a persona', () => {
  assert.equal(buyerProfile({ property_category: 'flat' }).badge, 'Best For: Luxury Families & End-Users')
  assert.equal(buyerProfile({ property_category: 'commercial' }).badge, '')
  assert.equal(matchesBuyer({}, 'all'), true)
  assert.equal(matchesBuyer({}, 'professional'), false)
})

test('all six unit configurations retain their own prices and numerical areas', () => {
  assert.equal(catalog.length, 6)
  assert.deepEqual(catalog.map(p => p.price_min), [9600000, 10500000, 9604000, 12200000, 40000000, 80000000])
  assert.equal(catalog[5].carpet_area, 1446.44)
  for (const p of catalog) {
    assert.match(propertySubtitle(p), /^\d/)
    assert.equal(p.rera_number, 'UPRERAPRJ126611/06/2026')
    assert.equal(p.possession_date, 'Nov 2030')
  }
})

test('buyer, budget and property type filters compose without hiding valid matches', () => {
  const filter = (buyer, min, max) => catalog.filter(p => p.property_pillar === 'commercial' && matchesBuyer(p, buyer) && matchesBudget(p, min, max))
  assert.equal(filter('rental', 5000000, 10000000).length, 1)
  assert.equal(filter('professional', 5000000, 10000000).length, 0)
  assert.equal(filter('professional', 10000000, 50000000).length, 1)
  assert.equal(filter('corporate', 5000000, 10000000)[0].price_min, 9604000)
  assert.equal(filter('retail', 10000000, 50000000).length, 1)
  assert.equal(filter('flagship', 10000000, 50000000)[0].super_area, 800)
  assert.equal(filter('flagship', 50000000, Infinity)[0].super_area, 1600)
  assert.equal(filter('all', 5000000, Infinity).length, 6)
  assert.equal(matchesBudget({}, 5000000, 10000000), false)
})

test('tags alias and badge-only legacy data can both match a buyer', () => {
  assert.equal(matchesBuyer({ bestForTags: [' NRIs '] }, 'rental'), true)
  assert.equal(matchesBuyer({ bestForBadge: 'Best For: Doctors, CAs & Lawyers' }, 'professional'), true)
})
