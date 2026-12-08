import assert from 'node:assert/strict'
import {test} from 'node:test'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {ExpertEarnings} from '../components/ExpertWorkspace.tsx'
import PhotoBadge from '../components/PhotoBadge.tsx'
test('earnings never estimate amounts or present unconfirmed amounts as zero',()=>{
 const html=renderToStaticMarkup(React.createElement(ExpertEarnings,{deals:[{status:'pending',commission_amount:null,confirmed_at:null},{status:'paid',commission_amount:12500,confirmed_at:'2026-12-08'}]}))
 assert.match(html,/1 awaiting Admin confirmation/)
 assert.match(html,/₹12,500/)
 assert.doesNotMatch(html,/₹0|%/)
 for(const label of ['Pending Deal Commission','Under Settlement','Paid Commission'])assert.ok(html.includes(label))
})
test('photo overlays label actual and illustrative media with explicit missing RERA fallback',()=>{
 const actual=renderToStaticMarkup(React.createElement(PhotoBadge,{rera:'UPRERAPRJ126611/06/2026',actual:true}))
 assert.match(actual,/Actual Site Photo/);assert.match(actual,/UPRERAPRJ126611\/06\/2026/)
 const missing=renderToStaticMarkup(React.createElement(PhotoBadge,{}))
 assert.match(missing,/Illustrative Render/);assert.match(missing,/Not provided/)
})
