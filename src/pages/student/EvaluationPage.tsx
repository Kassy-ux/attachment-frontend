import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { format } from 'date-fns';
import { Award, Star, CheckCircle2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { evaluationApi } from '../../api';
import { PageHeader, PageLoader, EmptyState, ProgressBar, Modal, FormField } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';

const ScoreRow = ({ label, value }: { label: string; value?: number | null }) => (
  <div>
    <div className="flex justify-between text-sm mb-1">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold text-slate-800">{value ?? 'N/A'}{value != null ? '/100' : ''}</span>
    </div>
    {value != null && <ProgressBar value={value} color={value >= 70 ? 'bg-green-500' : value >= 50 ? 'bg-yellow-500' : 'bg-red-500'} />}
  </div>
);

export default function EvaluationPage() {
  const [showSelfModal, setShowSelfModal] = useState(false);
  const qc = useQueryClient();

  const { data: evaluation, isLoading } = useQuery({
    queryKey: ['myEvaluation'],
    queryFn: () => evaluationApi.getMy().then(r => r.data.data),
  });

  const { register, handleSubmit, formState: { isSubmitting } } = useForm<{
    studentSelfEvaluation: string; studentSelfGrade?: number;
  }>();

  const selfMutation = useMutation({
    mutationFn: (d: { studentSelfEvaluation: string; studentSelfGrade?: number }) =>
      evaluationApi.submitSelf(d),
    onSuccess: () => {
      toast.success('Self-evaluation submitted!');
      qc.invalidateQueries({ queryKey: ['myEvaluation'] });
      setShowSelfModal(false);
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to submit')),
  });

  if (isLoading) return <PageLoader />;

  if (!evaluation) return (
    <div>
      <PageHeader title="Evaluation" />
      <EmptyState
        icon={<Award size={32} />}
        title="No evaluation yet"
        description="Your supervisor has not created your evaluation yet. Check back later."
      />
    </div>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="My Evaluation" subtitle={evaluation.isFinalized ? 'Final evaluation completed' : 'Evaluation in progress'} />

      {/* Status banner */}
      {evaluation.isFinalized ? (
        <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-2xl">
          <CheckCircle2 size={20} className="text-green-600 shrink-0" />
          <div>
            <p className="font-semibold text-green-800">Evaluation Finalized</p>
            {evaluation.finalizedAt && (
              <p className="text-xs text-green-600">{format(new Date(evaluation.finalizedAt), 'dd MMM yyyy')}</p>
            )}
          </div>
          {evaluation.grade != null && (
            <div className="ml-auto text-center">
              <p className="text-2xl font-bold text-green-700">{evaluation.grade}</p>
              <p className="text-xs text-green-600">/ 100</p>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-100 rounded-2xl">
          <Star size={20} className="text-yellow-600 shrink-0" />
          <p className="text-sm text-yellow-800 font-medium">Evaluation is in progress. Your supervisor is reviewing your performance.</p>
        </div>
      )}

      {/* Scores */}
      <div className="card p-6">
        <h3 className="font-bold text-slate-800 mb-4">Performance Scores</h3>
        <div className="space-y-4">
          {[
            ['Attendance', evaluation.attendance],
            ['Task Completion', evaluation.taskCompletion],
            ['Professionalism', evaluation.professionalism],
            ['Communication', evaluation.communication],
            ['Technical Skills', evaluation.technicalSkills],
            ['Overall Grade', evaluation.grade],
          ].map(([label, value]) => (
            <ScoreRow key={label as string} label={label as string} value={value as number | null} />
          ))}
        </div>
      </div>

      {/* Company supervisor comments */}
      {evaluation.supervisorComments && (
        <div className="card p-5">
          <h3 className="font-bold text-slate-800 mb-2">Company Supervisor Comments</h3>
          <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 leading-relaxed">
            {evaluation.supervisorComments}
          </p>
          <p className="text-xs text-slate-400 mt-2">— {evaluation.supervisor?.name}</p>
        </div>
      )}

      {/* Final remarks */}
      {evaluation.finalRemarks && (
        <div className="card p-5">
          <h3 className="font-bold text-slate-800 mb-2">Final Remarks</h3>
          <p className="text-sm text-slate-600 bg-blue-50 rounded-xl p-3 leading-relaxed italic">
            "{evaluation.finalRemarks}"
          </p>
        </div>
      )}

      {/* Self evaluation */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-800">My Self-Evaluation</h3>
          {!evaluation.isFinalized && !evaluation.studentSelfEvaluation && (
            <button onClick={() => setShowSelfModal(true)} className="btn-primary text-sm">
              Add Self-Evaluation
            </button>
          )}
        </div>
        {evaluation.studentSelfEvaluation ? (
          <div>
            <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 leading-relaxed">
              {evaluation.studentSelfEvaluation}
            </p>
            {evaluation.studentSelfGrade != null && (
              <p className="text-sm text-slate-500 mt-2">Self-grade: <strong>{evaluation.studentSelfGrade}/100</strong></p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">No self-evaluation submitted yet.</p>
        )}
      </div>

      {/* Self-evaluation modal */}
      <Modal open={showSelfModal} onClose={() => setShowSelfModal(false)} title="Self Evaluation" size="md"
        footer={
          <>
            <button onClick={() => setShowSelfModal(false)} className="btn-secondary">Cancel</button>
            <button form="self-form" type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : null}
              Submit
            </button>
          </>
        }
      >
        <form id="self-form" onSubmit={handleSubmit(d => selfMutation.mutate({ ...d, studentSelfGrade: d.studentSelfGrade ? Number(d.studentSelfGrade) : undefined }))} className="space-y-4">
          <FormField label="Self Evaluation" required>
            <textarea
              {...register('studentSelfEvaluation', { required: true })}
              rows={5}
              placeholder="Reflect on your performance, achievements, and areas for improvement..."
              className="input resize-none"
            />
          </FormField>
          <FormField label="Self Grade (out of 100)">
            <input {...register('studentSelfGrade', { valueAsNumber: true })} type="number" min={0} max={100} className="input" />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
