import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import type { Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Building2, Eye, EyeOff, GraduationCap, Loader2, Users, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { companyApi } from '../../api';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../stores/auth.store';
import { clsx } from 'clsx';
import { getErrorMessage } from '../../lib/errors';
import { normalizeAuthResponse } from '../../lib/auth';
import type { Company } from '../../types';

type Role = 'student' | 'supervisor';
type CompanySupervisorLink = {
  id: string;
  name: string;
  email: string;
};
type CompanySupervisorLinks = Record<string, CompanySupervisorLink[]>;

const normalizePhone = (phone?: string) => phone?.replace(/[\s-]/g, '') || undefined;
const supervisorLinksStorageKey = 'attachtrack-company-supervisor-links';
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
const writeCompanySupervisorLink = (company: Company, supervisor: CompanySupervisorLink) => {
  const links = readCompanySupervisorLinks();
  const companyId = String(company.id);
  const existing = links[companyId] ?? [];
  const nextLinks = existing.some(link => link.id === supervisor.id || link.email.trim().toLowerCase() === supervisor.email.trim().toLowerCase())
    ? existing.map(link => link.id === supervisor.id || link.email.trim().toLowerCase() === supervisor.email.trim().toLowerCase() ? supervisor : link)
    : [...existing, supervisor];

  localStorage.setItem(supervisorLinksStorageKey, JSON.stringify({ ...links, [companyId]: nextLinks }));
};

const phoneSchema = z.string().optional().refine((value) => {
  const phone = normalizePhone(value);
  if (!phone) return true;

  if (phone.startsWith('+254')) {
    return /^\+254[17]\d{8}$/.test(phone);
  }

  if (phone.startsWith('0')) {
    return /^0[17]\d{8}$/.test(phone);
  }

  return /^\+\d{10,15}$/.test(phone);
}, 'Enter a valid mobile number, e.g. +254 712 345 678');

const studentSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password needs 1 uppercase letter')
    .regex(/\d/, 'Password needs 1 number'),
  confirmPassword: z.string(),
  regNumber: z.string().min(3, 'Registration number is required'),
  course: z.string().min(2, 'Course is required'),
  yearOfStudy: z.coerce.number({ message: 'Year of study required' }).min(1, 'Year of study required'),
  phone: phoneSchema,
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match", path: ['confirmPassword'],
});

const supervisorSchema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Enter a valid email'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password needs 1 uppercase letter')
    .regex(/\d/, 'Password needs 1 number'),
  confirmPassword: z.string(),
  phone: phoneSchema,
  companyId: z.string().min(1, 'Select a company'),
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match", path: ['confirmPassword'],
});

type RegisterForm = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  regNumber?: string;
  course?: string;
  yearOfStudy?: number;
  phone?: string;
  companyId?: string;
  companyName?: string;
};

