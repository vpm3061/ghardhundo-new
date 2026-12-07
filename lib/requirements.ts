export const PURPOSES = ['Self-Use / Family', 'Long-Term Investment', 'Commercial / Rental Income'] as const
export const TIMELINES = ['Immediate (Within 1 Month)', '1–3 Months', '3–6+ Months'] as const
export const FUNDING = ['Self-Funded (No Loan)', 'Loan Approved / In Process', 'Need Loan Help'] as const
export const SLOTS = ['This Sunday (11 AM)', 'Monday (11 AM)', 'Next Weekend (11 AM)'] as const
export const REQUIREMENT_BUDGETS = ['Under ₹50L', '₹50L–₹1Cr', '₹1Cr–₹5Cr', '₹5Cr+', 'Not decided yet'] as const
export function visitSlots(now = new Date()) {
  const india = new Date(now.getTime() + 330 * 60000)
  const midnight = Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate())
  const day = india.getUTCDay()
  const next = (weekday: number) => {
    let offset = (weekday - day + 7) % 7
    if (offset === 0 && india.getUTCHours() >= 11) offset = 7
    return midnight + offset * 86400000
  }
  const sunday = next(0), monday = next(1)
  return SLOTS.map((label, i) => ({ label, date: new Date([sunday, monday, sunday + 6 * 86400000][i]).toISOString().slice(0, 10), time: '11:00 AM IST' }))
}
export function scoreRequirement(input: { purpose?: string | null; timeline?: string | null; loan_status?: string | null; urgency_timeline?: string | null }) {
  const points = (values: readonly string[], weights: number[], value?: string | null) => weights[values.indexOf(value || '')] || 0
  const score = points(TIMELINES, [35,25,10], input.timeline) + points(FUNDING, [30,25,10], input.loan_status) + points(SLOTS, [25,15,10], input.urgency_timeline) + points(PURPOSES, [10,8,10], input.purpose)
  return { score, tier: (score >= 70 ? 'HOT' : score >= 40 ? 'WARM' : 'COLD') as 'HOT' | 'WARM' | 'COLD' }
}
