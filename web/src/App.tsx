import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { loadSession, saveSession, setExpiryHandler, type Session } from './api';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { BookingsPage } from './pages/BookingsPage';
import { EventsPage } from './pages/EventsPage';

export function App() {
  const [session, setSession] = useState(loadSession);

  const update = (next: Session | null) => {
    saveSession(next);
    setSession(next);
  };
  useEffect(() => setExpiryHandler(() => update(null)), []);

  const isAdmin = session?.user.role === 'admin';
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-indigo-50 text-indigo-800' : 'text-stone-600 hover:bg-stone-100'}`;

  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <span className="text-xl font-black tracking-tight text-indigo-800">StageDoor</span>
          {session && (
            <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
              <NavLink to="/" end className={link}>Events</NavLink>
              <NavLink to="/bookings" className={link}>My Bookings</NavLink>
              {isAdmin && <NavLink to="/admin" className={link}>Admin</NavLink>}
              <span className="px-2 text-sm text-stone-500">{session.user.name}</span>
              <button className="btn-secondary" onClick={() => update(null)}>Log out</button>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Routes>
          {session ? (
            <>
              <Route path="/" element={<EventsPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              {isAdmin && <Route path="/admin" element={<AdminPage />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          ) : (
            <>
              <Route path="/login" element={<AuthPage key="login" mode="login" onSignedIn={update} />} />
              <Route path="/register" element={<AuthPage key="register" mode="register" onSignedIn={update} />} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </>
          )}
        </Routes>
      </main>
    </>
  );
}
