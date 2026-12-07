import type { VipPass } from '../trust'
import { buyerStatus } from '../buyer-status'

function pdfString(value: string) {
  return value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/([\\()])/g, '\\$1')
}
/** Printable verification code; QR verification is also available on the saved pass card. */
export function generateVipPassPdf(pass: VipPass): Uint8Array {
  const status = buyerStatus(pass.status)
  const source = [
    `VIP Pass ID: #${pass.id}`, `Buyer: ${pass.name}`, `Masked reference: ${pass.maskedPhone || 'Reference on file'}`,
    `Property: ${pass.project}`, `Builder: ${pass.builder || 'To be confirmed at site'}`,
    `Location: ${pass.location || pass.microMarket || 'To be confirmed at site'}`,
    `Selected visit slot: ${pass.urgencyTimeline || 'To be confirmed'}`, `Requested date: ${pass.visitDate} (IST)`,
    'Subject to confirmation. This pass does not confirm an appointment.',
    `Status: ${status.label}`, `Next Step: ${status.next}`,
    `Verification code: ${pass.verificationCode || pass.id}`,
    ...(pass.verificationCode ? [`Verify: https://orenzaa.com/visits/verify/${pass.verificationCode}`] : []),
    '', 'Zero-Spam Promise: Direct coordination through Orenzaa Verified Expert', '',
    'BUYER SAFETY ADVISORY', 'Verify property title, documents and the full written quote before paying any advance.',
    'Orenzaa is a property discovery platform. A VIP Pass is not proof of legal title or a property booking.',
  ]
  const lines = source.flatMap(line => {
    const words = pdfString(line).split(/\s+/); const wrapped: string[] = []; let current = ''
    for (const word of words) { if (current.length + word.length > 82) { wrapped.push(current); current = '' } current += (current ? ' ' : '') + word }
    wrapped.push(current); return wrapped
  })
  const pages: string[][] = []
  for (let i=0; i<lines.length; i+=38) pages.push(lines.slice(i,i+38))
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_,i)=>`${4+i*2} 0 R`).join(' ')}] /Count ${pages.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  pages.forEach((page,i)=>{
    const stream=['0.10 0.16 0.23 rg 0 710 612 82 re f','1 1 1 rg BT /F1 20 Tf 42 750 Td (ORENZAA | DIGITAL VIP PASS) Tj ET']
    page.forEach((line,j)=>stream.push(`0.10 0.16 0.23 rg BT /F1 11 Tf 42 ${680-j*16} Td (${line}) Tj ET`))
    stream.push(`BT /F1 9 Tf 42 35 Td (Page ${i+1} of ${pages.length}) Tj ET`)
    const content=stream.join('\n')
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+i*2} 0 R >>`, `<< /Length ${new TextEncoder().encode(content).length} >>\nstream\n${content}\nendstream`)
  })
  let document='%PDF-1.4\n'; const offsets=[0]
  objects.forEach((object,index)=>{offsets.push(new TextEncoder().encode(document).length); document+=`${index+1} 0 obj\n${object}\nendobj\n`})
  const xref=new TextEncoder().encode(document).length
  document+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`
  for(const offset of offsets.slice(1)) document+=`${String(offset).padStart(10,'0')} 00000 n \n`
  document+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new TextEncoder().encode(document)
}
