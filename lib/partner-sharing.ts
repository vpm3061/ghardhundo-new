import type {Property} from './supabase/types'
import {isPartnerShareable} from './partner-inventory'
import {propertyPath} from './property-sharing'
type Partner={name:string;id:string}
const origin='https://www.orenzaa.com'
const clean=(value:string)=>value.replace(/[\r\n]+/g,' ').trim()
export function partnerFooter(partner:Partner){return `━━━━━━━━━━━━━━━━━━━\n🤝 Shared by ${clean(partner.name)} (Orenzaa Property Partner · ID: ${partner.id})\n💡 Want to earn rewards sharing verified properties too? Join as an Orenzaa Partner:\n${origin}/partner`}
export function partnerPrice(p:Property){const amount=p.listing_intent==='rent'?p.monthly_rent:p.price_min;return amount?`₹${Number(amount).toLocaleString('en-IN')}${p.listing_intent==='rent'?'/month':''}`:'Price on request'}
function details(p:Property){return `${clean(p.title)}\nLocation: ${[p.locality||p.sector,p.city].filter(Boolean).join(', ')||'To be confirmed'}\nStarting Price: ${partnerPrice(p)}\nRERA ID: ${p.rera_number||'Not provided'}`}
function tracked(path:string,id:string){const url=new URL(path,origin);url.searchParams.set('ref',id);return url.href}
export function partnerPropertyPromo(p:Property,partner:Partner){
 const highlights=[p.carpet_area?`${p.carpet_area.toLocaleString('en-IN')} sq.ft. carpet area`:p.super_area?`${p.super_area.toLocaleString('en-IN')} sq.ft. super area`:null,p.builder?`Developer: ${clean(p.builder)}`:null,p.status,...(p.amenities||[]).map(clean),p.orenzaa_verified?'Listing reviewed by Orenzaa':'Published on Orenzaa','Explore project details and photos','Request a free VIP site visit'].filter(Boolean).slice(0,3)
 return `${p.orenzaa_verified?'CURATED VERIFIED PROPERTY RECOMMENDATION':'CURATED PROPERTY RECOMMENDATION'}\n\n${details(p)}\n\n${highlights.map(h=>`• ${h}`).join('\n')}\n\nExplore: ${tracked(propertyPath(p.id,p.title),partner.id)}\nStarting prices and availability are subject to confirmation.\n\n${partnerFooter(partner)}`
}
export function partnerCataloguePromo(properties:Property[],partner:Partner){
 const active=properties.filter(isPartnerShareable)
 const commercial=(p:Property)=>p.property_pillar==='commercial'||p.property_pillar==='institutional'||p.property_category==='commercial'||p.plot_type==='Commercial'
 const groups=[['COMMERCIAL',active.filter(commercial)],['RESIDENTIAL',active.filter(p=>!commercial(p)&&p.property_pillar!=='land'&&p.plot_type!=='Agricultural')],['LAND & OTHER PROPERTIES',active.filter(p=>!commercial(p)&&(p.property_pillar==='land'||p.plot_type==='Agricultural'))]] as const
 return `ORENZAA PROPERTY CATALOGUE\n\n${groups.filter(([,items])=>items.length).map(([label,items])=>`${label}\n\n${items.map(details).join('\n\n')}`).join('\n\n')}\n\nExplore the full catalogue: ${tracked('/properties',partner.id)}\nStarting prices and availability are subject to confirmation.\n\n${partnerFooter(partner)}`
}
