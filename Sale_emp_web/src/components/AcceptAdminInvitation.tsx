import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { API_BASE_URL } from '../config/api';

export const AcceptAdminInvitation: React.FC = () => {
  const [invitationToken] = useState(() => new URLSearchParams(window.location.search).get('token') || '');
  const [isPasswordReset] = useState(() => new URLSearchParams(window.location.search).get('mode') === 'reset');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (window.location.search.includes('token=')) {
      window.history.replaceState({}, '', `${window.location.pathname}${isPasswordReset ? '?mode=reset' : ''}`);
    }
  }, [isPasswordReset]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirmation) return setMessage('Passwords do not match.');
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`${API_BASE_URL}/auth/admin-invitation/accept`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: invitationToken, password, mode: isPasswordReset ? 'reset' : 'invite' }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not accept this invitation.');
      setAccepted(true);
      setMessage(result.message);
    } catch (error: any) {
      setMessage(error.message || 'Could not accept this invitation.');
    } finally {
      setBusy(false);
    }
  };

  return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: 'linear-gradient(135deg,#EEF2FF,#F8FAFC 55%,#ECFEFF)' }}>
    <section style={{ width: 'min(100%,460px)', padding: 30, border: '1px solid #DCE4F3', borderRadius: 20, background: '#FFF', boxShadow: '0 24px 70px #1E1B4B18' }}>
      <div style={{ color: '#4F46E5', fontSize: 11, fontWeight: 900, letterSpacing: '.12em' }}>{isPasswordReset ? 'ADMIN PASSWORD RESET' : 'BUSINESS ADMIN INVITATION'}</div>
      <h1 style={{ margin: '8px 0', color: '#1E1B4B', fontSize: 27 }}>{isPasswordReset ? 'Choose a new password' : 'Set your password'}</h1>
      <p style={{ margin: '0 0 20px', color: '#64748B', lineHeight: 1.6 }}>{isPasswordReset ? 'Create a new secure password for your company Admin account.' : 'Create a secure password to activate your company Admin account.'}</p>
      {accepted ? <div role="status" style={{ padding: 14, borderRadius: 12, color: '#065F46', background: '#ECFDF5', lineHeight: 1.5 }}>{message}<br />Return to your company sign-in page to log in.</div> : <form onSubmit={submit} style={{ display: 'grid', gap: 13 }}>
        <label style={{ display: 'grid', gap: 6, color: '#334155', fontSize: 13, fontWeight: 750 }}>New password
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input required minLength={10} type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '100%', padding: '12px 42px 12px 12px', border: '1px solid #CBD5E1', borderRadius: 10, boxSizing: 'border-box' }} />
            <button type="button" onClick={() => setShowPwd((v) => !v)} aria-label={showPwd ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 10, border: 0, background: 'transparent', color: '#64748B', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>{showPwd ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </label>
        <label style={{ display: 'grid', gap: 6, color: '#334155', fontSize: 13, fontWeight: 750 }}>Confirm password
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input required minLength={10} type={showConfirm ? 'text' : 'password'} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} style={{ width: '100%', padding: '12px 42px 12px 12px', border: '1px solid #CBD5E1', borderRadius: 10, boxSizing: 'border-box' }} />
            <button type="button" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'} style={{ position: 'absolute', right: 10, border: 0, background: 'transparent', color: '#64748B', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>{showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </label>
        <small style={{ color: '#64748B' }}>Use 10+ characters with uppercase, lowercase, a number, and a symbol. This single-use link expires after {isPasswordReset ? '1 hour' : '48 hours'}.</small>
        {message && <div role="alert" style={{ color: '#BE123C', fontSize: 13 }}>{message}</div>}
        <button type="submit" disabled={busy || !invitationToken} style={{ padding: 13, border: 0, borderRadius: 10, color: '#FFF', background: '#4338CA', fontWeight: 850, cursor: busy ? 'wait' : 'pointer' }}>{busy ? 'Saving…' : (isPasswordReset ? 'Update password' : 'Accept invitation')}</button>
      </form>}
    </section>
  </main>;
};
