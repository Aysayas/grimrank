import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase.ts'
import { navigate, usePath } from './router.ts'
import { SignUp } from './screens/SignUp.tsx'
import { SignIn } from './screens/SignIn.tsx'
import { Landing } from './screens/Landing.tsx'
import { ForgotPassword } from './screens/ForgotPassword.tsx'
import { ResetPassword } from './screens/ResetPassword.tsx'
import { Status } from './screens/Status.tsx'
import { Page } from './holo.tsx'
import { Privacy } from './screens/Privacy.tsx'
import { Routines } from './screens/Routines.tsx'
import { Workout } from './screens/Workout.tsx'
import { Exercises } from './screens/Exercises.tsx'
import { History } from './screens/History.tsx'
import { Dashboard } from './screens/Dashboard.tsx'
import { Body } from './screens/Body.tsx'
import { Profile } from './screens/Profile.tsx'
import { Leaderboard } from './screens/Leaderboard.tsx'
import { Feed } from './screens/Feed.tsx'
import { Guild } from './screens/Guild.tsx'
import { Food } from './screens/Food.tsx'

const SIGNED_IN_ONLY = ['/status', '/routines', '/workout', '/exercises', '/history', '/dashboard', '/body', '/profile', '/leaderboard', '/feed', '/guild', '/food']

export function App() {
  const path = usePath()
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const target = session === undefined ? null
    : SIGNED_IN_ONLY.includes(path) && !session ? '/sign-in'
    : (path === '/' || path === '/sign-in' || path === '/sign-up') && session ? '/status'
    : null
  useEffect(() => { if (target) navigate(target) }, [target])

  if (session === undefined || target) return null
  switch (path) {
    case '/': return <Landing />
    case '/sign-up': return <SignUp />
    case '/sign-in': return <SignIn />
    case '/forgot-password': return <ForgotPassword />
    case '/reset-password': return <ResetPassword />
    case '/status': return <Status />
    case '/privacy': return <Privacy />
    case '/routines': return <Routines />
    case '/workout': return <Workout />
    case '/exercises': return <Exercises />
    case '/history': return <History />
    case '/dashboard': return <Dashboard />
    case '/body': return <Body />
    case '/profile': return <Profile />
    case '/leaderboard': return <Leaderboard />
    case '/feed': return <Feed />
    case '/guild': return <Guild />
    case '/food': return <Food />
    default: return <Page title="Not found" scene={3}><section className="panel"><p>This page does not exist.</p><a className="primary" href="/sign-in">Sign in</a></section></Page>
  }
}
