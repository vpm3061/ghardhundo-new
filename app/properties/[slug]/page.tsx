import { notFound } from 'next/navigation'
import PropertyDetailPage, { generateMetadata as propertyMetadata } from '@/app/property/[id]/page'
import { isUUID } from '@/lib/is-uuid'
function propertyId(slug: string) { const id = slug.slice(-36); if (!isUUID(id)) notFound(); return id }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return propertyMetadata({ params: Promise.resolve({ id: propertyId((await params).slug) }) })
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return PropertyDetailPage({ params: Promise.resolve({ id: propertyId((await params).slug) }) })
}
