export type PhotoMetadata = Record<string, { is_actual_photo?: boolean }>
export default function PhotoBadge({ rera, actual=false, compact=false }: { rera?: string | null; actual?: boolean; compact?: boolean }) {
  return <div data-photo-badge className={`pointer-events-none absolute bottom-2 left-2 right-2 z-10 w-fit max-w-[calc(100%-1rem)] rounded-lg bg-slate-950/85 px-2 py-1.5 leading-snug text-white shadow ${compact?'text-[9px]':'text-[11px] sm:text-xs'}`}>
    <span className="block break-all font-semibold">RERA: {rera || 'Not provided'}</span>
    <span className="block">{actual ? 'Actual Site Photo' : 'Illustrative Render'}</span>
  </div>
}
