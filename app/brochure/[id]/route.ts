import {createClient} from '@/lib/supabase/server'
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params
 const {data:p}=await (await createClient()).from('properties').select('*').eq('id',id).eq('is_active',true).maybeSingle()
 if(!p)return new Response('Unavailable',{status:404})
 const lines=['ORENZAA   /   PROPERTY PRICE SHEET','',p.title,[p.locality,p.city].filter(Boolean).join(', '),'Builder: '+(p.builder||'On request'),'RERA: '+(p.rera_number||'Not provided'),'Starting price: '+(p.listing_intent==='rent'?'INR '+p.monthly_rent+' / month':p.price_min?'INR '+p.price_min.toLocaleString('en-IN'):'On request'),'Carpet area (sq.ft.): '+(p.carpet_area||'On request'),'Super area (sq.ft.): '+(p.super_area||'On request'),'Possession: '+(p.possession_date||p.status||'On request'),'','Additional charges and availability require confirmation.','https://orenzaa.com/property/'+id]
 const content='BT /F 12 Tf 40 790 Td 22 TL '+lines.flatMap(s=>String(s).replace(/[^ -~]/g,'-').match(/.{1,70}/g)||['']).map(s=>'<'+Buffer.from(s).toString('hex')+'> Tj T*').join(' ')+' ET'
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream']
 let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n'
 objects.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
 return new Response(pdf+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF',{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename=Orenzaa.pdf'}})
}
