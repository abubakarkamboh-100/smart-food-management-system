/**
 * ProtectedRoute — only allows authenticated users of the specified role(s).
 * Redirects unauthenticated users to /login.
 * Redirects authenticated users with wrong role to their own dashboard.
 */

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading, dashboardPath } = useAuth();
  const location = useLocation();

  // Show nothing while verifying token
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="mt-3 text-sm text-dark-green/70">Verifying session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If specific roles required and user's role isn't in the list
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to={dashboardPath} replace />;
  }

  return children;
}
