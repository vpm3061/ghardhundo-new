export type Dossier = {
  title: string
  city?: string
  location?: string
  rera?: string
  status?: string
  pillar?: string
  category?: string
  intent?: string
  base: number
  super?: number
  carpet?: number
  yards?: number
  deposit?: number
  maintenance?: number
  legal?: number
  government?: number
  other?: number
  charges?: number
  official?: boolean
}
export const disclaimer =
  'Disclaimer: Indicative estimate; verify final demand letter with builder.'
const money = (n: number) =>
  'INR ' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const rounded = (n: number) => Math.round(n * 100) / 100
export function estimate(p: Dossier) {
  const rent = p.intent === 'rent',
    base = Number(p.base)
  const ready = /ready[ -]to[ -]move/i.test(p.status || '')
  const type = p.pillar || p.category
  const rate = rent
    ? null
    : ready
      ? 0
      : type === 'commercial'
        ? 12
        : ['residential', 'flat', 'villa'].includes(type || '')
          ? 5
          : null
  const gst = rate === null ? null : rounded((base * rate) / 100)
  const stamp = rent ? null : rounded((base * 7) / 100)
  const total =
    gst === null || stamp === null ? null : rounded(base + gst + stamp)
  const area = [
    p.super && 'Super area ' + p.super + ' sq.ft.',
    p.carpet && 'Carpet area ' + p.carpet + ' sq.ft.',
    p.yards && 'Plot ' + rounded(p.yards * 9) + ' sq.ft.',
  ]
    .filter(Boolean)
    .join(' / ')
  const extras = [
    ['Maintenance', p.maintenance],
    ['Legal fees', p.legal],
    ['Government fees', p.government],
    ['Other', p.other],
    ['Additional', p.charges],
  ]
    .filter(([, v]) => v != null)
    .map(([k, v]) => k + ' ' + money(Number(v)))
    .join(', ')
  const rows = [
    ['Location', p.location || p.city || 'To be confirmed'],
    ['Area', area || 'To be confirmed'],
    ['RERA ID', p.rera || 'Not provided'],
    ...(!rent ? [['Construction status',p.status || 'Unconfirmed. Estimate assumes under construction.']] : []),
    [rent ? 'Monthly rent' : 'Base price', money(base)],
    ...(rent
      ? [
          [
            'Security deposit',
            p.deposit == null ? 'To be confirmed' : money(p.deposit),
          ],
        ]
      : [
          [
            'Estimated GST' + (rate === null ? '' : ' (' + rate + '%)'),
            gst === null ? 'To be confirmed' : money(gst),
          ],
          ['Estimated UP stamp duty & registration (7%)', money(stamp!)],
          [
            'Total estimated on-road cost',
            total === null ? 'To be confirmed' : money(total),
          ],
        ]),
    [
      'Other charges (excluded from total)',
      extras || 'As per builder/owner actuals',
    ],
  ]
  return { rows, rate, gst, stamp, total }
}
export function dossierPdf(p: Dossier) {
  const navy = '0.059 0.09 0.165',
    gold = '0.98 0.65 0.09'
  let content =
    '0.97 0.98 0.99 rg 0 0 595 842 re f\n' +
    navy +
    ' rg 0 718 595 124 re f\n' +
    gold +
    ' rg 0 714 595 4 re f\n'
  function print(
    text: string,
    y: number,
    size: number,
    bold = false,
    color = navy,
  ) {
    const safe = text
      .replace(/[–—]/g, '-')
      .replace(/₹/g, 'INR ')
      .replace(/[^ -~]/g, '?')
    content +=
      color +
      ' rg BT /' +
      (bold ? 'B' : 'F') +
      ' ' +
      size +
      ' Tf 40 ' +
      y +
      ' Td <' +
      Buffer.from(safe).toString('hex') +
      '> Tj ET\n'
  }
  print('ORENZAA    /    REAL ESTATE & PROPTECH', 798, 11, true, gold)
  print('Orenzaa Verified Priority Dossier', 752, 24, true, '1 1 1')
  let y = 679
  function wrap(text: string, width: number, size: number, bold = false) {
    const parts =
      text
        .slice(0, width * 2 - 5)
        .match(new RegExp('.{1,' + width + '}', 'g')) || []
    for (const part of parts) {
      print(part, y, size, bold)
      y -= size + 4
    }
  }
  wrap(p.title, 52, 15, true)
  y -= 10
  for (const [label, value] of estimate(p).rows) {
    print(label, y, 10, true, '0.3 0.36 0.46')
    y -= 16
    wrap(value, 73, 12, label.startsWith('Total'))
    y -= 9
  }
  print(
    'Generated from listing details. This is not a title certificate or an official demand letter.',
    108,
    10,
  )
  if (p.intent !== 'rent')
    print(
      'Indicative UP assumptions only. Rates vary by location, project type and completion status.',
      90,
      10,
    )
  print(disclaimer, 50, 11, true)
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
  ]
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 7\n0000000000 65535 f \n'
  objects.forEach((o, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n'
    pdf += i + 1 + ' 0 obj\n' + o + '\nendobj\n'
  })
  return (
    pdf +
    xref +
    'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n' +
    pdf.length +
    '\n%%EOF'
  )
}
