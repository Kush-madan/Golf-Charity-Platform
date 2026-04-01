import { Navigate } from 'react-router-dom'

export default function ProtectedRoute({ session, isLoading, children }) {
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <p className="text-lg font-medium tracking-wide">Preparing your dashboard...</p>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return children
}
