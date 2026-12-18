import {NextResponse} from 'next/server'

// Retired payment and listing clients must not grant dashboard roles.
export async function POST(){
 return NextResponse.json({error:'Complete your role form first.',redirect:'/onboarding'},{status:410})
}