export default function RegisterPage() {
  const [role, setRole] = useState<Role>('student');
  const [showPwd, setShowPwd] = useState(false);
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const schema = role === 'student' ? studentSchema : supervisorSchema;
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<RegisterForm>({
    resolver: zodResolver(schema) as Resolver<RegisterForm>,
  });
  const {
    data: companies = [],
    isLoading: companiesLoading,
    error: companiesError,
  } = useQuery({
    queryKey: ['registerCompanies'],
    enabled: role === 'supervisor',
    queryFn: () => companyApi.getAll().then(response => response.data.data ?? []),
  });

  const onRoleChange = (r: Role) => { setRole(r); reset(); };

  const onSubmit = async (data: RegisterForm) => {
    try {
      const [firstName, ...restName] = data.name.trim().split(/\s+/);
      const lastName = restName.join(' ');
      const phoneNumber = normalizePhone(data.phone);
      const selectedCompany = companies.find(company => String(company.id) === data.companyId);
      const companyName = selectedCompany?.companyName;
      const res = role === 'student'
        ? await authApi.registerStudent({
            firstName,
            lastName,
            fullName: data.name.trim(),
            email: data.email.trim(),
            password: data.password,
            regNumber: data.regNumber?.trim() ?? '',
            registrationNumber: data.regNumber?.trim() ?? '',
            course: data.course?.trim() ?? '',
            yearOfStudy: Number(data.yearOfStudy),
            phoneNumber,
          })
        : await authApi.registerSupervisor({
            firstName,
            lastName,
            fullName: data.name.trim(),
            email: data.email.trim(),
            password: data.password,
            role: 'supervisor',
            phoneNumber,
            companyId: selectedCompany?.id,
            companyName,
            supervisorType: 'company',
          });

      const { user, accessToken, refreshToken } = normalizeAuthResponse(res.data);
      const userWithCompany = role === 'supervisor' && selectedCompany
        ? { ...user, companyId: selectedCompany.id, companyName: selectedCompany.companyName, company: selectedCompany }
        : user;

      if (role === 'supervisor' && selectedCompany) {
        writeCompanySupervisorLink(selectedCompany, {
          id: String(userWithCompany.id),
          name: userWithCompany.name,
          email: userWithCompany.email,
        });
      }

      setAuth(userWithCompany, accessToken, refreshToken);
      toast.success('Account created successfully!');
      navigate(role === 'supervisor' ? '/supervisor/dashboard' : '/student/dashboard', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed. Try again.'));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-primary-950 to-slate-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg">
        <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl p-8">
          {/* Header */}
          <div className="text-center mb-7">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-primary-600 rounded-2xl mb-4 shadow-lg shadow-primary-600/30">
              <GraduationCap size={28} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Create account</h1>
            <p className="text-slate-500 text-sm mt-1">Join AttachTrack today</p>
          </div>

          {/* Role Toggle */}
          <div className="flex bg-slate-100 rounded-xl p-1 mb-6">
            {([['student', Users, 'Student'], ['supervisor', UserCheck, 'Company Supervisor']] as const).map(
              ([r, Icon, label]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRoleChange(r)}
                  className={clsx(
                    'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all',
                    role === r
                      ? 'bg-white text-primary-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  )}
                >
                  <Icon size={16} />
                  {label}
                </button>
              )
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Name + Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Full name <span className="text-red-400">*</span></label>
                <input {...register('name')} placeholder="John Doe" className="input" />
                {errors.name && <p className="form-error">⚠ {errors.name.message}</p>}
              </div>
              <div>
                <label className="label">Email address <span className="text-red-400">*</span></label>
                <input {...register('email')} type="email" placeholder="you@example.com" className="input" />
                {errors.email && <p className="form-error">⚠ {errors.email.message}</p>}
              </div>
            </div>

            {/* Student-only fields */}
            {role === 'student' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Registration number <span className="text-red-400">*</span></label>
                  <input {...register('regNumber')} placeholder="CS/001/2022" className="input" />
                  {errors.regNumber && <p className="form-error">⚠ {errors.regNumber.message}</p>}
                </div>
                <div>
                  <label className="label">Course <span className="text-red-400">*</span></label>
                  <input {...register('course')} placeholder="Computer Science" className="input" />
                  {errors.course && <p className="form-error">⚠ {errors.course.message}</p>}
                </div>
                <div>
                  <label className="label">Year of study <span className="text-red-400">*</span></label>
                  <select {...register('yearOfStudy', { valueAsNumber: true })} className="input">
                    <option value="">Select year</option>
                    {[1, 2, 3, 4, 5, 6].map(y => (
                      <option key={y} value={y}>Year {y}</option>
                    ))}
                  </select>
                  {errors.yearOfStudy && <p className="form-error">⚠ {errors.yearOfStudy.message}</p>}
                </div>
                <div>
                  <label className="label">Phone (optional)</label>
                  <input {...register('phone')} type="tel" placeholder="+254 700 000 000" className="input" />
                  {errors.phone && <p className="form-error">⚠ {errors.phone.message}</p>}
                </div>
              </div>
            )}

            {/* Company supervisor fields */}
            {role === 'supervisor' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-primary-100 bg-primary-50 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary-900">
                    <Building2 size={16} />
                    Company reference
                  </div>
                  <div>
                    <label className="label">Company <span className="text-red-400">*</span></label>
                    <select {...register('companyId')} className="input" disabled={companiesLoading}>
                      <option value="">{companiesLoading ? 'Loading companies...' : 'Select company'}</option>
                      {companies.map(company => (
                        <option key={company.id} value={company.id}>{company.companyName}</option>
                      ))}
                    </select>
                    {errors.companyId && <p className="form-error">⚠ {errors.companyId.message}</p>}
                    {companiesError && <p className="form-error">⚠ {getErrorMessage(companiesError, 'Could not load companies')}</p>}
                    {!companiesLoading && !companiesError && companies.length === 0 && (
                      <p className="mt-1 text-xs text-slate-500">No companies available yet. Ask an admin to add your company first.</p>
                    )}
                  </div>
                </div>
                <div>
                  <label className="label">Phone (optional)</label>
                  <input {...register('phone')} type="tel" placeholder="+254 700 000 000" className="input" />
                  {errors.phone && <p className="form-error">⚠ {errors.phone.message}</p>}
                </div>
              </div>
            )}

            {/* Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Password <span className="text-red-400">*</span></label>
                <div className="relative">
                  <input
                    {...register('password')}
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Min 8 chars, uppercase + number"
                    className="input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {errors.password && <p className="form-error">⚠ {errors.password.message}</p>}
              </div>
              <div>
                <label className="label">Confirm password <span className="text-red-400">*</span></label>
                <input
                  {...register('confirmPassword')}
                  type="password"
                  placeholder="Repeat password"
                  className="input"
                />
                {errors.confirmPassword && <p className="form-error">⚠ {errors.confirmPassword.message}</p>}
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3 text-base mt-2">
              {isSubmitting
                ? <><Loader2 size={18} className="animate-spin" /> Creating account...</>
                : `Create ${role === 'supervisor' ? 'company supervisor' : role} account`
              }
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-semibold hover:text-primary-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
