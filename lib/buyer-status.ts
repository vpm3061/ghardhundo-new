export function buyerStatus(status?: string | null) {
  if (status === 'Visit Fixed') return { label: 'Visit Slot Confirmed', next: 'Your dealer has confirmed the visit. Keep your VIP Pass ready.' }
  if (status === 'Visited') return { label: 'Visited', next: 'Discuss your questions and the written property quote with your dealer.' }
  if (status === 'Deal Done' || status === 'Closed') return { label: 'Deal Done', next: 'Your enquiry is complete. You can still view your saved visit pass.' }
  if (status === 'Lost' || status === 'Not Interested') return { label: 'Enquiry Closed', next: 'Explore another property whenever you are ready.' }
  return { label: 'Request Received', next: 'Orenzaa will coordinate with the dealer and confirm your requested visit slot.' }
}
