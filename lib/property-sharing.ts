export function propertyPath(id: string, title = 'property') {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90) || 'property'
  return `/properties/${slug}--${id}`
}
export function propertyShareMessage(input: { title: string; location: string; price: string; rera?: string | null; id: string; partnerId?: string | null }, origin: string) {
  const url = new URL(propertyPath(input.id, input.title), origin)
  if (input.partnerId && /^ORZ-[A-Z0-9]+-\d+$/.test(input.partnerId)) url.searchParams.set('ref', input.partnerId)
  return `${input.title}\nLocation: ${input.location || 'To be confirmed'}\nStarting price: ${input.price}\nRERA ID: ${input.rera || 'Not provided'}\nExplore on Orenzaa: ${url.href}`
}
