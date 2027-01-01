import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/layout/Navbar';
import PatientPortal from './features/booking/PatientPortal';
import BookingModal from './features/booking/BookingModal';
import AIChatDrawer from './features/chat/AIChatDrawer';
import AuthModal, { ForcedPasswordChangeModal } from './features/auth/AuthModal';
import AdminDashboard from './features/admin/AdminDashboard';

function AppShell() {
  const { isAdmin, mustChangePassword } = useAuth();
  const [activePage, setActivePage] = useState('home'); // 'home' | 'appointments' | 'admin'
  const [authModalMode, setAuthModalMode] = useState(null); // null | 'login' | 'register'
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activePage={activePage}
        setActivePage={setActivePage}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onOpenChat={() => setChatOpen(true)}
      />

      <main className="flex-1">
        {activePage === 'admin' && isAdmin ? (
          <AdminDashboard onDataChanged={() => setRefreshKey((k) => k + 1)} />
        ) : (
          <PatientPortal
            activePage={activePage}
            onSelectDoctor={(doc) => setSelectedDoctor(doc)}
            onOpenChat={() => setChatOpen(true)}
            refreshKey={refreshKey}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4">
          © {new Date().getFullYear()} AuraCare Smart Hospital System · Built with React + Three.js,
          Node.js/Express, Prisma SQL, Python FastAPI (GPT-4o-mini) &amp; WhatsApp Alerts.
        </div>
      </footer>

      {/* Booking Modal */}
      {selectedDoctor && (
        <BookingModal
          doctor={selectedDoctor}
          onClose={() => setSelectedDoctor(null)}
          onRequireAuth={() => setAuthModalMode('login')}
          onBooked={() => setRefreshKey((k) => k + 1)}
        />
      )}

      {/* Auth Modal */}
      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={(loggedInUser) => {
            if (loggedInUser.role === 'ADMIN') {
              setActivePage('admin');
            }
          }}
        />
      )}

      {/* Mandatory First-Login Admin Password Rotation Gate */}
      {mustChangePassword && <ForcedPasswordChangeModal />}

      {/* Floating AI Care Concierge Drawer */}
      <AIChatDrawer
        open={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        onSelectDoctor={(doc) => setSelectedDoctor(doc)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
