import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import  type{ UserRole } from '../../types';

export const ProtectedRoute = () => {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

export const RoleRoute = ({ roles }: { roles: UserRole[] }) => {
  const { user, isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user || !roles.includes(user.role)) {
    const fallback =
      user?.role === 'supervisor' ? '/supervisor/dashboard' :
      user?.role === 'academic_supervisor' ? '/academic/dashboard' :
      user?.role === 'admin'      ? '/admin/dashboard' :
      '/student/dashboard';
    return <Navigate to={fallback} replace />;
  }
  return <Outlet />;
};

export const GuestRoute = () => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Outlet />;
  const dest =
    user?.role === 'supervisor' ? '/supervisor/dashboard' :
    user?.role === 'academic_supervisor' ? '/academic/dashboard' :
    user?.role === 'admin'      ? '/admin/dashboard' :
    '/student/dashboard';
  return <Navigate to={dest} replace />;
};
