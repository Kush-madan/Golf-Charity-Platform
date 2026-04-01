import { supabase } from './supabase'

export async function ensureProfileForUser({ userId, fullName }) {
  if (!userId) {
    return { error: new Error('Missing user id while creating profile.') }
  }

  const payload = {
    id: userId,
    full_name: fullName,
    subscription_status: 'inactive',
    subscription_plan: null,
    charity_id: null,
    charity_percent: 0,
  }

  const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' })

  return { error }
}
