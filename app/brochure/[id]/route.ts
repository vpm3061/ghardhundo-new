import {cookies} from 'next/headers'
import {createClient} from '@/lib/supabase/server'
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params
 const {data:p}=await (await createClient()).rpc('marketplace',{op:'download',b:{id,ticket:(await cookies()).get('orz_request')?.value}})
 if(!p)return new Response('A paid dossier is required.',{status:403})
 const lines=['ORENZAA   /   PRIORITY DOSSIER',p.title,p.city||'', 'Reviewed: '+p.reviewed,'Price sheet source: '+p.source,'RERA: '+p.rera,
 (p.intent==='rent'?'Monthly rent':'Base price')+' INR '+p.base,'Additional charges INR '+p.charges,'All-inclusive estimate INR '+(Number(p.base)+Number(p.charges)).toFixed(2),'','Paper verification summary',p.summary,'','Confirm costs and legal title independently before purchase.','https://orenzaa.com/property/'+p.property]
 const content='BT /F 12 Tf 40 790 Td 22 TL '+lines.flatMap(s=>String(s).replace(/[^ -~]/g,'-').match(/.{1,70}/g)||['']).map(s=>'<'+Buffer.from(s).toString('hex')+'> Tj T*').join(' ')+' ET'
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream']
 let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n'
 objects.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
 return new Response(pdf+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF',{headers:{'Cache-Control':'private, no-store','Content-Type':'application/pdf','Content-Disposition':'attachment; filename=Orenzaa.pdf'}})
}
