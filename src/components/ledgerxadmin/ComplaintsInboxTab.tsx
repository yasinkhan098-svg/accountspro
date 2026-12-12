"use client";
import React, { useState } from 'react';
import { MailCheck, MailWarning, X, Image as ImageIcon, CheckCircle2 } from 'lucide-react';
import { SupportComplaintRecord, getCountryFlag } from './types';

interface ComplaintsInboxTabProps {
  complaints: SupportComplaintRecord[];
  token: string;
  onRefresh: () => void;
}

export default function ComplaintsInboxTab({
  complaints,
  token,
  onRefresh,
}: ComplaintsInboxTabProps) {
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [statusVal, setStatusVal] = useState('OPEN');
  const [notesVal, setNotesVal] = useState('');
  const [saving, setSaving] = useState(false);

  const openEditor = (c: SupportComplaintRecord) => {
    setEditingId(c.id);
    setStatusVal(c.status || 'OPEN');
    setNotesVal(c.adminNotes || '');
  };

  const saveUpdate = async (id: number) => {
    setSaving(true);
    try {
      const res = await fetch('/api/ledgerxadmin/complaints', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, status: statusVal, adminNotes: notesVal }),
      });
      if (res.ok) {
        setEditingId(null);
        onRefresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {complaints.length === 0 ? (
        <div className="lxadmin-panel" style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
          No customer complaints registered yet.
        </div>
      ) : (
        complaints.map((c) => (
          <div key={c.id} className="lxadmin-panel" style={{ padding: 20 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: 12,
                marginBottom: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 900, fontSize: 15, color: '#1c5282' }}>#{c.ticketNo}</span>
                  <span
                    className={`lxadmin-badge ${
                      c.status === 'RESOLVED'
                        ? 'lxadmin-badge-ok'
                        : c.status === 'IN_PROGRESS'
                        ? 'lxadmin-badge-monthly'
                        : 'lxadmin-badge-pending'
                    }`}
                  >
                    {c.status}
                  </span>
                  <span
                    className={`lxadmin-badge ${c.emailSent ? 'lxadmin-badge-ok' : 'lxadmin-badge-trial'}`}
                    title={c.emailError || 'Email forwarded to ledgerxerp@gmail.com'}
                  >
                    {c.emailSent ? <MailCheck size={12} /> : <MailWarning size={12} />}
                    <span>
                      {c.emailSent ? 'Emailed to ledgerxerp@gmail.com' : 'Saved in DB (Email pending config)'}
                    </span>
                  </span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 6 }}>
                  {getCountryFlag(c.country)} {c.customerName} • 📞 {c.mobile} • 👤 {c.registeredUsername}
                </div>
                <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                  📍 {c.address} ({c.country}) • 🕒 {new Date(c.createdAt).toLocaleString()}
                </div>
              </div>

              <button type="button" className="lxadmin-btn" onClick={() => openEditor(c)}>
                <CheckCircle2 size={14} /> Update Status / Notes
              </button>
            </div>

            <div
              style={{
                background: '#f8fafc',
                borderLeft: '4px solid #1c5282',
                borderRadius: 8,
                padding: '12px 14px',
                fontSize: 13.5,
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
                marginBottom: 14,
              }}
            >
              {c.complaintText}
            </div>

            {c.screenshots && c.screenshots.length > 0 && (
              <div>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: '#475569',
                    marginBottom: 8,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ImageIcon size={14} /> Uploaded Screenshots ({c.screenshots.length}) — Click to zoom
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {c.screenshots.map((shot, idx) => (
                    <img
                      key={idx}
                      src={shot.dataUrl}
                      alt={`Ticket ${c.ticketNo} screenshot ${idx + 1}`}
                      onClick={() => setLightboxImg(shot.dataUrl)}
                      style={{
                        width: 140,
                        height: 92,
                        objectFit: 'cover',
                        borderRadius: 8,
                        border: '1.5px solid #cbd5e1',
                        cursor: 'zoom-in',
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {c.adminNotes && editingId !== c.id && (
              <div
                style={{
                  marginTop: 12,
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: 12.5,
                  color: '#065f46',
                }}
              >
                <strong>Admin Note ({c.resolvedBy || 'Staff'}):</strong> {c.adminNotes}
              </div>
            )}

            {editingId === c.id && (
              <div
                style={{
                  marginTop: 14,
                  padding: 14,
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: 10,
                }}
              >
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                  <div className="lxadmin-form-group" style={{ marginBottom: 0, minWidth: 180 }}>
                    <label>Ticket Status</label>
                    <select value={statusVal} onChange={(e) => setStatusVal(e.target.value)}>
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                  </div>
                  <div className="lxadmin-form-group" style={{ marginBottom: 0, flex: 1, minWidth: 240 }}>
                    <label>Resolution / Internal Note</label>
                    <input
                      type="text"
                      placeholder="Add support note or action taken..."
                      value={notesVal}
                      onChange={(e) => setNotesVal(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    disabled={saving}
                    className="lxadmin-btn lxadmin-btn-primary"
                    onClick={() => saveUpdate(c.id)}
                  >
                    {saving ? 'Saving...' : 'Save Update'}
                  </button>
                  <button type="button" className="lxadmin-btn" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ))
      )}

      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(0,0,0,0.86)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxImg(null)}
            style={{
              position: 'fixed',
              top: 20,
              right: 24,
              background: '#fff',
              color: '#0f172a',
              border: 'none',
              borderRadius: '50%',
              width: 38,
              height: 38,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} />
          </button>
          <img
            src={lightboxImg}
            alt="Full Screenshot Preview"
            style={{ maxWidth: '94vw', maxHeight: '90vh', borderRadius: 10, boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}
          />
        </div>
      )}
    </div>
  );
}
