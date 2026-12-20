export const PARTNER_CITIES = ['Lucknow', 'Ayodhya', 'Gonda', 'Gorakhpur', 'Delhi-NCR', 'Others'] as const
export const PARTNER_BACKGROUNDS = ['Homemaker / Community Connector', 'Social Club / Kitty Group Lead', 'CA / Finance / Banker', 'Business / Trader', 'Insurance / Advisor', 'Creator / Community / Other'] as const
export const PAYOUT_POLICY = 'Earn ₹15 for each paid dossier and 30% of each dealer unlock. Withdraw from ₹500 after KYC verification.'
export const PARTNER_TERMS = 'I agree to share verified listings honestly, disclose referral rewards and make no false promises. Rewards depend on paid dossiers and dealer unlocks. Withdrawals require verified KYC and a balance of at least ₹500.'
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
