import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const page=await browser.newPage({viewport:{width:375,height:812}}),base=process.env.BASE_URL||'http://localhost:3015'
 await page.goto(`${base}/properties?search=Ganpati`)
 await page.locator('.property-card').first().waitFor()
 assert.equal(await page.locator('.property-card').count(),6)
 for(const card of await page.locator('.property-card').all()) {
  const badge=card.locator('[data-photo-badge]');assert.match(await badge.innerText(),/RERA: UPRERAPRJ126611\/06\/2026/);assert.match(await badge.innerText(),/Illustrative Render/)
 }
 await page.locator('.property-card').first().getByRole('link',{name:'Site Visit',exact:true}).click()
 await page.getByRole('button',{name:'View full-size photo',exact:true}).waitFor()
 assert.equal(await page.locator('[data-photo-badge]').count(),3)
 await page.getByRole('button',{name:'View full-size photo',exact:true}).click()
 assert.match(await page.getByRole('dialog').locator('[data-photo-badge]').innerText(),/Illustrative Render/)
 await page.getByRole('button',{name:'Close full-size photo'}).click()
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await page.goto(`${base}/properties?search=Prayagraj`)
 await page.locator('.property-card').first().waitFor()
 assert.match(await page.locator('.property-card').first().locator('[data-photo-badge]').innerText(),/Actual Site Photo/)
 await page.goto(`${base}/properties?search=Shalimar`)
 assert.equal(await page.locator('.property-card').count(),0)
 console.log('PASS: all Ganpati cards and gallery/fullscreen labels, Prayagraj actual photos, Shalimar inactive, mobile fit')
} finally {await browser.close()}
