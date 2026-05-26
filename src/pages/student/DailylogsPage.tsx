import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Plus, BookOpen, Paperclip, Trash2, MessageSquare, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { dailyLogApi } from '../../api';
import {
  PageHeader, StatusBadge, PageLoader, EmptyState, Modal,
  FormField, 
} from '../../components/ui';
import  type{ DailyLog } from '../../types';
import { resolveBackendUrl } from '../../lib/axios';
import { getErrorMessage } from '../../lib/errors';

const schema = z.object({
  date: z.string().min(1, 'Date is required'),
  taskDone: z.string().min(5, 'Task description must be at least 5 characters'),
  skillsLearned: z.string().min(3, 'Skills learned is required'),
  challenges: z.string().optional(),
  hoursWorked: z.coerce.number().min(0.5).max(24).default(8),
});

type LogInput = z.input<typeof schema>;
type LogForm = z.output<typeof schema>;

export default function DailyLogsPage() {
  const [showModal, setShowModal] = useState(false);
  const [selectedLog, setSelectedLog] = useState<DailyLog | null>(null);
  const [files, setFiles] = useState<FileList | null>(null);
  const qc = useQueryClient();

  const { data: logs = [], isLoading, isError, error } = useQuery({
    queryKey: ['myLogs'],
    queryFn: () => dailyLogApi.getMy().then(r =>
      (r.data.data ?? []).map(log => ({
        ...log,
        id: log.id ?? log._id ?? `${log.date}-${log.hoursWorked}`,
        date: log.date ?? log.logDate ?? new Date().toISOString(),
        taskDone: log.taskDone ?? log.tasksCompleted ?? '',
        skillsLearned: log.skillsLearned ?? log.learnings ?? '',
        status: log.status ?? 'pending',
      }))
    ),
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<LogInput, unknown, LogForm>({
    resolver: zodResolver(schema),
    defaultValues: { date: format(new Date(), 'yyyy-MM-dd'), hoursWorked: 8 },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number | string) => dailyLogApi.delete(id),
    onSuccess: () => { toast.success('Log deleted'); qc.invalidateQueries({ queryKey: ['myLogs'] }); },
    onError: (e) => toast.error(getErrorMessage(e, 'Delete failed')),
  });

  const onSubmit = async (data: LogForm) => {
    try {
      await dailyLogApi.create({
        logDate: data.date,
        taskDone: data.taskDone,
        skillsLearned: data.skillsLearned,
        challengesFaced: data.challenges ?? '',
        hoursWorked: data.hoursWorked,
      });
      toast.success('Daily log added!');
      qc.invalidateQueries({ queryKey: ['myLogs'] });
      qc.invalidateQueries({ queryKey: ['studentDashboard'] });
      setShowModal(false);
      reset({ date: format(new Date(), 'yyyy-MM-dd'), hoursWorked: 8 });
      setFiles(null);
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to create log'));
    }
  };

  const statusColor: Record<string, string> = {
    pending:   'border-l-yellow-400',
    completed: 'border-l-green-400',
    reviewed:  'border-l-blue-400',
  };

  return (
    <div>
      <PageHeader
        title="Daily Logs"
        subtitle={`${logs?.length ?? 0} total entries`}
        action={
          <button onClick={() => setShowModal(true)} className="btn-primary">
            <Plus size={16} /> Add Log
          </button>
        }
      />

      {isError && (
        <div className="card mb-4 border-yellow-100 bg-yellow-50 p-4 text-sm text-yellow-800">
          {getErrorMessage(error, 'Could not load daily logs.')}
        </div>
      )}

      {isLoading ? <PageLoader /> : logs.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={32} />}
          title="No daily logs yet"
          description="Start recording your daily activities and tasks"
          action={
            <button onClick={() => setShowModal(true)} className="btn-primary">
              <Plus size={15} /> Add your first log
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {logs.map(log => (
            <div
              key={log.id}
              className={`card p-5 border-l-4 ${statusColor[log.status] || 'border-l-slate-200'} cursor-pointer hover:shadow-md transition-shadow`}
              onClick={() => setSelectedLog(log)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="text-sm font-semibold text-primary-700">
                      {format(new Date(log.date), 'EEE, dd MMM yyyy')}
                    </span>
                    <StatusBadge status={log.status} />
                    <span className="text-xs text-slate-400">{log.hoursWorked}h worked</span>
                  </div>
                  <p className="text-slate-800 text-sm font-medium mb-1 line-clamp-2">{log.taskDone}</p>
                  <div className="flex items-center gap-1.5 flex-wrap mt-2">
                    {(log.skillsLearned || '').split(',').filter(Boolean).map(skill => (
                      <span key={skill} className="px-2 py-0.5 bg-primary-50 text-primary-700 rounded-full text-xs font-medium">
                        {skill.trim()}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {log.attachments && log.attachments.length > 0 && (
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Paperclip size={13} /> {log.attachments.length}
                    </span>
                  )}
                  {log.supervisorComment && (
                    <MessageSquare size={15} className="text-blue-500" />
                  )}
                  {log.status === 'pending' && (
                    <button
                      onClick={e => { e.stopPropagation(); deleteMutation.mutate(log.id); }}
                      className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              {log.supervisorComment && (
                <div className="mt-3 p-3 bg-blue-50 rounded-xl text-xs text-blue-700">
                  <strong>Company supervisor:</strong> {log.supervisorComment}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create log modal */}
      <Modal
        open={showModal}
        onClose={() => { setShowModal(false); reset(); setFiles(null); }}
        title="Add Daily Log"
        size="lg"
        footer={
          <>
            <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button form="log-form" type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <><Loader2 size={15} className="animate-spin" /> Saving...</> : 'Save Log'}
            </button>
          </>
        }
      >
        <form id="log-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Date" required error={errors.date?.message}>
              <input {...register('date')} type="date" className="input" />
            </FormField>
            <FormField label="Hours worked" required error={errors.hoursWorked?.message}>
              <input {...register('hoursWorked', { valueAsNumber: true })} type="number" step="0.5" min="0.5" max="24" className="input" />
            </FormField>
          </div>

          <FormField label="Tasks completed" required error={errors.taskDone?.message}>
            <textarea
              {...register('taskDone')}
              rows={4}
              placeholder="Describe what you did today in detail..."
              className="input resize-none"
            />
          </FormField>

          <FormField label="Skills learned" required error={errors.skillsLearned?.message}>
            <input
              {...register('skillsLearned')}
              placeholder="e.g. Networking, React, SQL (comma separated)"
              className="input"
            />
          </FormField>

          <FormField label="Challenges">
            <textarea
              {...register('challenges')}
              rows={3}
              placeholder="Optional: mention blockers or difficulties"
              className="input resize-none"
            />
          </FormField>

          <div>
            <label className="label">Attach files (optional)</label>
            <input
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx"
              onChange={e => setFiles(e.target.files)}
              className="block w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 file:font-medium hover:file:bg-primary-100 cursor-pointer"
            />
            <p className="text-xs text-slate-400 mt-1">This API creates logs as JSON; upload report files from My Files.</p>
            {files && <p className="text-xs text-slate-500 mt-1">{files.length} file(s) selected</p>}
          </div>
        </form>
      </Modal>

      {/* View log detail modal */}
      <Modal
        open={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title={`Log – ${selectedLog ? format(new Date(selectedLog.date), 'dd MMM yyyy') : ''}`}
        size="md"
      >
        {selectedLog && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-2">
              <StatusBadge status={selectedLog.status} />
              <span className="text-slate-500">{selectedLog.hoursWorked} hours worked</span>
            </div>

            <div>
              <p className="label">Task Done</p>
              <p className="text-slate-700 bg-slate-50 rounded-xl p-3 leading-relaxed">
                {selectedLog.taskDone}
              </p>
            </div>

            <div>
              <p className="label">Skills Learned</p>
              <div className="flex flex-wrap gap-1.5">
                {(selectedLog.skillsLearned || '').split(',').filter(Boolean).map(s => (
                  <span key={s} className="px-2.5 py-1 bg-primary-50 text-primary-700 rounded-full text-xs font-medium">
                    {s.trim()}
                  </span>
                ))}
              </div>
            </div>

            {selectedLog.supervisorComment && (
              <div>
                <p className="label">Company Supervisor Comment</p>
                <p className="text-blue-700 bg-blue-50 rounded-xl p-3 italic">
                  "{selectedLog.supervisorComment}"
                </p>
              </div>
            )}

            {selectedLog.attachments && selectedLog.attachments.length > 0 && (
              <div>
                <p className="label">Attachments</p>
                <div className="space-y-1.5">
                  {selectedLog.attachments.map(att => (
                    <a
                      key={att.id}
                      href={resolveBackendUrl(att.fileUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-primary-600 hover:text-primary-700 text-xs"
                    >
                      <Paperclip size={13} /> {att.fileName}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
