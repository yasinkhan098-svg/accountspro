"use client";
import React, { useState, useEffect } from 'react';
import AdminLoginView from '@/components/ledgerxadmin/AdminLoginView';
import AdminDashboard from '@/components/ledgerxadmin/AdminDashboard';
import { AdminUserSession } from '@/components/ledgerxadmin/types';
import '@/components/ledgerxadmin/admin.css';

export default function SecretLedgerXAdminPage() {
  const [checking, setChecking] = useState(true);
  const [token, setToken] = useState<string>('');
  const [session, setSession] = useState<AdminUserSession | null>(null);

  useEffect(() => {
    let mounted = true;
    const savedToken =
      typeof window !== 'undefined' ? sessionStorage.getItem('lx_admin_portal_token') || '' : '';

    fetch('/api/ledgerxadmin/auth', {
      headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {},
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data?.authenticated && data?.user) {
          setSession(data.user);
          setToken(savedToken);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setChecking(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleLoginSuccess = (newToken: string, user: AdminUserSession) => {
    try {
      sessionStorage.setItem('lx_admin_portal_token', newToken);
    } catch {}
    setToken(newToken);
    setSession(user);
  };

  const handleLogout = async () => {
    try {
      sessionStorage.removeItem('lx_admin_portal_token');
      await fetch('/api/ledgerxadmin/auth', { method: 'DELETE' });
    } catch {}
    setToken('');
    setSession(null);
  };

  if (checking) {
    return (
      <div className="lxadmin-root">
        <div className="lxadmin-login-wrap" style={{ color: '#e2e8f0', fontWeight: 700, fontSize: 15 }}>
          Verifying LedgerX Admin Portal Session...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="lxadmin-root">
        <AdminLoginView onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  return <AdminDashboard session={session} token={token} onLogout={handleLogout} />;
}
