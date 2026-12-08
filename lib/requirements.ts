export const PURPOSES = ['Self-Use / Family', 'Long-Term Investment', 'Commercial / Rental Income'] as const
export const FUNDING = ['Self-Funded (No Loan)', 'Loan Approved / In Process', 'Need Loan Help (we will do that)'] as const
export const SLOTS = ['Tomorrow Morning', 'Tomorrow Evening', 'Day After Tomorrow Morning', 'Day After Tomorrow Evening'] as const
export const REQUIREMENT_BUDGETS = ['Under ₹50L', '₹50L–₹1Cr', '₹1Cr–₹5Cr', '₹5Cr+', 'Not decided yet'] as const
export function visitSlots(now = new Date()) {
  const india = new Date(now.getTime() + 330 * 60000)
  const midnight = Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate())
  return SLOTS.map((label, i) => ({ label, date: new Date(midnight + (i < 2 ? 1 : 2) * 86400000).toISOString().slice(0, 10), time: i % 2 === 0 ? 'Morning' : 'Evening' }))
}
export function scoreRequirement(input: { purpose?: string | null; timeline?: string | null; loan_status?: string | null; urgency_timeline?: string | null }) {
  const points = (values: readonly string[], weights: number[], value?: string | null) => weights[values.indexOf(value || '')] || 0
  const score = points(FUNDING, [40,30,15], input.loan_status) + points(SLOTS, [40,35,30,25], input.urgency_timeline) + points(PURPOSES, [20,15,20], input.purpose)
  return { score, tier: (score >= 70 ? 'HOT' : score >= 40 ? 'WARM' : 'COLD') as 'HOT' | 'WARM' | 'COLD' }
}
