import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, FileText, Clock, Bell, User,
  LogOut, ChevronRight, GraduationCap, Users, Building2,
  ClipboardList, BarChart3, Settings, Award,
} from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store';
import { authApi } from '../../api/auth.api';
import { clsx } from 'clsx';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

const studentNav: NavItem[] = [
  { label: 'Dashboard',      to: '/student/dashboard',    icon: <LayoutDashboard size={18} /> },
  { label: 'Daily Logs',     to: '/student/logs',         icon: <BookOpen size={18} /> },
  { label: 'Weekly Reports', to: '/student/reports',      icon: <FileText size={18} /> },
  { label: 'Attendance',     to: '/student/attendance',   icon: <Clock size={18} /> },
  { label: 'Evaluation',     to: '/student/evaluation',   icon: <Award size={18} /> },
  { label: 'My Files',       to: '/student/files',        icon: <ClipboardList size={18} /> },
  { label: 'Notifications',  to: '/student/notifications',icon: <Bell size={18} /> },
  { label: 'Profile',        to: '/student/profile',      icon: <User size={18} /> },
];

const supervisorNav: NavItem[] = [
  { label: 'Dashboard',     to: '/supervisor/dashboard',  icon: <LayoutDashboard size={18} /> },
  { label: 'My Students',   to: '/supervisor/students',   icon: <Users size={18} /> },
  { label: 'Daily Logs',    to: '/supervisor/logs',       icon: <BookOpen size={18} /> },
  { label: 'Reports',       to: '/supervisor/reports',    icon: <FileText size={18} /> },
  { label: 'Attendance',    to: '/supervisor/attendance', icon: <Clock size={18} /> },
  { label: 'Evaluations',   to: '/supervisor/evaluations',icon: <Award size={18} /> },
  { label: 'Notifications', to: '/supervisor/notifications', icon: <Bell size={18} /> },
];

const academicNav: NavItem[] = [
  { label: 'Dashboard', to: '/academic/dashboard', icon: <LayoutDashboard size={18} /> },
  { label: 'Students',  to: '/academic/students',  icon: <Users size={18} /> },
  { label: 'Progress',  to: '/academic/progress',  icon: <BarChart3 size={18} /> },
  { label: 'Reports',   to: '/academic/reports',   icon: <FileText size={18} /> },
];

const adminNav: NavItem[] = [
  { label: 'Dashboard',    to: '/admin/dashboard',  icon: <LayoutDashboard size={18} /> },
  { label: 'Users',        to: '/admin/users',      icon: <Users size={18} /> },
  { label: 'Companies',    to: '/admin/companies',  icon: <Building2 size={18} /> },
  { label: 'Analytics',    to: '/admin/analytics',  icon: <BarChart3 size={18} /> },
  { label: 'Settings',     to: '/admin/settings',   icon: <Settings size={18} /> },
];

interface SidebarProps {
  collapsed?: boolean;
  onClose?: () => void;
}

export const Sidebar = ({ collapsed = false, onClose }: SidebarProps) => {
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();

  const navItems =
    user?.role === 'supervisor' ? supervisorNav :
    user?.role === 'academic_supervisor' ? academicNav :
    user?.role === 'admin'      ? adminNav :
    studentNav;

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Logout error, proceed with clearing auth
    }
    clearAuth();
    navigate('/login');
  };

  const roleColors: Record<string, string> = {
    student:    'bg-blue-100 text-blue-700',
    supervisor: 'bg-purple-100 text-purple-700',
    academic_supervisor: 'bg-cyan-100 text-cyan-700',
    admin:      'bg-red-100 text-red-700',
  };
  const roleLabel = user?.role === 'supervisor'
    ? 'Company Supervisor'
    : user?.role === 'academic_supervisor'
      ? 'Academic Supervisor'
      : user?.role || 'student';

  return (
    <aside className={clsx(
      'h-full flex flex-col bg-white border-r border-slate-100',
      collapsed ? 'w-16' : 'w-64'
    )}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-100">
        <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center shrink-0">
          <GraduationCap size={20} className="text-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm leading-tight">AttachTrack</p>
            <p className="text-xs text-slate-400">{roleLabel} Portal</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) => clsx(
              'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group',
              isActive
                ? 'bg-primary-50 text-primary-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            )}
          >
            <span className="shrink-0">{item.icon}</span>
            {!collapsed && (
              <>
                <span className="flex-1">{item.label}</span>
                <ChevronRight size={14} className="opacity-0 group-hover:opacity-50 transition-opacity" />
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="p-3 border-t border-slate-100">
        {!collapsed && (
          <div className="flex items-center gap-3 px-2 py-2 mb-1">
            <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center shrink-0">
              <span className="text-primary-700 text-xs font-bold">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 truncate">{user?.name}</p>
              <span className={clsx('text-xs px-1.5 py-0.5 rounded-md font-medium', roleColors[user?.role || 'student'])}>
                {roleLabel}
              </span>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all"
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
};
