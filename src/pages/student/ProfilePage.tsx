import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { format } from 'date-fns';
import { User, Mail, Phone, BookOpen, Building2, Calendar, GraduationCap, Edit3, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { studentApi } from '../../api';
import { FormField, Modal, PageHeader, PageLoader } from '../../components/ui';
import { useAuthStore } from '../../stores/auth.store';
import { getErrorMessage } from '../../lib/errors';

type ProfileForm = {
  phoneNumber: string;
  department: string;
  school: string;
};

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const [editOpen, setEditOpen] = useState(false);
  const qc = useQueryClient();
  const { data: profile, isLoading } = useQuery({
    queryKey: ['studentProfile'],
    queryFn: () => studentApi.getProfile().then(r => r.data.data!),
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<ProfileForm>({
    defaultValues: { phoneNumber: '', department: '', school: '' },
  });

  const profileName = profile?.fullName ?? user?.name ?? '';
  const profileEmail = profile?.email ?? user?.email ?? '';
  const profilePhone = profile?.phoneNumber ?? user?.phone ?? '';
  const department = typeof profile?.department === 'string'
    ? profile.department
    : profile?.department?.name ?? '';

  useEffect(() => {
    reset({
      phoneNumber: profilePhone,
      department,
      school: profile?.school ?? '',
    });
  }, [department, profile?.school, profilePhone, reset]);

  const updateMutation = useMutation({
    mutationFn: (data: ProfileForm) => studentApi.updateProfile({
      phoneNumber: data.phoneNumber.trim(),
      department: data.department.trim(),
      school: data.school.trim(),
    }),
    onSuccess: async (_response, data) => {
      if (user) {
        setUser({ ...user, phone: data.phoneNumber.trim() || undefined });
      }
      await qc.invalidateQueries({ queryKey: ['studentProfile'] });
      toast.success('Profile updated');
      setEditOpen(false);
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to update profile')),
  });

  if (isLoading) return <PageLoader />;

  const initials = profileName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const registrationNumber = profile?.regNumber ?? profile?.registrationNumber;
  const companyName = profile?.company?.companyName ?? profile?.companyName;
  const supervisorName = profile?.supervisor?.name ?? profile?.supervisorName;
  const supervisorEmail = profile?.supervisor?.email ?? profile?.supervisorEmail;

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="My Profile"
        subtitle="Your account information"
        action={
          <button onClick={() => setEditOpen(true)} className="btn-primary">
            <Edit3 size={15} /> Edit Profile
          </button>
        }
      />

      {/* Avatar + Name */}
      <div className="card p-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 bg-primary-600 rounded-2xl flex items-center justify-center shadow-lg shadow-primary-600/25 shrink-0">
            <span className="text-white text-2xl font-bold">{initials}</span>
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{profileName}</h2>
            <p className="text-sm text-slate-500 mt-0.5">{profileEmail}</p>
            <span className="inline-block mt-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-semibold capitalize">
              {user?.role}
            </span>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="card divide-y divide-slate-50">
        {[
          { icon: <User size={16} />, label: 'Full name', value: profileName },
          { icon: <Mail size={16} />, label: 'Email address', value: profileEmail },
          { icon: <Phone size={16} />, label: 'Phone', value: profilePhone || 'Not provided' },
          { icon: <GraduationCap size={16} />, label: 'Registration number', value: registrationNumber },
          { icon: <BookOpen size={16} />, label: 'Course', value: profile?.course },
          { icon: <BookOpen size={16} />, label: 'Year of study', value: profile?.yearOfStudy ? `Year ${profile.yearOfStudy}` : 'N/A' },
          { icon: <BookOpen size={16} />, label: 'Department', value: department || 'Not provided' },
          { icon: <Building2 size={16} />, label: 'School', value: profile?.school || 'Not provided' },
          { icon: <Building2 size={16} />, label: 'Attached company', value: companyName || 'Not assigned' },
          {
            icon: <Calendar size={16} />,
            label: 'Attachment period',
            value: profile?.attachmentStartDate && profile?.attachmentEndDate
              ? `${format(new Date(profile.attachmentStartDate), 'dd MMM yyyy')} – ${format(new Date(profile.attachmentEndDate), 'dd MMM yyyy')}`
              : 'Not set',
          },
        ].map(({ icon, label, value }) => (
          <div key={label} className="flex items-center gap-4 px-6 py-4">
            <div className="text-primary-500 shrink-0">{icon}</div>
            <div className="flex-1">
              <p className="text-xs text-slate-400 font-medium">{label}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">{value ?? '—'}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Company supervisor info */}
      {supervisorName && (
        <div className="card p-5">
          <h3 className="font-bold text-slate-800 mb-3">Assigned Company Supervisor</h3>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <span className="text-purple-700 font-bold">{supervisorName.charAt(0)}</span>
            </div>
            <div>
              <p className="font-semibold text-slate-800">{supervisorName}</p>
              <p className="text-xs text-slate-500">{supervisorEmail}</p>
              {profile?.supervisor?.phone && (
                <p className="text-xs text-slate-500">{profile.supervisor.phone}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Profile"
        footer={
          <>
            <button onClick={() => setEditOpen(false)} className="btn-secondary">Cancel</button>
            <button form="profile-form" type="submit" disabled={isSubmitting || updateMutation.isPending} className="btn-primary">
              {updateMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Edit3 size={15} />}
              Save Changes
            </button>
          </>
        }
      >
        <form id="profile-form" onSubmit={handleSubmit(data => updateMutation.mutate(data))} className="space-y-4">
          <FormField label="Phone number">
            <input {...register('phoneNumber')} type="tel" placeholder="+254 700 000 000" className="input" />
          </FormField>
          <FormField label="Department">
            <input {...register('department')} placeholder="Computer Science" className="input" />
          </FormField>
          <FormField label="School">
            <input {...register('school')} placeholder="School of Computing" className="input" />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
