import { useCallback, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { LandingPage } from './components/LandingPage';
import { LoginView } from './components/LoginView';
import { MemberDashboard } from './components/MemberDashboard';
import { ToastContainer, type ToastItem } from './components/Toast';
import { api, setAuthToken } from './services/api';
import type { AuthSession, PublicUser } from './types/gardenind';

type ViewState = 'landing' | 'login-member' | 'login-admin' | 'admin' | 'member';

export default function App() {
  const [view, setView] = useState<ViewState>('landing');
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleLoginSuccess = useCallback(
    (session: AuthSession) => {
      setAuthToken(session.token);
      setCurrentUser(session.user);
      setView(session.user.USER_ROLE === 'ADMIN' ? 'admin' : 'member');
      addToast('success', `Selamat datang, ${session.user.FULL_NAME}.`);
    },
    [addToast],
  );

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setCurrentUser(null);
    setView('landing');
    addToast('success', 'Anda telah keluar dari portal.');
  }, [addToast]);

  return (
    <>
      {view === 'landing' && (
        <LandingPage
          onNavigateMemberLogin={() => setView('login-member')}
          onNavigateAdminLogin={() => setView('login-admin')}
        />
      )}

      {(view === 'login-member' || view === 'login-admin') && (
        <LoginView
          mode={view === 'login-admin' ? 'admin' : 'member'}
          onBack={() => setView('landing')}
          onSwitchMode={(nextMode) => setView(nextMode === 'admin' ? 'login-admin' : 'login-member')}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {view === 'admin' && currentUser && currentUser.USER_ROLE === 'ADMIN' && (
        <AdminDashboard user={currentUser} onLogout={handleLogout} onToast={addToast} />
      )}

      {view === 'member' && currentUser && currentUser.USER_ROLE === 'MEMBER' && (
        <MemberDashboard user={currentUser} onLogout={handleLogout} onToast={addToast} />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
