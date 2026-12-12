"use client";
import React, { useState } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff } from 'lucide-react';
import { AdminUserSession } from './types';

interface AdminLoginViewProps {
  onLoginSuccess: (token: string, user: AdminUserSession) => void;
}

export default function AdminLoginView({ onLoginSuccess }: AdminLoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/ledgerxadmin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      onLoginSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lxadmin-login-wrap">
      <div className="lxadmin-login-card">
        <div className="lxadmin-brand">
          <div className="lxadmin-logo">L</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', letterSpacing: '-0.3px' }}>
              LedgerX Admin Center
            </div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
              Global Customer &amp; Operations Portal
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#f0f7ff',
            border: '1px solid #bfdbfe',
            borderRadius: 10,
            padding: '10px 12px',
            fontSize: 12,
            color: '#1e40af',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 18,
          }}
        >
          <ShieldCheck size={17} />
          <span>Authorized Master Admin &amp; Assigned Support Staff Only</span>
        </div>

        {error && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              borderRadius: 8,
              padding: '10px 12px',
              fontSize: 13,
              fontWeight: 600,
              marginBottom: 16,
            }}
          >
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="lxadmin-form-group">
            <label>Admin / Staff Email or Username</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Enter admin email or staff username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="lxadmin-form-group">
            <label>Password</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', paddingRight: 38 }}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="lxadmin-btn lxadmin-btn-primary"
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '12px 16px',
              fontSize: 14,
              marginTop: 6,
            }}
          >
            <Lock size={15} />
            <span>{loading ? 'Verifying Access...' : 'Sign In to Admin Portal'}</span>
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: 'center', fontSize: 11.5, color: '#94a3b8' }}>
          © 2026 LedgerX ERP Systems | ¥asin • Role-Based Access Control
        </div>
      </div>
    </div>
  );
}
