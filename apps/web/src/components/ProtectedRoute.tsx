import { Outlet } from 'react-router-dom';

// Temporarily disabled so the user can open /dashboard and /calendar directly without signing in.
const AUTH_GATE_DISABLED = true;

export function ProtectedRoute() {
  if (AUTH_GATE_DISABLED) {
    return <Outlet />;
  }

  return <Outlet />;
}
