import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, type Session } from '../api';
import { Alert } from '../components/Feedback';

export function AuthPage({ mode, onSignedIn }: { mode: 'login' | 'register'; onSignedIn: (session: Session) => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const registering = mode === 'register';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = registering ? form : { email: form.email, password: form.password };
      onSignedIn(await api<Session>(`/auth/${mode}`, 'POST', body));
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  };

  const field = (key: keyof typeof form, label: string, type: string, autoComplete: string) => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input id={key} className="input" type={type} autoComplete={autoComplete} required
        minLength={registering && key === 'password' ? 8 : undefined}
        value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <div className="card mx-auto mt-8 max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">{registering ? 'Create your account' : 'Log in'}</h1>
      <Alert notice={error ? { kind: 'error', text: error } : null} />
      <form onSubmit={submit} className="space-y-3">
        {registering && field('name', 'Name', 'text', 'name')}
        {field('email', 'Email', 'email', 'email')}
        {field('password', 'Password', 'password', registering ? 'new-password' : 'current-password')}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Please wait…' : registering ? 'Register' : 'Log in'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-600">
        {registering ? 'Already registered? ' : 'New here? '}
        <Link className="font-semibold text-indigo-700 underline" to={registering ? '/login' : '/register'}>
          {registering ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
