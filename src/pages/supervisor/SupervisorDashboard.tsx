import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isValid } from 'date-fns';
import {
  AlertCircle, Bell, BookOpen, Building2, CheckCheck, CheckCircle2, Clock, FileText, Loader2,
  Star, Trash2, Users, XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { attendanceApi, attachmentApi, companyApi, dailyLogApi, evaluationApi, notificationApi, studentApi, weeklyReportApi } from '../../api';
import { EmptyState, FormField, Modal, PageHeader, PageLoader, StatCard, StatusBadge } from '../../components/ui';
import { resolveBackendUrl } from '../../lib/axios';
import { getErrorMessage } from '../../lib/errors';
import { useAuthStore } from '../../stores/auth.store';
import type { Attendance, Attachment, AuthUser, Company, DailyLog, Evaluation, Notification, Student, WeeklyReport } from '../../types';

type Tab = 'logs' | 'reports' | 'evaluation';
type SupervisorSection = 'dashboard' | 'students' | 'logs' | 'reports' | 'attendance' | 'evaluations' | 'notifications';
type SupervisorDashboardProps = {
  readOnly?: boolean;
};

type EvaluationForm = {
  performanceScore: number;
  communicationScore: number;
  technicalSkillScore: number;
  punctualityScore: number;
  comments: string;
  recommendation: string;
};

type CompanySupervisorLink = {
  id: string;
  name: string;
  email: string;
};
type CompanySupervisorLinks = Record<string, CompanySupervisorLink[]>;

const supervisorLinksStorageKey = 'attachtrack-company-supervisor-links';
const studentIdOf = (student: Student) => student.studentId ?? student.id;
const studentNameOf = (student?: Student | null) => student?.user?.name ?? student?.fullName ?? 'Student';
const studentRegOf = (student?: Student | null) => student?.regNumber ?? student?.registrationNumber ?? '';
const studentCompanyNameOf = (student?: Student | null) => student?.company?.companyName ?? student?.companyName ?? '';
const logDateOf = (log: DailyLog) => log.date ?? log.logDate ?? log.createdAt;
const logStatusOf = (log: DailyLog) => log.isApproved ? 'approved' : 'pending';
const reportBodyOf = (report: WeeklyReport) => report.description ?? report.summary ?? report.content ?? '';
const evaluationIdOf = (evaluation?: Evaluation) => evaluation?.evaluationId ?? evaluation?.id;
const attendanceDateOf = (record: Attendance) => record.date ?? record.attendanceDate ?? new Date().toISOString();
const attendanceHoursOf = (record: Attendance) => record.hoursWorked ?? record.totalHoursDecimal ?? record.totalHours ?? 0;
const formatAttendanceTime = (value?: string) => {
  if (!value) return '--:--';
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  return isValid(date) ? format(date, 'HH:mm') : '--:--';
};
const normalizeKey = (value?: string | null) => value?.trim().toLowerCase() ?? '';
const splitValues = (values: Array<string | undefined>) =>
  values.flatMap(value => value?.split(',') ?? []).map(value => value.trim()).filter(Boolean);
const readCompanySupervisorLinks = (): CompanySupervisorLinks => {
  try {
    const raw = localStorage.getItem(supervisorLinksStorageKey);
    const parsed = raw ? JSON.parse(raw) as Record<string, Array<string | CompanySupervisorLink>> : {};

    return Object.fromEntries(
      Object.entries(parsed).map(([companyId, links]) => [
        companyId,
        links.map(link => typeof link === 'string' ? { id: link, name: '', email: '' } : link),
      ])
    );
  } catch {
    return {};
  }
};
const companySupervisorIds = (company: Company, links: CompanySupervisorLinks = {}) => {
  const ids = [
    ...(links[String(company.id)]?.map(link => link.id) ?? []),
    ...(company.supervisorIds ?? []),
    ...(company.supervisors?.map(supervisor => supervisor.id) ?? []),
    company.supervisorId,
  ].filter((id): id is string | number => id !== undefined && id !== null);

  return [...new Set(ids.map(String))];
};
const companySupervisorNames = (company: Company) => splitValues([
  ...(company.supervisorNames ?? []),
  ...(company.supervisors?.map(supervisor => supervisor.fullName ?? supervisor.name).filter(Boolean) ?? []),
  company.supervisorName,
]);
const linkedCompanySupervisorNames = (company: Company, links: CompanySupervisorLinks = {}) => [
  ...(links[String(company.id)]?.map(link => link.name).filter(Boolean) ?? []),
  ...companySupervisorNames(company),
];
const companySupervisorEmails = (company: Company) => splitValues([
  ...(company.supervisorEmails ?? []),
  ...(company.supervisors?.map(supervisor => supervisor.email).filter(Boolean) ?? []),
  company.supervisorEmail,
]);
const linkedCompanySupervisorEmails = (company: Company, links: CompanySupervisorLinks = {}) => [
  ...(links[String(company.id)]?.map(link => link.email).filter(Boolean) ?? []),
  ...companySupervisorEmails(company),
];
const companyMatchesSupervisor = (company: Company, user?: AuthUser | null, links: CompanySupervisorLinks = {}) => {
  if (!user) return false;

  const userId = String(user.id);
  const userEmail = normalizeKey(user.email);
  const userName = normalizeKey(user.name);
  const userCompany = normalizeKey(user.companyName ?? user.company?.companyName);

  return companySupervisorIds(company, links).includes(userId) ||
    linkedCompanySupervisorEmails(company, links).some(email => normalizeKey(email) === userEmail) ||
    linkedCompanySupervisorNames(company, links).some(name => normalizeKey(name) === userName) ||
    Boolean(user.companyId && String(company.id) === String(user.companyId)) ||
    Boolean(userCompany && normalizeKey(company.companyName) === userCompany);
};
const attachmentMatchesSupervisor = (attachment: Attachment, user?: AuthUser | null, linkedCompanies: Company[] = []) => {
  if (!user) return false;

  return String(attachment.supervisorId ?? '') === String(user.id) ||
    normalizeKey(attachment.supervisorEmail) === normalizeKey(user.email) ||
    normalizeKey(attachment.supervisorName) === normalizeKey(user.name) ||
    linkedCompanies.some(company =>
      String(attachment.companyId ?? '') === String(company.id) ||
      normalizeKey(attachment.companyName) === normalizeKey(company.companyName)
    );
};
const studentMatchesSupervisor = (
  student: Student,
  user?: AuthUser | null,
  linkedCompanies: Company[] = [],
  assignedAttachments: Attachment[] = []
) => {
  if (!user) return false;

  const userId = String(user.id);
  const userEmail = normalizeKey(user.email);
  const userCompany = normalizeKey(user.companyName ?? user.company?.companyName);
  const studentCompanyId = String(student.companyId ?? student.company?.id ?? '');
  const studentCompanyName = normalizeKey(studentCompanyNameOf(student));

  return String(student.supervisorId ?? '') === userId ||
    String(student.supervisor?.id ?? '') === userId ||
    normalizeKey(student.supervisorEmail ?? student.supervisor?.email) === userEmail ||
    assignedAttachments.some(attachment => String(attachment.studentId) === String(studentIdOf(student))) ||
    linkedCompanies.some(company => String(company.id) === studentCompanyId || normalizeKey(company.companyName) === studentCompanyName) ||
    (user.companyId ? studentCompanyId === String(user.companyId) : false) ||
    Boolean(userCompany && studentCompanyName === userCompany);
};
const normalizeNotifications = (payload: unknown) => {
  if (Array.isArray(payload)) {
    const notifications = payload as Notification[];
    return {
      notifications: notifications.map(item => ({
        ...item,
        id: item.id ?? item._id ?? item.createdAt,
        type: item.type ?? 'general',
        title: item.title ?? 'Notification',
        isRead: item.isRead ?? item.read ?? false,
      })),
      unreadCount: notifications.filter(item => !(item.isRead ?? item.read ?? false)).length,
    };
  }

  if (payload && typeof payload === 'object') {
    const data = payload as { notifications?: unknown; unreadCount?: unknown };
    const notifications = Array.isArray(data.notifications)
      ? (data.notifications as Notification[]).map(item => ({
          ...item,
          id: item.id ?? item._id ?? item.createdAt,
          type: item.type ?? 'general',
          title: item.title ?? 'Notification',
          isRead: item.isRead ?? item.read ?? false,
        }))
      : [];
    return {
      notifications,
      unreadCount: typeof data.unreadCount === 'number' ? data.unreadCount : notifications.filter(item => !item.isRead).length,
    };
  }

  return { notifications: [] as Notification[], unreadCount: 0 };
};
const sectionForPath = (pathname: string): SupervisorSection => {
  const section = pathname.split('/').pop();
  return ['dashboard', 'students', 'logs', 'reports', 'attendance', 'evaluations', 'notifications'].includes(section ?? '')
    ? section as SupervisorSection
    : 'dashboard';
};
const tabForSection = (section: SupervisorSection): Tab | undefined => {
  if (section === 'logs') return 'logs';
  if (section === 'reports') return 'reports';
  if (section === 'evaluations') return 'evaluation';
  return undefined;
};

function EvaluationCard({
  evaluation,
  isPending,
  onSave,
}: {
  evaluation?: Evaluation;
  isPending: boolean;
  onSave: (data: EvaluationForm) => void;
}) {
  const [form, setForm] = useState<EvaluationForm>({
    performanceScore: evaluation?.performanceScore ?? 8,
    communicationScore: evaluation?.communicationScore ?? 8,
    technicalSkillScore: evaluation?.technicalSkillScore ?? 8,
    punctualityScore: evaluation?.punctualityScore ?? 8,
    comments: evaluation?.comments ?? '',
    recommendation: evaluation?.recommendation ?? '',
  });

  return (
    <form
      onSubmit={e => { e.preventDefault(); onSave(form); }}
      className="card p-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-bold text-slate-800">{evaluation ? 'Update Evaluation' : 'Send Evaluation'}</h3>
        {evaluation && <StatusBadge status="reviewed" />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {([
          ['performanceScore', 'Performance'],
          ['communicationScore', 'Communication'],
          ['technicalSkillScore', 'Technical skill'],
          ['punctualityScore', 'Punctuality'],
        ] as const).map(([key, label]) => (
          <FormField key={key} label={`${label} (1-10)`}>
            <input
              type="number"
              min={1}
              max={10}
              value={form[key]}
              onChange={e => setForm(current => ({ ...current, [key]: Number(e.target.value) }))}
              className="input"
            />
          </FormField>
        ))}
      </div>
      <div className="mt-4 space-y-4">
        <FormField label="Comments">
          <textarea
            value={form.comments}
            onChange={e => setForm(current => ({ ...current, comments: e.target.value }))}
            rows={4}
            className="input resize-none"
          />
        </FormField>
        <FormField label="Recommendation">
          <textarea
            value={form.recommendation}
            onChange={e => setForm(current => ({ ...current, recommendation: e.target.value }))}
            rows={3}
            className="input resize-none"
          />
        </FormField>
      </div>
      <div className="mt-5 flex justify-end">
        <button type="submit" disabled={isPending} className="btn-primary">
          {isPending ? <Loader2 size={15} className="animate-spin" /> : <Star size={15} />}
          Save Evaluation
        </button>
      </div>
    </form>
  );
}

function EvaluationSummary({ evaluation }: { evaluation?: Evaluation }) {
  if (!evaluation) {
    return (
      <div className="card">
        <EmptyState icon={<Star size={32} />} title="No evaluation yet" description="The company supervisor has not submitted an evaluation for this student." />
      </div>
    );
  }

  const scores = [
    ['Performance', evaluation.performanceScore],
    ['Communication', evaluation.communicationScore],
    ['Technical skill', evaluation.technicalSkillScore],
    ['Punctuality', evaluation.punctualityScore],
  ];

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-bold text-slate-800">Evaluation Summary</h3>
        <StatusBadge status={evaluation.isFinalized ? 'approved' : 'reviewed'} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {scores.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{value ?? '-'}</p>
          </div>
        ))}
      </div>
      {(evaluation.comments || evaluation.recommendation || evaluation.supervisorComments) && (
        <div className="mt-4 space-y-3 text-sm text-slate-700">
          {evaluation.comments && <p className="rounded-lg bg-slate-50 p-3">{evaluation.comments}</p>}
          {evaluation.recommendation && <p className="rounded-lg bg-slate-50 p-3">{evaluation.recommendation}</p>}
          {evaluation.supervisorComments && <p className="rounded-lg bg-slate-50 p-3">{evaluation.supervisorComments}</p>}
        </div>
      )}
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 px-4 py-3">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}

export default function SupervisorDashboard({ readOnly = false }: SupervisorDashboardProps) {
  const location = useLocation();
  const { user } = useAuthStore();
  const isReadOnly = readOnly || user?.role === 'academic_supervisor';
  const section = sectionForPath(location.pathname);
  const routedTab = tabForSection(section);
  const [selectedStudentId, setSelectedStudentId] = useState<string | number | null>(null);
  const [tab, setTab] = useState<Tab>('logs');
  const activeTab = routedTab ?? tab;
  const [selectedLog, setSelectedLog] = useState<DailyLog | null>(null);
  const [selectedReport, setSelectedReport] = useState<WeeklyReport | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [companySupervisorLinks] = useState<CompanySupervisorLinks>(() => readCompanySupervisorLinks());
  const qc = useQueryClient();

  const { data: rawStudents = [], isLoading: studentsLoading } = useQuery({
    queryKey: ['supervisorStudents'],
    queryFn: () => studentApi.getAll().then(r => r.data.data ?? []),
  });
  const { data: companies = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['supervisorCompanies'],
    queryFn: () => companyApi.getAll().then(r => r.data.data ?? []),
  });
  const { data: attachments = [], isLoading: attachmentsLoading } = useQuery({
    queryKey: ['supervisorAttachments'],
    queryFn: () => attachmentApi.getAll().then(r => r.data.data ?? []),
  });
  const linkedCompanies = useMemo(
    () => companies.filter(company => companyMatchesSupervisor(company, user, companySupervisorLinks)),
    [companies, companySupervisorLinks, user]
  );
  const assignedAttachments = useMemo(
    () => attachments.filter(attachment => attachment.status === 'ongoing' && attachmentMatchesSupervisor(attachment, user, linkedCompanies)),
    [attachments, linkedCompanies, user]
  );
  const students = useMemo(() => {
    if (isReadOnly) return rawStudents;

    return rawStudents.filter(student => studentMatchesSupervisor(student, user, linkedCompanies, assignedAttachments));
  }, [assignedAttachments, isReadOnly, linkedCompanies, rawStudents, user]);

  const effectiveSelectedStudentId = selectedStudentId ?? (students[0] ? studentIdOf(students[0]) : null);
  const selectedStudent = useMemo(
    () => students.find(student => String(studentIdOf(student)) === String(effectiveSelectedStudentId)) ?? null,
    [effectiveSelectedStudentId, students]
  );

  const studentId = selectedStudent ? studentIdOf(selectedStudent) : null;

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['supervisorStudentLogs', studentId],
    enabled: !!studentId,
    queryFn: () => dailyLogApi.getStudentLogs(studentId!).then(r => r.data.data ?? []),
  });

  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ['supervisorStudentReports', studentId],
    enabled: !!studentId,
    queryFn: () => weeklyReportApi.getStudentReports(studentId!).then(r => r.data.data ?? []),
  });

  const { data: evaluations = [], isLoading: evaluationsLoading } = useQuery({
    queryKey: ['supervisorStudentEvaluations', studentId],
    enabled: !!studentId,
    queryFn: () => evaluationApi.getStudentEvaluations(studentId!).then(r => r.data.data ?? []),
  });
  const { data: attendance = [], isLoading: attendanceLoading } = useQuery({
    queryKey: ['supervisorStudentAttendance', studentId],
    enabled: !!studentId && section === 'attendance',
    queryFn: () => attendanceApi.getStudentAttendance(studentId!).then(r => r.data.data ?? []),
  });
  const { data: notificationsData, isLoading: notificationsLoading, isError: notificationsError, error: notificationsLoadError } = useQuery({
    queryKey: ['supervisorNotifications'],
    enabled: section === 'notifications',
    queryFn: () => notificationApi.getAll().then(r => normalizeNotifications(r.data.data)),
  });

  const ownEvaluation = evaluations.find(evaluation => String(evaluation.supervisorId) === String(user?.id)) ?? evaluations[0];

  const reviewLogMutation = useMutation({
    mutationFn: (data: { id: string | number; isApproved: boolean; supervisorComment?: string }) =>
      dailyLogApi.reviewApproval(data.id, {
        isApproved: data.isApproved,
        supervisorComment: data.supervisorComment,
      }),
    onSuccess: (_response, data) => {
      toast.success(`Daily log ${data.isApproved ? 'approved' : 'rejected'}`);
      qc.invalidateQueries({ queryKey: ['supervisorStudentLogs', studentId] });
      setSelectedLog(null);
      setReviewComment('');
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not review daily log')),
  });

  const reviewReportMutation = useMutation({
    mutationFn: (data: { id: string | number; status: 'approved' | 'rejected'; supervisorComment?: string }) =>
      weeklyReportApi.review(data.id, {
        status: data.status,
        supervisorComment: data.supervisorComment,
      }),
    onSuccess: (_response, data) => {
      toast.success(`Report ${data.status}`);
      qc.invalidateQueries({ queryKey: ['supervisorStudentReports', studentId] });
      setSelectedReport(null);
      setReviewComment('');
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not review report')),
  });

  const saveEvaluationMutation = useMutation({
    mutationFn: (data: EvaluationForm) => {
      if (!studentId) throw new Error('Select a student first.');
      const payload = {
        studentId,
        performanceScore: Number(data.performanceScore),
        communicationScore: Number(data.communicationScore),
        technicalSkillScore: Number(data.technicalSkillScore),
        punctualityScore: Number(data.punctualityScore),
        comments: data.comments.trim() || undefined,
        recommendation: data.recommendation.trim() || undefined,
      };
      const existingId = evaluationIdOf(ownEvaluation);
      return existingId ? evaluationApi.update(existingId, payload) : evaluationApi.create(payload);
    },
    onSuccess: () => {
      toast.success('Evaluation saved');
      qc.invalidateQueries({ queryKey: ['supervisorStudentEvaluations', studentId] });
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not save evaluation')),
  });
  const markNotificationReadMutation = useMutation({
    mutationFn: (id: number | string) => notificationApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['supervisorNotifications'] }),
  });
  const markAllNotificationsReadMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      toast.success('All notifications marked read');
      qc.invalidateQueries({ queryKey: ['supervisorNotifications'] });
    },
  });
  const deleteNotificationMutation = useMutation({
    mutationFn: (id: number | string) => notificationApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['supervisorNotifications'] }),
  });

  if (studentsLoading || companiesLoading || attachmentsLoading) return <PageLoader />;

  const pendingLogs = logs.filter(log => !log.isApproved).length;
  const pendingReports = reports.filter(report => report.status === 'pending' || report.status === 'submitted').length;
  const attendanceHours = attendance.reduce((sum, record) => sum + Number(attendanceHoursOf(record)), 0);
  const completedAttendance = attendance.filter(record => record.checkOut || record.status === 'completed').length;
  const unreadNotifications = notificationsData?.unreadCount ?? 0;
  const notifications = notificationsData?.notifications ?? [];
  const companyNames = [...new Set(students.map(studentCompanyNameOf).filter(Boolean))];
  const linkedCompanyName = linkedCompanies.map(company => company.companyName).join(', ');
  const companyReference = user?.companyName ?? user?.company?.companyName ?? linkedCompanyName ?? (companyNames.length === 1 ? companyNames[0] : studentCompanyNameOf(selectedStudent)) ?? '';
  const routeTitle = {
    dashboard: isReadOnly ? 'Academic Supervisor Progress' : 'Company Supervisor Workspace',
    students: 'My Students',
    logs: 'Daily Logs',
    reports: 'Reports',
    attendance: 'Attendance',
    evaluations: 'Evaluations',
    notifications: 'Notifications',
  }[section];
  const routeSubtitle = {
    dashboard: isReadOnly ? 'View assigned student progress without changing submissions' : 'Review assigned students, reports, logs, and evaluations',
    students: 'Browse the students assigned to your company supervision',
    logs: 'Review daily log submissions for assigned students',
    reports: 'Review weekly reports for assigned students',
    attendance: 'View attendance history for assigned students',
    evaluations: 'Create and review student evaluations',
    notifications: unreadNotifications > 0 ? `${unreadNotifications} unread` : 'All caught up',
  }[section];
  const showsSubmissionPanel = section === 'dashboard' || section === 'logs' || section === 'reports' || section === 'evaluations';

  return (
    <div className="space-y-6">
      <PageHeader
        title={routeTitle}
        subtitle={routeSubtitle}
        action={
          section === 'notifications' && unreadNotifications > 0 ? (
            <button onClick={() => markAllNotificationsReadMutation.mutate()} disabled={markAllNotificationsReadMutation.isPending} className="btn-secondary text-sm">
              <CheckCheck size={15} /> Mark all read
            </button>
          ) : undefined
        }
      />

      {!isReadOnly && (
        <div className="card p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary-50 p-3 text-primary-700">
                <Building2 size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Company Reference</p>
                <h2 className="text-base font-bold text-slate-900">{companyReference || 'Company not linked'}</h2>
              </div>
            </div>
            <div className="text-sm text-slate-500 sm:text-right">
              <p className="font-semibold text-slate-800">{user?.name}</p>
              <p>{user?.email}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title={isReadOnly ? 'Observed Students' : 'Assigned Students'} value={students.length} icon={<Users size={20} className="text-blue-600" />} iconBg="bg-blue-50" />
        <StatCard title="Pending Logs" value={pendingLogs} icon={<AlertCircle size={20} className="text-yellow-600" />} iconBg="bg-yellow-50" />
        <StatCard title="Pending Reports" value={pendingReports} icon={<FileText size={20} className="text-purple-600" />} iconBg="bg-purple-50" />
        <StatCard title={section === 'attendance' ? 'Attendance Days' : 'Evaluations'} value={section === 'attendance' ? attendance.length : evaluations.length} icon={section === 'attendance' ? <Clock size={20} className="text-green-600" /> : <Star size={20} className="text-green-600" />} iconBg="bg-green-50" />
      </div>

      {section === 'notifications' && (
        notificationsLoading ? <PageLoader /> : (
          <div className="space-y-3">
            {notificationsError && (
              <div className="card border-yellow-100 bg-yellow-50 p-4 text-sm text-yellow-800">
                {getErrorMessage(notificationsLoadError, 'Could not load notifications.')}
              </div>
            )}
            {notifications.length === 0 ? (
              <EmptyState icon={<Bell size={32} />} title="No notifications" description="You're all caught up." />
            ) : notifications.map(notification => (
              <div key={notification.id} className={`card flex items-start gap-4 p-4 ${notification.isRead ? '' : 'ring-2 ring-primary-100'}`}>
                <div className="rounded-lg bg-primary-50 p-2 text-primary-700">
                  <Bell size={16} />
                </div>
                <button
                  onClick={() => !notification.isRead && markNotificationReadMutation.mutate(notification.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="text-sm font-semibold text-slate-900">{notification.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{notification.message}</p>
                  <p className="mt-1.5 text-xs text-slate-400">{format(new Date(notification.createdAt), 'dd MMM yyyy · HH:mm')}</p>
                </button>
                <button
                  onClick={() => deleteNotificationMutation.mutate(notification.id)}
                  className="rounded-lg p-1.5 text-slate-300 transition hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {section !== 'notifications' && <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-bold text-slate-800">
              <Users size={18} /> My Students
            </h2>
          </div>
          {students.length === 0 ? (
            <EmptyState icon={<Users size={28} />} title="No assigned students" description={isReadOnly ? 'Students available for academic progress review will appear here.' : 'Only students assigned to you will appear here.'} />
          ) : (
            <div className="divide-y divide-slate-50">
              {students.map(student => {
                const id = studentIdOf(student);
                const selected = String(id) === String(effectiveSelectedStudentId);
                return (
                  <button
                    key={id}
                    onClick={() => { setSelectedStudentId(id); setTab('logs'); }}
                    className={`w-full px-5 py-4 text-left transition-colors hover:bg-slate-50 ${selected ? 'bg-primary-50' : ''}`}
                  >
                    <p className="truncate text-sm font-bold text-slate-800">{studentNameOf(student)}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{studentRegOf(student) || student.course}</p>
                    <p className="mt-1 truncate text-xs text-slate-400">{studentCompanyNameOf(student) || 'No company assigned'}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {!selectedStudent ? (
            <div className="card">
              <EmptyState icon={<BookOpen size={32} />} title="Select a student" description="Choose an assigned student to begin reviewing." />
            </div>
          ) : (
            <>
              {section !== 'students' && section !== 'attendance' && <div className="card p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{studentNameOf(selectedStudent)}</h2>
                    <p className="text-sm text-slate-500">{studentRegOf(selectedStudent)} · {selectedStudent.course}</p>
                  </div>
                  {section === 'dashboard' && <div className="flex rounded-xl bg-slate-100 p-1">
                    {([
                      ['logs', 'Logs'],
                      ['reports', 'Reports'],
                      ['evaluation', 'Evaluation'],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        onClick={() => setTab(key)}
                        className={`rounded-lg px-3 py-2 text-sm font-semibold ${activeTab === key ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>}
                </div>
              </div>}

              {section === 'students' && (
                <div className="card p-5">
                  <h2 className="text-lg font-bold text-slate-900">{studentNameOf(selectedStudent)}</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <InfoTile label="Registration" value={studentRegOf(selectedStudent) || 'Not set'} />
                    <InfoTile label="Course" value={selectedStudent.course || 'Not set'} />
                    <InfoTile label="Company" value={studentCompanyNameOf(selectedStudent) || companyReference || 'Not assigned'} />
                    <InfoTile label="Email" value={selectedStudent.email ?? selectedStudent.user?.email ?? 'Not set'} />
                  </div>
                </div>
              )}

              {activeTab === 'logs' && showsSubmissionPanel && (
                logsLoading ? <PageLoader /> : logs.length === 0 ? (
                  <div className="card">
                    <EmptyState icon={<BookOpen size={32} />} title="No daily logs" description="This student has not submitted daily logs yet." />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {logs.map(log => (
                      <button key={log.id} onClick={() => setSelectedLog(log)} className="card w-full p-5 text-left transition-shadow hover:shadow-md">
                        <div className="mb-2 flex items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-slate-800">{format(new Date(logDateOf(log)), 'dd MMM yyyy')}</p>
                            <p className="text-xs text-slate-400">{log.hoursWorked}h worked</p>
                          </div>
                          <StatusBadge status={logStatusOf(log)} />
                        </div>
                        <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{log.taskDone}</p>
                      </button>
                    ))}
                  </div>
                )
              )}

              {activeTab === 'reports' && showsSubmissionPanel && (
                reportsLoading ? <PageLoader /> : reports.length === 0 ? (
                  <div className="card">
                    <EmptyState icon={<FileText size={32} />} title="No weekly reports" description="This student has not submitted reports yet." />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reports.map(report => (
                      <button key={report.id} onClick={() => setSelectedReport(report)} className="card w-full p-5 text-left transition-shadow hover:shadow-md">
                        <div className="mb-2 flex items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-slate-800">{report.title ?? `Week ${report.weekNumber} Report`}</p>
                            <p className="text-xs text-slate-400">Week {report.weekNumber}</p>
                          </div>
                          <StatusBadge status={report.status} />
                        </div>
                        <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{reportBodyOf(report)}</p>
                      </button>
                    ))}
                  </div>
                )
              )}

              {activeTab === 'evaluation' && showsSubmissionPanel && (
                evaluationsLoading ? <PageLoader /> : (
                  isReadOnly ? (
                    <EvaluationSummary evaluation={ownEvaluation} />
                  ) : (
                    <EvaluationCard
                      key={`${studentId}-${evaluationIdOf(ownEvaluation) ?? 'new'}`}
                      evaluation={ownEvaluation}
                      isPending={saveEvaluationMutation.isPending}
                      onSave={(data) => saveEvaluationMutation.mutate(data)}
                    />
                  )
                )
              )}

              {section === 'attendance' && (
                attendanceLoading ? <PageLoader /> : (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <StatCard title="Days Recorded" value={attendance.length} icon={<Clock size={18} className="text-blue-600" />} iconBg="bg-blue-50" />
                      <StatCard title="Completed Days" value={completedAttendance} icon={<CheckCircle2 size={18} className="text-green-600" />} iconBg="bg-green-50" />
                      <StatCard title="Total Hours" value={attendanceHours} icon={<Clock size={18} className="text-purple-600" />} iconBg="bg-purple-50" />
                    </div>
                    {attendance.length === 0 ? (
                      <div className="card">
                        <EmptyState icon={<Clock size={32} />} title="No attendance records" description="Attendance records for this student will appear here." />
                      </div>
                    ) : (
                      <div className="card overflow-hidden">
                        <table className="w-full min-w-[640px] text-left text-sm">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                            <tr>
                              <th className="px-5 py-3">Date</th>
                              <th className="px-5 py-3">Check in</th>
                              <th className="px-5 py-3">Check out</th>
                              <th className="px-5 py-3">Hours</th>
                              <th className="px-5 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {attendance.map(record => (
                              <tr key={record.id ?? attendanceDateOf(record)}>
                                <td className="px-5 py-4 font-semibold text-slate-800">{format(new Date(attendanceDateOf(record)), 'dd MMM yyyy')}</td>
                                <td className="px-5 py-4 text-slate-600">{formatAttendanceTime(record.checkIn)}</td>
                                <td className="px-5 py-4 text-slate-600">{formatAttendanceTime(record.checkOut)}</td>
                                <td className="px-5 py-4 text-slate-600">{attendanceHoursOf(record)}</td>
                                <td className="px-5 py-4"><StatusBadge status={record.status ?? (record.checkOut ? 'completed' : 'checked_in')} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              )}
            </>
          )}
        </div>
      </div>}

      <Modal
        open={!!selectedLog}
        onClose={() => { setSelectedLog(null); setReviewComment(''); }}
        title="Review Daily Log"
        size="lg"
        footer={
          isReadOnly ? (
            <button onClick={() => setSelectedLog(null)} className="btn-secondary">Close</button>
          ) : (
            <>
              <button
                onClick={() => selectedLog && reviewLogMutation.mutate({ id: selectedLog.id, isApproved: false, supervisorComment: reviewComment })}
                disabled={reviewLogMutation.isPending}
                className="btn-secondary text-red-600"
              >
                <XCircle size={15} /> Reject
              </button>
              <button
                onClick={() => selectedLog && reviewLogMutation.mutate({ id: selectedLog.id, isApproved: true, supervisorComment: reviewComment })}
                disabled={reviewLogMutation.isPending}
                className="btn-primary"
              >
                {reviewLogMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                Approve
              </button>
            </>
          )
        }
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="label">Date</p>
                <p className="text-sm font-semibold text-slate-800">{format(new Date(logDateOf(selectedLog)), 'EEEE, dd MMM yyyy')}</p>
              </div>
              <div>
                <p className="label">Hours worked</p>
                <p className="text-sm font-semibold text-slate-800">{selectedLog.hoursWorked}h</p>
              </div>
            </div>
            <div>
              <p className="label">Task completed</p>
              <p className="rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{selectedLog.taskDone}</p>
            </div>
            <div>
              <p className="label">Skills learned</p>
              <p className="rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{selectedLog.skillsLearned}</p>
            </div>
            {isReadOnly ? (
              selectedLog.supervisorComment && (
                <div>
                  <p className="label">Company supervisor comment</p>
                  <p className="rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{selectedLog.supervisorComment}</p>
                </div>
              )
            ) : (
              <FormField label="Company supervisor comment">
                <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} rows={4} className="input resize-none" />
              </FormField>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={!!selectedReport}
        onClose={() => { setSelectedReport(null); setReviewComment(''); }}
        title="Review Weekly Report"
        size="lg"
        footer={
          isReadOnly ? (
            <button onClick={() => setSelectedReport(null)} className="btn-secondary">Close</button>
          ) : (
            <>
              <button
                onClick={() => selectedReport && reviewReportMutation.mutate({ id: selectedReport.id, status: 'rejected', supervisorComment: reviewComment })}
                disabled={reviewReportMutation.isPending}
                className="btn-secondary text-red-600"
              >
                <XCircle size={15} /> Reject
              </button>
              <button
                onClick={() => selectedReport && reviewReportMutation.mutate({ id: selectedReport.id, status: 'approved', supervisorComment: reviewComment })}
                disabled={reviewReportMutation.isPending}
                className="btn-primary"
              >
                {reviewReportMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                Approve
              </button>
            </>
          )
        }
      >
        {selectedReport && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-800">{selectedReport.title ?? `Week ${selectedReport.weekNumber} Report`}</p>
                <p className="text-xs text-slate-400">Week {selectedReport.weekNumber}</p>
              </div>
              <StatusBadge status={selectedReport.status} />
            </div>
            <div>
              <p className="label">Report details</p>
              <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{reportBodyOf(selectedReport)}</p>
            </div>
            {selectedReport.fileUrl && (
              <a href={resolveBackendUrl(selectedReport.fileUrl)} target="_blank" rel="noopener noreferrer" className="btn-secondary text-sm">
                <FileText size={15} /> Open report file
              </a>
            )}
            {isReadOnly ? (
              (selectedReport.supervisorComment || selectedReport.supervisorComments) && (
                <div>
                  <p className="label">Company supervisor comment</p>
                  <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
                    {selectedReport.supervisorComment ?? selectedReport.supervisorComments}
                  </p>
                </div>
              )
            ) : (
              <FormField label="Company supervisor comment">
                <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} rows={4} className="input resize-none" />
              </FormField>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
