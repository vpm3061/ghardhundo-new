export const PARTNER_CITIES = ['Lucknow', 'Ayodhya', 'Gonda', 'Gorakhpur', 'Delhi-NCR', 'Others'] as const
export const PARTNER_BACKGROUNDS = ['CA / Finance / Banker', 'Business / Trader', 'Insurance / Advisor', 'Creator / Community / Other'] as const
export const PAYOUT_POLICY = 'Payout Policy: Your payout will be settled after the property sale is completed and Orenzaa receives its platform share from the builder or property expert. Applicable TDS rules apply.'
export const PARTNER_TERMS = 'I will share only verified Orenzaa listings, make no false RERA/pricing promises or unauthorized site-visit commitments, and acknowledge that payout is settled only after property sale closure and Orenzaa receives its platform share, subject to Admin-confirmed amounts, verified payout KYC and applicable TDS rules.'
export const PARTNER_STAGES = ['Lead Captured', 'Visit Scheduled', 'Visited', 'Deal Closed', 'Payout Pending', 'Paid'] as const
export type PartnerKyc = {status:'submitted'|'verified';panMasked:string;bankMasked:string|null;upiMasked:string|null;submittedAt:string}
export type PartnerLead = {id:string;buyerLabel:string;propertyTitle:string;passId:string|null;visitDate:string|null;slot:string|null;stage:typeof PARTNER_STAGES[number];enquiryClosed:boolean;amount:number|null;payoutReference:string|null;paidAt:string|null;createdAt:string}
export type PartnerPortal = {partnerId:string|null;member:{full_name:string;phone:string;whatsapp_number:string;city:string;background:string;terms_accepted_at:string}|null;kyc:PartnerKyc|null;leads:PartnerLead[]}
export function confirmedPayout(amount:number|null) {return amount===null?'Awaiting Admin confirmation':`₹${Number(amount).toLocaleString('en-IN',{maximumFractionDigits:2})}`}
