"use client";
import React, { useState, useRef, useEffect } from 'react';
import { LifeBuoy, Upload, Send, X, CheckCircle2 } from 'lucide-react';
import { detectCountryFromClient, autoDetectCountryAsync } from '@/lib/countryCurrencyPricing';
import './help.css';

interface DialCountryOption {
  country: string;
  dial: string;
  flag: string;
}

const COUNTRY_DIAL_OPTIONS: DialCountryOption[] = [
  { country: 'India', dial: '+91', flag: '🇮🇳' },
  { country: 'USA', dial: '+1', flag: '🇺🇸' },
  { country: 'United Kingdom', dial: '+44', flag: '🇬🇧' },
  { country: 'United Arab Emirates', dial: '+971', flag: '🇦🇪' },
  { country: 'Saudi Arabia', dial: '+966', flag: '🇸🇦' },
  { country: 'Kuwait', dial: '+965', flag: '🇰🇼' },
  { country: 'Qatar', dial: '+974', flag: '🇶🇦' },
  { country: 'Bahrain', dial: '+973', flag: '🇧🇭' },
  { country: 'Oman', dial: '+968', flag: '🇴🇲' },
  { country: 'Germany', dial: '+49', flag: '🇩🇪' },
  { country: 'France', dial: '+33', flag: '🇫🇷' },
  { country: 'Italy', dial: '+39', flag: '🇮🇹' },
  { country: 'Spain', dial: '+34', flag: '🇪🇸' },
  { country: 'Netherlands', dial: '+31', flag: '🇳🇱' },
  { country: 'Switzerland', dial: '+41', flag: '🇨🇭' },
  { country: 'Sweden', dial: '+46', flag: '🇸🇪' },
  { country: 'Norway', dial: '+47', flag: '🇳🇴' },
  { country: 'Denmark', dial: '+45', flag: '🇩🇰' },
  { country: 'Austria', dial: '+43', flag: '🇦🇹' },
  { country: 'Belgium', dial: '+32', flag: '🇧🇪' },
  { country: 'Ireland', dial: '+353', flag: '🇮🇪' },
  { country: 'Portugal', dial: '+351', flag: '🇵🇹' },
  { country: 'Poland', dial: '+48', flag: '🇵🇱' },
  { country: 'Canada', dial: '+1', flag: '🇨🇦' },
  { country: 'Australia', dial: '+61', flag: '🇦🇺' },
  { country: 'New Zealand', dial: '+64', flag: '🇳🇿' },
  { country: 'Singapore', dial: '+65', flag: '🇸🇬' },
  { country: 'Malaysia', dial: '+60', flag: '🇲🇾' },
  { country: 'Indonesia', dial: '+62', flag: '🇮🇩' },
  { country: 'Thailand', dial: '+66', flag: '🇹🇭' },
  { country: 'Philippines', dial: '+63', flag: '🇵🇭' },
  { country: 'Vietnam', dial: '+84', flag: '🇻🇳' },
  { country: 'Japan', dial: '+81', flag: '🇯🇵' },
  { country: 'South Korea', dial: '+82', flag: '🇰🇷' },
  { country: 'China', dial: '+86', flag: '🇨🇳' },
  { country: 'Hong Kong', dial: '+852', flag: '🇭🇰' },
  { country: 'Taiwan', dial: '+886', flag: '🇹🇼' },
  { country: 'Bangladesh', dial: '+880', flag: '🇧🇩' },
  { country: 'Nepal', dial: '+977', flag: '🇳🇵' },
  { country: 'Sri Lanka', dial: '+94', flag: '🇱🇰' },
  { country: 'Pakistan', dial: '+92', flag: '🇵🇰' },
  { country: 'South Africa', dial: '+27', flag: '🇿🇦' },
  { country: 'Nigeria', dial: '+234', flag: '🇳🇬' },
  { country: 'Kenya', dial: '+254', flag: '🇰🇪' },
  { country: 'Egypt', dial: '+20', flag: '🇪🇬' },
  { country: 'Turkey', dial: '+90', flag: '🇹🇷' },
  { country: 'Brazil', dial: '+55', flag: '🇧🇷' },
  { country: 'Mexico', dial: '+52', flag: '🇲🇽' },
];

function findDialCountry(countryName?: string): DialCountryOption {
  if (!countryName) return COUNTRY_DIAL_OPTIONS[0];
  const lower = countryName.trim().toLowerCase();
  return (
    COUNTRY_DIAL_OPTIONS.find((c) => c.country.toLowerCase() === lower) ||
    COUNTRY_DIAL_OPTIONS[0]
  );
}

