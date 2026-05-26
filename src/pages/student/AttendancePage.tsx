import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, isValid } from 'date-fns';
import { Clock, LogIn, LogOut, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { attendanceApi } from '../../api';
import { PageHeader, StatCard, StatusBadge, PageLoader, EmptyState, Spinner } from '../../components/ui';
import { clsx } from 'clsx';
import { getErrorMessage } from '../../lib/errors';
import type { Attendance } from '../../types';

const normalizeAttendance = (record: Attendance): Attendance => ({
  ...record,
  id: record.id ?? record.attendanceDate ?? record.date,
  date: record.date ?? record.attendanceDate ?? new Date().toISOString(),
  hoursWorked: record.hoursWorked ?? record.totalHoursDecimal ?? record.totalHours,
  status: record.status ?? (record.checkOut ? 'completed' : record.checkIn ? 'checked_in' : 'not_checked_in'),
});

const formatTime = (value?: string) => {
  if (!value) return '--:--';
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  return isValid(date) ? format(date, 'HH:mm') : '--:--';
};

const formatDay = (value?: string) => {
  if (!value) return 'Today';
  const date = new Date(value);
  return isValid(date) ? format(date, 'EEE, dd MMM yyyy') : value;
};

export default function AttendancePage() {
  const qc = useQueryClient();

  const { data: today } = useQuery({
    queryKey: ['todayAttendance'],
    queryFn: () => attendanceApi.getToday().then(r => r.data.data),
  });

  const { data: history = [], isLoading: historyLoading, isError, error } = useQuery({
    queryKey: ['attendanceHistory'],
    queryFn: () => attendanceApi.getHistory().then(r => (r.data.data ?? []).map(normalizeAttendance)),
  });

  const { data: summary } = useQuery({
    queryKey: ['attendanceSummary'],
    queryFn: () => attendanceApi.getSummary().then(r => r.data.data),
  });

  const refreshAttendance = () => {
    qc.invalidateQueries({ queryKey: ['todayAttendance'] });
    qc.invalidateQueries({ queryKey: ['attendanceHistory'] });
    qc.invalidateQueries({ queryKey: ['attendanceSummary'] });
    qc.invalidateQueries({ queryKey: ['studentDashboard'] });
  };

  const checkInMutation = useMutation({
    mutationFn: () => attendanceApi.checkIn(),
    onSuccess: () => { toast.success('Checked in!'); refreshAttendance(); },
    onError: (e) => toast.error(getErrorMessage(e, 'Check-in failed')),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => attendanceApi.checkOut(),
    onSuccess: () => { toast.success('Checked out!'); refreshAttendance(); },
    onError: (e) => toast.error(getErrorMessage(e, 'Check-out failed')),
  });

  const normalizedToday = today?.checkIn ? normalizeAttendance(today) : null;
  const hasCheckedIn = !!normalizedToday?.checkIn;
  const hasCheckedOut = !!normalizedToday?.checkOut;
  const isLoading = checkInMutation.isPending || checkOutMutation.isPending;
  const totalDays = Number(summary?.totalDays ?? history.length);
  const completedDays = Number(summary?.completedDays ?? history.filter(record => record.checkOut).length);
  const totalHours = Number(summary?.totalHours ?? history.reduce((sum, record) => sum + Number(record.hoursWorked ?? 0), 0));

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" subtitle="Track your daily presence" />

      <div className="card p-6">
        <h2 className="font-bold text-slate-800 mb-1">Today - {format(new Date(), 'EEEE, dd MMMM yyyy')}</h2>
        <p className="text-sm text-slate-500 mb-5">Record your arrival and departure time</p>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className={clsx(
            'p-4 rounded-2xl text-center',
            hasCheckedIn ? 'bg-green-50 border border-green-100' : 'bg-slate-50 border border-slate-100'
          )}>
            <LogIn size={22} className={clsx('mx-auto mb-2', hasCheckedIn ? 'text-green-600' : 'text-slate-400')} />
            <p className={clsx('text-2xl font-bold', hasCheckedIn ? 'text-green-700' : 'text-slate-400')}>
              {formatTime(normalizedToday?.checkIn)}
            </p>
            <p className={clsx('text-xs font-medium mt-1', hasCheckedIn ? 'text-green-600' : 'text-slate-400')}>
              Check-in time
            </p>
          </div>

          <div className={clsx(
            'p-4 rounded-2xl text-center',
            hasCheckedOut ? 'bg-blue-50 border border-blue-100' : 'bg-slate-50 border border-slate-100'
          )}>
            <LogOut size={22} className={clsx('mx-auto mb-2', hasCheckedOut ? 'text-blue-600' : 'text-slate-400')} />
            <p className={clsx('text-2xl font-bold', hasCheckedOut ? 'text-blue-700' : 'text-slate-400')}>
              {formatTime(normalizedToday?.checkOut)}
            </p>
            <p className={clsx('text-xs font-medium mt-1', hasCheckedOut ? 'text-blue-600' : 'text-slate-400')}>
              Check-out time
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          {!hasCheckedIn && (
            <button
              onClick={() => checkInMutation.mutate()}
              disabled={isLoading}
              className="btn-primary flex-1 py-3"
            >
              {isLoading ? <Spinner size={16} /> : <LogIn size={16} />}
              Check In Now
            </button>
          )}
          {hasCheckedIn && !hasCheckedOut && (
            <button
              onClick={() => checkOutMutation.mutate()}
              disabled={isLoading}
              className="btn-secondary flex-1 py-3"
            >
              {isLoading ? <Spinner size={16} /> : <LogOut size={16} />}
              Check Out Now
            </button>
          )}
          {hasCheckedOut && (
            <div className="flex items-center gap-2 px-4 py-3 bg-green-50 text-green-700 rounded-xl text-sm font-semibold w-full justify-center">
              <CheckCircle2 size={18} />
              Attendance complete - {(normalizedToday?.hoursWorked ?? 0).toFixed(1)} hrs worked
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard title="Total Days" value={totalDays} icon={<Clock size={20} className="text-primary-600" />} iconBg="bg-primary-50" />
        <StatCard title="Completed" value={completedDays} icon={<CheckCircle2 size={20} className="text-green-600" />} iconBg="bg-green-50" />
        <StatCard title="Open" value={Math.max(totalDays - completedDays, 0)} icon={<XCircle size={20} className="text-red-500" />} iconBg="bg-red-50" />
        <StatCard title="Total Hours" value={`${totalHours}h`} icon={<AlertCircle size={20} className="text-blue-600" />} iconBg="bg-blue-50" />
      </div>

      <div className="card">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-800">Attendance History</h2>
        </div>

        {isError && (
          <div className="m-4 rounded-xl border border-yellow-100 bg-yellow-50 p-4 text-sm text-yellow-800">
            {getErrorMessage(error, 'Could not load attendance history.')}
          </div>
        )}

        {historyLoading ? <PageLoader /> : history.length === 0 ? (
          <EmptyState icon={<Clock size={28} />} title="No attendance records yet" description="Check in daily to build your attendance history" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left">
                  <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Date</th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Status</th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Check In</th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Check Out</th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {history.map(record => (
                  <tr key={record.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      {formatDay(record.date)}
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge status={record.status} /></td>
                    <td className="px-5 py-3.5 text-slate-600">{formatTime(record.checkIn)}</td>
                    <td className="px-5 py-3.5 text-slate-600">{formatTime(record.checkOut)}</td>
                    <td className="px-5 py-3.5 text-slate-600 font-medium">
                      {record.hoursWorked ? `${record.hoursWorked.toFixed(1)}h` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
