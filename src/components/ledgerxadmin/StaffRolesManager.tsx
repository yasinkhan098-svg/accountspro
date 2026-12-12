"use client";
import React, { useState } from 'react';
import { UserPlus, Trash2, Save, Shield } from 'lucide-react';
import { AdminPermissions, StaffUserRecord } from './types';

interface StaffRolesManagerProps {
  staff: StaffUserRecord[];
  token: string;
  onRefresh: () => void;
}

const PERMISSION_OPTIONS: Array<{ key: keyof AdminPermissions; label: string; desc: string }> = [
  { key: 'view_customers', label: 'View Global Customers', desc: 'See country-wise registered users & details' },
  { key: 'edit_customers', label: 'Edit Customer Details', desc: 'Edit name, mobile, address, country & password reset' },
  { key: 'manage_plans_keys', label: 'Manage Plans & License Keys', desc: 'Extend validity, upgrade plans, regenerate keys, reset device lock' },
  { key: 'manage_complaints', label: 'Manage Help Complaints', desc: 'View customer complaints, 1-3 screenshots & update ticket status' },
  { key: 'delete_or_suspend', label: 'Suspend / Restore Accounts', desc: 'Temporarily suspend or reactivate customer access' },
  { key: 'manage_staff', label: 'Manage Admin Staff', desc: 'Create/edit staff logins and assign permissions' },
];

const EMPTY_PERMS: AdminPermissions = {
  view_customers: true,
  edit_customers: false,
  manage_plans_keys: false,
  manage_complaints: true,
  manage_staff: false,
  delete_or_suspend: false,
};

export default function StaffRolesManager({ staff, token, onRefresh }: StaffRolesManagerProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleLabel, setRoleLabel] = useState('Support Executive');
  const [permissions, setPermissions] = useState<AdminPermissions>(EMPTY_PERMS);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [editingStaff, setEditingStaff] = useState<StaffUserRecord | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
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
      setPermissions(EMPTY_PERMS);
      onRefresh();
    } catch (e: any) {
      setErr(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingStaff) return;
    setBusy(true);
    setMsg('');
    setErr('');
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

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
      {/* Left: Create Staff & Assign Task Permissions */}
      <div className="lxadmin-panel" style={{ padding: 22 }}>
        <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
          <UserPlus size={18} color="#1c5282" /> Add Admin Staff &amp; Assign Tasks
        </h3>
        <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#64748b' }}>
          Jis staff user ko aap jo permissions denge, login ke baad wo sirf wahi kaam kar payega.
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
              Assign Allowed Tasks (Permissions)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {PERMISSION_OPTIONS.map((opt) => (
                <label
                  key={opt.key}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    background: permissions[opt.key] ? '#f0f7ff' : '#f8fafc',
                    border: `1px solid ${permissions[opt.key] ? '#93c5fd' : '#e2e8f0'}`,
                    padding: '8px 10px',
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
            No sub-admin staff added yet. Create a staff account on the left and assign only the tasks you want them to handle.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {staff.map((s) => (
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
                    <div style={{ display: 'flex', gap: 8 }}>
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
