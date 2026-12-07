export const CITY_BUILDERS: Record<string, string[]> = {
  Lucknow: ['Shalimar Corp', 'Ganpati Infra', 'Omaxe', 'Eldeco', 'Ansal API', 'DLF'],
  Delhi: ['DLF', 'Godrej Properties', 'Sobha', 'Experion', 'Omaxe'],
  Gurugram: ['DLF', 'M3M', 'Godrej Properties', 'Signature Global', 'Sobha', 'Prestige'],
}
export const normalizeCity = (value = '') => /^(gurgaon|gurugram)$/i.test(value.trim()) ? 'Gurugram' : /^(new delhi|delhi|delhi \/ ncr)$/i.test(value.trim()) ? 'Delhi' : value.trim()
const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
export function builderOptions(cities: string[] = []) {
  const options = cities.length ? cities.flatMap(c => CITY_BUILDERS[normalizeCity(c)] || []) : Object.values(CITY_BUILDERS).flat()
  return [...new Set(options), 'Others']
}
export function builderName(value?: string | null) {
  const name = clean(value || '')
  if (!name) return 'Others'
  if (['ganpati', 'gidco', 'lucknowbuildwell'].some(alias => name.includes(alias))) return 'Ganpati Infra'
  if (name.includes('shalimar')) return 'Shalimar Corp'
  return builderOptions().find(b => b !== 'Others' && name.includes(clean(b))) || 'Others'
}
export function matchesBuilder(value: string | null | undefined, selected: string, cities: string[] = []) {
  if (!selected) return true
  const name = builderName(value)
  return selected === 'Others' ? name === 'Others' || !builderOptions(cities).includes(name) : name === selected
}
