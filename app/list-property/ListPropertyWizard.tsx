'use client'
import PropertyLocationFields from '@/components/PropertyLocationFields'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import PhotoUpload from '@/components/PhotoUpload'
import RazorpayButton from '@/components/RazorpayButton'
import { PAYMENTS_ENABLED } from '@/lib/billing'
import { REGISTRATION_CITIES } from '@/lib/registration-cities'
import PillarFields from '@/components/wizard/PillarFields'
import { BLANK_WIZARD_FORM, type WizardForm, type Persona, type PropertyPillar } from '@/components/wizard/types'

const EXPERIENCE_OPTIONS = ['0-1 year', '1-3 years', '3-5 years', '5-10 years', '10+ years']
const SPECIALIZATIONS = ['Luxury Residential', 'Approved Gated Plots', 'Prime Commercial', 'Institutional Assets', 'All types']

type RegForm = {
  full_name: string
  phone: string
  whatsapp_number: string
  city: string
  experience_years: string
  property_specialization: string[]
  rera_number: string
}

const BLANK_REG_FORM: RegForm = {
  full_name: '',
  phone: '',
  whatsapp_number: '',
  city: '',
  experience_years: '',
  property_specialization: [],
  rera_number: '',
}

const PROPERTY_TYPES: { id: PropertyPillar; icon: string; label: string }[] = [
  { id: 'residential', icon: '🏠', label: 'Luxury Residential' },
  { id: 'commercial', icon: '🏢', label: 'Prime Commercial' },
  { id: 'institutional', icon: '🏭', label: 'Institutional Assets' },
  { id: 'land', icon: '📐', label: 'Approved Gated Plots' },
]

type Props = {
  userId: string
  initialRole: Persona | null
  expertRegistered: boolean
  initialStep?: number
}

type Step = 0 | 'register' | 1 | 2

