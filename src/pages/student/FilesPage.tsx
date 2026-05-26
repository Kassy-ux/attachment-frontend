import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, File, Loader2, Plus, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { fileApi } from '../../api';
import { EmptyState, FormField, Modal, PageHeader } from '../../components/ui';
import { resolveBackendUrl } from '../../lib/axios';
import { getErrorMessage } from '../../lib/errors';
import type { StudentFile } from '../../types';

const formatFileSize = (bytes?: number) => {
  if (!bytes) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

export default function FilesPage() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('general');
  const [file, setFile] = useState<File | null>(null);
  const [files, setFiles] = useState<StudentFile[]>([]);

  const uploadMutation = useMutation({
    mutationFn: (data: FormData) => fileApi.upload(data),
    onSuccess: (response) => {
      const uploaded = response.data.data;
      if (uploaded) {
        setFiles((current) => [
          {
            ...uploaded,
            id: uploaded.id ?? uploaded._id ?? uploaded.fileUrl,
            fileSize: uploaded.fileSize ?? uploaded.size,
            category,
          },
          ...current,
        ]);
      }
      toast.success('File uploaded');
      setOpen(false);
      setFile(null);
      setCategory('general');
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to upload file')),
  });

  const handleUpload = () => {
    if (!file) {
      toast.error('Choose a file first');
      return;
    }

    const data = new FormData();
    data.append('file', file);
    data.append('category', category);
    uploadMutation.mutate(data);
  };

  return (
    <div>
      <PageHeader
        title="My Files"
        subtitle={`${files.length} uploaded file${files.length === 1 ? '' : 's'}`}
        action={
          <button onClick={() => setOpen(true)} className="btn-primary">
            <Plus size={16} /> Upload File
          </button>
        }
      />

      <div className="card mb-4 border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        The documented API supports uploads at <strong>/api/files/upload</strong>, but it does not provide a file listing endpoint. Files uploaded in this page are shown for this session and can be used by report submissions.
      </div>

      {files.length === 0 ? (
        <EmptyState
          icon={<File size={32} />}
          title="No files uploaded"
          description="Upload documents, evidence, or reports related to your attachment."
          action={<button onClick={() => setOpen(true)} className="btn-primary"><Plus size={15} /> Upload file</button>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((item: StudentFile) => (
            <div key={item.id} className="card p-4">
              <div className="mb-4 flex items-start gap-3">
                <div className="rounded-xl bg-primary-50 p-3 text-primary-600">
                  <File size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-800">{item.fileName}</p>
                  <p className="mt-0.5 text-xs capitalize text-slate-400">{item.category ?? 'general'}</p>
                  <p className="text-xs text-slate-400">{formatFileSize(item.fileSize)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <a href={resolveBackendUrl(item.fileUrl)} target="_blank" rel="noopener noreferrer" className="btn-secondary flex-1 text-sm">
                  <Download size={14} /> Open
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => { setOpen(false); setFile(null); }}
        title="Upload File"
        footer={
          <>
            <button onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleUpload} disabled={uploadMutation.isPending} className="btn-primary">
              {uploadMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              Upload
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Category">
            <select value={category} onChange={e => setCategory(e.target.value)} className="input">
              <option value="general">General</option>
              <option value="report">Report</option>
              <option value="evidence">Evidence</option>
              <option value="letter">Letter</option>
            </select>
          </FormField>
          <div>
            <label className="label">File</label>
            <input
              type="file"
              onChange={e => setFile(e.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:font-medium file:text-primary-700 hover:file:bg-primary-100"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
