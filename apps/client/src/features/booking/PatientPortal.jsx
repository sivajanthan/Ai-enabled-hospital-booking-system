import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Calendar,
  CalendarCheck,
  Clock,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MedicalOrb3D from '../../components/three/MedicalOrb3D';

export default function PatientPortal({
  activePage,
  onSelectDoctor,
  onOpenChat,
  refreshKey,
}) {
  const { isAuthenticated } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [appointments, setAppointments] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(false);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [deptRes, docRes] = await Promise.all([
        api.getDepartments(),
        api.getDoctors({ departmentId: selectedDept || undefined, search: search || undefined }),
      ]);
      setDepartments(deptRes.departments || []);
      setDoctors(docRes.doctors || []);
    } catch {
      // Backend might still be starting up
    } finally {
      setLoading(false);
    }
  }, [selectedDept, search]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog, refreshKey]);

  const fetchMyAppointments = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingAppts(true);
    try {
      const res = await api.getAppointments();
      setAppointments(res.appointments || []);
    } catch {
      setAppointments([]);
    } finally {
      setLoadingAppts(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (activePage === 'appointments') {
      fetchMyAppointments();
    }
  }, [activePage, fetchMyAppointments, refreshKey]);

  const handleCancelAppointment = async (id) => {
    try {
      await api.updateAppointmentStatus(id, 'CANCELLED');
      fetchMyAppointments();
    } catch (err) {
      alert(err.message || 'Could not cancel appointment');
    }
  };

  if (activePage === 'appointments') {
    return (
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              My Appointments
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track your confirmed visits and instant WhatsApp notification status.
            </p>
          </div>
          <button
            onClick={fetchMyAppointments}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Refresh
          </button>
        </div>

        {loadingAppts ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/80" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center">
            <CalendarCheck className="mx-auto h-12 w-12 text-teal-500/70" />
            <h3 className="mt-3 font-display text-lg font-bold text-slate-800">
              No appointments booked yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Browse specialists or ask our AI Concierge to find the right doctor for you.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl p-5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-200">
                      {appt.bookingCode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        appt.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : appt.status === 'CANCELLED'
                            ? 'bg-rose-100 text-rose-700'
                            : appt.status === 'COMPLETED'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {appt.doctor?.fullName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {appt.doctor?.specialty} · {appt.doctor?.department?.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-teal-600" />
                      {appt.appointmentDate}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-teal-600" />
                      {appt.slotStart}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp: {appt.patientPhone}
                    </span>
                  </div>
                </div>

                {appt.status !== 'CANCELLED' && appt.status !== 'COMPLETED' && (
                  <button
                    onClick={() => handleCancelAppointment(appt.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 cursor-pointer shrink-0"
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Booking
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* HERO SECTION WITH INTERACTIVE 3D MEDICAL CORE */}
      <section className="glass-panel relative overflow-hidden rounded-[2rem] px-6 py-8 sm:px-10 sm:py-12 lg:px-12">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50/90 px-3.5 py-1.5 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              AI-Governed Smart Hospital Booking · Instant WhatsApp Alerts
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Book Trusted Specialists in{' '}
              <span className="bg-gradient-to-r from-teal-600 to-sky-600 bg-clip-text text-transparent">
                Seconds
              </span>
              , Guided by Safe AI.
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-slate-600 leading-relaxed">
              Check real-time doctor slots with zero double-booking, get symptom-to-department
              guidance from our governed <strong>GPT-4o-mini</strong> AI Concierge, and receive
              automated WhatsApp confirmations &amp; reminders.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#specialists"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-sky-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-600/25 transition hover:brightness-105"
              >
                <Calendar className="h-4 w-4" />
                Book Appointment Now
              </a>
              <button
                onClick={onOpenChat}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-teal-300 hover:bg-teal-50/50 cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-teal-600" />
                Ask AI Care Concierge
              </button>
            </div>

            {/* Trust Stats */}
            <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg">
              <div className="rounded-2xl bg-white/80 p-3 border border-slate-100">
                <div className="font-display text-xl font-extrabold text-slate-900">100%</div>
                <div className="text-[11px] font-medium text-slate-500">Conflict-Free Slots</div>
              </div>
              <div className="rounded-2xl bg-white/80 p-3 border border-slate-100">
                <div className="font-display text-xl font-extrabold text-teal-700">&lt; 5s</div>
                <div className="text-[11px] font-medium text-slate-500">WhatsApp Confirmation</div>
              </div>
              <div className="rounded-2xl bg-white/80 p-3 border border-slate-100">
                <div className="font-display text-xl font-extrabold text-sky-700">24/7</div>
                <div className="text-[11px] font-medium text-slate-500">Governed AI Triage</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-5"
          >
            <MedicalOrb3D />
          </motion.div>
        </div>
      </section>

      {/* SPECIALISTS & SEARCH SECTION */}
      <section id="specialists" className="mt-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Find Your Specialist
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Filter by hospital department or search by doctor name and specialty.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Dr. name or specialty..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            />
          </div>
        </div>

        {/* Department filter pills */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedDept('')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              selectedDept === ''
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-teal-300'
            }`}
          >
            All Departments
          </button>
          {departments.map((dept) => (
            <button
              key={dept.id}
              onClick={() => setSelectedDept(dept.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                selectedDept === dept.id
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-teal-300'
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>

        {/* Doctor Cards Grid */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-60 animate-pulse rounded-3xl bg-white/80" />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center">
            <Stethoscope className="mx-auto h-10 w-10 text-slate-400" />
            <p className="mt-3 font-semibold text-slate-700">No doctors match your search.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <motion.article
                key={doc.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="glass-panel flex flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 text-white font-display text-xl font-bold shadow-md shadow-teal-500/20">
                        {doc.fullName
                          .replace(/^Dr\.\s*/i, '')
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-900">
                          {doc.fullName}
                        </h3>
                        <p className="text-xs font-semibold text-teal-700">{doc.specialty}</p>
                        <p className="text-[11px] text-slate-500">{doc.department?.name}</p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200/70">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {doc.rating?.toFixed(1) || '4.9'}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {doc.bio}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                      <Award className="h-3.5 w-3.5 text-teal-600" />
                      {doc.experienceYears} yrs exp
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                      <Clock className="h-3.5 w-3.5" />
                      {doc.availableSlots?.length || 6} daily slots
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <div className="text-[11px] text-slate-500">Consultation</div>
                    <div className="font-display text-lg font-extrabold text-slate-900">
                      ${doc.consultationFee}
                    </div>
                  </div>
                  <button
                    onClick={() => onSelectDoctor(doc)}
                    className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-600 cursor-pointer"
                  >
                    Book Slot
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
