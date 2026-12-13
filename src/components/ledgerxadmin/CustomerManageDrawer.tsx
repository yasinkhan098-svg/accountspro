"use client";
import React, { useState } from 'react';
import { X, Copy, Check, KeyRound, Laptop, ShieldAlert, Save, RefreshCw } from 'lucide-react';
import { ALL_COUNTRY_NAMES } from '@/lib/countryCurrencyPricing';
import { AdminUserSession, CustomerRecord, getCountryFlag } from './types';

interface CustomerManageDrawerProps {
  customer: CustomerRecord;
  session: AdminUserSession;
  token: string;
  onClose: () => void;
  onUpdated: () => void;
}

export default function CustomerManageDrawer({
  customer,
  session,
  token,
  onClose,
  onUpdated,
}: CustomerManageDrawerProps) {
  const canViewLicenseKeys = session.isSuperAdmin || session.permissions.view_license_keys;
  const canEdit = session.isSuperAdmin || session.permissions.edit_customers;
  const canManagePlans = session.isSuperAdmin || session.permissions.manage_plans_keys;
  const canSuspend = session.isSuperAdmin || session.permissions.delete_or_suspend;

  const [tab, setTab] = useState<'overview' | 'plan' | 'profile' | 'security'>('overview');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: customer.name,
    organizationName: customer.organizationName,
    mobile: customer.mobile,
    address: customer.address,
    profession: customer.profession,
    country: customer.country || 'India',
  });

  const [planForm, setPlanForm] = useState({
    plan: customer.plan || 'TRIAL',
    paymentStatus: customer.paymentStatus || 'SUCCESS',
    customExpiry: customer.subscriptionExpiry
      ? new Date(customer.subscriptionExpiry).toISOString().slice(0, 10)
      : '',
  });

  const [newPassword, setNewPassword] = useState('');

  const callPatch = async (payload: Record<string, any>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/ledgerxadmin/customers', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userId: customer.id, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Operation failed');
      setNotice(data.message || 'Updated successfully');
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyKey = () => {
    if (!customer.licenseKey) return;
    navigator.clipboard?.writeText(customer.licenseKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  return (
    <div
      className="lxadmin-drawer-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lxadmin-drawer">
        <div className="lxadmin-drawer-head">
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>
              {getCountryFlag(customer.country)} {customer.name}
            </div>
            <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 2 }}>
              {customer.organizationName} • {customer.email}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.15)',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              width: 32,
              height: 32,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '10px 16px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            overflowX: 'auto',
          }}
        >
          <button
            type="button"
            className={`lxadmin-btn ${tab === 'overview' ? 'lxadmin-btn-primary' : ''}`}
            onClick={() => setTab('overview')}
          >
            Overview &amp; Keys
          </button>
          {canManagePlans && (
            <button
              type="button"
              className={`lxadmin-btn ${tab === 'plan' ? 'lxadmin-btn-primary' : ''}`}
              onClick={() => setTab('plan')}
            >
              Plan &amp; Expiry
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              className={`lxadmin-btn ${tab === 'profile' ? 'lxadmin-btn-primary' : ''}`}
              onClick={() => setTab('profile')}
            >
              Edit Profile
            </button>
          )}
          {(canEdit || canManagePlans || canSuspend) && (
            <button
              type="button"
              className={`lxadmin-btn ${tab === 'security' ? 'lxadmin-btn-primary' : ''}`}
              onClick={() => setTab('security')}
            >
              Security
            </button>
          )}
        </div>

        <div className="lxadmin-drawer-body">
          {notice && (
            <div
              style={{
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#065f46',
                padding: '10px 12px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              ✅ {notice}
            </div>
          )}
          {error && (
            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                padding: '10px 12px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              ⚠️ {error}
            </div>
          )}

          {tab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* License Key Card (Strictly gated by view_license_keys permission) */}
              {canViewLicenseKeys && (
                <div
                  style={{
                    background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                    border: '1.5px solid #bfdbfe',
                    borderRadius: 12,
                    padding: 16,
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#1e40af', textTransform: 'uppercase' }}>
                    Registration / Offline License Key
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginTop: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <code
                      style={{
                        fontSize: 16,
                        fontWeight: 900,
                        letterSpacing: 1,
                        color: '#0f172a',
                        background: '#ffffff',
                        padding: '6px 12px',
                        borderRadius: 8,
                        border: '1px solid #cbd5e1',
                      }}
                    >
                      {customer.licenseKey || 'NOT GENERATED'}
                    </code>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {customer.licenseKey && (
                        <button type="button" className="lxadmin-btn" onClick={handleCopyKey}>
                          {copiedKey ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                          <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                      {canManagePlans && (
                        <button
                          type="button"
                          className="lxadmin-btn lxadmin-btn-primary"
                          disabled={busy}
                          onClick={() => callPatch({ action: 'regenerate_license' })}
                        >
                          <KeyRound size={14} />
                          <span>{customer.licenseKey ? 'Regenerate Key' : 'Generate Key'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Customer Details Grid */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 16,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  fontSize: 13,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>MOBILE NO</div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>{customer.mobile || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>COUNTRY &amp; CURRENCY</div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {getCountryFlag(customer.country)} {customer.country} ({customer.currency})
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>ADDRESS</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>{customer.address || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>PROFESSION / BUSINESS</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>{customer.profession || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>REGISTERED ON</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>
                    {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>RAZORPAY ORDER ID</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 12, marginTop: 2 }}>
                    {customer.razorpayOrderId || '—'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>RAZORPAY PAYMENT ID</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 12, marginTop: 2 }}>
                    {customer.razorpayPaymentId || '—'}
                  </div>
                </div>
              </div>

              {/* Companies */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#334155', marginBottom: 8 }}>
                  🏢 Cloud Companies ({customer.companies.length})
                </div>
                {customer.companies.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: '#64748b' }}>
                    Offline Desktop companies (not synced to cloud or none created yet).
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {customer.companies.map((c) => (
                      <span
                        key={c.id}
                        style={{
                          background: '#f1f5f9',
                          padding: '4px 10px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {c.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Bound Devices */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 10,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#334155' }}>
                    💻 Hardware Bound Devices ({customer.devices.length})
                  </div>
                  {canManagePlans && customer.devices.length > 0 && (
                    <button
                      type="button"
                      className="lxadmin-btn"
                      disabled={busy}
                      onClick={() => callPatch({ action: 'reset_devices' })}
                    >
                      <RefreshCw size={13} />
                      <span>Reset All Device Locks</span>
                    </button>
                  )}
                </div>

                {customer.devices.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: '#64748b' }}>No desktop hardware activated yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {customer.devices.map((d) => (
                      <div
                        key={d.id}
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: 8,
                          padding: '8px 12px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Laptop size={14} /> {d.deviceName}
                            <span className={`lxadmin-badge ${d.isActive ? 'lxadmin-badge-ok' : 'lxadmin-badge-danger'}`}>
                              {d.isActive ? 'ACTIVE' : 'RESET'}
                            </span>
                          </div>
                          <div style={{ color: '#64748b', fontFamily: 'monospace', fontSize: 11, marginTop: 2 }}>
                            ID: {d.machineId}
                          </div>
                        </div>
                        {canManagePlans && d.isActive && (
                          <button
                            type="button"
                            className="lxadmin-btn"
                            disabled={busy}
                            onClick={() => callPatch({ action: 'reset_devices', deviceId: d.id })}
                          >
                            Unbind
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'plan' && canManagePlans && (
            <div>
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                  fontSize: 12.5,
                }}
              >
                <strong>Quick Extend Validity:</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  <button
                    type="button"
                    className="lxadmin-btn"
                    disabled={busy}
                    onClick={() => callPatch({ action: 'update_plan', plan: customer.plan, extendDays: 7, paymentStatus: 'SUCCESS' })}
                  >
                    +7 Days
                  </button>
                  <button
                    type="button"
                    className="lxadmin-btn"
                    disabled={busy}
                    onClick={() => callPatch({ action: 'update_plan', plan: 'MONTHLY', extendDays: 30, paymentStatus: 'SUCCESS' })}
                  >
                    +30 Days (Monthly)
                  </button>
                  <button
                    type="button"
                    className="lxadmin-btn"
                    disabled={busy}
                    onClick={() => callPatch({ action: 'update_plan', plan: 'YEARLY', extendDays: 365, paymentStatus: 'SUCCESS' })}
                  >
                    +1 Year (Yearly)
                  </button>
                  <button
                    type="button"
                    className="lxadmin-btn lxadmin-btn-primary"
                    disabled={busy}
                    onClick={() => callPatch({ action: 'update_plan', plan: 'LIFETIME', paymentStatus: 'SUCCESS' })}
                  >
                    💎 Grant Lifetime
                  </button>
                </div>
              </div>

              <div className="lxadmin-form-group">
                <label>Subscription Plan</label>
                <select
                  value={planForm.plan}
                  onChange={(e) => setPlanForm({ ...planForm, plan: e.target.value })}
                >
                  <option value="TRIAL">TRIAL (7-Day Free Trial)</option>
                  <option value="MONTHLY">MONTHLY (Paid)</option>
                  <option value="YEARLY">YEARLY (Paid)</option>
                  <option value="LIFETIME">LIFETIME (Paid One-Time)</option>
                </select>
              </div>

              <div className="lxadmin-form-group">
                <label>Payment Status</label>
                <select
                  value={planForm.paymentStatus}
                  onChange={(e) => setPlanForm({ ...planForm, paymentStatus: e.target.value })}
                >
                  <option value="SUCCESS">SUCCESS (Active / Verified)</option>
                  <option value="PENDING">PENDING (Unpaid)</option>
                  <option value="TRIAL_EXPIRED">TRIAL_EXPIRED</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>

              <div className="lxadmin-form-group">
                <label>Subscription Expiry Date</label>
                <input
                  type="date"
                  value={planForm.customExpiry}
                  onChange={(e) => setPlanForm({ ...planForm, customExpiry: e.target.value })}
                />
              </div>

              <button
                type="button"
                disabled={busy}
                className="lxadmin-btn lxadmin-btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}
                onClick={() =>
                  callPatch({
                    action: 'update_plan',
                    plan: planForm.plan,
                    paymentStatus: planForm.paymentStatus,
                    subscriptionExpiry: planForm.customExpiry || undefined,
                  })
                }
              >
                <Save size={15} /> Save Plan &amp; Expiry Changes
              </button>
            </div>
          )}

          {tab === 'profile' && canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                callPatch({ action: 'update_profile', ...profileForm });
              }}
            >
              <div className="lxadmin-form-group">
                <label>Customer Name</label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                />
              </div>
              <div className="lxadmin-form-group">
                <label>Organization / Shop Name</label>
                <input
                  type="text"
                  required
                  value={profileForm.organizationName}
                  onChange={(e) => setProfileForm({ ...profileForm, organizationName: e.target.value })}
                />
              </div>
              <div className="lxadmin-form-group">
                <label>Mobile Number</label>
                <input
                  type="text"
                  value={profileForm.mobile}
                  onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })}
                />
              </div>
              <div className="lxadmin-form-group">
                <label>Country</label>
                <select
                  value={profileForm.country}
                  onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })}
                >
                  {ALL_COUNTRY_NAMES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lxadmin-form-group">
                <label>Address</label>
                <textarea
                  rows={2}
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                />
              </div>
              <div className="lxadmin-form-group">
                <label>Profession / Business Type</label>
                <input
                  type="text"
                  value={profileForm.profession}
                  onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="lxadmin-btn lxadmin-btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}
              >
                <Save size={15} /> Save Profile Details
              </button>
            </form>
          )}

          {tab === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {(canEdit || canManagePlans) && (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 10 }}>
                    🔑 Reset Customer Login Password
                  </div>
                  <div className="lxadmin-form-group">
                    <label>New Password (min 4 chars)</label>
                    <input
                      type="text"
                      placeholder="Enter new password for customer"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || newPassword.length < 4}
                    className="lxadmin-btn lxadmin-btn-primary"
                    onClick={() => callPatch({ action: 'reset_password', newPassword })}
                  >
                    Update Password
                  </button>
                </div>
              )}

              {canSuspend && (
                <div
                  style={{
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    borderRadius: 12,
                    padding: 16,
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 800,
                      color: '#991b1b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      marginBottom: 8,
                    }}
                  >
                    <ShieldAlert size={16} /> Account Access Control
                  </div>
                  <p style={{ fontSize: 12.5, color: '#7f1d1d', margin: '0 0 12px' }}>
                    Current Payment Status: <strong>{customer.paymentStatus}</strong>. Suspending blocks login
                    immediately; restoring reactivates access.
                  </p>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {customer.paymentStatus !== 'SUSPENDED' ? (
                      <button
                        type="button"
                        disabled={busy}
                        className="lxadmin-btn lxadmin-btn-danger"
                        onClick={() => callPatch({ action: 'toggle_suspend', suspend: true })}
                      >
                        Suspend Customer Account
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        className="lxadmin-btn lxadmin-btn-primary"
                        onClick={() => callPatch({ action: 'toggle_suspend', suspend: false })}
                      >
                        Restore Active Access
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
