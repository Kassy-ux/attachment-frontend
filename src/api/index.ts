import apiClient from '../lib/axios';
import type {
  ApiResponse,
  Attendance,
  WeeklyReport,
  Evaluation,
  Notification,
  Student,
  DailyLog,
  StudentFile,
  Company,
  Supervisor,
  Attachment,
  User
} from '../types';

// ─── Student API ──────────────────────────────────────────────────────────────
export const studentApi = {
  getProfile: () => apiClient.get<ApiResponse<Student>>('/students/me'),
  updateProfile: (data: { phoneNumber?: string; department?: string; school?: string }) =>
    apiClient.patch<ApiResponse<Student>>('/students/me', data),
  getAll: () => apiClient.get<ApiResponse<Student[]>>('/students'),
  getById: (id: number | string) => apiClient.get<ApiResponse<Student>>(`/students/${id}`),
  assignCompany: (id: number | string, data: object) => apiClient.put<ApiResponse<Student>>(`/students/${id}/assign`, data),
};

// ─── Daily Log API ────────────────────────────────────────────────────────────
export const dailyLogApi = {
  create: (data: {
    logDate: string;
    taskDone: string;
    skillsLearned: string;
    challengesFaced?: string;
    hoursWorked: number;
  }) => apiClient.post<ApiResponse<DailyLog>>('/daily-logs', data),
  getStats: () => apiClient.get<ApiResponse<{ totalLogs: number; approvedLogs: number; pendingLogs: number; totalHours: number; completionPercentage: number }>>('/daily-logs/stats'),
  getMy: (params?: { startDate?: string; endDate?: string; status?: string }) =>
    apiClient.get<ApiResponse<DailyLog[]>>('/daily-logs', { params }),
  getById: (id: number | string) => apiClient.get<ApiResponse<DailyLog>>(`/daily-logs/${id}`),
  update: (id: number | string, data: Partial<DailyLog>) =>
    apiClient.patch<ApiResponse<DailyLog>>(`/daily-logs/${id}`, data),
  delete: (id: number | string) => apiClient.delete<ApiResponse<null>>(`/daily-logs/${id}`),
  review: (id: number | string, data: { status: string; supervisorComment?: string }) =>
    apiClient.patch<ApiResponse<DailyLog>>(`/daily-logs/${id}/review`, data),
  reviewApproval: (id: number | string, data: { isApproved: boolean; supervisorComment?: string }) =>
    apiClient.patch<ApiResponse<DailyLog>>(`/daily-logs/${id}/review`, data),
  getStudentLogs: (studentId: number | string) =>
    apiClient.get<ApiResponse<DailyLog[]>>(`/daily-logs/student/${studentId}`),
};

// ─── Attendance API ───────────────────────────────────────────────────────────
export const attendanceApi = {
  checkIn: (notes?: string) => apiClient.post<ApiResponse<Attendance>>('/attendance/check-in', { notes }),
  checkOut: (notes?: string) => apiClient.post<ApiResponse<Attendance>>('/attendance/check-out', { notes }),
  getToday: () => apiClient.get<ApiResponse<Attendance | null>>('/attendance/today'),
  getHistory: (params?: { startDate?: string; endDate?: string }) =>
    apiClient.get<ApiResponse<Attendance[]> & { pagination?: object }>('/attendance', { params }),
  getSummary: () =>
    apiClient.get<ApiResponse<{ totalDays: number; totalHours: number; completedDays: number }>>('/attendance/summary'),
  getStudentAttendance: (studentId: number | string) =>
    apiClient.get<ApiResponse<Attendance[]>>(`/attendance/student/${studentId}`),
};

// ─── Weekly Report API ────────────────────────────────────────────────────────
export const weeklyReportApi = {
  create: (data: { title: string; description: string; weekNumber: number; fileUrl?: string }) =>
    apiClient.post<ApiResponse<WeeklyReport>>('/reports', data),
  getMy: () => apiClient.get<ApiResponse<WeeklyReport[]>>('/reports'),
  getById: (id: number | string) => apiClient.get<ApiResponse<WeeklyReport>>(`/reports/${id}`),
  update: (id: number | string, data: Partial<WeeklyReport>) =>
    apiClient.patch<ApiResponse<WeeklyReport>>(`/reports/${id}`, data),
  submit: (id: number | string) => apiClient.patch<ApiResponse<WeeklyReport>>(`/reports/${id}`, { status: 'pending' }),
  review: (id: number | string, data: { status: string; supervisorComment?: string }) =>
    apiClient.patch<ApiResponse<WeeklyReport>>(`/reports/${id}/review`, data),
  getStudentReports: (studentId: number | string) =>
    apiClient.get<ApiResponse<WeeklyReport[]>>(`/reports/student/${studentId}`),
};

