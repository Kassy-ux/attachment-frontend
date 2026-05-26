import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BookOpen, Clock, FileText, Award, CheckCircle2, AlertCircle,
  Building2, Calendar, TrendingUp, LogIn,
} from 'lucide-react';
import { differenceInCalendarDays, format, isValid } from 'date-fns';
import toast from 'react-hot-toast';
import { attendanceApi, dailyLogApi, studentApi, weeklyReportApi } from '../../api';
import {
  StatCard, StatusBadge, PageLoader, ProgressBar, EmptyState,
} from '../../components/ui';
import { useAuthStore } from '../../stores/auth.store';
import { Spinner } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import type { Attendance, DailyLog, Student, WeeklyReport } from '../../types';

type UnknownRecord = Record<string, unknown>;

const getString = (record: UnknownRecord, key: string) =>
  typeof record[key] === 'string' ? record[key] : undefined;

const getNumber = (record: UnknownRecord, key: string) =>
  typeof record[key] === 'number' ? record[key] : undefined;

const getId = (record: UnknownRecord, key: string) =>
  typeof record[key] === 'string' || typeof record[key] === 'number' ? record[key] : undefined;

const toDate = (value?: string) => {
  if (!value) return null;
  const date = new Date(value);
  return isValid(date) ? date : null;
};

const formatTime = (value?: string) => {
  if (!value) return '--:--';
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  return isValid(date) ? format(date, 'HH:mm') : '--:--';
};

const normalizeLog = (log: DailyLog): DailyLog => ({
  ...log,
  id: log.id ?? log._id ?? `${log.logDate ?? log.date}-${log.hoursWorked}`,
  date: log.date ?? log.logDate ?? new Date().toISOString(),
  taskDone: log.taskDone ?? log.tasksCompleted ?? '',
  skillsLearned: log.skillsLearned ?? log.learnings ?? '',
  hoursWorked: Number(log.hoursWorked ?? 0),
  status: log.status ?? (log.isApproved ? 'reviewed' : 'pending'),
  createdAt: log.createdAt ?? new Date().toISOString(),
});

const normalizeAttendance = (attendance: Attendance | null | undefined): Attendance | null => {
  if (!attendance || !attendance.checkIn) return null;

  return {
    ...attendance,
    id: attendance.id ?? attendance.attendanceDate ?? attendance.date,
    date: attendance.date ?? attendance.attendanceDate ?? new Date().toISOString(),
    hoursWorked: attendance.hoursWorked ?? attendance.totalHoursDecimal ?? attendance.totalHours,
    status: attendance.status ?? (attendance.checkOut ? 'completed' : 'checked_in'),
  };
};

