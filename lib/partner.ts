export const PARTNER_CITIES = ['Lucknow', 'Ayodhya', 'Gonda', 'Gorakhpur', 'Delhi-NCR', 'Others'] as const
export const PARTNER_BACKGROUNDS = ['Homemaker / Community Connector', 'Social Club / Kitty Group Lead', 'CA / Finance / Banker', 'Business / Trader', 'Insurance / Advisor', 'Creator / Community / Other'] as const
export const PAYOUT_POLICY = 'Simple Payout Rule: Once the property sale closes and Orenzaa receives its platform share from the Builder or Property Expert, your reward is transferred directly to your bank account or UPI. Bank and PAN details are only needed at the time of payout.'
export const PARTNER_TERMS = 'I agree to share verified Orenzaa listings honestly without false promises, and understand that my reward is paid once the property deal closes and Orenzaa receives its platform share (bank/PAN details required only at payout).'
export const PARTNER_STAGES = ['Lead Captured', 'Visit Scheduled', 'Visited', 'Deal Closed', 'Reward Paid'] as const
export function partnerStage(stage:string):typeof PARTNER_STAGES[number] {
 if(stage==='Paid')return 'Reward Paid'
 if(stage==='Payout Pending')return 'Deal Closed'
 return PARTNER_STAGES.includes(stage as typeof PARTNER_STAGES[number])?stage as typeof PARTNER_STAGES[number]:'Lead Captured'
}
export type PartnerKyc = {status:'submitted'|'verified';panMasked:string;aadhaarMasked?:string|null;bankMasked:string|null;upiMasked:string|null;submittedAt:string}
export type PartnerLead = {id:string;buyerLabel:string;propertyTitle:string;passId:string|null;visitDate:string|null;slot:string|null;stage:typeof PARTNER_STAGES[number]|'Paid'|'Payout Pending';enquiryClosed:boolean;amount:number|null;payoutReference:string|null;paidAt:string|null;createdAt:string}
export type PartnerPortal = {partnerId:string|null;member:{full_name:string;phone:string;whatsapp_number:string;city:string;background:string;terms_accepted_at:string}|null;kyc:PartnerKyc|null;leads:PartnerLead[]}
export function confirmedPayout(amount:number|null) {return amount===null?'Awaiting Admin confirmation':`₹${Number(amount).toLocaleString('en-IN',{maximumFractionDigits:2})}`}
