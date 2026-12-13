"use client";
import React, { useState } from 'react';
import { UserPlus, Trash2, Save, Shield, Globe, Layers } from 'lucide-react';
import { AdminPermissions, AllowedPlanScopes, StaffUserRecord, getCountryFlag } from './types';

interface StaffRolesManagerProps {
  staff: StaffUserRecord[];
  registeredCountries: Array<{ country: string; count: number }>;
  token: string;
  onRefresh: () => void;
}

type BooleanPermKey =
  | 'view_customers'
  | 'view_license_keys'
  | 'allow_customer_actions'
  | 'edit_customers'
  | 'manage_plans_keys'
  | 'manage_complaints'
  | 'delete_or_suspend'
  | 'manage_staff';

const PERMISSION_OPTIONS: Array<{ key: BooleanPermKey; label: string; desc: string }> = [
  { key: 'view_customers', label: 'View Global Customers', desc: 'See registered customer database & export Excel' },
  { key: 'view_license_keys', label: 'View Registration / License Key', desc: 'Allow viewing Registration / License Key column & details' },
  { key: 'allow_customer_actions', label: 'Allow Customer Actions (Manage)', desc: 'Show Action column & open Manage Customer drawer' },
  { key: 'edit_customers', label: 'Edit Customer Details', desc: 'Edit name, mobile, address, country & password reset' },
  { key: 'manage_plans_keys', label: 'Manage Plans & Device Locks', desc: 'Extend validity, upgrade plans, regenerate keys, reset device lock' },
  { key: 'manage_complaints', label: 'Manage Help Complaints', desc: 'View customer complaints, 1-3 screenshots & update ticket status' },
  { key: 'delete_or_suspend', label: 'Suspend / Restore Accounts', desc: 'Temporarily suspend or reactivate customer access' },
  { key: 'manage_staff', label: 'Manage Admin Staff', desc: 'Create/edit staff logins and assign permissions' },
];

const PLAN_SCOPE_OPTIONS: Array<{ key: keyof Omit<AllowedPlanScopes, 'all_plans'>; label: string }> = [
  { key: 'paid_only', label: 'Paid Only (Monthly / Yearly / Lifetime)' },
  { key: 'free_trial', label: 'Free Trial Plan' },
  { key: 'expired_plan', label: 'Expired Plan' },
  { key: 'pending_plan', label: 'Pending Plan' },
];

const DEFAULT_NEW_PERMS: AdminPermissions = {
  view_customers: true,
  view_license_keys: false,
  allow_customer_actions: false,
  edit_customers: false,
  manage_plans_keys: false,
  manage_complaints: true,
  manage_staff: false,
  delete_or_suspend: false,
  countryAccessMode: 'ALL',
  allowedCountries: [],
  allowedPlans: {
    all_plans: true,
    paid_only: true,
    free_trial: true,
    expired_plan: true,
    pending_plan: true,
  },
};

function validateScope(perms: AdminPermissions): string | null {
  if (perms.view_customers) {
    if (perms.countryAccessMode === 'SELECTED' && perms.allowedCountries.length === 0) {
      return 'Please select at least 1 active country, or choose "All Active Countries".';
    }
    const ap = perms.allowedPlans;
    if (!ap.all_plans && !ap.paid_only && !ap.free_trial && !ap.expired_plan && !ap.pending_plan) {
      return 'Please select at least 1 Plan permission (Paid, Free Trial, Expired, Pending) or enable "All Plans".';
    }
  }
  return null;
}

