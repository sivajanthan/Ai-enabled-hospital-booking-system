import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Stethoscope,
  X,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

function getTodayISO() {
  const now = new Date();
  return now.toISOString().split('T')[0];
}

export default function BookingModal({ doctor, onClose, onRequireAuth, onBooked }) {
  const { user, isAuthenticated } = useAuth();
  const [date, setDate] = useState(getTodayISO());
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [patientPhone, setPatientPhone] = useState(user?.phoneWhatsapp || '+94771234567');
  const [symptomsNote, setSymptomsNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    setSelectedSlot('');
    api
      .getDoctorSlots(doctor.id, date)
      .then((res) => {
        if (active) setSlots(res.slots || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load available time slots');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [doctor.id, date]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (!selectedSlot) {
      setError('Please select an available time slot.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await api.createAppointment({
        doctorId: doctor.id,
        appointmentDate: date,
        slotStart: selectedSlot,
        patientPhone,
        symptomsNote,
      });
      setConfirmation(res);
      onBooked?.(res.appointment);
    } catch (err) {
      setError(err.message || 'Booking failed. That slot may have just been taken.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-slate-100">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label="Close booking dialog"
        >
          <X className="h-5 w-5" />
        </button>

        {confirmation ? (
          <div className="py-4 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-slate-900">
                Appointment Confirmed!
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Your slot is locked with zero-conflict protection.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 text-left text-sm space-y-2 border border-slate-200/80">
              <div className="flex justify-between">
                <span className="text-slate-500">Booking Code</span>
                <span className="font-mono font-bold text-teal-700">
                  {confirmation.appointment.bookingCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Doctor</span>
                <span className="font-semibold text-slate-900">{doctor.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="font-semibold text-slate-900">
                  {confirmation.appointment.appointmentDate} · {confirmation.appointment.slotStart}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">WhatsApp Alert</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                  <MessageCircle className="h-3.5 w-3.5" />
                  {confirmation.whatsappAlert?.status || 'SENT'}
                </span>
              </div>
            </div>

            {confirmation.whatsappAlert?.messageBody && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-left text-xs text-emerald-950">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-emerald-800">
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp Alert Preview ({confirmation.whatsappAlert.provider})
                </div>
                <pre className="whitespace-pre-wrap font-sans leading-relaxed">
                  {confirmation.whatsappAlert.messageBody}
                </pre>
              </div>
            )}

            <button
              onClick={onClose}
              className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="mb-5 flex items-center gap-3.5 pr-8">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 text-white font-display font-bold text-lg">
                {doctor.fullName
                  .replace(/^Dr\.\s*/i, '')
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">{doctor.fullName}</h3>
                <p className="flex items-center gap-1.5 text-xs font-medium text-teal-700">
                  <Stethoscope className="h-3.5 w-3.5" />
                  {doctor.specialty} · {doctor.department?.name} · ${doctor.consultationFee}
                </p>
              </div>
            </div>

            {!isAuthenticated && (
              <div className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900 flex items-center justify-between gap-3">
                <span>Sign in as a patient to lock your slot and receive WhatsApp alerts.</span>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Calendar className="h-3.5 w-3.5 text-teal-600" />
                  Select Appointment Date
                </label>
                <input
                  type="date"
                  min={getTodayISO()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-teal-600" />
                  Available Time Slots
                </label>
                {loadingSlots ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                      <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slots.map((slot) => (
                      <button
                        type="button"
                        key={slot.time}
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot.time)}
                        className={`rounded-xl py-2.5 text-xs font-semibold transition border ${
                          !slot.available
                            ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                            : selectedSlot === slot.time
                              ? 'border-teal-600 bg-teal-600 text-white shadow-sm cursor-pointer'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50 cursor-pointer'
                        }`}
                      >
                        {slot.time}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp Number for Instant Alerts
                </label>
                <input
                  type="tel"
                  required
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+94771234567"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Reason for Visit (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={symptomsNote}
                  onChange={(e) => setSymptomsNote(e.target.value)}
                  placeholder="Brief note for the doctor (non-emergency)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedSlot}
                className="w-full rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 py-3 text-sm font-semibold text-white shadow-md shadow-teal-600/20 transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Confirming & Sending WhatsApp Alert...' : 'Confirm Booking'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
