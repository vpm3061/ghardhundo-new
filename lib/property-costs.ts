type Costs = { price_min?: number | null; base_carpet_rate?: number | null; carpet_area?: number | null; stamp_duty_estimate?: number | null; government_charges_estimate?: number | null; legal_fees_estimate?: number | null; gst_estimate?: number | null; maintenance_estimate?: number | null; other_charges_estimate?: number | null }
export function propertyCosts(property: Costs) {
  const amount = (n?: number | null) => n != null && Number.isFinite(Number(n)) && Number(n) >= 0 ? Number(n) : null
  const rate = amount(property.base_carpet_rate), area = amount(property.carpet_area)
  const base = amount(property.price_min) ?? (rate && area ? rate * area : null)
  const rows: [string, number | null][] = [
    ['Starting base price', base],
    ['Stamp duty / registry estimate', amount(property.stamp_duty_estimate ?? property.government_charges_estimate)],
    ['Legal fees estimate', amount(property.legal_fees_estimate)],
    ['GST estimate', amount(property.gst_estimate)],
    ['Maintenance estimate', amount(property.maintenance_estimate)],
    ['Other charges estimate', amount(property.other_charges_estimate)],
  ]
  return { rows, total: rows.every(([,value]) => value !== null) ? rows.reduce((sum,[,value]) => sum + value!,0) : null }
}
