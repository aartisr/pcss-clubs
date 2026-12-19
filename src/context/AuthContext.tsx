import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { authStartPath, safeReturnTo, signInDestination } from '../shared/authReturn';
import { sessionFailureKind, type AuthIssue } from '../shared/authSession';

type Capabilities = { saveClubs: boolean; requestClubSite: boolean; editPages: boolean };
const noCapabilities: Capabilities = { saveClubs: false, requestClubSite: false, editPages: false };
type AuthState = { status: 'loading' | 'ready' | 'error'; configured: boolean; authenticated: boolean; canEdit: boolean; role: 'editor' | 'member' | null; capabilities: Capabilities; user: { name?: string; email?: string } | null };
type AuthContextValue = AuthState & { authIssue: AuthIssue; recentlySignedOut: boolean; signInPending: boolean; signInRetryFailed: boolean; dismissSignInRetryFailure: () => void; signIn: (returnTo?: string) => void; useAnotherAccount: (returnTo?: string) => void; signOut: () => Promise<boolean>; refresh: () => Promise<AuthState | null> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', configured: false, authenticated: false, canEdit: false, role: null, capabilities: noCapabilities, user: null });
  const [recentlySignedOut, setRecentlySignedOut] = useState(false);
  const [signInRetryFailed, setSignInRetryFailed] = useState(false);
  const [signInPending, setSignInPending] = useState(false);
  const [signInPhase, setSignInPhase] = useState<'checking' | 'opening' | 'switching'>('checking');
  const [authIssue, setAuthIssue] = useState<AuthIssue>(null);
  const signInInFlight = useRef(false);
  const navigationTimer = useRef<number | null>(null);
  const navigationWatchdog = useRef<number | null>(null);
  useEffect(() => {
    if (!signInPending) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const stopShortcuts = (event: KeyboardEvent) => event.stopImmediatePropagation();
    window.addEventListener('keydown', stopShortcuts, true);
    window.addEventListener('keyup', stopShortcuts, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', stopShortcuts, true);
      window.removeEventListener('keyup', stopShortcuts, true);
    };
  }, [signInPending]);
  const authRevision = useRef(0);
  const refresh = useCallback(async (): Promise<AuthState | null> => {
    const revision = authRevision.current;
    const fail = (issue: Exclude<AuthIssue, null>) => {
      if (revision === authRevision.current) {
        setAuthIssue(issue);
        setState({ status: 'error', configured: false, authenticated: false, canEdit: false, role: null, capabilities: noCapabilities, user: null });
      }
      return null;
    };
    try {
      const response = await fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8_000) });
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        return fail(sessionFailureKind(response.status, detail));
      }
      const result = await response.json();
      if (!result || typeof result.configured !== 'boolean' || typeof result.authenticated !== 'boolean') return fail('invalid');
      if (revision !== authRevision.current) return null;
      const authenticated = result.authenticated === true;
      if (authenticated) setRecentlySignedOut(false);
      const next: AuthState = { status: 'ready', configured: result.configured === true, authenticated, canEdit: authenticated && result.canEdit === true, role: authenticated && (result.role === 'editor' || result.role === 'member') ? result.role : null, capabilities: authenticated ? { saveClubs: result.capabilities?.saveClubs === true, requestClubSite: result.capabilities?.requestClubSite === true, editPages: result.capabilities?.editPages === true } : noCapabilities, user: authenticated ? result.user ?? null : null };
      setState(next);
      setAuthIssue(null);
      if (next.configured) setSignInRetryFailed(false);
      return next;
    } catch { return fail('network'); }
  }, []);
  useEffect(() => {
    void refresh();
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 60_000);
    return () => { document.removeEventListener('visibilitychange', refreshWhenVisible); window.clearInterval(interval); };
  }, []);
  useEffect(() => () => {
    if (navigationTimer.current !== null) window.clearTimeout(navigationTimer.current);
    if (navigationWatchdog.current !== null) window.clearTimeout(navigationWatchdog.current);
  }, []);
  const navigationFailed = useCallback(() => {
    signInInFlight.current = false;
    setSignInPending(false);
    setSignInRetryFailed(true);
  }, []);
  const navigateWithFeedback = useCallback((destination: string) => {
    navigationTimer.current = window.setTimeout(() => {
      navigationTimer.current = null;
      try {
        window.location.assign(destination);
        navigationWatchdog.current = window.setTimeout(navigationFailed, 15_000);
      } catch { navigationFailed(); }
    }, 90);
  }, [navigationFailed]);
  const signIn = useCallback(async (returnTo = window.location.pathname + window.location.search) => {
    if (signInInFlight.current) return;
    signInInFlight.current = true;
    flushSync(() => { setSignInPending(true); setSignInPhase('checking'); setRecentlySignedOut(false); setSignInRetryFailed(false); });
    try {
      const destination = await signInDestination(state, refresh, returnTo);
      if (!destination) {
        navigationFailed();
        return;
      }
      flushSync(() => setSignInPhase('opening'));
      navigateWithFeedback(destination);
    } catch {
      navigationFailed();
    }
  }, [refresh, state, navigateWithFeedback, navigationFailed]);
  const useAnotherAccount = useCallback((returnTo = '/my') => {
    if (signInInFlight.current) return;
    signInInFlight.current = true;
    flushSync(() => { setSignInPending(true); setSignInPhase('switching'); setRecentlySignedOut(false); setSignInRetryFailed(false); });
    navigateWithFeedback(authStartPath(safeReturnTo(returnTo), true));
  }, [navigateWithFeedback]);
  const signOut = useCallback(async () => {
    authRevision.current += 1;
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', headers: { Origin: window.location.origin }, credentials: 'same-origin' });
      if (!response.ok) throw new Error('Could not sign out');
      const result = await response.json() as { logoutUrl?: string };
      authRevision.current += 1;
      setRecentlySignedOut(true);
      setState({ status: 'ready', configured: true, authenticated: false, canEdit: false, role: null, capabilities: noCapabilities, user: null });
      if (result.logoutUrl) window.location.assign(result.logoutUrl);
      else if (window.location.pathname.startsWith('/editor/')) window.location.assign('/');
      return true;
    } catch {
      authRevision.current += 1;
      await refresh();
      return false;
    }
  }, [refresh]);
  return <AuthContext.Provider value={{ ...state, authIssue, recentlySignedOut, signInPending, signInRetryFailed, dismissSignInRetryFailure: () => setSignInRetryFailed(false), signIn, useAnotherAccount, signOut, refresh }}>
    <div inert={signInPending} aria-busy={signInPending}>{children}</div>
    {signInPending && <div className="fixed inset-0 z-[1000] grid place-items-center bg-[#071120]/80 p-6 backdrop-blur-sm" role="status" aria-live="polite"><div className="w-full max-w-sm rounded-3xl border border-[#D4AF37]/35 bg-[#0B2240] px-7 py-8 text-center shadow-2xl"><div aria-hidden="true" className="mx-auto mb-6 size-14 rounded-full border-4 border-white/15 border-t-[#D4AF37] border-r-sky-300 motion-safe:animate-spin" /><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#F4D878]">Pioneer Clubs</p><h1 className="mt-2 font-display text-xl font-bold text-white">{signInPhase === 'checking' ? 'Checking school sign-in' : signInPhase === 'switching' ? 'Switching school account' : 'Opening school sign-in'}</h1><p className="mt-2 text-sm leading-6 text-slate-200">{signInPhase === 'checking' ? 'Verifying your sign-in setup.' : 'Taking you to the secure school sign-in.'}</p></div></div>}
  </AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value && typeof window !== 'undefined') throw new Error('AuthProvider is missing');
  return value ?? { status: 'ready' as const, configured: false, authenticated: false, canEdit: false, role: null, capabilities: noCapabilities, user: null, authIssue: null, recentlySignedOut: false, signInPending: false, signInRetryFailed: false, dismissSignInRetryFailure: () => {}, signIn: () => {}, useAnotherAccount: () => {}, signOut: async () => false, refresh: async () => null };
}
