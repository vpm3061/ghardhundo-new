import {accountHome} from '@/lib/account-home'
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { safeReturnPath } from '@/lib/auth-redirect'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const origin = requestUrl.origin

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const { data: { user } } = await supabase.auth.getUser()

      if (user) {
        const returnPath=safeReturnPath(requestUrl.searchParams.get('redirect'),origin)
        return NextResponse.redirect(new URL(await accountHome(supabase,user,returnPath,requestUrl.searchParams.get("signup")==="email"),origin))
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`)
}
