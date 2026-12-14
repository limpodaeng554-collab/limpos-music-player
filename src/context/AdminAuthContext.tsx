import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider} from '../firebase';
import {checkUserAdminAccess, formatAdminFirestoreError} from '../utils/firebaseCatalog';
import {
  VerifiedGitHubSession,
  verifyGitHubAdminSession,
} from '../utils/githubAdmin';

interface AdminAuthContextValue {
  // Firebase Email / Google Admin Auth
  firebaseUser: User | null;
  firebaseAuthReady: boolean;
  isFirebaseAdmin: boolean;
  isFirebaseAuthenticating: boolean;
  firebaseAuthError: string | null;
  loginWithGoogle: () => Promise<boolean>;
  loginWithEmailPassword: (email: string, password: string) => Promise<boolean>;
  sendVerificationEmail: () => Promise<boolean>;
  logoutFirebaseAdmin: () => Promise<void>;
  clearFirebaseAuthError: () => void;

  // Optional GitHub Repo Sync Auth
  session: VerifiedGitHubSession | null;
  isAuthenticating: boolean;
  authError: string | null;
  loginWithGitHubToken: (token: string, repoSlug: string) => Promise<boolean>;
  logoutAdmin: () => void;
  clearAuthError: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Jendela masuk Google ditutup sebelum selesai.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up login diblokir peramban. Izinkan pop-up untuk situs ini lalu coba lagi.';
  }
  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation'
  ) {
    return 'Metode Email & Kata Sandi belum diaktifkan di Firebase Console (Authentication → Sign-in method). Gunakan tombol "Masuk dengan Google" di atas atau aktifkan penyedia Email/Password terlebih dahulu.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Email atau kata sandi tidak cocok. Pastikan akun sudah dibuat atau masuk menggunakan Google.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format alamat email tidak valid.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login. Tunggu beberapa menit lalu coba lagi.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.';
  }
  return formatAdminFirestoreError(msg);
}

export const AdminAuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  // Firebase Auth state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [isFirebaseAuthenticating, setIsFirebaseAuthenticating] = useState(false);
  const [firebaseAuthError, setFirebaseAuthError] = useState<string | null>(null);

  // GitHub PAT state kept strictly in React memory
  const [session, setSession] = useState<VerifiedGitHubSession | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsFirebaseAdmin(false);
        setFirebaseAuthReady(true);
        return;
      }
      try {
        const hasAdmin = await checkUserAdminAccess(user);
        setIsFirebaseAdmin(hasAdmin);
        if (!hasAdmin) {
          setFirebaseAuthError(
            user.emailVerified
              ? `Akun ${user.email || 'ini'} tidak terdaftar sebagai Administrator. Gunakan email ${BOOTSTRAP_ADMIN_EMAIL}.`
              : `Email ${user.email || ''} belum terverifikasi. Gunakan email terverifikasi (${BOOTSTRAP_ADMIN_EMAIL}).`,
          );
        } else {
          setFirebaseAuthError(null);
        }
      } catch (err) {
        setIsFirebaseAdmin(false);
        setFirebaseAuthError(formatAdminFirestoreError(err));
      } finally {
        setFirebaseAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setIsFirebaseAuthenticating(true);
    setFirebaseAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const hasAdmin = await checkUserAdminAccess(cred.user);
      setIsFirebaseAdmin(hasAdmin);
      if (!hasAdmin) {
        setFirebaseAuthError(
          `Akun ${cred.user.email || 'terpilih'} bukan Administrator. Silakan masuk dengan ${BOOTSTRAP_ADMIN_EMAIL}.`,
        );
        return false;
      }
      return true;
    } catch (err) {
      setFirebaseAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setIsFirebaseAuthenticating(false);
    }
  }, []);

  const loginWithEmailPassword = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setFirebaseAuthError('Alamat email dan kata sandi wajib diisi.');
      return false;
    }
    setIsFirebaseAuthenticating(true);
    setFirebaseAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!cred.user.emailVerified) {
        setIsFirebaseAdmin(false);
        setFirebaseAuthError(
          'Email akun Anda belum terverifikasi. Silakan masuk dengan Google atau verifikasi email Anda terlebih dahulu.',
        );
        return false;
      }
      const hasAdmin = await checkUserAdminAccess(cred.user);
      setIsFirebaseAdmin(hasAdmin);
      if (!hasAdmin) {
        setFirebaseAuthError(
          `Akun ${cred.user.email || cleanEmail} tidak memiliki izin Administrator (${BOOTSTRAP_ADMIN_EMAIL}).`,
        );
        return false;
      }
      return true;
    } catch (err) {
      setFirebaseAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setIsFirebaseAuthenticating(false);
    }
  }, []);

  const logoutFirebaseAdmin = useCallback(async () => {
    setFirebaseAuthError(null);
    await signOut(auth);
  }, []);

  const sendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      setFirebaseAuthError('Silakan masuk terlebih dahulu sebelum mengirim ulang verifikasi email.');
      return false;
    }
    setIsFirebaseAuthenticating(true);
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch (err) {
      setFirebaseAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setIsFirebaseAuthenticating(false);
    }
  }, []);

  const clearFirebaseAuthError = useCallback(() => setFirebaseAuthError(null), []);

  const loginWithGitHubToken = useCallback(async (token: string, repoSlug: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const verified = await verifyGitHubAdminSession(token, repoSlug);
      setSession(verified);
      return true;
    } catch (err) {
      setSession(null);
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk sebagai Administrator.',
      );
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const logoutAdmin = useCallback(() => {
    setSession(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AdminAuthContext.Provider
      value={{
        firebaseUser,
        firebaseAuthReady,
        isFirebaseAdmin,
        isFirebaseAuthenticating,
        firebaseAuthError,
        loginWithGoogle,
        loginWithEmailPassword,
        sendVerificationEmail,
        logoutFirebaseAdmin,
        clearFirebaseAuthError,
        session,
        isAuthenticating,
        authError,
        loginWithGitHubToken,
        logoutAdmin,
        clearAuthError,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth harus digunakan di dalam AdminAuthProvider');
  }
  return ctx;
}
