"use client";
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Globe,
  Users,
  Headphones,
  ShieldCheck,
  Search,
  RefreshCw,
  LogOut,
  Copy,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AdminUserSession,
  CountrySummary,
  CustomerRecord,
  StaffUserRecord,
  SupportComplaintRecord,
  getCountryFlag,
} from './types';
import CustomerManageDrawer from './CustomerManageDrawer';
import ComplaintsInboxTab from './ComplaintsInboxTab';
import StaffRolesManager from './StaffRolesManager';

interface AdminDashboardProps {
  session: AdminUserSession;
  token: string;
  onLogout: () => void;
}

export default function AdminDashboard({ session, token, onLogout }: AdminDashboardProps) {
  const canViewCustomers = session.isSuperAdmin || session.permissions.view_customers;
  const canViewComplaints = session.isSuperAdmin || session.permissions.manage_complaints;
  const canManageStaff = session.isSuperAdmin || session.permissions.manage_staff;

  const initialTab = canViewCustomers
    ? 'customers'
    : canViewComplaints
    ? 'complaints'
    : 'staff';

  const [activeMainTab, setActiveMainTab] = useState<'customers' | 'complaints' | 'staff'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [complaints, setComplaints] = useState<SupportComplaintRecord[]>([]);
  const [staff, setStaff] = useState<StaffUserRecord[]>([]);

  // Country selector: defaults to 'ALL' or auto-selected country
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'ALL' | 'PAID' | 'TRIAL' | 'EXPIRED' | 'PENDING'>('ALL');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const reqs: Promise<void>[] = [];

      if (canViewCustomers) {
        reqs.push(
          fetch('/api/ledgerxadmin/customers', { headers, cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d) {
                setCustomers(d.customers || []);
                setCountries(d.countries || []);
                setSelectedCustomer((prev) =>
                  prev ? (d.customers || []).find((x: CustomerRecord) => x.id === prev.id) || null : null
                );
              }
            })
        );
      }

      if (canViewComplaints) {
        reqs.push(
          fetch('/api/ledgerxadmin/complaints', { headers, cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d) setComplaints(d.complaints || []);
            })
        );
      }

      if (canManageStaff) {
        reqs.push(
          fetch('/api/ledgerxadmin/staff', { headers, cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d) setStaff(d.staff || []);
            })
        );
      }

      await Promise.all(reqs);
    } finally {
      setLoading(false);
    }
  }, [token, canViewCustomers, canViewComplaints, canManageStaff]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // If currently selected country disappears (e.g. edited), fall back safely
  useEffect(() => {
    if (selectedCountry !== 'ALL' && countries.length > 0 && !countries.some((c) => c.country === selectedCountry)) {
      setSelectedCountry('ALL');
    }
  }, [countries, selectedCountry]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (selectedCountry !== 'ALL' && c.country !== selectedCountry) return false;
      if (planFilter === 'PAID') {
        const isPaid = ['MONTHLY', 'YEARLY', 'LIFETIME', 'PRO', 'ENTERPRISE'].includes(c.plan) && c.paymentStatus === 'SUCCESS';
        if (!isPaid) return false;
      } else if (planFilter === 'TRIAL') {
        if (c.plan !== 'TRIAL') return false;
      } else if (planFilter === 'EXPIRED') {
        if (!c.isExpired) return false;
      } else if (planFilter === 'PENDING') {
        if (c.paymentStatus !== 'PENDING') return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.organizationName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        (c.licenseKey || '').toLowerCase().includes(q)
      );
    });
  }, [customers, selectedCountry, planFilter, searchQuery]);

  const activeStats = useMemo(() => {
    const scope = selectedCountry === 'ALL' ? customers : customers.filter((c) => c.country === selectedCountry);
    let paid = 0;
    let trial = 0;
    let expired = 0;
    for (const c of scope) {
      if (['MONTHLY', 'YEARLY', 'LIFETIME', 'PRO', 'ENTERPRISE'].includes(c.plan) && c.paymentStatus === 'SUCCESS') paid++;
      if (c.plan === 'TRIAL' && c.paymentStatus === 'SUCCESS') trial++;
      if (c.isExpired) expired++;
    }
    return { total: scope.length, paid, trial, expired };
  }, [customers, selectedCountry]);

  const openComplaintsCount = useMemo(
    () => complaints.filter((c) => c.status !== 'RESOLVED').length,
    [complaints]
  );

  const handleCopyKey = (id: number, key: string) => {
    navigator.clipboard?.writeText(key);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="lxadmin-root">
      {/* Top Executive Header */}
      <header className="lxadmin-header">
        <div className="lxadmin-header-left">
          <div className="lxadmin-logo" style={{ width: 38, height: 38, fontSize: 19 }}>
            L
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 900, letterSpacing: '-0.2px' }}>
              LedgerX ERP — Global Operations Portal
            </div>
            <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>
              Worldwide Country-Segregated Customer Database &amp; Support Control
            </div>
          </div>
          <span className="lxadmin-header-badge">ADMIN CONSOLE</span>
        </div>

        <div className="lxadmin-header-right">
          <div className="lxadmin-user-chip">
            <ShieldCheck size={15} color="#f1c40f" />
            <span>
              <strong>{session.name}</strong> ({session.roleLabel})
            </span>
          </div>
          <button type="button" className="lxadmin-btn" onClick={loadAllData} disabled={loading}>
            <RefreshCw size={14} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          <button type="button" className="lxadmin-btn lxadmin-btn-danger" onClick={onLogout}>
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Permission-Gated Navigation Tabs */}
      <nav className="lxadmin-nav-tabs">
        {canViewCustomers && (
          <button
            type="button"
            className={`lxadmin-nav-tab ${activeMainTab === 'customers' ? 'active' : ''}`}
            onClick={() => setActiveMainTab('customers')}
          >
            <Globe size={16} />
            <span>Registered Customers by Country ({customers.length})</span>
          </button>
        )}
        {canViewComplaints && (
          <button
            type="button"
            className={`lxadmin-nav-tab ${activeMainTab === 'complaints' ? 'active' : ''}`}
            onClick={() => setActiveMainTab('complaints')}
          >
            <Headphones size={16} />
            <span>
              Help Complaints ({openComplaintsCount} Open / {complaints.length} Total)
            </span>
          </button>
        )}
        {canManageStaff && (
          <button
            type="button"
            className={`lxadmin-nav-tab ${activeMainTab === 'staff' ? 'active' : ''}`}
            onClick={() => setActiveMainTab('staff')}
          >
            <Users size={16} />
            <span>Staff &amp; Role Management ({staff.length})</span>
          </button>
        )}
      </nav>

      <main className="lxadmin-main">
        {activeMainTab === 'customers' && canViewCustomers && (
          <>
            {/* KPI Summary Row */}
            <div className="lxadmin-kpi-grid">
              <div className="lxadmin-kpi-card">
                <div className="lxadmin-kpi-label">
                  {selectedCountry === 'ALL' ? 'Total Global Users' : `${getCountryFlag(selectedCountry)} ${selectedCountry} Users`}
                </div>
                <div className="lxadmin-kpi-val">{activeStats.total}</div>
                <div className="lxadmin-kpi-sub">Active across {countries.length} registered countries</div>
              </div>

              <div className="lxadmin-kpi-card">
                <div className="lxadmin-kpi-label">Paid Subscribers</div>
                <div className="lxadmin-kpi-val" style={{ color: '#047857' }}>
                  {activeStats.paid}
                </div>
                <div className="lxadmin-kpi-sub">Monthly, Yearly &amp; Lifetime Plans</div>
              </div>

              <div className="lxadmin-kpi-card">
                <div className="lxadmin-kpi-label">Free Trial Users</div>
                <div className="lxadmin-kpi-val" style={{ color: '#b45309' }}>
                  {activeStats.trial}
                </div>
                <div className="lxadmin-kpi-sub">Active 7-Day Free Trials</div>
              </div>

              <div className="lxadmin-kpi-card">
                <div className="lxadmin-kpi-label">Expired Subscriptions</div>
                <div className="lxadmin-kpi-val" style={{ color: '#b91c1c' }}>
                  {activeStats.expired}
                </div>
                <div className="lxadmin-kpi-sub">Needs renewal or follow-up</div>
              </div>
            </div>

            {/* Dynamic Country-Wise Tabs (ONLY registered countries appear!) */}
            <div className="lxadmin-country-strip">
              <div style={{ fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                🌍 Registered Countries (Auto-Appears Only When Customers Register From That Country)
              </div>

              {countries.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 10 }}>
                  No customer registrations found yet. Countries will automatically appear here as soon as users register.
                </div>
              ) : (
                <div className="lxadmin-country-pills">
                  <button
                    type="button"
                    className={`lxadmin-country-pill ${selectedCountry === 'ALL' ? 'active' : ''}`}
                    onClick={() => setSelectedCountry('ALL')}
                  >
                    <span>🌐 All Active Countries</span>
                    <span className="lxadmin-pill-count">{customers.length}</span>
                  </button>

                  {countries.map((c) => (
                    <button
                      key={c.country}
                      type="button"
                      className={`lxadmin-country-pill ${selectedCountry === c.country ? 'active' : ''}`}
                      onClick={() => setSelectedCountry(c.country)}
                    >
                      <span>
                        {getCountryFlag(c.country)} {c.country}
                      </span>
                      <span className="lxadmin-pill-count">
                        {c.total} ({c.paid} Paid / {c.trial} Free)
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Customers Table Panel */}
            <div className="lxadmin-panel">
              <div className="lxadmin-toolbar">
                <div className="lxadmin-search">
                  <Search
                    size={15}
                    color="#64748b"
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="text"
                    placeholder="Search name, mobile, email, company, address, or license key..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['ALL', 'PAID', 'TRIAL', 'EXPIRED', 'PENDING'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`lxadmin-btn ${planFilter === f ? 'lxadmin-btn-primary' : ''}`}
                      onClick={() => setPlanFilter(f)}
                    >
                      {f === 'ALL'
                        ? 'All Plans'
                        : f === 'PAID'
                        ? 'Paid Only'
                        : f === 'TRIAL'
                        ? 'Free Trial'
                        : f === 'EXPIRED'
                        ? 'Expired'
                        : 'Pending'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lxadmin-table-wrap">
                <table className="lxadmin-table">
                  <thead>
                    <tr>
                      <th>Customer &amp; Organization</th>
                      <th>Contact (Mobile &amp; Email)</th>
                      <th>Country &amp; Address</th>
                      <th>Plan &amp; Validity</th>
                      <th>Registration / License Key</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                          No matching customers found in this view.
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map((c) => {
                        const planCls =
                          c.plan === 'LIFETIME'
                            ? 'lxadmin-badge-lifetime'
                            : c.plan === 'YEARLY'
                            ? 'lxadmin-badge-yearly'
                            : c.plan === 'MONTHLY'
                            ? 'lxadmin-badge-monthly'
                            : 'lxadmin-badge-trial';

                        return (
                          <tr key={c.id}>
                            <td>
                              <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 13.5 }}>{c.name}</div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: '#1c5282', marginTop: 2 }}>
                                {c.organizationName}
                              </div>
                              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                                {c.profession || 'Business'} • {c.devices.filter((d) => d.isActive).length} active device(s)
                              </div>
                            </td>

                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>📞 {c.mobile || '—'}</div>
                              <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{c.email}</div>
                            </td>

                            <td style={{ maxWidth: 250 }}>
                              <div style={{ fontWeight: 700 }}>
                                {getCountryFlag(c.country)} {c.country} ({c.currency})
                              </div>
                              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{c.address || '—'}</div>
                            </td>

                            <td>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                <span className={`lxadmin-badge ${planCls}`}>{c.plan}</span>
                                <span
                                  className={`lxadmin-badge ${
                                    c.paymentStatus === 'SUCCESS'
                                      ? c.isExpired
                                        ? 'lxadmin-badge-danger'
                                        : 'lxadmin-badge-ok'
                                      : 'lxadmin-badge-pending'
                                  }`}
                                >
                                  {c.isExpired ? 'EXPIRED' : c.paymentStatus}
                                </span>
                              </div>
                              <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>
                                {c.subscriptionExpiry
                                  ? `Valid till ${new Date(c.subscriptionExpiry).toLocaleDateString()} (${
                                      c.daysLeft !== null && c.daysLeft >= 0 ? `${c.daysLeft}d left` : 'Expired'
                                    })`
                                  : 'No expiry set'}
                              </div>
                            </td>

                            <td>
                              {c.licenseKey ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <code
                                    style={{
                                      background: '#f1f5f9',
                                      padding: '3px 8px',
                                      borderRadius: 6,
                                      fontSize: 12,
                                      fontWeight: 700,
                                    }}
                                  >
                                    {c.licenseKey}
                                  </code>
                                  <button
                                    type="button"
                                    className="lxadmin-btn"
                                    style={{ padding: '4px 7px' }}
                                    onClick={() => handleCopyKey(c.id, c.licenseKey!)}
                                    title="Copy License Key"
                                  >
                                    {copiedId === c.id ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                                  </button>
                                </div>
                              ) : (
                                <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>
                              )}
                            </td>

                            <td>
                              <button
                                type="button"
                                className="lxadmin-btn lxadmin-btn-primary"
                                onClick={() => setSelectedCustomer(c)}
                              >
                                <SlidersHorizontal size={13} /> Manage
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeMainTab === 'complaints' && canViewComplaints && (
          <ComplaintsInboxTab complaints={complaints} token={token} onRefresh={loadAllData} />
        )}

        {activeMainTab === 'staff' && canManageStaff && (
          <StaffRolesManager staff={staff} token={token} onRefresh={loadAllData} />
        )}
      </main>

      {selectedCustomer && (
        <CustomerManageDrawer
          customer={selectedCustomer}
          session={session}
          token={token}
          onClose={() => setSelectedCustomer(null)}
          onUpdated={loadAllData}
        />
      )}
    </div>
  );
}
