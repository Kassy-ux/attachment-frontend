import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMonths, format } from 'date-fns';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Loader2,
  Pencil,
  RefreshCw,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi, attachmentApi, companyApi, studentApi } from '../../api';
import { EmptyState, FormField, Modal, PageHeader, PageLoader, StatCard, StatusBadge } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import type { Attachment, Company, Student, Supervisor, User } from '../../types';

type AssignmentForm = {
  studentId: string;
  supervisorId: string;
  companyId: string;
  startDate: string;
  endDate: string;
};

type CompanyForm = {
  id?: string;
  companyName: string;
  industry: string;
  city: string;
  country: string;
  email: string;
  phoneNumber: string;
  address: string;
  supervisorId: string;
  supervisorName: string;
  supervisorEmail: string;
};

const today = format(new Date(), 'yyyy-MM-dd');
const defaultEnd = format(addMonths(new Date(), 3), 'yyyy-MM-dd');
const emptyCompanyForm: CompanyForm = {
  companyName: '',
  industry: '',
  city: '',
  country: '',
  email: '',
  phoneNumber: '',
  address: '',
  supervisorId: '',
  supervisorName: '',
  supervisorEmail: '',
};

const studentIdOf = (student: Student) => String(student.studentId ?? student.id);
const studentNameOf = (student: Student) => student.user?.name ?? student.fullName ?? 'Student';
const studentRegOf = (student: Student) => student.regNumber ?? student.registrationNumber ?? '';
const supervisorIdOf = (supervisor: Supervisor) => String(supervisor.id ?? supervisor._id);
const supervisorNameOf = (supervisor: Supervisor) => supervisor.fullName;
const companyPlaceOf = (company: Company) => [company.city, company.country].filter(Boolean).join(', ') || company.location || 'Location not set';
const attachmentFor = (attachments: Attachment[], student: Student) =>
  attachments.find(item => String(item.studentId) === studentIdOf(student) && item.status === 'ongoing');
const supervisorForCompany = (company: Company, supervisors: Supervisor[]) => {
  if (company.supervisorId) {
    const byId = supervisors.find(supervisor => supervisorIdOf(supervisor) === String(company.supervisorId));
    if (byId) return byId;
  }

  const supervisorEmail = company.supervisorEmail?.trim().toLowerCase();
  if (supervisorEmail) {
    const byEmail = supervisors.find(supervisor => supervisor.email.trim().toLowerCase() === supervisorEmail);
    if (byEmail) return byEmail;
  }

  const supervisorName = company.supervisorName?.trim().toLowerCase();
  if (supervisorName) {
    return supervisors.find(supervisor => supervisorNameOf(supervisor).trim().toLowerCase() === supervisorName);
  }

  return undefined;
};
const studentAssignmentInfo = (attachments: Attachment[], student: Student) => {
  const assignment = attachmentFor(attachments, student);
  const companyName = assignment?.companyName ?? student.company?.companyName ?? student.companyName ?? '';
  const supervisorName = assignment?.supervisorName ?? student.supervisor?.name ?? student.supervisorName ?? '';

  return {
    assignment,
    companyName,
    supervisorName,
    isAssigned: Boolean(assignment || companyName || student.companyId),
  };
};

