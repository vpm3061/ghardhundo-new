import { redirect, notFound } from 'next/navigation'
import { isUUID } from '@/lib/is-uuid'

export default async function ShareLinkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ref?: string }>
}) {
  const { id } = await params
  if (!isUUID(id)) notFound()

  const { ref } = await searchParams

  redirect(`/property/${id}${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`)
}
