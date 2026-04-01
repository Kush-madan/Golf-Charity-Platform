const ADMIN_EMAIL = 'kushmadan164@gmail.com'

export function isAdminUser({ session, profile }) {
  const email = session?.user?.email?.toLowerCase()
  if (!email) return false
  if (ADMIN_EMAIL && email === ADMIN_EMAIL.toLowerCase()) {
    return true
  }
  return Boolean(profile?.is_admin)
}

export { ADMIN_EMAIL }
