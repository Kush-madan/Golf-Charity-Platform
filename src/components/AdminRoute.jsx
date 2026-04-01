import { Navigate } from 'react-router-dom'
import { isAdminUser } from '../lib/admin'

export default function AdminRoute({ session, profile, isLoading, children }) {
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <p className="text-lg font-medium tracking-wide">Verifying admin access...</p>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  if (!isAdminUser({ session, profile })) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