export default function AdminDashboard() {
  const location = useLocation();
  const section = location.pathname.split('/').pop() ?? 'dashboard';
  const [assignOpen, setAssignOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);
  const [form, setForm] = useState<AssignmentForm>({
    studentId: '',
    supervisorId: '',
    companyId: '',
    startDate: today,
    endDate: defaultEnd,
  });
  const [companyForm, setCompanyForm] = useState<CompanyForm>(emptyCompanyForm);
  const qc = useQueryClient();

  const { data: users = [], isLoading: usersLoading, error: usersError } = useQuery({
    queryKey: ['adminUsers'],
    queryFn: () => adminApi.getUsers().then(r => r.data.data ?? []),
  });

  const { data: students = [], isLoading: studentsLoading, error: studentsError } = useQuery({
    queryKey: ['adminStudents'],
    queryFn: () => studentApi.getAll().then(r => r.data.data ?? []),
  });

  const { data: supervisors = [], isLoading: supervisorsLoading, error: supervisorsError } = useQuery({
    queryKey: ['adminSupervisors'],
    queryFn: () => adminApi.getSupervisors().then(r => r.data.supervisors ?? []),
  });

  const { data: companies = [], isLoading: companiesLoading, error: companiesError } = useQuery({
    queryKey: ['adminCompanies'],
    queryFn: () => companyApi.getAll().then(r => r.data.data ?? []),
  });

  const { data: attachments = [], isLoading: attachmentsLoading, error: attachmentsError } = useQuery({
    queryKey: ['adminAttachments'],
    queryFn: () => attachmentApi.getAll().then(r => r.data.data ?? []),
  });

  const loading = usersLoading || studentsLoading || supervisorsLoading || companiesLoading || attachmentsLoading;
  const loadError = usersError || studentsError || supervisorsError || companiesError || attachmentsError;

  const assignedCount = students.filter(student => studentAssignmentInfo(attachments, student).isAssigned).length;
  const unassignedCount = Math.max(students.length - assignedCount, 0);
  const unassignedStudents = useMemo(
    () => students.filter(student => !studentAssignmentInfo(attachments, student).isAssigned),
    [attachments, students]
  );
  const selectedCompany = companies.find(company => String(company.id) === form.companyId);
  const selectedCompanySupervisor = selectedCompany ? supervisorForCompany(selectedCompany, supervisors) : undefined;
  const selectedSupervisor = supervisors.find(supervisor => supervisorIdOf(supervisor) === form.supervisorId);
  const companyFormSupervisor = supervisors.find(supervisor => supervisorIdOf(supervisor) === companyForm.supervisorId);
  const roleCounts = useMemo(
    () => users.reduce<Record<string, number>>((acc, user) => {
      acc[user.role] = (acc[user.role] ?? 0) + 1;
      return acc;
    }, {}),
    [users]
  );

  const assignMutation = useMutation({
    mutationFn: (data: AssignmentForm) => attachmentApi.assign({
      studentId: data.studentId,
      supervisorId: data.supervisorId,
      companyId: data.companyId,
      startDate: data.startDate,
      endDate: data.endDate,
    }),
    onSuccess: async () => {
      toast.success('Student assignment saved');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['adminStudents'] }),
        qc.invalidateQueries({ queryKey: ['adminAttachments'] }),
      ]);
      setAssignOpen(false);
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not save assignment')),
  });

  const companyMutation = useMutation({
    mutationFn: (data: CompanyForm) => {
      const payload = {
        companyName: data.companyName,
        industry: data.industry || undefined,
        city: data.city || undefined,
        country: data.country || undefined,
        email: data.email || undefined,
        phoneNumber: data.phoneNumber || undefined,
        address: data.address || undefined,
        supervisorId: data.supervisorId || undefined,
        supervisorName: data.supervisorName || undefined,
        supervisorEmail: data.supervisorEmail || undefined,
      };
      return data.id ? companyApi.update(data.id, payload) : companyApi.create(payload);
    },
    onSuccess: async () => {
      toast.success(companyForm.id ? 'Company updated' : 'Company created');
      await qc.invalidateQueries({ queryKey: ['adminCompanies'] });
      setCompanyOpen(false);
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not save company')),
  });

  const openAssign = (student?: Student) => {
    const current = student ? attachmentFor(attachments, student) : undefined;
    const studentCompany = student?.company?.id
      ? student.company
      : student?.companyName
        ? companies.find(item => item.companyName.trim().toLowerCase() === student.companyName?.trim().toLowerCase())
        : undefined;
    const companyId = current?.companyId
      ? String(current.companyId)
      : student?.companyId
        ? String(student.companyId)
        : studentCompany?.id
          ? String(studentCompany.id)
          : '';
    const company = companies.find(item => String(item.id) === companyId);
    const companySupervisor = company ? supervisorForCompany(company, supervisors) : undefined;
    const studentSupervisor = student?.supervisor?.id
      ? undefined
      : student?.supervisor?.email
        ? supervisors.find(item => item.email.trim().toLowerCase() === student.supervisor?.email?.trim().toLowerCase())
        : student?.supervisorName
          ? supervisors.find(item => supervisorNameOf(item).trim().toLowerCase() === student.supervisorName?.trim().toLowerCase())
          : undefined;
    setForm({
      studentId: student ? studentIdOf(student) : '',
      supervisorId: current?.supervisorId
        ? String(current.supervisorId)
        : student?.supervisorId
          ? String(student.supervisorId)
          : student?.supervisor?.id
            ? String(student.supervisor.id)
            : studentSupervisor
              ? supervisorIdOf(studentSupervisor)
              : companySupervisor
                ? supervisorIdOf(companySupervisor)
                : '',
      companyId,
      startDate: current?.startDate ?? student?.attachmentStartDate ?? today,
      endDate: current?.endDate ?? student?.attachmentEndDate ?? defaultEnd,
    });
    setAssignOpen(true);
  };

  const openCompany = (company?: Company) => {
    const linkedSupervisor = company ? supervisorForCompany(company, supervisors) : undefined;
    setCompanyForm(company ? {
      id: String(company.id),
      companyName: company.companyName,
      industry: company.industry ?? '',
      city: company.city ?? '',
      country: company.country ?? '',
      email: company.email ?? company.contactEmail ?? '',
      phoneNumber: company.phoneNumber ?? company.contactPhone ?? '',
      address: company.address ?? '',
      supervisorId: company.supervisorId ? String(company.supervisorId) : linkedSupervisor ? supervisorIdOf(linkedSupervisor) : '',
      supervisorName: company.supervisorName ?? '',
      supervisorEmail: company.supervisorEmail ?? '',
    } : emptyCompanyForm);
    setCompanyOpen(true);
  };

  const handleAssignmentCompanyChange = (companyId: string) => {
    const company = companies.find(item => String(item.id) === companyId);
    const companySupervisor = company ? supervisorForCompany(company, supervisors) : undefined;

    setForm(current => ({
      ...current,
      companyId,
      supervisorId: companySupervisor ? supervisorIdOf(companySupervisor) : current.supervisorId,
    }));
  };

  const handleCompanySupervisorChange = (supervisorId: string) => {
    const supervisor = supervisors.find(item => supervisorIdOf(item) === supervisorId);

    setCompanyForm(current => ({
      ...current,
      supervisorId,
      supervisorName: supervisor ? supervisorNameOf(supervisor) : '',
      supervisorEmail: supervisor?.email ?? '',
    }));
  };

  if (loading) return <PageLoader />;
  if (loadError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin Dashboard" subtitle="Could not load admin data from the backend" />
        <div className="card p-5">
          <p className="font-semibold text-red-600">Backend request failed</p>
          <p className="mt-2 text-sm text-slate-600">{getErrorMessage(loadError, 'Please check that the backend is running and you are logged in as admin.')}</p>
        </div>
      </div>
    );
  }

  const renderDashboard = () => (
    <>
      <PageHeader
        title="Admin Dashboard"
        subtitle="Assign students to companies and company supervisors"
        action={
          <button onClick={() => openAssign()} className="btn-primary">
            <Users size={15} /> Assign Student
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Students" value={students.length} icon={<Users size={20} className="text-blue-600" />} iconBg="bg-blue-50" />
        <StatCard title="Company Supervisors" value={supervisors.length} icon={<UserCheck size={20} className="text-purple-600" />} iconBg="bg-purple-50" />
        <StatCard title="Assigned" value={assignedCount} icon={<CheckCircle2 size={20} className="text-green-600" />} iconBg="bg-green-50" />
        <StatCard title="Unassigned" value={unassignedCount} icon={<Building2 size={20} className="text-yellow-600" />} iconBg="bg-yellow-50" />
      </div>

      {unassignedStudents.length > 0 && (
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-800">Unassigned Students</h2>
              <p className="mt-1 text-sm text-slate-500">{unassignedStudents.length} student{unassignedStudents.length === 1 ? '' : 's'} waiting for a company and supervisor</p>
            </div>
            <button onClick={() => openAssign(unassignedStudents[0])} className="btn-primary">
              <Users size={15} /> Assign Next Student
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {unassignedStudents.slice(0, 6).map(student => (
              <button
                key={studentIdOf(student)}
                onClick={() => openAssign(student)}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-4 py-3 text-left transition hover:border-primary-200 hover:bg-primary-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-800">{studentNameOf(student)}</span>
                  <span className="block truncate text-xs text-slate-500">{studentRegOf(student) || student.course}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-primary-700">Assign</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <StudentAssignmentTable students={students} attachments={attachments} openAssign={openAssign} />
        <SupervisorList supervisors={supervisors} attachments={attachments} />
      </div>
    </>
  );

  const renderUsers = () => (
    <>
      <PageHeader title="Users" subtitle="All accounts registered in the system" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="All Users" value={users.length} icon={<Users size={20} className="text-blue-600" />} iconBg="bg-blue-50" />
        <StatCard title="Students" value={roleCounts.student ?? 0} icon={<Users size={20} className="text-green-600" />} iconBg="bg-green-50" />
        <StatCard title="Company Supervisors" value={roleCounts.supervisor ?? 0} icon={<UserCheck size={20} className="text-purple-600" />} iconBg="bg-purple-50" />
        <StatCard title="Admins" value={roleCounts.admin ?? 0} icon={<Settings size={20} className="text-slate-600" />} iconBg="bg-slate-100" />
      </div>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user: User) => (
                <tr key={user.id}>
                  <td className="px-5 py-4 font-semibold text-slate-800">{user.fullName ?? user.name}</td>
                  <td className="px-5 py-4 text-slate-600">{user.email}</td>
                  <td className="px-5 py-4 text-slate-600">{user.phoneNumber ?? user.phone ?? 'Not set'}</td>
                  <td className="px-5 py-4"><StatusBadge status={user.role} /></td>
                  <td className="px-5 py-4"><StatusBadge status={user.isActive === false ? 'rejected' : 'approved'} /></td>
                  <td className="px-5 py-4 text-slate-500">{user.createdAt ? format(new Date(user.createdAt), 'MMM d, yyyy') : 'Not set'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {users.length === 0 && <EmptyState icon={<Users size={28} />} title="No users found" />}
      </div>
    </>
  );

  const renderCompanies = () => (
    <>
      <PageHeader
        title="Companies"
        subtitle="Manage attachment companies and company supervisors"
        action={<button onClick={() => openCompany()} className="btn-primary"><Building2 size={15} /> Add Company</button>}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {companies.map(company => {
          const assigned = attachments.filter(item => String(item.companyId) === String(company.id) && item.status === 'ongoing').length;
          return (
            <div key={company.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-slate-900">{company.companyName}</h2>
                  <p className="mt-1 text-sm text-slate-500">{company.industry ?? 'Industry not set'}</p>
                </div>
                <button onClick={() => openCompany(company)} className="btn-secondary px-3" title="Edit company">
                  <Pencil size={14} />
                </button>
              </div>
              <div className="mt-5 space-y-3 text-sm">
                <InfoRow label="Location" value={companyPlaceOf(company)} />
                <InfoRow label="Contact" value={company.email ?? company.contactEmail ?? 'Not set'} />
                <InfoRow label="Company Supervisor" value={company.supervisorName ?? 'Not set'} />
                <InfoRow label="Assigned Students" value={String(assigned)} />
              </div>
            </div>
          );
        })}
      </div>
      {companies.length === 0 && <EmptyState icon={<Building2 size={28} />} title="No companies found" action={<button onClick={() => openCompany()} className="btn-primary">Add Company</button>} />}
    </>
  );

  const renderAnalytics = () => (
    <>
      <PageHeader title="Analytics" subtitle="System totals and attachment coverage" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Users" value={users.length} icon={<Users size={20} className="text-blue-600" />} iconBg="bg-blue-50" />
        <StatCard title="Companies" value={companies.length} icon={<Building2 size={20} className="text-indigo-600" />} iconBg="bg-indigo-50" />
        <StatCard title="Assignments" value={attachments.length} icon={<CheckCircle2 size={20} className="text-green-600" />} iconBg="bg-green-50" />
        <StatCard title="Coverage" value={`${students.length ? Math.round((assignedCount / students.length) * 100) : 0}%`} icon={<BarChart3 size={20} className="text-yellow-600" />} iconBg="bg-yellow-50" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold text-slate-800">Attachment Coverage</h2>
          <div className="mt-5 space-y-4">
            <MetricBar label="Assigned students" value={assignedCount} total={students.length} color="bg-green-500" />
            <MetricBar label="Unassigned students" value={unassignedCount} total={students.length} color="bg-yellow-500" />
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold text-slate-800">User Roles</h2>
          <div className="mt-5 space-y-4">
            <MetricBar label="Students" value={roleCounts.student ?? 0} total={users.length} color="bg-blue-500" />
            <MetricBar label="Company supervisors" value={roleCounts.supervisor ?? 0} total={users.length} color="bg-purple-500" />
            <MetricBar label="Admins" value={roleCounts.admin ?? 0} total={users.length} color="bg-slate-500" />
          </div>
        </div>
      </div>
    </>
  );

  const renderSettings = () => (
    <>
      <PageHeader title="Settings" subtitle="Admin workspace configuration" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold text-slate-800">Assignment Rules</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <InfoRow label="Company required" value="Yes" />
            <InfoRow label="Company supervisor required" value="Yes" />
            <InfoRow label="Academic supervisor access" value="Read only" />
            <InfoRow label="Default duration" value="3 months" />
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold text-slate-800">Connected Data</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <InfoRow label="Users endpoint" value="/api/admin/users" />
            <InfoRow label="Companies endpoint" value="/api/companies" />
            <InfoRow label="Assignments endpoint" value="/api/attachments" />
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      {section === 'users' && renderUsers()}
      {section === 'companies' && renderCompanies()}
      {section === 'analytics' && renderAnalytics()}
      {section === 'settings' && renderSettings()}
      {(section === 'dashboard' || !['users', 'companies', 'analytics', 'settings'].includes(section)) && renderDashboard()}

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Student"
        size="lg"
        footer={
          <>
            <button onClick={() => setAssignOpen(false)} className="btn-secondary">Cancel</button>
            <button
              onClick={() => assignMutation.mutate(form)}
              disabled={assignMutation.isPending || !form.studentId || !form.companyId || !form.supervisorId || !form.startDate || !form.endDate}
              className="btn-primary"
            >
              {assignMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              Save Assignment
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Student" required>
            <select value={form.studentId} onChange={e => setForm(current => ({ ...current, studentId: e.target.value }))} className="input">
              <option value="">Select student</option>
              {students.map(student => (
                <option key={studentIdOf(student)} value={studentIdOf(student)}>
                  {studentNameOf(student)} {studentRegOf(student) ? `- ${studentRegOf(student)}` : ''}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Company" required>
            <select value={form.companyId} onChange={e => handleAssignmentCompanyChange(e.target.value)} className="input">
              <option value="">Select company</option>
              {companies.map(company => (
                <option key={company.id} value={company.id}>{company.companyName}</option>
              ))}
            </select>
          </FormField>
          {selectedCompany && (
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <div className="grid gap-3 sm:grid-cols-2">
                <InfoRow label="Company supervisor" value={selectedCompany.supervisorName ?? 'Not set'} />
                <InfoRow label="Company supervisor email" value={selectedCompany.supervisorEmail ?? 'Not set'} />
                <InfoRow label="Matched account" value={selectedCompanySupervisor ? supervisorNameOf(selectedCompanySupervisor) : 'Select below'} />
                <InfoRow label="Company contact" value={selectedCompany.email ?? selectedCompany.contactEmail ?? 'Not set'} />
              </div>
            </div>
          )}
          <FormField label="Company Supervisor" required>
            <select value={form.supervisorId} onChange={e => setForm(current => ({ ...current, supervisorId: e.target.value }))} className="input">
              <option value="">Select company supervisor</option>
              {supervisors.map(supervisor => (
                <option key={supervisorIdOf(supervisor)} value={supervisorIdOf(supervisor)}>
                  {supervisorNameOf(supervisor)}
                </option>
              ))}
            </select>
          </FormField>
          {selectedSupervisor && (
            <div className="rounded-lg border border-primary-100 bg-primary-50 px-4 py-3 text-sm">
              <p className="font-semibold text-primary-900">{supervisorNameOf(selectedSupervisor)}</p>
              <p className="text-xs text-primary-700">{selectedSupervisor.email}</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Start date" required>
              <input type="date" value={form.startDate} onChange={e => setForm(current => ({ ...current, startDate: e.target.value }))} className="input" />
            </FormField>
            <FormField label="End date" required>
              <input type="date" value={form.endDate} onChange={e => setForm(current => ({ ...current, endDate: e.target.value }))} className="input" />
            </FormField>
          </div>
        </div>
      </Modal>

      <Modal
        open={companyOpen}
        onClose={() => setCompanyOpen(false)}
        title={companyForm.id ? 'Edit Company' : 'Add Company'}
        size="lg"
        footer={
          <>
            <button onClick={() => setCompanyOpen(false)} className="btn-secondary">Cancel</button>
            <button
              onClick={() => companyMutation.mutate(companyForm)}
              disabled={companyMutation.isPending || !companyForm.companyName}
              className="btn-primary"
            >
              {companyMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              Save Company
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Company name" required>
              <input value={companyForm.companyName} onChange={e => setCompanyForm(current => ({ ...current, companyName: e.target.value }))} className="input" />
            </FormField>
            <FormField label="Industry">
              <input value={companyForm.industry} onChange={e => setCompanyForm(current => ({ ...current, industry: e.target.value }))} className="input" />
            </FormField>
            <FormField label="City">
              <input value={companyForm.city} onChange={e => setCompanyForm(current => ({ ...current, city: e.target.value }))} className="input" />
            </FormField>
            <FormField label="Country">
              <input value={companyForm.country} onChange={e => setCompanyForm(current => ({ ...current, country: e.target.value }))} className="input" />
            </FormField>
            <FormField label="Email">
              <input value={companyForm.email} onChange={e => setCompanyForm(current => ({ ...current, email: e.target.value }))} className="input" />
            </FormField>
            <FormField label="Phone">
              <input value={companyForm.phoneNumber} onChange={e => setCompanyForm(current => ({ ...current, phoneNumber: e.target.value }))} className="input" />
            </FormField>
            <FormField label="Registered company supervisor">
              <select value={companyForm.supervisorId} onChange={e => handleCompanySupervisorChange(e.target.value)} className="input">
                <option value="">Select company supervisor account</option>
                {supervisors.map(supervisor => (
                  <option key={supervisorIdOf(supervisor)} value={supervisorIdOf(supervisor)}>
                    {supervisorNameOf(supervisor)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Company supervisor">
              <input value={companyForm.supervisorName} onChange={e => setCompanyForm(current => ({ ...current, supervisorId: '', supervisorName: e.target.value }))} className="input" />
            </FormField>
            <FormField label="Company supervisor email">
              <input value={companyForm.supervisorEmail} onChange={e => setCompanyForm(current => ({ ...current, supervisorId: '', supervisorEmail: e.target.value }))} className="input" />
            </FormField>
          </div>
          {companyFormSupervisor && (
            <div className="rounded-lg border border-primary-100 bg-primary-50 px-4 py-3 text-sm">
              <p className="font-semibold text-primary-900">{supervisorNameOf(companyFormSupervisor)}</p>
              <p className="text-xs text-primary-700">{companyFormSupervisor.email}</p>
            </div>
          )}
          <FormField label="Address">
            <textarea value={companyForm.address} onChange={e => setCompanyForm(current => ({ ...current, address: e.target.value }))} className="input min-h-24" />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}

function StudentAssignmentTable({
  students,
  attachments,
  openAssign,
}: {
  students: Student[];
  attachments: Attachment[];
  openAssign: (student?: Student) => void;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-bold text-slate-800">Students and Assignments</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Student</th>
              <th className="px-5 py-3">Course</th>
              <th className="px-5 py-3">Company Supervisor</th>
              <th className="px-5 py-3">Company</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map(student => {
              const assignmentInfo = studentAssignmentInfo(attachments, student);
              return (
                <tr key={studentIdOf(student)}>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-800">{studentNameOf(student)}</p>
                    <p className="text-xs text-slate-400">{studentRegOf(student)}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{student.course}</td>
                  <td className="px-5 py-4 text-slate-600">{assignmentInfo.supervisorName || 'Not assigned'}</td>
                  <td className="px-5 py-4 text-slate-600">{assignmentInfo.companyName || 'Not assigned'}</td>
                  <td className="px-5 py-4">
                    <StatusBadge status={assignmentInfo.isAssigned ? 'approved' : 'pending'} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => openAssign(student)} className="btn-secondary text-xs">
                      <RefreshCw size={13} /> {assignmentInfo.isAssigned ? 'Reassign' : 'Assign'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {students.length === 0 && <EmptyState icon={<Users size={28} />} title="No students found" />}
    </div>
  );
}

function SupervisorList({ supervisors, attachments }: { supervisors: Supervisor[]; attachments: Attachment[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-bold text-slate-800">Company Supervisors</h2>
      </div>
      <div className="divide-y divide-slate-100">
        {supervisors.map(supervisor => {
          const assigned = attachments.filter(item =>
            item.status === 'ongoing' && String(item.supervisorId) === supervisorIdOf(supervisor)
          ).length;
          return (
            <div key={supervisorIdOf(supervisor)} className="px-5 py-4">
              <p className="font-semibold text-slate-800">{supervisor.fullName}</p>
              <p className="text-xs text-slate-500">{supervisor.email}</p>
              <p className="mt-1 text-xs font-medium text-primary-700">{assigned} assigned student{assigned === 1 ? '' : 's'}</p>
            </div>
          );
        })}
      </div>
      {supervisors.length === 0 && <EmptyState icon={<UserCheck size={28} />} title="No company supervisors found" />}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-400">{label}</span>
      <span className="text-right font-medium text-slate-700">{value}</span>
    </div>
  );
}

function MetricBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold text-slate-800">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
