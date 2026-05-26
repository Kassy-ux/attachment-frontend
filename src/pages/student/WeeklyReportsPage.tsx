import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FileText, Loader2, Plus, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { fileApi, weeklyReportApi } from '../../api';
import { EmptyState, FormField, Modal, PageHeader, PageLoader, StatusBadge } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { resolveBackendUrl } from '../../lib/axios';
import type { WeeklyReport } from '../../types';

const schema = z.object({
  weekNumber: z.coerce.number().min(1, 'Week number is required'),
  weekStartDate: z.string().min(1, 'Start date is required'),
  weekEndDate: z.string().min(1, 'End date is required'),
  summary: z.string().min(10, 'Summary must be at least 10 characters'),
  challenges: z.string().optional(),
  learnings: z.string().optional(),
  nextWeekPlan: z.string().optional(),
});

type ReportForm = z.output<typeof schema>;
type ReportInput = z.input<typeof schema>;

export default function WeeklyReportsPage() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const qc = useQueryClient();

  const { data: reports = [], isLoading, isError, error } = useQuery({
    queryKey: ['myWeeklyReports'],
    queryFn: () => weeklyReportApi.getMy().then(r =>
      (r.data.data ?? []).map(report => ({
        ...report,
        id: report.id ?? report._id ?? `${report.weekNumber}-${report.title ?? report.summary}`,
        title: report.title ?? `Week ${report.weekNumber} Progress Report`,
        summary: report.summary ?? report.content ?? '',
        weekStartDate: report.weekStartDate ?? new Date().toISOString(),
        weekEndDate: report.weekEndDate ?? new Date().toISOString(),
        status: report.status ?? 'submitted',
        reportFileUrl: resolveBackendUrl(report.reportFileUrl ?? report.fileUrl),
      }))
    ),
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ReportInput, unknown, ReportForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: ReportForm) => {
    try {
      let fileUrl: string | undefined;

      if (file) {
        const uploadData = new FormData();
        uploadData.append('file', file);
        const upload = await fileApi.upload(uploadData);
        fileUrl = upload.data.data?.fileUrl;
      }

      const content = [
        data.summary,
        data.challenges ? `\nChallenges:\n${data.challenges}` : '',
        data.learnings ? `\nLearnings:\n${data.learnings}` : '',
        data.nextWeekPlan ? `\nNext week plan:\n${data.nextWeekPlan}` : '',
        `\nPeriod: ${data.weekStartDate} to ${data.weekEndDate}`,
      ].join('').trim();

      await weeklyReportApi.create({
        title: `Week ${data.weekNumber} Progress Report`,
        description: content,
        weekNumber: data.weekNumber,
        fileUrl,
      });
      toast.success('Weekly report saved');
      qc.invalidateQueries({ queryKey: ['myWeeklyReports'] });
      setOpen(false);
      setFile(null);
      reset();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to save report'));
    }
  };

  return (
    <div>
      <PageHeader
        title="Weekly Reports"
        subtitle={`${reports.length} submitted or drafted`}
        action={
          <button onClick={() => setOpen(true)} className="btn-primary">
            <Plus size={16} /> New Report
          </button>
        }
      />

      {isError && (
        <div className="card mb-4 border-yellow-100 bg-yellow-50 p-4 text-sm text-yellow-800">
          {getErrorMessage(error, 'Could not load weekly reports.')}
        </div>
      )}

      {isLoading ? <PageLoader /> : reports.length === 0 ? (
        <EmptyState
          icon={<FileText size={32} />}
          title="No weekly reports yet"
          description="Create your first report when you finish a week of attachment."
          action={<button onClick={() => setOpen(true)} className="btn-primary"><Plus size={15} /> Add report</button>}
        />
      ) : (
        <div className="space-y-3">
          {reports.map((report: WeeklyReport) => (
            <div key={report.id} className="card p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-slate-800">{report.title ?? `Week ${report.weekNumber}`}</h2>
                    <StatusBadge status={report.status} />
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{report.summary}</p>
                  {report.supervisorComment && (
                    <p className="mt-3 rounded-xl bg-blue-50 p-3 text-xs text-blue-700">
                      <strong>Company supervisor:</strong> {report.supervisorComment}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {report.reportFileUrl && (
                    <a href={report.reportFileUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary text-sm">
                      <FileText size={15} /> File
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => { setOpen(false); setFile(null); reset(); }}
        title="New Weekly Report"
        size="lg"
        footer={
          <>
            <button onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button form="report-form" type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              Save Report
            </button>
          </>
        }
      >
        <form id="report-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Week number" required error={errors.weekNumber?.message}>
              <input {...register('weekNumber')} type="number" min={1} className="input" />
            </FormField>
            <FormField label="Start date" required error={errors.weekStartDate?.message}>
              <input {...register('weekStartDate')} type="date" className="input" />
            </FormField>
            <FormField label="End date" required error={errors.weekEndDate?.message}>
              <input {...register('weekEndDate')} type="date" className="input" />
            </FormField>
          </div>

          <FormField label="Summary" required error={errors.summary?.message}>
            <textarea {...register('summary')} rows={4} className="input resize-none" />
          </FormField>
          <FormField label="Challenges">
            <textarea {...register('challenges')} rows={3} className="input resize-none" />
          </FormField>
          <FormField label="Learnings">
            <textarea {...register('learnings')} rows={3} className="input resize-none" />
          </FormField>
          <FormField label="Next week plan">
            <textarea {...register('nextWeekPlan')} rows={3} className="input resize-none" />
          </FormField>

          <div>
            <label className="label">Report file</label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,image/*"
              onChange={e => setFile(e.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:font-medium file:text-primary-700 hover:file:bg-primary-100"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