interface UploadedShot {
  id: string;
  name: string;
  type: string;
  dataUrl: string;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function HelpNavbarAndModal() {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ticketResult, setTicketResult] = useState<{
    ticketNo: string;
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    name: '',
    mobile: '',
    address: '',
    registeredUsername: '',
    complaint: '',
  });
  const [selectedCountry, setSelectedCountry] = useState<string>('India');
  const [dialCode, setDialCode] = useState<string>('+91');
  const [manualDialOverride, setManualDialOverride] = useState(false);
  const [screenshots, setScreenshots] = useState<UploadedShot[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const clientCountry = detectCountryFromClient();
      if (clientCountry) {
        const match = findDialCountry(clientCountry);
        setSelectedCountry(match.country);
        setDialCode(match.dial);
      }
      autoDetectCountryAsync()
        .then((geoCountry) => {
          if (geoCountry && !manualDialOverride) {
            const match = findDialCountry(geoCountry);
            setSelectedCountry(match.country);
            setDialCode(match.dial);
          }
        })
        .catch(() => {});
    } catch {}
  }, [manualDialOverride]);

  const handleOpen = () => {
    setError('');
    setTicketResult(null);
    setOpen(true);
  };

  const handleClose = () => {
    if (submitting) return;
    setOpen(false);
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const files = Array.from(e.target.files || []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (files.length === 0) return;

    const remaining = 3 - screenshots.length;
    if (remaining <= 0) {
      setError('You can upload a maximum of 3 screenshots.');
      return;
    }

    const picked = files.slice(0, remaining);
    if (files.length > remaining) {
      setError(`Only ${remaining} more screenshot(s) allowed (maximum 3 screenshots total).`);
    }

    const nextShots: UploadedShot[] = [];
    for (const f of picked) {
      if (!f.type.startsWith('image/')) {
        setError('Please select valid image files only (JPG, PNG, WEBP).');
        continue;
      }
      try {
        const compressed = await compressImageToDataUrl(f);
        nextShots.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: f.name,
          type: 'image/jpeg',
          dataUrl: compressed,
        });
      } catch {
        setError(`Could not process image "${f.name}".`);
      }
    }

    if (nextShots.length > 0) {
      setScreenshots((prev) => [...prev, ...nextShots].slice(0, 3));
    }
  };

  const removeShot = (id: string) => {
    setScreenshots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (
      !form.name.trim() ||
      !form.mobile.trim() ||
      !form.address.trim() ||
      !form.registeredUsername.trim() ||
      !form.complaint.trim()
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    if (screenshots.length < 1 || screenshots.length > 3) {
      setError('Please upload at least 1 screenshot (maximum 3 screenshots allowed).');
      return;
    }

    setSubmitting(true);
    try {
      const cloudBase =
        typeof window !== 'undefined' &&
        (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
          ? 'https://www.ledgerxerp.com'
          : '';

      let detectedCountry = 'International';
      try {
        detectedCountry = detectCountryFromClient();
      } catch {}

      const rawMobile = form.mobile.trim();
      const formattedMobile = rawMobile.startsWith('+') ? rawMobile : `${dialCode} ${rawMobile}`;

      const res = await fetch(`${cloudBase}/api/help/complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          mobile: formattedMobile,
          country: selectedCountry || detectedCountry,
          screenshots: screenshots.map((s) => ({
            name: s.name,
            type: s.type,
            dataUrl: s.dataUrl,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register complaint.');
      }

      setTicketResult({
        ticketNo: data.ticketNo,
        message: data.message,
      });
      setForm({
        name: '',
        mobile: '',
        address: '',
        registeredUsername: '',
        complaint: '',
      });
      setScreenshots([]);
    } catch (err: any) {
      setError(err?.message || 'Unable to submit complaint. Please check your internet connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Minimal Top-Right Help Navbar */}
      <nav className="lxhelp-navbar" aria-label="Help Navigation">
        <button
          type="button"
          className="lxhelp-nav-btn"
          onClick={handleOpen}
          title="Register a Complaint or Request Help"
        >
          <span className="lxhelp-nav-dot" />
          <LifeBuoy size={16} />
          <span>Help</span>
        </button>
      </nav>

      {/* Customer Complaint Modal */}
      {open && (
        <div
          className="lxhelp-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="lxhelp-modal" role="dialog" aria-modal="true" aria-label="Customer Help & Complaint Portal">
            <div className="lxhelp-header">
              <div>
                <h2>🎧 LedgerX ERP Global Help Desk</h2>
                <p>
                  Submit your complaint with 1–3 screenshots directly to{' '}
                  <strong style={{ color: '#f1c40f' }}>ledgerxerp@gmail.com</strong>
                </p>
              </div>
              <button type="button" className="lxhelp-close-btn" onClick={handleClose} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="lxhelp-body">
              {error && <div className="lxhelp-error">⚠️ {error}</div>}

              {ticketResult ? (
                <div className="lxhelp-success-box">
                  <CheckCircle2 size={54} color="#16a34a" style={{ margin: '0 auto' }} />
                  <h3 style={{ margin: '12px 0 4px', fontSize: 20, fontWeight: 800, color: '#0f172a' }}>
                    Complaint Registered Successfully!
                  </h3>
                  <div className="lxhelp-ticket-pill">Ticket No: {ticketResult.ticketNo}</div>
                  <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.6, margin: '0 0 20px' }}>
                    {ticketResult.message}
                  </p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="lxhelp-cancel-btn"
                      onClick={() => setTicketResult(null)}
                    >
                      Submit Another Complaint
                    </button>
                    <button
                      type="button"
                      className="lxhelp-submit-btn"
                      style={{ flex: 'none', minWidth: 130 }}
                      onClick={() => setOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="lxhelp-grid">
                    <div className="lxhelp-field">
                      <label>
                        Customer Name <span className="lxhelp-req">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Enter your full name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </div>

                    <div className="lxhelp-field">
                      <label>
                        Mobile Number <span className="lxhelp-req">*</span>
                      </label>
                      <div className="lxhelp-phone-wrap">
                        <select
                          aria-label="Country Code"
                          className="lxhelp-dial-select"
                          value={selectedCountry}
                          onChange={(e) => {
                            const match = findDialCountry(e.target.value);
                            setSelectedCountry(match.country);
                            setDialCode(match.dial);
                            setManualDialOverride(true);
                          }}
                        >
                          {COUNTRY_DIAL_OPTIONS.map((opt) => (
                            <option key={opt.country} value={opt.country}>
                              {opt.flag} {opt.dial} ({opt.country})
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          required
                          placeholder="Enter mobile number"
                          value={form.mobile}
                          onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="lxhelp-field full">
                      <label>
                        Registered Username / Email <span className="lxhelp-req">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Email or username used during LedgerX registration"
                        value={form.registeredUsername}
                        onChange={(e) => setForm({ ...form, registeredUsername: e.target.value })}
                      />
                      <span style={{ fontSize: 11, color: '#64748b' }}>
                        Only registered LedgerX ERP users (Free Trial, Paid, or Expired plans) can submit a complaint.
                      </span>
                    </div>

                    <div className="lxhelp-field full">
                      <label>
                        Full Address <span className="lxhelp-req">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Shop / Business address, City, State, Country"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                      />
                    </div>

                    <div className="lxhelp-field full">
                      <label>
                        Your Complaint / Issue Details <span className="lxhelp-req">*</span>
                      </label>
                      <textarea
                        rows={4}
                        required
                        placeholder="Describe your issue clearly so our team can help you quickly..."
                        value={form.complaint}
                        onChange={(e) => setForm({ ...form, complaint: e.target.value })}
                      />
                    </div>

                    <div className="lxhelp-field full">
                      <label>
                        Upload Screenshots (1 to 3 Images) <span className="lxhelp-req">*</span>
                      </label>
                      <div className="lxhelp-upload-box">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/*"
                          multiple
                          style={{ display: 'none' }}
                          onChange={handleFilesSelected}
                        />
                        <button
                          type="button"
                          className="lxhelp-browse-btn"
                          disabled={screenshots.length >= 3}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload size={15} />
                          <span>
                            {screenshots.length >= 3
                              ? 'Maximum 3 Screenshots Selected'
                              : `Browse Screenshots (${screenshots.length}/3)`}
                          </span>
                        </button>
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 6 }}>
                          Upload 1 to 3 screenshots (JPG, PNG, WEBP). Selected screenshots will be sent directly to{' '}
                          <strong>ledgerxerp@gmail.com</strong>.
                        </div>

                        {screenshots.length > 0 && (
                          <div className="lxhelp-shots-grid">
                            {screenshots.map((shot, idx) => (
                              <div key={shot.id} className="lxhelp-shot-card">
                                <img src={shot.dataUrl} alt={`Screenshot ${idx + 1}`} />
                                <button
                                  type="button"
                                  className="lxhelp-shot-remove"
                                  title="Remove screenshot"
                                  onClick={() => removeShot(shot.id)}
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="lxhelp-footer">
                    <button type="button" className="lxhelp-cancel-btn" onClick={handleClose} disabled={submitting}>
                      Cancel
                    </button>
                    <button type="submit" className="lxhelp-submit-btn" disabled={submitting}>
                      {submitting ? (
                        'Sending to ledgerxerp@gmail.com...'
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                          <Send size={15} /> Submit Complaint
                        </span>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
