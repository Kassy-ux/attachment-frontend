// ─── Enums ────────────────────────────────────────────────────────────────────
export type UserRole = 'student' | 'supervisor' | 'academic_supervisor' | 'admin';
export type TaskStatus = 'pending' | 'completed' | 'reviewed';
export type ReportStatus = 'draft' | 'submitted' | 'pending' | 'approved' | 'rejected' | 'needs_revision';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'checked_in' | 'not_checked_in' | 'completed';
export type NotificationType =
  | 'report_submission'
  | 'deadline'
  | 'supervisor_feedback'
  | 'task_approval'
  | 'general';

// ─── Core Models ──────────────────────────────────────────────────────────────
export interface User {
  id: number | string;
  name: string;
  fullName?: string;
  email: string;
  role: UserRole;
  phone?: string;
  phoneNumber?: string;
  profileImage?: string;
  companyId?: number | string;
  companyName?: string;
  company?: Company;
  supervisorType?: 'company' | 'academic';
  isActive: boolean;
  createdAt: string;
}

export interface Company {
  id: number | string;
  companyName: string;
  location?: string;
  address?: string;
  city?: string;
  country?: string;
  supervisorId?: number | string;
  supervisorName?: string;
  supervisorEmail?: string;
  supervisorIds?: Array<number | string>;
  supervisorNames?: string[];
  supervisorEmails?: string[];
  supervisors?: Array<Pick<User, 'id' | 'name' | 'fullName' | 'email'>>;
  email?: string;
  phoneNumber?: string;
  contactEmail?: string;
  contactPhone?: string;
  industry?: string;
  description?: string;
  createdAt?: string;
}

export interface Department {
  id: number | string;
  name: string;
}

export interface Student {
  id: number | string;
  studentId?: number | string;
  userId: number | string;
  fullName?: string;
  email?: string;
  phoneNumber?: string;
  regNumber: string;
  registrationNumber?: string;
  course: string;
  yearOfStudy: number;
  departmentId?: number;
  department?: string | Department;
  school?: string;
  companyId?: number;
  companyName?: string;
  companyCity?: string;
  companyIndustry?: string;
  supervisorId?: number;
  supervisorName?: string;
  supervisorEmail?: string;
  attachmentStartDate?: string;
  attachmentEndDate?: string;
  user?: Pick<User, 'id' | 'name' | 'email' | 'phone' | 'profileImage'>;
  company?: Company;
  supervisor?: Pick<User, 'id' | 'name' | 'email' | 'phone'>;
}

export interface DailyLog {
  id: number | string;
  _id?: number | string;
  studentId: number | string;
  date: string;
  logDate?: string;
  taskDone: string;
  tasksCompleted?: string;
  skillsLearned: string;
  learnings?: string;
  challenges?: string;
  hoursWorked: number;
  status: TaskStatus;
  isApproved?: boolean;
  supervisorComment?: string;
  supervisorId?: number;
  reviewedAt?: string;
  createdAt: string;
  attachments?: LogAttachment[];
}

export interface LogAttachment {
  id: number | string;
  logId: number | string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
}

export interface Attendance {
  id: number | string;
  studentId: number | string;
  date: string;
  attendanceDate?: string;
  checkIn?: string;
  checkOut?: string;
  hoursWorked?: number;
  totalHours?: number;
  totalHoursDecimal?: number;
  status: AttendanceStatus;
  notes?: string;
}

export interface WeeklyReport {
  id: number | string;
  _id?: number | string;
  studentId: number | string;
  title?: string;
  description?: string;
  content?: string;
  weekNumber: number;
  weekStartDate: string;
  weekEndDate: string;
  summary: string;
  challenges?: string;
  learnings?: string;
  nextWeekPlan?: string;
  reportFileUrl?: string;
  fileUrl?: string;
  status: ReportStatus;
  supervisorComment?: string;
  supervisorComments?: string;
  supervisorId?: number;
  reviewedAt?: string;
  submittedAt?: string;
  createdAt: string;
  student?: { user: Pick<User, 'id' | 'name' | 'email'> };
  supervisor?: Pick<User, 'id' | 'name' | 'email'>;
}

export interface Evaluation {
  id: number | string;
  evaluationId?: number | string;
  studentId: number | string;
  supervisorId: number | string;
  performanceScore?: number;
  communicationScore?: number;
  technicalSkillScore?: number;
  punctualityScore?: number;
  comments?: string;
  recommendation?: string;
  supervisorComments?: string;
  grade?: number;
  attendance?: number;
  taskCompletion?: number;
  professionalism?: number;
  communication?: number;
  technicalSkills?: number;
  studentSelfEvaluation?: string;
  studentSelfGrade?: number;
  finalRemarks?: string;
  isFinalized: boolean;
  finalizedAt?: string;
  supervisor?: Pick<User, 'id' | 'name' | 'email'>;
}

export interface Notification {
  id: number | string;
  _id?: number | string;
  userId: number | string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  read?: boolean;
  referenceId?: number;
  referenceType?: string;
  createdAt: string;
}

export interface StudentFile {
  id: number | string;
  _id?: number | string;
  studentId?: number | string;
  fileName: string;
  fileUrl: string;
  fileType?: string;
  mimeType?: string;
  fileSize?: number;
  size?: number;
  category?: string;
  uploadedAt?: string;
}

export interface Supervisor {
  id?: number | string;
  _id?: number | string;
  fullName: string;
  email: string;
  companyId?: number | string;
  companyName?: string;
  company?: Company;
}

export interface Attachment {
  attachmentId: number | string;
  status: string;
  startDate: string;
  endDate: string;
  studentId: number | string;
  studentName: string;
  studentEmail?: string;
  regNumber?: string;
  course?: string;
  supervisorId?: number | string;
  supervisorName?: string;
  supervisorEmail?: string;
  companyId?: number | string;
  companyName?: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface AuthUser extends User {
  student?: Student;
}

export interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
}

export interface LoginResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export interface DashboardData {
  student: Student;
  stats: {
    tasks: { total: number; completed: number; pending: number };
    attendance: { totalDays: number; presentDays: number; totalHours: number };
    reports: { total: number; submitted: number; approved: number };
  };
  attachment: {
    duration: number | null;
    daysCompleted: number | null;
    progressPercentage: number | null;
  };
  recentLogs: DailyLog[];
  todayAttendance: Attendance | null;
}

// ─── API Response ─────────────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}