export default function ListPropertyWizard({ userId, initialRole, expertRegistered, initialStep }: Props) {
  const router = useRouter()
  const alreadyAuthorized = !!initialRole || expertRegistered
  const [step, setStep] = useState<Step>((initialStep as Step | undefined) ?? (alreadyAuthorized ? 1 : 0))
  const [persona] = useState<Persona>(initialRole ?? 'expert')
  const [pillar, setPillar] = useState<PropertyPillar | null>(null)
  const [form, setForm] = useState<WizardForm>(BLANK_WIZARD_FORM)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  const [userEmail, setUserEmail] = useState('')
  const [regForm, setRegForm] = useState<RegForm>(BLANK_REG_FORM)
  const [regSaving, setRegSaving] = useState(false)
  const [regSuccess, setRegSuccess] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setUserEmail(user.email || '')
      setRegForm(f => ({ ...f, full_name: user.user_metadata?.full_name || f.full_name }))
    })
  }, [])

  const setF = (k: keyof WizardForm, v: unknown) => setForm(p => ({ ...p, [k]: v }))
  const toggleArr = (k: 'bhk' | 'amenities', val: string) =>
    setF(k, (form[k] as string[]).includes(val)
      ? (form[k] as string[]).filter(x => x !== val)
      : [...(form[k] as string[]), val])

  const usesMonthlyRent = form.intent === 'rent'

  const validateForm = (): string | null => {
    if (!pillar) return 'Choose a property pillar'
    if (!form.property_subtype) return 'Choose a property type'
    if (!form.title.trim()) return 'Please enter a property title.'
    if (!form.city) return 'Please select a city.'
    if (!form.locality.trim()) return 'Please enter the locality or area.'
    if (usesMonthlyRent ? !form.monthly_rent : !form.price_min) return 'Please enter a price.'
    if (usesMonthlyRent && pillar === 'land') return 'Land and plot listings are sale-only'
    if (!usesMonthlyRent && Number(form.price_min) < 5000000) return 'Sale listings must start at ₹50 Lakhs'
    if (usesMonthlyRent && Number(form.monthly_rent) < 25000) return 'Luxury and high-value leases must be at least ₹25,000 per month'
    if (!usesMonthlyRent && (!form.stamp_duty_estimate || !form.legal_fees_estimate)) return 'Please enter stamp duty and legal fee estimates (enter 0 if none).'
    if (form.photos.length < 2 || form.photos.length > 4) return 'Please upload 2 to 4 original property photos.'
    if (!form.owner_contact.trim()) return 'Please enter a contact number.'
    if (persona === 'builder' && (pillar === 'residential' || pillar === 'land') && !form.rera_number.trim()) {
      return 'A RERA number is required for builder listings.'
    }
    return null
  }

  const buildPayload = () => ({
    property_pillar: pillar,
    listing_intent: form.intent,
    property_subtype: form.property_subtype,
    status: form.property_status || null,
    land_area_unit: pillar === 'land' ? form.land_area_unit : null,
    stamp_duty_estimate: form.intent === 'sale' && form.stamp_duty_estimate ? parseFloat(form.stamp_duty_estimate) : null,
    legal_fees_estimate: form.intent === 'sale' && form.legal_fees_estimate ? parseFloat(form.legal_fees_estimate) : null,
    security_deposit_amount: form.intent === 'rent' && form.security_deposit_amount ? parseFloat(form.security_deposit_amount) : null,
    advance_terms: form.intent === 'rent' ? form.advance_terms || null : null,
    lease_duration_months: form.intent === 'rent' && form.lease_duration_months ? parseInt(form.lease_duration_months) : null,
    title: form.title,
    city: form.city || null,
    locality: form.locality || null,
    sector: form.locality || null,
    price_min: form.intent === 'sale' && form.price_min ? parseFloat(form.price_min) : null,
    description: form.description || null,
    photos: form.photos.length > 0 ? form.photos : null,
    contact_preference: form.contact_preference,
    owner_contact: null,
    property_category: pillar === 'residential' ? 'flat' : pillar === 'land' ? 'plot' : 'commercial',
    listing_type: persona,
    created_by: userId,
    listed_by: userId,
    is_active: false,
    is_featured: false,
    bhk: form.bhk.length > 0 ? form.bhk : null,
    floor_number: form.floor_number ? parseInt(form.floor_number) : null,
    total_floors: form.total_floors ? parseInt(form.total_floors) : null,
    super_area: form.super_area ? parseFloat(form.super_area) : null,
    carpet_area: form.carpet_area ? parseFloat(form.carpet_area) : null,
    furnished: form.furnished || null,
    rera_number: form.rera_number || null,
    possession_date: form.possession_date || null,
    age_years: form.age_years ? parseInt(form.age_years) : null,
    parking: form.parking,
    amenities: form.amenities.length > 0 ? form.amenities : null,
    youtube_url: form.youtube_url || null,
    instagram_url: form.instagram_url || null,
    nearby: {
      ...(form.metro_station.trim() ? { metro: [{ name: form.metro_station.trim(), distance: form.metro_distance_km.trim() ? `${form.metro_distance_km.trim()} km` : '' }] } : {}),
      ...(form.railway_station.trim() ? { railway_station: [{ name: form.railway_station.trim(), distance: form.railway_distance_km.trim() ? `${form.railway_distance_km.trim()} km` : '' }] } : {}),
      ...(form.airport_name.trim() ? { airport: [{ name: form.airport_name.trim(), distance: form.airport_distance_km.trim() ? `${form.airport_distance_km.trim()} km` : '' }] } : {}),
      ...(form.school_name.trim() ? { schools: [{ name: form.school_name.trim(), distance: form.school_distance_km.trim() ? `${form.school_distance_km.trim()} km` : '' }] } : {}),
      ...(form.hospital_name.trim() ? { hospitals: [{ name: form.hospital_name.trim(), distance: form.hospital_distance_km.trim() ? `${form.hospital_distance_km.trim()} km` : '' }] } : {}),
    },
    tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : null,
    floor_plan: form.floor_plan || null,
    plot_area_sqyard: form.plot_area_sqyard ? parseFloat(form.plot_area_sqyard) : null,
    plot_type: pillar === 'land' ? (form.property_subtype.includes('Agricultural') ? 'Agricultural' : form.property_subtype.includes('Commercial') ? 'Commercial' : 'Residential') : null,
    corner_plot: form.corner_plot,
    facing: form.facing || null,
    registry_done: form.registry_done,
    boundary_wall: form.boundary_wall,
    monthly_rent: form.intent === 'rent' && form.monthly_rent ? parseFloat(form.monthly_rent) : null,
    deposit_months: form.deposit_months ? parseInt(form.deposit_months) : null,
    available_from: form.available_from || null,
    tenant_preference: form.tenant_preference || null,
    gender_preference: form.gender_preference || null,
    pets_allowed: form.pets_allowed,
    commercial_type: pillar === 'commercial' || pillar === 'institutional' ? form.property_subtype : null,
    power_load: form.power_load || null,
    frontage_width: form.frontage_width ? parseFloat(form.frontage_width) : null,
  })

  const insertProperty = async () => {
    const supabase = createClient()
    return supabase.from('properties').insert(buildPayload()).select('id').single()
  }

  const toggleSpecialization = (val: string) =>
    setRegForm(f => ({
      ...f,
      property_specialization: f.property_specialization.includes(val)
        ? f.property_specialization.filter(x => x !== val)
        : [...f.property_specialization, val],
    }))

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!regForm.full_name.trim() || !regForm.phone.trim() || !regForm.city.trim()) {
      toast.error('Please enter your name, phone number and city.')
      return
    }
    setRegSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setRegSaving(false); return }

    const { error } = await supabase.from('profiles').update({
      full_name: regForm.full_name,
      phone: regForm.phone,
      whatsapp_number: regForm.whatsapp_number || regForm.phone,
      city: regForm.city.trim(),
      experience_years: regForm.experience_years || null,
      property_specialization: regForm.property_specialization.length > 0 ? regForm.property_specialization : null,
      rera_number: regForm.rera_number || null,
      role: 'expert',
      expert_registered: true,
      profile_complete: true,
    }).eq('id', user.id).select('id').single()

    if (error) { toast.error('Error: ' + error.message); setRegSaving(false); return }

    await fetch('/api/notify-expert-registration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: regForm.full_name,
        phone: regForm.phone,
        email: user.email,
        city: regForm.city.trim(),
      }),
    }).catch(() => {})

    toast.success('Welcome to Orenzaa! 🎉')
    setRegSaving(false)
    setRegSuccess(true)
    setTimeout(() => router.push('/expert'), 2000)
  }

  const handleSubmit = async () => {
    const err = validateForm()
    if (err) { setMsg(err); return }
    setMsg('')
    setSaving(true)
    if (persona === 'builder') {
      await fetch('/api/set-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'builder' }),
      })
    }
    const { data: inserted, error } = await insertProperty()
    setSaving(false)
    if (error) { setMsg(error.message); return }
    if (form.owner_contact.trim()) {
      const supabase = createClient()
      const { error: contactError } = await supabase.rpc('set_my_property_contact', {
        p_property_id: inserted.id,
        p_owner_contact: form.owner_contact,
      })
      if (contactError) {
        setMsg(`Listing created, but contact number could not be saved: ${contactError.message}`)
        return
      }
    }
    router.push(persona === 'builder' ? '/builder?welcome=1' : '/expert?welcome=1')
  }

  const STEP_ORDER: Step[] = [0, 'register', 1, 2]
  const stepPos = STEP_ORDER.indexOf(step)

  return (
    <div>
      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-8">
        {STEP_ORDER.map(n => (
          <div key={String(n)} className="flex-1 h-1 rounded-full"
            style={{ background: stepPos >= STEP_ORDER.indexOf(n) ? '#FB923C' : 'rgba(0,0,0,0.06)' }} />
        ))}
      </div>

      {/* STEP 0 — payment gate (only reached when not already an authorized expert/builder) */}
      {step === 0 && (
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-800 text-center mb-2" style={{ color: '#111827' }}>
            List Your Property
          </h1>
          <p className="text-center text-sm mb-8" style={{ color: '#6B7280' }}>Become a Property Expert on Orenzaa</p>
          <div className="max-w-sm mx-auto glass p-6" style={{ border: '2px solid rgba(251,146,60,0.4)', background: 'rgba(251,146,60,0.04)' }}>
            <div className="text-4xl mb-3">🤝</div>
            <h2 className="font-heading text-xl font-800 mb-2" style={{ color: '#111827' }}>Property Expert</h2>
            <ul className="text-sm space-y-1.5 mb-5" style={{ color: '#6B7280' }}>
              <li>✅ {PAYMENTS_ENABLED ? '₹49 one-time — lifetime access' : 'Free registration — no payment needed'}</li>
              <li>✅ {PAYMENTS_ENABLED ? '5 free property listings' : 'Unlimited free property listings for now'}</li>
              <li>✅ AI-scored buyer leads HOT🔥 WARM🌡️ COLD❄️</li>
              <li>✅ WhatsApp Status Card for each property</li>
              <li>✅ Orenzaa Verified Expert badge</li>
              <li>✅ WhatsApp alerts on new leads</li>
              <li>✅ Expert dashboard with analytics</li>
            </ul>
            {PAYMENTS_ENABLED ? <RazorpayButton
              amount={49}
              plan="expert-registration"
              role="expert"
              label="Pay ₹49 & Start Listing →"
              onVerified={() => setStep('register')}
              redirectTo={false}
              className="btn-accent w-full"
            /> : (
              <button type="button" onClick={() => setStep('register')} className="btn-accent w-full">
                Start Listing for Free →
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 'register' — post-payment expert registration form */}
      {step === 'register' && (
        <div className="max-w-md mx-auto">
          {regSuccess ? (
            <div className="text-center py-12">
              <div className="text-5xl mb-3">🎉</div>
              <h1 className="text-2xl font-bold text-[#111827]">Welcome to Orenzaa!</h1>
              <p className="text-[#6B7280] mt-1">Taking you to your dashboard…</p>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <div className="text-5xl mb-3">✅</div>
                <h1 className="text-2xl font-bold text-[#111827]">{PAYMENTS_ENABLED ? 'Payment Successful!' : 'Register for Free'}</h1>
                <p className="text-[#6B7280] mt-1">Add your details to complete registration.</p>
              </div>

              <form onSubmit={handleRegister} className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-1">Email</label>
                  <input type="email" value={userEmail} disabled
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm bg-gray-50 text-gray-400" />
                </div>

                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-1">Full Name *</label>
                  <input type="text" value={regForm.full_name}
                    onChange={e => setRegForm(f => ({ ...f, full_name: e.target.value }))}
                    placeholder="Your full name" suppressHydrationWarning
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#FB923C]" />
                </div>

                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-1">Phone Number *</label>
                  <input type="tel" value={regForm.phone}
                    onChange={e => setRegForm(f => ({ ...f, phone: e.target.value }))}
                    placeholder="9876543210" suppressHydrationWarning
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#FB923C]" />
                </div>

                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-1">WhatsApp Number</label>
                  <input type="tel" value={regForm.whatsapp_number}
                    onChange={e => setRegForm(f => ({ ...f, whatsapp_number: e.target.value }))}
                    placeholder="Leave blank if the same as your phone number" suppressHydrationWarning
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#FB923C]" />
                  <p className="text-xs text-[#9CA3AF] mt-1">Lead alerts will be sent to this number.</p>
                </div>

                <div>
                  <label htmlFor="registration-city" className="text-sm font-medium text-[#374151] block mb-1">City / Town *</label>
                  <input id="registration-city" list="registration-cities" type="text" required maxLength={120}
                    autoComplete="address-level2" placeholder="Search your city or town" value={regForm.city}
                    aria-describedby="registration-city-help"
                    onChange={e => setRegForm(f => ({ ...f, city: e.target.value }))} suppressHydrationWarning
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#FB923C]" />
                  <datalist id="registration-cities">
                    {REGISTRATION_CITIES.map(city => <option key={city.value} value={city.value} label={city.label} />)}
                  </datalist>
                  <p id="registration-city-help" className="mt-1 text-xs text-[#6B7280]">Enter your city or town anywhere in India. Suggestions are optional.</p>
                </div>

                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-1">Experience in Real Estate</label>
                  <select value={regForm.experience_years}
                    onChange={e => setRegForm(f => ({ ...f, experience_years: e.target.value }))} suppressHydrationWarning
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#FB923C]">
                    <option value="">Select experience</option>
                    {EXPERIENCE_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-2">I deal in (select all that apply)</label>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALIZATIONS.map(s => (
                      <button key={s} type="button" onClick={() => toggleSpecialization(s)} suppressHydrationWarning
                        className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                          regForm.property_specialization.includes(s)
                            ? 'bg-orange-100 text-orange-600 border-orange-400'
                            : 'bg-gray-50 text-gray-500 border-gray-200'
                        }`}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-[#374151] block mb-1">
                    RERA Number <span className="text-[#9CA3AF] font-normal">(optional)</span>
                  </label>
                  <input type="text" value={regForm.rera_number}
                    onChange={e => setRegForm(f => ({ ...f, rera_number: e.target.value }))}
                    placeholder="Adds verified badge to your profile" suppressHydrationWarning
                    className="w-full border border-[#E5E7EB] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#FB923C]" />
                </div>

                <button type="submit" disabled={regSaving} suppressHydrationWarning
                  className="w-full py-4 bg-[#FB923C] hover:bg-[#F59E0B] text-white font-bold rounded-xl disabled:opacity-50 text-base">
                  {regSaving ? 'Setting up your account...' : 'Complete Registration & Go to Dashboard →'}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* STEP 1 — property type */}
      {step === 1 && (
        <div>
          <h1 className="font-heading text-2xl font-800 text-center mb-2" style={{ color: '#111827' }}>What are you listing?</h1>
          <p className="text-center text-sm mb-8" style={{ color: '#6B7280' }}>Pick a property type</p>
          <div className="grid grid-cols-2 gap-3">
            {PROPERTY_TYPES.map(t => (
              <div key={t.id} className="glass p-5 text-center cursor-pointer"
                style={{ border: '2px solid rgba(0,0,0,0.06)' }}
                onClick={() => { setPillar(t.id); setF('pillar', t.id); setStep(2) }}>
                <div className="text-3xl mb-2">{t.icon}</div>
                <div className="text-sm font-700" style={{ color: '#111827' }}>{t.label}</div>
              </div>
            ))}
          </div>
          {!alreadyAuthorized && (
            <button onClick={() => setStep(0)} suppressHydrationWarning
              className="mt-6 text-sm" style={{ color: '#6B7280' }}>← Back</button>
          )}
        </div>
      )}

      {/* STEP 2 — form + submit (payment already done, if it was needed) */}
      {step === 2 && pillar && (
        <div className="glass p-5 flex flex-col gap-4">
          <h2 className="border-b border-slate-200 pb-2 text-sm font-bold text-slate-800">1. Property name and location</h2>
          <input className="input-dark text-sm" placeholder="Property title *"
            value={form.title} onChange={e => setF('title', e.target.value)} suppressHydrationWarning />

          <div className="grid grid-cols-2 gap-3">
            <PropertyLocationFields value={form.city} onChange={city => setF('city', city)} />
            <input className="input-dark text-sm" placeholder="Locality / Area *"
              value={form.locality} onChange={e => setF('locality', e.target.value)} suppressHydrationWarning />
          </div>

          <h2 className="border-b border-slate-200 pb-2 pt-2 text-sm font-bold text-slate-800">2. Property type, price and features</h2>
          <PillarFields form={form} persona={persona} setF={setF} toggleArr={toggleArr} pillar={pillar} />
          <label className="text-xs text-slate-600">Construction / possession status (optional)
            <select className="input-dark mt-1 w-full text-sm" value={form.property_status} onChange={e => setF('property_status', e.target.value)}>
              <option value="">Select status</option>
              {['Ready to Move', 'Under Construction', 'New Launch'].map(status => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>

          <h2 className="border-b border-slate-200 pb-2 pt-2 text-sm font-bold text-slate-800">3. Description and photos</h2>
          <textarea className="input-dark text-sm resize-none" rows={4} maxLength={2500} placeholder="Description for buyers: layout, condition, facing, nearby facilities, possession and anything included (optional)"
            value={form.description} onChange={e => setF('description', e.target.value)} suppressHydrationWarning />

          <div>
            <label className="text-xs font-700 uppercase tracking-wider mb-1.5 block" style={{ color: '#9CA3AF' }}>Original property photos (2–4)</label>
            <p className="mb-2 text-xs text-slate-500">Use clear photos of the actual property. JPG/JPEG, PNG or WEBP; maximum 5 MB each.</p>
            <PhotoUpload photos={form.photos} setPhotos={v => setF('photos', v)} maxFiles={4} />
          </div>
          <div>
            <label className="text-xs font-700 uppercase tracking-wider mb-1.5 block" style={{ color: '#9CA3AF' }}>Floor plan (optional)</label>
            <p className="mb-2 text-xs text-slate-500">Add a clear floor plan image to help buyers understand the layout.</p>
            <PhotoUpload photos={form.floor_plan ? [form.floor_plan] : []} setPhotos={v => setF('floor_plan', v[0] || '')} maxFiles={1} />
          </div>

          <h2 className="border-b border-slate-200 pb-2 pt-2 text-sm font-bold text-slate-800">4. Property walkthrough and nearby access</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input-dark text-sm" type="url" placeholder="YouTube video URL (optional)"
              value={form.youtube_url} onChange={e => setF('youtube_url', e.target.value)} />
            <input className="input-dark text-sm" type="url" placeholder="Instagram post or Reel URL (optional)"
              value={form.instagram_url} onChange={e => setF('instagram_url', e.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input-dark text-sm" placeholder="Nearest metro station (optional)"
              value={form.metro_station} onChange={e => setF('metro_station', e.target.value)} />
            <input className="input-dark text-sm" type="number" min="0" step="0.1" placeholder="Distance to metro (km)"
              value={form.metro_distance_km} onChange={e => setF('metro_distance_km', e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input-dark text-sm" placeholder="Nearest railway station (optional)"
              value={form.railway_station} onChange={e => setF('railway_station', e.target.value)} />
            <input className="input-dark text-sm" type="number" min="0" step="0.1" placeholder="Distance to railway station (km)"
              value={form.railway_distance_km} onChange={e => setF('railway_distance_km', e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input-dark text-sm" placeholder="Nearest airport (optional)"
              value={form.airport_name} onChange={e => setF('airport_name', e.target.value)} />
            <input className="input-dark text-sm" type="number" min="0" step="0.1" placeholder="Distance to airport (km)"
              value={form.airport_distance_km} onChange={e => setF('airport_distance_km', e.target.value)} />
            <input className="input-dark text-sm" placeholder="Nearby school (optional)"
              value={form.school_name} onChange={e => setF('school_name', e.target.value)} />
            <input className="input-dark text-sm" type="number" min="0" step="0.1" placeholder="Distance to school (km)"
              value={form.school_distance_km} onChange={e => setF('school_distance_km', e.target.value)} />
            <input className="input-dark text-sm" placeholder="Nearby hospital (optional)"
              value={form.hospital_name} onChange={e => setF('hospital_name', e.target.value)} />
            <input className="input-dark text-sm" type="number" min="0" step="0.1" placeholder="Distance to hospital (km)"
              value={form.hospital_distance_km} onChange={e => setF('hospital_distance_km', e.target.value)} />
          </div>

          <div>
            <label className="text-xs font-700 uppercase tracking-wider mb-2 block" style={{ color: '#9CA3AF' }}>Contact preference</label>
            <div className="flex gap-2 mb-3">
              {(['call', 'whatsapp', 'both'] as const).map(c => (
                <button key={c} type="button" onClick={() => setF('contact_preference', c)} suppressHydrationWarning
                  className="text-sm px-3 py-1.5 rounded-xl capitalize transition-all"
                  style={{
                    background: form.contact_preference === c ? 'rgba(251,146,60,0.08)' : 'rgba(0,0,0,0.03)',
                    border: `1px solid ${form.contact_preference === c ? 'rgba(251,146,60,0.35)' : 'rgba(0,0,0,0.06)'}`,
                    color: form.contact_preference === c ? '#FB923C' : '#6B7280',
                  }}>
                  {c}
                </button>
              ))}
            </div>
            <input className="input-dark text-sm" placeholder="Your contact number *" type="tel"
              value={form.owner_contact} onChange={e => setF('owner_contact', e.target.value)} suppressHydrationWarning />
          </div>

          {msg && <p className="text-sm" style={{ color: '#F87171' }}>{msg}</p>}

          <div className="flex gap-3">
            <button onClick={() => setStep(1)} suppressHydrationWarning
              className="px-5 py-2.5 rounded-xl text-sm font-700" style={{ border: '1px solid rgba(0,0,0,0.06)', color: '#6B7280' }}>
              ← Back
            </button>
            <button onClick={handleSubmit} disabled={saving} suppressHydrationWarning className="btn-accent flex-1 disabled:opacity-50">
              {saving ? 'Listing…' : '+ List My Property'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
