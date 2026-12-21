import {test} from 'node:test'
import assert from 'node:assert/strict'
import {estimate,dossierPdf,disclaimer} from '../lib/dossier.ts'
const p={title:'Ganpati Oxford Street',city:'Lucknow',super:800,base:40000000,pillar:'commercial',status:'Under Construction'}
test('commercial estimate excludes separately listed charges',()=>{
 const result=estimate({...p,maintenance:12500,other:3000})
 assert.equal(result.gst,4800000)
 assert.equal(result.stamp,2800000)
 assert.equal(result.total,47600000)
 assert.match(JSON.stringify(result.rows),/12,500/)
})
test('residential, ready and rental assumptions',()=>{
 assert.equal(estimate({...p,pillar:'residential'}).total,44800000)
 assert.equal(estimate({...p,status:'Ready to Move'}).total,42800000)
 assert.equal(estimate({...p,intent:'rent'}).total,null)
 assert.match(JSON.stringify(estimate(p).rows),/As per builder\/owner actuals/)
})
test('printable PDF contains the property details, total and disclaimer',()=>{
 const pdf=dossierPdf(p)
 const text=Array.from(pdf.matchAll(/<([a-f0-9]+)> Tj/g),m=>Buffer.from(m[1],'hex').toString()).join(' ')
 for(const value of [p.title,p.city,'800 sq.ft.','4,76,00,000',disclaimer])assert.ok(text.includes(value),value)
 assert.ok(pdf.slice(Number(pdf.split('startxref\n')[1].split('\n')[0])).startsWith('xref'))
})
