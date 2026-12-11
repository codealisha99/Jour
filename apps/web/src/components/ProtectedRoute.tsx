import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '../lib/auth-client.js';

export function ProtectedRoute() {
  const { data: session, isPending } = useSession();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <div className="text-sm tracking-widest uppercase text-[#78716C] animate-pulse">
          Opening your journal…
        </div>
      </div>
    );
  }

  if (!session?.user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
