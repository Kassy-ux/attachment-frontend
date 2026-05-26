import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import RegisterPage from "./pages/auth/RegisterPage";
import LoginPage from "./pages/auth/LoginPage";
import AttendancePage from "./pages/student/AttendancePage";
import DailyLogsPage from "./pages/student/DailylogsPage";
import StudentDashboard from "./pages/student/DashboardPage";
import NotificationsPage from "./pages/student/NotificationsPage";
import EvaluationPage from "./pages/student/EvaluationPage";
import ProfilePage from "./pages/student/ProfilePage";
import FilesPage from "./pages/student/FilesPage";
import WeeklyReportsPage from "./pages/student/WeeklyReportsPage";
import SupervisorDashboard from "./pages/supervisor/SupervisorDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { GuestRoute, ProtectedRoute, RoleRoute } from "./components/layout/RouteGuard";
import PlaceholderPage from "./pages/PlaceholderPage";
import ErrorPage from "./pages/ErrorPage";

function App() {
  const router = createBrowserRouter([
    { path: '/', element: <Navigate to="/student/dashboard" replace />, errorElement: <ErrorPage /> },
    {
      element: <GuestRoute />,
      errorElement: <ErrorPage />,
      children: [
        { path: '/register', element: <RegisterPage /> },
        { path: '/login', element: <LoginPage /> },
      ],
    },
    {
      element: <ProtectedRoute />,
      errorElement: <ErrorPage />,
      children: [
        {
          element: <DashboardLayout />,
          errorElement: <ErrorPage />,
          children: [
            {
              element: <RoleRoute roles={['student']} />,
              children: [
                { path: '/student/dashboard', element: <StudentDashboard /> },
                { path: '/student/logs', element: <DailyLogsPage /> },
                { path: '/student/attendance', element: <AttendancePage /> },
                { path: '/student/evaluation', element: <EvaluationPage /> },
                { path: '/student/notifications', element: <NotificationsPage /> },
                { path: '/student/profile', element: <ProfilePage /> },
                { path: '/student/reports', element: <WeeklyReportsPage /> },
                { path: '/student/files', element: <FilesPage /> },
              ],
            },
            {
              element: <RoleRoute roles={['supervisor']} />,
              children: [
                { path: '/supervisor/dashboard', element: <SupervisorDashboard /> },
                { path: '/supervisor/students', element: <SupervisorDashboard /> },
                { path: '/supervisor/logs', element: <SupervisorDashboard /> },
                { path: '/supervisor/reports', element: <SupervisorDashboard /> },
                { path: '/supervisor/attendance', element: <PlaceholderPage title="Attendance" /> },
                { path: '/supervisor/evaluations', element: <SupervisorDashboard /> },
                { path: '/supervisor/notifications', element: <PlaceholderPage title="Notifications" /> },
              ],
            },
            {
              element: <RoleRoute roles={['academic_supervisor']} />,
              children: [
                { path: '/academic/dashboard', element: <SupervisorDashboard readOnly /> },
                { path: '/academic/students', element: <SupervisorDashboard readOnly /> },
                { path: '/academic/progress', element: <SupervisorDashboard readOnly /> },
                { path: '/academic/reports', element: <SupervisorDashboard readOnly /> },
              ],
            },
            {
              element: <RoleRoute roles={['admin']} />,
              children: [
                { path: '/admin/dashboard', element: <AdminDashboard /> },
                { path: '/admin/users', element: <AdminDashboard /> },
                { path: '/admin/companies', element: <AdminDashboard /> },
                { path: '/admin/analytics', element: <AdminDashboard /> },
                { path: '/admin/settings', element: <AdminDashboard /> },
              ],
            },
          ],
        },
      ],
    },
    { path: '/dashboard', element: <Navigate to="/student/dashboard" replace /> },
    { path: '/dailylogs', element: <Navigate to="/student/logs" replace /> },
    { path: '/attendance', element: <Navigate to="/student/attendance" replace /> },
    { path: '/evaluation', element: <Navigate to="/student/evaluation" replace /> },
    { path: '/notifications', element: <Navigate to="/student/notifications" replace /> },
    { path: '*', element: <Navigate to="/student/dashboard" replace /> },
  ]);

  return <RouterProvider router={router} />;
}

export default App;
