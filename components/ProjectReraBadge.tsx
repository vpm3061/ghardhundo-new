import type { Property } from '@/lib/supabase/types'

export default function ProjectReraBadge({ property }: { property: Property }) {
  if (!property.rera_number) return null
  const ganpati = property.rera_number === 'UPRERAPRJ126611/06/2026'
  const url = ganpati ? 'https://up-rera.in/Projectsummary?IRSAHEB=D6PY3lyims8%3D&NPJ6RAme=gNRErG87LCPczF7PTy97fNFoAimxJy7g&PaURJEMAN4=ZL9MNERkNdZEoYcXlRoqCzg06WBEExdU&UI0aPA1ISD=mJj3pgjG9Dk%3D&hfFlag=GL34ZTSSjlw%3D' : 'https://www.up-rera.in/projects'
  return <a href={url} target="_blank" rel="noopener noreferrer"
    className="inline-flex max-w-full break-all rounded-xl border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800"
    aria-label={`Check project RERA registration ${property.rera_number} on UP-RERA`}>
    {ganpati ? '✓ UP-RERA Registered Project' : 'RERA Registered · ID listed'}: {property.rera_number}
  </a>
}
