import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata('Privacy Policy', 'How Orenzaa collects, uses and shares information, and how to contact us about your privacy.', '/privacy')

const sections = [
  ['Partner portal and payout details', 'Partner registration collects your name, phone and WhatsApp numbers, city, network/background and terms acceptance. Referring partners see masked buyer labels, visit progress and Admin-confirmed payout records rather than buyer contact details. Optional payout KYC includes PAN, bank account details and/or UPI ID, and an optional Aadhaar number. These are used by authorized Orenzaa Admins for review and manual payout reconciliation, and are required before a payout is marked paid. Partner views show masked saved KYC details. Updating payout details requires a new Admin review. The portal does not initiate bank transfers.'],
  ['Partner referrals and visit sharing', 'When you follow an Orenzaa partner link, we store a referral reference in cookies and browser storage for up to 90 days. The first valid referral remains linked to later enquiries and visit passes during that period; signing in can preserve that attribution on your account. It is not shown in public pass verification. WhatsApp share buttons open a prefilled message that you choose whether to send; this flow does not use WhatsApp Cloud API automation. Pass verification exposes only the pass ID, project name and buyer-facing status, not your name or phone number.'],
  ['Information you provide', 'We collect information you submit when you sign in, complete a profile, list a property, request assistance, book a site visit or contact us. This can include your name, email, phone number, account role, city, property preferences, budget, visit details, messages, listing details, photographs and documents you choose to upload. Google sign-in provides account identification and profile information permitted by your authorization.'],
  ['How we use information', 'We use this information to operate your account, display listings, match property preferences, respond to enquiries, coordinate requested visits, generate visit passes, manage platform services and payments, and prevent misuse. Optional visit-related WhatsApp updates depend on your selected consent. You can request that optional communications stop at any time.'],
  ['Public listings and enquiries', 'Published property descriptions, images, location details and other listing information are visible to visitors and may appear in search engines or property promotions. Only upload content you are entitled to publish. Buyer enquiries and buyer contact details are not public listings. Orenzaa staff and authorized service participants may access information needed to handle your request, visit or transaction. With your consent, up to three property dealers can pay to access your callback details.'],
  ['Service providers and disclosures', 'Our services use Vercel for hosting and Supabase for account and database services. Google supports sign-in. Where enabled, Razorpay processes platform-service payments, and Anthropic supports AI-assisted property information processing. Information submitted to these features may be processed by the relevant provider. Payment records can include order references, payment status and transaction identifiers; payment credentials are handled by the payment provider. We may also disclose information when required by law or to address fraud, security incidents or legal claims.'],
  ['Cookies, storage and technical information', 'We use cookies and browser storage for account sessions and website functionality. Our hosting and service providers may process technical information such as IP addresses, browser details, request times and error logs for delivery, security and diagnostics. You can control cookies and stored site data through your browser; disabling them can affect sign-in and other features.'],
  ['LinkedIn and optional social publishing', 'LinkedIn publishing is being prepared and is not activated by simply visiting this site or giving us a profile URL. If this feature is enabled and you explicitly authorize it, we will receive the account identifiers, basic profile details and posting permissions granted by LinkedIn, together with an access token. These are used to identify the connected account and publish property photos, captions and listing links to the profile or page you authorize. With auto-post enabled, new property publications can trigger posts; choosing Share Again can create another post. Authorized API access may occur when connecting and when posting. Private buyer enquiries are not included in these property posts. We do not request your LinkedIn password.'],
  ['Social account controls', 'You can revoke Orenzaa access through LinkedIn settings and contact us to stop publishing or request deletion of stored connection information. Revocation prevents future authorized access but does not automatically remove posts already published on LinkedIn. Manage those posts on LinkedIn or contact us for assistance. LinkedIn also processes posts and account information under its own privacy policy.'],
  ['Retention and security', 'We retain information for the purposes described here, including handling active accounts and requests, resolving disputes and meeting applicable recordkeeping obligations. Retention depends on the information and its purpose. You can request deletion; records required for legal, payment or security reasons may need to be retained, and backups may persist until their normal rotation. We use access controls and the security features of our service providers, but no internet service can guarantee absolute security. Providers may process information outside your state or country.'],
  ['Your choices and requests', 'Contact us to request access to, correction of or deletion of your information, withdraw consent for optional processing, or raise a privacy concern. Include the email associated with your account and a description of the request. We may ask for information needed to verify your identity before acting. Withdrawing consent does not undo processing already carried out and may prevent us from providing the affected feature. Do not email passwords, OTPs or full payment-card details.'],
  ['Children and external websites', 'Orenzaa is intended for adults aged 18 and over. If you believe a child has provided personal information, contact us so we can review and address it. Property videos, payment services, social networks and other external links are operated by third parties with their own privacy practices.'],
  ['Changes to this policy', 'We may update this page as our services and data practices change. The date above identifies the latest update. Material changes will be communicated where required, and additional consent will be requested where necessary.'],
]

export default function PrivacyPage() {
  return <>
    <Navbar />
    <main className="mx-auto max-w-3xl px-5 py-12 pb-28">
      <p className="mb-3 text-sm font-semibold text-orange-600">ORENZAA</p>
      <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Privacy Policy</h1>
      <p className="mt-3 text-sm text-slate-500">Last updated: 8 December 2026</p>
      <p className="mt-6 leading-relaxed text-slate-600">This policy describes how Orenzaa, the property discovery platform at orenzaa.com, handles personal information when you use our website and related services.</p>
      <section className="my-6 rounded-2xl border border-orange-200 bg-orange-50 p-6">
        <h2 className="text-lg font-bold text-slate-900">Contact Orenzaa about privacy</h2>
        <p className="mt-2 text-slate-700">For privacy questions, complaints or data requests, email the Orenzaa team at <a className="break-all underline" href="mailto:tellitorg1@gmail.com">tellitorg1@gmail.com</a> with the subject “Orenzaa privacy request”.</p>
      </section>
      <div className="space-y-6">
        {sections.map(([title, body]) => <section key={title}>
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <p className="mt-2 leading-relaxed text-slate-600">{body}</p>
        </section>)}
      </div>
      <p className="mt-8 text-sm text-slate-500">For LinkedIn’s practices, see its <a href="https://www.linkedin.com/legal/privacy-policy" className="underline">Privacy Policy</a>.</p>
    </main>
    <MobileNav />
  </>
}
