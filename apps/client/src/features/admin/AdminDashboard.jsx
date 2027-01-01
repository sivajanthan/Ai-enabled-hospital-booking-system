import { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { api, setAccessToken } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { evaluatePasswordStrength } from '../auth/AuthModal';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'doctors', label: 'Doctors CRUD', icon: Stethoscope },
  { id: 'departments', label: 'Departments', icon: Building2 },
  { id: 'governance', label: 'AI Governance', icon: ShieldAlert },
  { id: 'whatsapp', label: 'WhatsApp Alerts', icon: MessageCircle },
  { id: 'security', label: 'Password & Security', icon: KeyRound },
];

export default function AdminDashboard({ onDataChanged }) {
  const { setUser } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [governance, setGovernance] = useState(null);
  const [whatsappLogs, setWhatsappLogs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [toast, setToast] = useState('');

  // Form states
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });
  const [docForm, setDocForm] = useState({
    fullName: '',
    departmentId: '',
    specialty: '',
    bio: '',
    experienceYears: 8,
    consultationFee: 75,
    availableSlots: '09:00,09:30,10:00,11:00,14:00,15:30',
  });
  const [passForm, setPassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = useCallback(async () => {
    try {
      const [s, appts, docs, depts, gov, wa, audit] = await Promise.all([
        api.getAdminStats(),
        api.getAppointments(),
        api.getDoctors({ includeInactive: true }),
        api.getDepartments(),
        api.getGovernance(),
        api.getWhatsAppLogs(),
        api.getAuditLogs(),
      ]);
      setStats(s);
      setAppointments(appts.appointments || []);
      setDoctors(docs.doctors || []);
      setDepartments(depts.departments || []);
      setGovernance(gov);
      setWhatsappLogs(wa.logs || []);
      setAuditLogs(audit.logs || []);
      if (!docForm.departmentId && depts.departments?.[0]?.id) {
        setDocForm((f) => ({ ...f, departmentId: depts.departments[0].id }));
      }
    } catch (err) {
      showToast(err.message || 'Failed to load admin data');
    }
  }, [docForm.departmentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // CRUD handlers
  const handleStatusChange = async (id, status) => {
    try {
      await api.updateAppointmentStatus(id, status);
      showToast(`Appointment updated to ${status} + WhatsApp alert dispatched.`);
      loadAll();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSendReminder = async (id) => {
    try {
      await api.sendAppointmentReminder(id);
      showToast('WhatsApp appointment reminder sent!');
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    try {
      await api.createDepartment(deptForm);
      setDeptForm({ name: '', description: '' });
      showToast('Department created!');
      loadAll();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteDept = async (id) => {
    try {
      await api.deleteDepartment(id);
      showToast('Department removed.');
      loadAll();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleCreateDoctor = async (e) => {
    e.preventDefault();
    try {
      const slotsArray = docForm.availableSlots
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.createDoctor({
        ...docForm,
        experienceYears: Number(docForm.experienceYears),
        consultationFee: Number(docForm.consultationFee),
        availableSlots: slotsArray,
      });
      setDocForm((f) => ({
        ...f,
        fullName: '',
        specialty: '',
        bio: '',
      }));
      showToast('Doctor added to hospital catalog!');
      loadAll();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleToggleDoctor = async (doc) => {
    try {
      await api.updateDoctor(doc.id, { isActive: !doc.isActive });
      showToast(`${doc.fullName} is now ${!doc.isActive ? 'Active' : 'Inactive'}.`);
      loadAll();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteDoctor = async (id) => {
    try {
      await api.deleteDoctor(id);
      showToast('Doctor deleted.');
      loadAll();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleUpdateGovernance = async (patch) => {
    try {
      const updated = await api.updateGovernance(patch);
      setGovernance((prev) => ({ ...prev, policy: updated.policy }));
      showToast('AI Governance policy updated!');
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');
    if (passForm.newPassword !== passForm.confirmPassword) {
      setPassError('New password and confirmation do not match.');
      return;
    }
    try {
      const res = await api.changePassword({
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      });
      if (res.accessToken) setAccessToken(res.accessToken);
      if (res.user) setUser(res.user);
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPassSuccess('Password rotated securely. All other sessions have been revoked.');
      loadAll();
    } catch (err) {
      setPassError(err.message || 'Password change failed');
    }
  };

  const handleLogoutAll = async () => {
    try {
      await api.logoutAllDevices();
      showToast('All other active sessions have been revoked.');
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const passChecks = evaluatePasswordStrength(passForm.newPassword);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {toast && (
        <div className="fixed bottom-5 left-5 z-50 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-700 border border-teal-200">
            <Shield className="h-3.5 w-3.5" />
            RBAC Protected Admin Command Center
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Hospital Administration &amp; Governance
          </h1>
        </div>
        <button
          onClick={loadAll}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Sync Live Data
        </button>
      </div>

      {/* Responsive Layout: Sidebar + Main Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="glass-panel rounded-3xl p-2.5 flex lg:flex-col gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Total Bookings', value: stats?.totalAppointments ?? 0, color: 'text-slate-900' },
                  { label: 'Active Specialists', value: stats?.activeDoctors ?? 0, color: 'text-teal-700' },
                  { label: 'WhatsApp Alerts Sent', value: stats?.whatsappSent ?? 0, color: 'text-emerald-600' },
                  { label: 'AI Safety Flags', value: stats?.governanceFlags ?? 0, color: 'text-rose-600' },
                ].map((kpi) => (
                  <div key={kpi.label} className="glass-panel rounded-2xl p-5">
                    <div className="text-xs font-semibold text-slate-500">{kpi.label}</div>
                    <div className={`mt-2 font-display text-3xl font-extrabold ${kpi.color}`}>
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="glass-panel rounded-3xl p-5">
                <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
                  Recent Appointments
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Code</th>
                        <th className="py-2.5 pr-4">Patient</th>
                        <th className="py-2.5 pr-4">Doctor</th>
                        <th className="py-2.5 pr-4">Slot</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {appointments.slice(0, 6).map((a) => (
                        <tr key={a.id}>
                          <td className="py-3 pr-4 font-mono font-bold text-teal-700">{a.bookingCode}</td>
                          <td className="py-3 pr-4 font-medium text-slate-800">{a.patient?.fullName}</td>
                          <td className="py-3 pr-4 text-slate-600">{a.doctor?.fullName}</td>
                          <td className="py-3 pr-4 text-slate-600">
                            {a.appointmentDate} · {a.slotStart}
                          </td>
                          <td className="py-3">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                              {a.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {appointments.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-400">
                            No appointments yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: APPOINTMENTS CRUD */}
          {tab === 'appointments' && (
            <div className="glass-panel rounded-3xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Manage All Appointments ({appointments.length})
              </h2>
              <div className="space-y-3">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-teal-700">{a.bookingCode}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                          {a.status}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900">
                        {a.patient?.fullName} ({a.patientPhone}) → {a.doctor?.fullName}
                      </div>
                      <div className="text-slate-500">
                        {a.appointmentDate} at {a.slotStart} {a.symptomsNote ? `· "${a.symptomsNote}"` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleStatusChange(a.id, 'CONFIRMED')}
                        className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => handleStatusChange(a.id, 'COMPLETED')}
                        className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 cursor-pointer"
                      >
                        Complete
                      </button>
                      <button
                        onClick={() => handleStatusChange(a.id, 'CANCELLED')}
                        className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSendReminder(a.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        WhatsApp Remind
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: DOCTORS CRUD */}
          {tab === 'doctors' && (
            <div className="space-y-6">
              <form onSubmit={handleCreateDoctor} className="glass-panel rounded-3xl p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="h-5 w-5 text-teal-600" />
                  Add New Specialist
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Dr. Full Name"
                    value={docForm.fullName}
                    onChange={(e) => setDocForm({ ...docForm, fullName: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                  <select
                    required
                    value={docForm.departmentId}
                    onChange={(e) => setDocForm({ ...docForm, departmentId: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Specialty (e.g. Interventional Cardiologist)"
                    value={docForm.specialty}
                    onChange={(e) => setDocForm({ ...docForm, specialty: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      placeholder="Exp (yrs)"
                      value={docForm.experienceYears}
                      onChange={(e) => setDocForm({ ...docForm, experienceYears: e.target.value })}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                    />
                    <input
                      type="number"
                      min={10}
                      placeholder="Fee ($)"
                      value={docForm.consultationFee}
                      onChange={(e) => setDocForm({ ...docForm, consultationFee: e.target.value })}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
                <input
                  required
                  placeholder="Comma-separated slots (e.g. 09:00,09:30,10:00,14:00)"
                  value={docForm.availableSlots}
                  onChange={(e) => setDocForm({ ...docForm, availableSlots: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Short clinical biography"
                  value={docForm.bio}
                  onChange={(e) => setDocForm({ ...docForm, bio: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-teal-500"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Create Doctor
                </button>
              </form>

              <div className="glass-panel rounded-3xl p-5 space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Hospital Specialists ({doctors.length})
                </h3>
                {doctors.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{d.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {d.specialty} · {d.department?.name} · ${d.consultationFee} ·{' '}
                        {d.isActive ? 'Active' : 'Inactive'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleDoctor(d)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {d.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        onClick={() => handleDeleteDoctor(d.id)}
                        className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 cursor-pointer"
                        title="Delete doctor"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: DEPARTMENTS CRUD */}
          {tab === 'departments' && (
            <div className="space-y-6">
              <form onSubmit={handleCreateDept} className="glass-panel rounded-3xl p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">Add Department</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Department Name (e.g. Oncology)"
                    value={deptForm.name}
                    onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                  <input
                    required
                    placeholder="Short Description"
                    value={deptForm.description}
                    onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Save Department
                </button>
              </form>

              <div className="grid gap-3 sm:grid-cols-2">
                {departments.map((dept) => (
                  <div
                    key={dept.id}
                    className="glass-panel flex items-center justify-between gap-3 rounded-2xl p-4"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">{dept.name}</div>
                      <div className="text-xs text-slate-500">{dept.description}</div>
                    </div>
                    <button
                      onClick={() => handleDeleteDept(dept.id)}
                      className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      title="Delete department"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: AI GOVERNANCE CONSOLE */}
          {tab === 'governance' && governance && (
            <div className="space-y-6">
              <div className="glass-panel rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      AI Governance &amp; Kill-Switch (OpenAI gpt-4o-mini)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Control live chatbot availability, token budgets, and safety disclosures.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleUpdateGovernance({ aiEnabled: !governance.policy.aiEnabled })
                    }
                    className={`rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer ${
                      governance.policy.aiEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {governance.policy.aiEnabled ? 'AI Chatbot: ENABLED' : 'AI Chatbot: PAUSED (KILL-SWITCH)'}
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200/70">
                    <div className="text-xs text-slate-500">Active Model</div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {governance.policy.modelName}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200/70">
                    <div className="text-xs text-slate-500">Tokens Used Today</div>
                    <div className="mt-1 font-display text-lg font-bold text-teal-700">
                      {governance.tokensUsedToday} / {governance.policy.dailyTokenLimit}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200/70">
                    <div className="text-xs text-slate-500">Max Tokens / Reply</div>
                    <div className="mt-1 font-display text-lg font-bold text-slate-900">
                      {governance.policy.maxTokensPerReply}
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass-panel rounded-3xl p-5">
                <h3 className="font-display text-base font-bold text-slate-900 mb-3">
                  AI Governance Event Log (Emergency Escalations &amp; Injection Blocks)
                </h3>
                <div className="space-y-2">
                  {(governance.flaggedMessages || []).map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-rose-800">
                        <span>{m.governanceFlag}</span>
                        <span>{new Date(m.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="mt-1 text-slate-700">Prompt: &ldquo;{m.content}&rdquo;</div>
                    </div>
                  ))}
                  {(!governance.flaggedMessages || governance.flaggedMessages.length === 0) && (
                    <p className="text-xs text-slate-400">
                      No emergency escalations or prompt-injection blocks recorded yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: WHATSAPP ALERTS SIMULATOR INBOX */}
          {tab === 'whatsapp' && (
            <div className="glass-panel rounded-3xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  WhatsApp Alert Delivery Log &amp; Preview Inbox
                </h2>
                <p className="text-xs text-slate-500">
                  Every booking confirmation, cancellation, and reminder dispatched via the WhatsApp adapter.
                </p>
              </div>
              <div className="space-y-3">
                {whatsappLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-900">
                      <span>
                        To: {log.recipientPhone} · {log.eventType}
                      </span>
                      <span className="rounded-full bg-emerald-200/80 px-2.5 py-0.5 text-[10px]">
                        {log.status} ({log.provider})
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-slate-800 leading-relaxed bg-white/80 rounded-xl p-3 border border-emerald-100">
                      {log.messageBody}
                    </pre>
                    <div className="text-[10px] text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
                {whatsappLogs.length === 0 && (
                  <p className="text-xs text-slate-400">No WhatsApp alerts dispatched yet.</p>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: ADMIN PASSWORD CHANGE & SECURITY AUDIT */}
          {tab === 'security' && (
            <div className="space-y-6">
              <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Admin Secure Password Change
                    </h2>
                    <p className="text-xs text-slate-500">
                      Enforces 12+ character policy, blocks reusing last 5 passwords, and revokes all other sessions.
                    </p>
                  </div>
                  <button
                    onClick={handleLogoutAll}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Revoke All Other Devices
                  </button>
                </div>

                {passError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                    {passError}
                  </div>
                )}
                {passSuccess && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
                    {passSuccess}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="grid gap-4 max-w-lg">
                  <input
                    type="password"
                    required
                    placeholder="Current Password"
                    value={passForm.currentPassword}
                    onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                  <input
                    type="password"
                    required
                    placeholder="New Strong Password"
                    value={passForm.newPassword}
                    onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                  <div className="rounded-xl bg-slate-50 p-3 space-y-1 border border-slate-200/70">
                    {passChecks.map((c) => (
                      <div key={c.label} className="flex items-center gap-1.5 text-[11px]">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${c.ok ? 'text-emerald-600' : 'text-slate-300'}`}
                        />
                        <span className={c.ok ? 'text-slate-700' : 'text-slate-400'}>{c.label}</span>
                      </div>
                    ))}
                  </div>
                  <input
                    type="password"
                    required
                    placeholder="Confirm New Password"
                    value={passForm.confirmPassword}
                    onChange={(e) => setPassForm({ ...passForm, confirmPassword: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    Rotate Admin Password Securely
                  </button>
                </form>
              </div>

              <div className="glass-panel rounded-3xl p-5">
                <h3 className="font-display text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-teal-600" />
                  Immutable Security Audit Trail
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Action</th>
                        <th className="py-2 pr-3">Actor</th>
                        <th className="py-2 pr-3">IP</th>
                        <th className="py-2">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 pr-3 font-mono font-bold text-slate-800">{a.action}</td>
                          <td className="py-2.5 pr-3 text-slate-600">{a.actorEmail || 'System'}</td>
                          <td className="py-2.5 pr-3 text-slate-500">{a.ipAddress || '-'}</td>
                          <td className="py-2.5 text-slate-500">
                            {new Date(a.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