export default function StaffRolesManager({
  staff,
  registeredCountries,
  token,
  onRefresh,
}: StaffRolesManagerProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleLabel, setRoleLabel] = useState('Support Executive');
  const [permissions, setPermissions] = useState<AdminPermissions>(DEFAULT_NEW_PERMS);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [editingStaff, setEditingStaff] = useState<StaffUserRecord | null>(null);

  const toggleCountryInPerm = (
    current: AdminPermissions,
    countryName: string,
    setter: (next: AdminPermissions) => void
  ) => {
    const exists = current.allowedCountries.includes(countryName);
    const nextList = exists
      ? current.allowedCountries.filter((c) => c !== countryName)
      : [...current.allowedCountries, countryName];
    setter({ ...current, allowedCountries: nextList });
  };

  const toggleAllPlans = (
    current: AdminPermissions,
    checked: boolean,
    setter: (next: AdminPermissions) => void
  ) => {
    setter({
      ...current,
      allowedPlans: {
        all_plans: checked,
        paid_only: checked,
        free_trial: checked,
        expired_plan: checked,
        pending_plan: checked,
      },
    });
  };

  const toggleSinglePlan = (
    current: AdminPermissions,
    key: keyof Omit<AllowedPlanScopes, 'all_plans'>,
    checked: boolean,
    setter: (next: AdminPermissions) => void
  ) => {
    const updated = { ...current.allowedPlans, [key]: checked };
    updated.all_plans =
      updated.paid_only && updated.free_trial && updated.expired_plan && updated.pending_plan;
    setter({ ...current, allowedPlans: updated });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');

    const scopeErr = validateScope(permissions);
    if (scopeErr) {
      setErr(scopeErr);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/ledgerxadmin/staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, email, password, roleLabel, permissions }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create staff');
      setMsg(data.message || 'Staff created');
      setName('');
      setEmail('');
      setPassword('');
      setRoleLabel('Support Executive');
      setPermissions(DEFAULT_NEW_PERMS);
      onRefresh();
    } catch (e: any) {
      setErr(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingStaff) return;
    setMsg('');
    setErr('');

    const scopeErr = validateScope(editingStaff.permissions);
    if (scopeErr) {
      setErr(scopeErr);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/ledgerxadmin/staff', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: editingStaff.id,
          name: editingStaff.name,
          roleLabel: editingStaff.roleLabel,
          permissions: editingStaff.permissions,
          isActive: editingStaff.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update');
      setMsg('Staff permissions updated successfully');
      setEditingStaff(null);
      onRefresh();
    } catch (e: any) {
      setErr(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Remove this admin portal staff account?')) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/ledgerxadmin/staff?id=${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const renderScopeControls = (
    perms: AdminPermissions,
    setter: (next: AdminPermissions) => void
  ) => (
    <>
      {/* Country Access Scope (Dynamically populated ONLY from active DB registrations) */}
      <div
        style={{
          marginTop: 12,
          padding: 12,
          borderRadius: 10,
          border: '1px solid #cbd5e1',
          background: '#f8fafc',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: '#1e293b',
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 8,
          }}
        >
          <Globe size={14} color="#1c5282" /> Country Access Scope
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 700,
              padding: '5px 10px',
              borderRadius: 7,
              cursor: 'pointer',
              background: perms.countryAccessMode === 'ALL' ? '#1c5282' : '#ffffff',
              color: perms.countryAccessMode === 'ALL' ? '#ffffff' : '#334155',
              border: '1px solid #cbd5e1',
            }}
          >
            <input
              type="radio"
              checked={perms.countryAccessMode === 'ALL'}
              onChange={() => setter({ ...perms, countryAccessMode: 'ALL' })}
              style={{ display: 'none' }}
            />
            🌐 All Active Countries
          </label>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 700,
              padding: '5px 10px',
              borderRadius: 7,
              cursor: 'pointer',
              background: perms.countryAccessMode === 'SELECTED' ? '#1c5282' : '#ffffff',
              color: perms.countryAccessMode === 'SELECTED' ? '#ffffff' : '#334155',
              border: '1px solid #cbd5e1',
            }}
          >
            <input
              type="radio"
              checked={perms.countryAccessMode === 'SELECTED'}
              onChange={() => setter({ ...perms, countryAccessMode: 'SELECTED' })}
              style={{ display: 'none' }}
            />
            📍 Specific Countries Only
          </label>
        </div>

        {perms.countryAccessMode === 'SELECTED' && (
          <div style={{ marginTop: 8 }}>
            {registeredCountries.length === 0 ? (
              <div style={{ fontSize: 12, color: '#64748b' }}>
                No registered countries found in database yet. Countries will appear automatically once users register.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {registeredCountries.map((rc) => {
                  const checked = perms.allowedCountries.includes(rc.country);
                  return (
                    <label
                      key={rc.country}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 10px',
                        borderRadius: 7,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: checked ? '#dbeafe' : '#ffffff',
                        border: `1px solid ${checked ? '#3b82f6' : '#cbd5e1'}`,
                        color: '#0f172a',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCountryInPerm(perms, rc.country, setter)}
                      />
                      <span>
                        {getCountryFlag(rc.country)} {rc.country} ({rc.count})
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Plan Access Scope */}
      <div
        style={{
          marginTop: 12,
          padding: 12,
          borderRadius: 10,
          border: '1px solid #cbd5e1',
          background: '#f8fafc',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: '#1e293b',
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 8,
          }}
        >
          <Layers size={14} color="#1c5282" /> Plan Visibility Permissions
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 10px',
            borderRadius: 7,
            marginBottom: 8,
            cursor: 'pointer',
            background: perms.allowedPlans.all_plans ? '#dcfce7' : '#ffffff',
            border: `1px solid ${perms.allowedPlans.all_plans ? '#22c55e' : '#cbd5e1'}`,
            fontSize: 12.5,
            fontWeight: 800,
          }}
        >
          <input
            type="checkbox"
            checked={perms.allowedPlans.all_plans}
            onChange={(e) => toggleAllPlans(perms, e.target.checked, setter)}
          />
          <span>All Plans (Paid + Free Trial + Expired + Pending)</span>
        </label>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {PLAN_SCOPE_OPTIONS.map((opt) => {
            const isChecked = perms.allowedPlans[opt.key];
            return (
              <label
                key={opt.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 9px',
                  borderRadius: 7,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: isChecked ? '#eff6ff' : '#ffffff',
                  border: `1px solid ${isChecked ? '#93c5fd' : '#e2e8f0'}`,
                }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => toggleSinglePlan(perms, opt.key, e.target.checked, setter)}
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </div>
    </>
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 20 }}>
      {/* Left: Create Staff & Assign Task Permissions */}
      <div className="lxadmin-panel" style={{ padding: 22 }}>
        <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
          <UserPlus size={18} color="#1c5282" /> Add Admin Staff &amp; Assign Tasks
        </h3>
        <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#64748b' }}>
          Jis staff user ko aap jo permissions, countries aur plans allow karenge, wo login ke baad sirf wahi dekh aur kar payega.
        </p>

        {msg && (
          <div style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', padding: '9px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
            ✅ {msg}
          </div>
        )}
        {err && (
          <div style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', padding: '9px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
            ⚠️ {err}
          </div>
        )}

        <form onSubmit={handleCreate}>
          <div className="lxadmin-form-group">
            <label>Staff Full Name</label>
            <input type="text" required placeholder="e.g. Rahul Support" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="lxadmin-form-group">
            <label>Login Email / Username</label>
            <input type="text" required placeholder="e.g. rahul@ledgerxerp.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="lxadmin-form-group">
              <label>Password</label>
              <input type="text" required placeholder="Min 4 chars" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="lxadmin-form-group">
              <label>Role Title</label>
              <input type="text" required value={roleLabel} onChange={(e) => setRoleLabel(e.target.value)} />
            </div>
          </div>

          <div style={{ margin: '6px 0 14px' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: 8 }}>
              Feature, License Key &amp; Action Permissions
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {PERMISSION_OPTIONS.map((opt) => (
                <label
                  key={opt.key}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    background: permissions[opt.key] ? '#f0f7ff' : '#f8fafc',
                    border: `1px solid ${permissions[opt.key] ? '#93c5fd' : '#e2e8f0'}`,
                    padding: '7px 10px',
                    borderRadius: 8,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={permissions[opt.key]}
                    onChange={(e) => setPermissions({ ...permissions, [opt.key]: e.target.checked })}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>{opt.label}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {renderScopeControls(permissions, setPermissions)}
          </div>

          <button type="submit" disabled={busy} className="lxadmin-btn lxadmin-btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}>
            <UserPlus size={15} /> Create Staff Login
          </button>
        </form>
      </div>

      {/* Right: Existing Staff List & Live Permission Editor */}
      <div className="lxadmin-panel" style={{ padding: 22 }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Shield size={18} color="#1c5282" /> Active Portal Staff ({staff.length})
        </h3>

        {staff.length === 0 ? (
          <div style={{ color: '#64748b', fontSize: 13, padding: '24px 0' }}>
            No sub-admin staff added yet. Create a staff account on the left and assign exact countries, plans, and permissions.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {staff.map((s) => {
              const ap = s.permissions.allowedPlans;
              const planSummary = ap?.all_plans
                ? 'All Plans'
                : PLAN_SCOPE_OPTIONS.filter((p) => ap?.[p.key])
                    .map((p) => p.label.split(' ')[0])
                    .join(', ') || 'None';
              const countrySummary =
                s.permissions.countryAccessMode === 'ALL'
                  ? 'All Active Countries'
                  : s.permissions.allowedCountries.length > 0
                  ? s.permissions.allowedCountries.join(', ')
                  : 'None';

              return (
                <div key={s.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, background: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>
                        {s.name}{' '}
                        <span className={`lxadmin-badge ${s.isActive ? 'lxadmin-badge-ok' : 'lxadmin-badge-danger'}`}>
                          {s.isActive ? 'ACTIVE' : 'DISABLED'}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                        {s.email} • <strong>{s.roleLabel}</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="lxadmin-btn" onClick={() => setEditingStaff(s)}>
                        Edit Tasks
                      </button>
                      <button type="button" className="lxadmin-btn lxadmin-btn-danger" onClick={() => handleDelete(s.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    <span className="lxadmin-badge lxadmin-badge-yearly">🌍 {countrySummary}</span>
                    <span className="lxadmin-badge lxadmin-badge-trial">📦 {planSummary}</span>
                    {PERMISSION_OPTIONS.filter((p) => s.permissions[p.key]).map((p) => (
                      <span key={p.key} className="lxadmin-badge lxadmin-badge-monthly">
                        ✓ {p.label}
                      </span>
                    ))}
                  </div>

                  {editingStaff?.id === s.id && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #cbd5e1' }}>
                      <div style={{ display: 'flex', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          value={editingStaff.roleLabel}
                          onChange={(e) => setEditingStaff({ ...editingStaff, roleLabel: e.target.value })}
                          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                        />
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                          <input
                            type="checkbox"
                            checked={editingStaff.isActive}
                            onChange={(e) => setEditingStaff({ ...editingStaff, isActive: e.target.checked })}
                          />
                          Account Active
                        </label>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
                        {PERMISSION_OPTIONS.map((opt) => (
                          <label key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                            <input
                              type="checkbox"
                              checked={editingStaff.permissions[opt.key]}
                              onChange={(e) =>
                                setEditingStaff({
                                  ...editingStaff,
                                  permissions: { ...editingStaff.permissions, [opt.key]: e.target.checked },
                                })
                              }
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>

                      {renderScopeControls(editingStaff.permissions, (nextPerms) =>
                        setEditingStaff({ ...editingStaff, permissions: nextPerms })
                      )}

                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <button type="button" disabled={busy} className="lxadmin-btn lxadmin-btn-primary" onClick={handleSaveEdit}>
                          <Save size={13} /> Save
                        </button>
                        <button type="button" className="lxadmin-btn" onClick={() => setEditingStaff(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
