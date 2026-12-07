import { createClient } from '@supabase/supabase-js'
import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = SITE_URL

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${origin}/privacy`, changeFrequency: 'monthly', priority: 0.3 },
    { url: origin,                  changeFrequency: 'daily',   priority: 1   },
    { url: `${origin}/properties`,  changeFrequency: 'daily',   priority: 0.9 },
    { url: `${origin}/advertise`,   changeFrequency: 'monthly', priority: 0.7 },
    { url: `${origin}/trust`,       changeFrequency: 'monthly', priority: 0.7 },
    { url: `${origin}/cpl-terms`,          changeFrequency: 'monthly', priority: 0.6 },
  ]

  try {
    const url  = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key  = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !key) return staticRoutes

    const supabase = createClient(url, key)
    const { data: properties } = await supabase
      .from('properties')
      .select('id, created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: false })

    const propertyUrls: MetadataRoute.Sitemap = (properties || []).map(p => ({
      url: `${origin}/property/${p.id}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }))

    return [...staticRoutes, ...propertyUrls]
  } catch {
    return staticRoutes
  }
}