// ─── Evaluation API ───────────────────────────────────────────────────────────
export const evaluationApi = {
  createOrUpdate: (data: object) => apiClient.post<ApiResponse<Evaluation>>('/evaluations', data),
  create: (data: {
    studentId: string | number;
    performanceScore?: number;
    communicationScore?: number;
    technicalSkillScore?: number;
    punctualityScore?: number;
    comments?: string;
    recommendation?: string;
  }) => apiClient.post<ApiResponse<Evaluation>>('/evaluations', data),
  update: (id: string | number, data: {
    performanceScore?: number;
    communicationScore?: number;
    technicalSkillScore?: number;
    punctualityScore?: number;
    comments?: string;
    recommendation?: string;
  }) => apiClient.patch<ApiResponse<Evaluation>>(`/evaluations/${id}`, data),
  submitSelf: (data: { studentSelfEvaluation: string; studentSelfGrade?: number }) =>
    apiClient.put<ApiResponse<Evaluation>>('/evaluations/self', data),
  finalize: (id: number | string) => apiClient.put<ApiResponse<Evaluation>>(`/evaluations/${id}/finalize`),
  getMy: () => apiClient.get<ApiResponse<Evaluation | null>>('/evaluations/my'),
  getStudentEvaluation: (studentId: number | string) =>
    apiClient.get<ApiResponse<Evaluation | null>>(`/evaluations/student/${studentId}`),
  getStudentEvaluations: (studentId: number | string) =>
    apiClient.get<ApiResponse<Evaluation[]>>(`/evaluations/student/${studentId}`),
};

// ─── Notifications API ────────────────────────────────────────────────────────
export const notificationApi = {
  getAll: (unreadOnly?: boolean) =>
    apiClient.get<ApiResponse<{ notifications: Notification[]; unreadCount: number }>>(
      '/notifications', { params: { unreadOnly } }
    ),
  markRead: (id: number | string) => apiClient.patch<ApiResponse<null>>(`/notifications/${id}/read`),
  markAllRead: () => apiClient.patch<ApiResponse<null>>('/notifications/read-all'),
  delete: (id: number | string) => apiClient.delete<ApiResponse<null>>(`/notifications/${id}`),
};

// ─── File API ─────────────────────────────────────────────────────────────────
export const fileApi = {
  upload: (data: FormData) =>
    apiClient.post<ApiResponse<StudentFile>>('/files/upload', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getMy: () => Promise.resolve({ data: { success: true, message: 'File listing is not available in this API.', data: [] as StudentFile[] } }),
  delete: (id: number | string) => apiClient.delete<ApiResponse<null>>(`/files/${id}`),
};

// ─── Company API ──────────────────────────────────────────────────────────────
export const companyApi = {
  getAll: () => apiClient.get<ApiResponse<Company[]>>('/company'),
  getById: (id: number | string) => apiClient.get<ApiResponse<Company>>(`/company/${id}`),
  create: (data: Partial<Company>) => apiClient.post<ApiResponse<Company>>('/company', data),
  update: (id: number | string, data: Partial<Company>) => apiClient.patch<ApiResponse<Company>>(`/company/${id}`, data),
  delete: (id: number | string) => apiClient.delete<ApiResponse<null>>(`/company/${id}`),
};

// ─── Attachment API ──────────────────────────────────────────────────────────
export const attachmentApi = {
  getAll: () => apiClient.get<ApiResponse<Attachment[]> & { pagination?: object }>('/attachments'),
  assign: (data: {
    studentId: string | number;
    supervisorId: string | number;
    companyId?: string | number;
    startDate: string;
    endDate: string;
  }) => apiClient.post<ApiResponse<Attachment>>('/attachments', data),
  end: (id: string | number) => apiClient.patch<ApiResponse<Attachment>>(`/attachments/${id}/end`),
};

// ─── Admin API ───────────────────────────────────────────────────────────────
export const adminApi = {
  getUsers: () => apiClient.get<ApiResponse<User[]>>('/admin/users'),
  getSupervisors: () => apiClient.get<{ success: boolean; supervisors: Supervisor[] }>('/admin/supervisors'),
};