const buildStudent = (profile: unknown, fallbackName?: string, fallbackEmail?: string): Student => {
  const record = profile && typeof profile === 'object' ? profile as UnknownRecord : {};
  const companyName = getString(record, 'companyName');
  const supervisorName = getString(record, 'supervisorName');

  return {
    id: getId(record, 'studentId') ?? getId(record, 'id') ?? 0,
    userId: getId(record, 'userId') ?? 0,
    regNumber: getString(record, 'regNumber') ?? getString(record, 'registrationNumber') ?? '',
    course: getString(record, 'course') ?? '',
    yearOfStudy: getNumber(record, 'yearOfStudy') ?? 0,
    attachmentStartDate: getString(record, 'attachmentStartDate'),
    attachmentEndDate: getString(record, 'attachmentEndDate'),
    user: {
      id: getId(record, 'userId') ?? 0,
      name: getString(record, 'fullName') ?? fallbackName ?? 'Student',
      email: getString(record, 'email') ?? fallbackEmail ?? '',
      phone: getString(record, 'phoneNumber') ?? getString(record, 'phone'),
      profileImage: getString(record, 'profileImage'),
    },
    company: companyName
      ? {
          id: getId(record, 'companyId') ?? companyName,
          companyName,
          location: getString(record, 'companyCity') ?? '',
          industry: getString(record, 'companyIndustry'),
          supervisorName: getString(record, 'companySupervisorName'),
        }
      : undefined,
    supervisor: supervisorName
      ? {
          id: getId(record, 'supervisorId') ?? supervisorName,
          name: supervisorName,
          email: getString(record, 'supervisorEmail') ?? '',
        }
      : undefined,
  };
};

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const [checkingIn, setCheckingIn] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['studentDashboard'],
    queryFn: async () => {
      const [profileResult, logsResult, statsResult, todayResult, attendanceSummaryResult, reportsResult] =
        await Promise.allSettled([
          studentApi.getProfile(),
          dailyLogApi.getMy(),
          dailyLogApi.getStats(),
          attendanceApi.getToday(),
          attendanceApi.getSummary(),
          weeklyReportApi.getMy(),
        ]);

      const errors = [profileResult, logsResult, statsResult, todayResult, attendanceSummaryResult, reportsResult]
        .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
        .map((result) => getErrorMessage(result.reason, 'Some dashboard data could not be loaded.'));

      const profile = profileResult.status === 'fulfilled' ? profileResult.value.data.data : null;
      const logs = logsResult.status === 'fulfilled'
        ? (logsResult.value.data.data ?? []).map(normalizeLog)
        : [];
      const logStats = statsResult.status === 'fulfilled' ? statsResult.value.data.data : undefined;
      const todayAttendance = todayResult.status === 'fulfilled'
        ? normalizeAttendance(todayResult.value.data.data)
        : null;
      const attendanceSummary = attendanceSummaryResult.status === 'fulfilled'
        ? attendanceSummaryResult.value.data.data
        : undefined;
      const reports = reportsResult.status === 'fulfilled' ? reportsResult.value.data.data ?? [] : [];
      const student = buildStudent(profile, user?.name, user?.email);
      const startDate = toDate(student.attachmentStartDate);
      const endDate = toDate(student.attachmentEndDate);
      const duration = startDate && endDate ? Math.max(differenceInCalendarDays(endDate, startDate) + 1, 0) : null;
      const daysCompleted = startDate ? Math.max(differenceInCalendarDays(new Date(), startDate) + 1, 0) : null;
      const progressPercentage = duration && daysCompleted !== null
        ? Math.min(100, Math.round((daysCompleted / duration) * 100))
        : null;

      return {
        errors,
        student,
        stats: {
          tasks: {
            total: Number(logStats?.totalLogs ?? logs.length),
            completed: Number(logStats?.approvedLogs ?? logs.filter(log => log.isApproved || log.status === 'reviewed').length),
            pending: Number(logStats?.pendingLogs ?? logs.filter(log => !log.isApproved && log.status === 'pending').length),
          },
          attendance: {
            totalDays: Number(attendanceSummary?.totalDays ?? 0),
            presentDays: Number(attendanceSummary?.completedDays ?? attendanceSummary?.totalDays ?? 0),
            totalHours: Number(attendanceSummary?.totalHours ?? 0),
          },
          reports: {
            total: reports.length,
            submitted: reports.filter((report: WeeklyReport) => report.status !== 'draft').length,
            approved: reports.filter((report: WeeklyReport) => report.status === 'approved').length,
          },
        },
        attachment: { duration, daysCompleted, progressPercentage },
        recentLogs: logs.slice(0, 5),
        todayAttendance,
      };
    },
    retry: 1,
  });

  const handleCheckIn = async () => {
    setCheckingIn(true);
    try {
      await attendanceApi.checkIn();
      toast.success('Checked in successfully!');
      refetch();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Check-in failed'));
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCheckOut = async () => {
    setCheckingIn(true);
    try {
      await attendanceApi.checkOut();
      toast.success('Checked out successfully!');
      refetch();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Check-out failed'));
    } finally {
      setCheckingIn(false);
    }
  };

  if (isLoading || !data) return <PageLoader />;

  const hasCheckedIn = !!data.todayAttendance?.checkIn;
  const hasCheckedOut = !!data.todayAttendance?.checkOut;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            <span className="text-primary-600">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="text-slate-500 text-sm mt-1">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
        </div>

        <div className="flex items-center gap-2">
          {!hasCheckedIn ? (
            <button onClick={handleCheckIn} disabled={checkingIn} className="btn-primary">
              {checkingIn ? <Spinner size={16} /> : <LogIn size={16} />}
              Check In
            </button>
          ) : !hasCheckedOut ? (
            <button onClick={handleCheckOut} disabled={checkingIn} className="btn-secondary">
              {checkingIn ? <Spinner size={16} /> : <LogIn size={16} className="rotate-180" />}
              Check Out
            </button>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 rounded-xl text-sm font-medium">
              <CheckCircle2 size={16} />
              Attendance recorded
            </div>
          )}
        </div>
      </div>

      {data.errors.length > 0 && (
        <div className="card border-yellow-100 bg-yellow-50 p-4 text-sm text-yellow-800">
          {data.errors[0]}
        </div>
      )}

      {data.attachment.progressPercentage !== null && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-primary-600" />
              <span className="font-semibold text-slate-700">Attachment Progress</span>
            </div>
            <span className="text-sm text-slate-500">
              {data.attachment.daysCompleted} / {data.attachment.duration} days
            </span>
          </div>
          <ProgressBar
            value={data.attachment.progressPercentage}
            label={`${data.attachment.progressPercentage}% complete`}
          />
          {data.student.company && (
            <div className="flex items-center gap-2 mt-3 text-sm text-slate-500">
              <Building2 size={14} />
              <span>{data.student.company.companyName}</span>
              {data.student.attachmentStartDate && data.student.attachmentEndDate && (
                <>
                  <span>-</span>
                  <Calendar size={14} />
                  <span>
                    {format(new Date(data.student.attachmentStartDate), 'dd MMM')} -{' '}
                    {format(new Date(data.student.attachmentEndDate), 'dd MMM yyyy')}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Tasks"
          value={data.stats.tasks.total}
          subtitle={`${data.stats.tasks.completed} approved`}
          icon={<BookOpen size={20} className="text-blue-600" />}
          iconBg="bg-blue-50"
        />
        <StatCard
          title="Pending Tasks"
          value={data.stats.tasks.pending}
          subtitle="Awaiting review"
          icon={<AlertCircle size={20} className="text-yellow-600" />}
          iconBg="bg-yellow-50"
        />
        <StatCard
          title="Attendance"
          value={`${data.stats.attendance.presentDays} days`}
          subtitle={`${Math.round(data.stats.attendance.totalHours)} hrs worked`}
          icon={<Clock size={20} className="text-green-600" />}
          iconBg="bg-green-50"
        />
        <StatCard
          title="Reports"
          value={data.stats.reports.total}
          subtitle={`${data.stats.reports.approved} approved`}
          icon={<FileText size={20} className="text-purple-600" />}
          iconBg="bg-purple-50"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-bold text-slate-800">Recent Daily Logs</h2>
            <Link to="/student/logs" className="text-xs text-primary-600 font-medium hover:underline">View all</Link>
          </div>
          {data.recentLogs.length === 0 ? (
            <EmptyState
              icon={<BookOpen size={28} />}
              title="No logs yet"
              description="Start by adding your first daily task"
              action={<Link to="/student/logs" className="btn-primary text-sm">Add first log</Link>}
            />
          ) : (
            <div className="divide-y divide-slate-50">
              {data.recentLogs.map(log => (
                <div key={log.id} className="flex items-start gap-3 px-5 py-3.5">
                  <div className="mt-0.5 w-8 h-8 bg-primary-50 rounded-lg flex items-center justify-center shrink-0">
                    <BookOpen size={15} className="text-primary-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{log.taskDone}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-slate-400">{format(new Date(log.date), 'dd MMM yyyy')}</span>
                      <span className="text-slate-200">-</span>
                      <StatusBadge status={log.status} />
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 shrink-0">{log.hoursWorked}h</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Building2 size={18} className="text-primary-600" />
              <h2 className="font-bold text-slate-800">Attachment Company</h2>
            </div>
            {data.student.company ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Company</span>
                  <span className="font-semibold text-slate-800">{data.student.company.companyName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Location</span>
                  <span className="text-slate-700">{data.student.company.location || '-'}</span>
                </div>
                {data.student.company.supervisorName && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Company supervisor</span>
                    <span className="text-slate-700">{data.student.company.supervisorName}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-4">
                No company assigned yet. Contact your school admin.
              </p>
            )}
          </div>

          {data.student.supervisor && (
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Award size={18} className="text-purple-600" />
                <h2 className="font-bold text-slate-800">Your Company Supervisor</h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center shrink-0">
                  <span className="text-purple-700 font-bold text-base">
                    {data.student.supervisor.name.charAt(0)}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{data.student.supervisor.name}</p>
                  <p className="text-xs text-slate-500">{data.student.supervisor.email}</p>
                </div>
              </div>
            </div>
          )}

          <div className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock size={18} className="text-green-600" />
              <h2 className="font-bold text-slate-800">Today's Attendance</h2>
            </div>
            {data.todayAttendance ? (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-green-50 rounded-xl p-3 text-center">
                  <p className="text-green-600 font-bold text-lg">{formatTime(data.todayAttendance.checkIn)}</p>
                  <p className="text-xs text-green-700 font-medium">Check-in</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <p className="text-slate-700 font-bold text-lg">{formatTime(data.todayAttendance.checkOut)}</p>
                  <p className="text-xs text-slate-500 font-medium">Check-out</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-2">
                Not checked in yet today.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
