"use client";
import React, { useState, useEffect, useMemo } from 'react';
import { authClient } from '@/lib/auth-client';
import { offlineSyncService } from '@/lib/offlineSyncService';
import { getCountryPricing, ALL_COUNTRY_NAMES, detectCountryFromClient, autoDetectCountryAsync } from '@/lib/countryCurrencyPricing';
import HelpNavbarAndModal from '@/components/help/HelpComplaintModal';

interface AuthUIProps {
  onLoginSuccess: () => void;
}

// Critical Auth & Registration styling is statically bundled in src/app/auth.css to prevent FOUC
export default function AuthUI({ onLoginSuccess }: AuthUIProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [selectedPlan, setSelectedPlan] = useState('TRIAL');

  // Signup Fields
  const [signupData, setSignupData] = useState({
    name: '',
    organizationName: '',
    mobile: '',
    address: '',
    country: 'India',
    profession: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  // Dynamic Country Pricing Tier
  const currentPricing = useMemo(() => {
    return getCountryPricing(signupData.country);
  }, [signupData.country]);

  // Automatic Location-based Country Detection
  useEffect(() => {
    // 1. Instant client-side zero-latency country resolution
    const clientDetected = detectCountryFromClient();
    if (clientDetected) {
      setSignupData(prev => ({
        ...prev,
        country: prev.country && prev.country !== 'India' ? prev.country : clientDetected,
      }));
    }

    // 2. High-precision Cloud IP Geolocation with desktop localhost awareness & fallbacks
    autoDetectCountryAsync()
      .then(c => {
        if (c) {
          setSignupData(prev => ({
            ...prev,
            country: c,
          }));
        }
      })
      .catch(() => { });
  }, []);

  // Login Fields
  const [loginData, setLoginData] = useState({
    email: '',
    password: ''
  });
  const [loginMethod, setLoginMethod] = useState<'password' | 'license'>('password');
  const [isDesktopApp, setIsDesktopApp] = useState(false);
  const [licenseInput, setLicenseInput] = useState({
    email: '',
    licenseKey: ''
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isDesk = Boolean(
        (window as any).desktopBridge?.isDesktopApp ||
        (navigator.userAgent && /electron/i.test(navigator.userAgent)) ||
        window.location.search.includes('desktop=1')
      );
      setIsDesktopApp(isDesk);
      if (!isDesk) {
        setLoginMethod('password');
      }
    }
  }, []);

  const tryOfflineSession = () => {
    const offlineToken = offlineSyncService.getOfflineToken();
    if (offlineToken) {
      const decoded = offlineSyncService.decodeToken(offlineToken);
      if (decoded.payload && decoded.payload.licenseKey) {
        const user = authClient.getUser() || {
          id: decoded.payload.userId || 1,
          name: decoded.payload.email ? decoded.payload.email.split('@')[0] : 'Licensed User',
          email: decoded.payload.email,
          plan: decoded.payload.plan || 'PRO',
          subscriptionExpiry: decoded.payload.validUntil,
          licenseKey: decoded.payload.licenseKey,
        };
        authClient.setSession(authClient.getToken() || 'offline_license_session', user, offlineToken);
        onLoginSuccess();
        return true;
      }
    }
    return false;
  };

  useEffect(() => {
    // Only in desktop app or offline with active license, open directly!
    const isDesk = typeof window !== 'undefined' && Boolean(
      (window as any).desktopBridge?.isDesktopApp ||
      (navigator.userAgent && /electron/i.test(navigator.userAgent)) ||
      window.location.search.includes('desktop=1')
    );
    if ((!navigator.onLine || isDesk) && tryOfflineSession()) {
      // offline session restored
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const machineId = await offlineSyncService.getMachineId();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...loginData, machineId })
      });
      const data = await res.json();
      if (res.ok) {
        authClient.setSession(data.token, data.user, data.offlineToken);
        onLoginSuccess();
      } else {
        setError(data.error || 'Invalid credentials. Please try again.');
      }
    } catch (err) {
      if ((!navigator.onLine || offlineSyncService.isDesktopEnvironment()) && tryOfflineSession()) {
        return;
      }
      setError('Connection error. Please check your internet connection or server.');
    } finally {
      setLoading(false);
    }
  };

  const handleLicenseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const machineId = await offlineSyncService.getMachineId();
      const res = await fetch('/api/auth/license-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...licenseInput, machineId })
      });
      const data = await res.json();
      if (res.ok) {
        authClient.setSession(data.token, data.user, data.offlineToken);
        onLoginSuccess();
      } else {
        setError(data.error || 'Invalid License Key or Email.');
      }
    } catch (err) {
      if ((!navigator.onLine || offlineSyncService.isDesktopEnvironment()) && tryOfflineSession()) {
        return;
      }
      setError('Connection error. Please check your internet connection or server.');
    } finally {
      setLoading(false);
    }
  };

  const loadRazorpay = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSignupStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (signupData.password !== signupData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setStep(2);
    setError('');
  };

  const handleSignupStep2 = async () => {
    setLoading(true);
    setError('');
    try {
      // 1. FREE TRIAL: Direct registration without payment gateway
      if (selectedPlan === 'TRIAL') {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...signupData, plan: 'TRIAL' })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');

        if (typeof window !== 'undefined') {
          localStorage.setItem('ledgerx_user_country', signupData.country);
        }
        alert('Registration successful! Your 7-Day Free Trial starts now.');
        setStep(1);
        setIsLogin(true);
        setLoading(false);
        return;
      }

      // 2. PAID PLANS (Monthly / Yearly / Lifetime):
      // ZERO database record created before payment! Account is created ONLY after verified payment!
      const resRazorpay = await loadRazorpay();
      if (!resRazorpay) throw new Error('Razorpay SDK failed to load. Are you online?');

      const orderRes = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: selectedPlan,
          country: signupData.country,
          currency: currentPricing.currencyCode,
          email: signupData.email,
          name: signupData.name,
        })
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || 'Failed to create order');

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency || currentPricing.currencyCode,
        name: 'LedgerX ERP',
        description: `${selectedPlan} Subscription (${signupData.country})`,
        order_id: orderData.id,
        modal: {
          ondismiss: function () {
            setLoading(false);
            setError('Payment was cancelled. You have not been charged and no account was registered.');
          }
        },
        handler: async function (response: any) {
          try {
            setLoading(true);
            const verifyRes = await fetch('/api/payment/verify-and-register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                signupData,
                plan: selectedPlan,
                country: signupData.country,
                currency: orderData.currency || currentPricing.currencyCode,
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              if (typeof window !== 'undefined') {
                localStorage.setItem('ledgerx_user_country', signupData.country);
              }
              alert('Payment Successful! Registration Complete. Please sign in to continue.');
              setStep(1);
              setIsLogin(true);
            } else {
              setError(verifyData.error || 'Payment verification failed');
            }
          } catch (err) {
            setError('Payment verification failed');
          } finally {
            setLoading(false);
          }
        },
        prefill: {
          name: signupData.name,
          email: signupData.email,
          contact: signupData.mobile
        },
        theme: { color: '#1c5282' }
      };

      const paymentObject = new (window as any).Razorpay(options);
      paymentObject.open();

    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const form = (e.target as HTMLElement).closest('form');
      if (form) {
        const inputs = Array.from(form.querySelectorAll('input, select, textarea')) as HTMLElement[];
        const idx = inputs.indexOf(e.target as HTMLElement);
        if (idx >= 0 && idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        } else if (idx === inputs.length - 1) {
          form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
      }
    }
  };

  return (
    <div className="auth-wrapper">
      <HelpNavbarAndModal />
      {/* Background with video playing inside the monitor screen */}
      <div className="auth-bg-layer">
        <div className="auth-bg-canvas">
          <img src="/auth-bg.png" alt="" className="auth-bg-img" />
          <div className="auth-monitor-video-frame">
            <a
              href="https://www.youtube.com/watch?v=hjsto8zoWR8"
              target="_blank"
              rel="noopener noreferrer"
              className="auth-monitor-link"
              title="LedgerX ERP Tutorial - Click to watch on YouTube"
            >
              <iframe
                src="https://www.youtube-nocookie.com/embed/hjsto8zoWR8?autoplay=1&mute=1&loop=1&playlist=hjsto8zoWR8&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1"
                title="LedgerX ERP Tutorial"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                className="auth-monitor-video"
              />
              <div className="auth-monitor-badge">
                <svg viewBox="0 0 24 24" width="10" height="10" fill="#ff0000">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
                <span>YouTube ↗</span>
              </div>
            </a>
          </div>

          {/* Right: Smart & Premium Download / Activation Guide Card */}
          <div className="auth-guide-card">
            <div className="auth-guide-header">
              <div className="auth-guide-header-title">
                <div className="auth-guide-icon">⚡</div>
                <h3 className="auth-guide-h3">DOWNLOAD / ACTIVATION</h3>
              </div>
              <span className="auth-guide-badge">Desktop App</span>
            </div>
            <div className="auth-guide-body">
              <div className="auth-guide-buttons">
                <a href="/api/download/desktop-setup?os=windows&format=zip" download="LedgerX-Setup-Windows.zip" className="auth-guide-btn win" title="Download LedgerX for Windows (.zip — Fast, No Browser Block)">
                  <span>🪟</span> Windows (.zip)
                </a>
                <a href="/api/download/desktop-setup?os=mac" download="LedgerX-Setup.dmg" className="auth-guide-btn mac" title="Download LedgerX for macOS (.dmg)">
                  <span>🍎</span> macOS (.dmg)
                </a>
              </div>

              <div className="auth-step-item">
                <div className="auth-step-num">1</div>
                <div className="auth-step-content">
                  <strong>Download Installer</strong>: Choose <code>Windows (.zip)</code> (extract &amp; run <code>LedgerX-Setup.exe</code>) or <code>macOS (.dmg)</code>. (<a href="/api/download/desktop-setup?os=windows" download="LedgerX-Setup.exe" style={{ color: '#0369a1', textDecoration: 'underline' }}>Direct .exe</a>)
                </div>
              </div>

              <div className="auth-step-item">
                <div className="auth-step-num">2</div>
                <div className="auth-step-content">
                  <strong>Install &amp; Launch</strong>: On Windows click <em>&quot;More info &rarr; Run anyway&quot;</em> (Direct .exe in Edge: <em>&hellip; &rarr; Keep &rarr; Keep anyway</em>); on macOS drag to Applications &rarr; if prompted, click <strong>Done</strong> &rarr; <strong>System Settings &rarr; Privacy &amp; Security &rarr; Open Anyway</strong>.
                </div>
              </div>

              <div className="auth-step-item">
                <div className="auth-step-num">3</div>
                <div className="auth-step-content">
                  <strong>Obtain License Key</strong>: Register your organization on this web portal to generate your official License Key.
                </div>
              </div>

              <div className="auth-step-item">
                <div className="auth-step-num">4</div>
                <div className="auth-step-content">
                  <strong>Activate Device</strong>: Open the Desktop App, switch to <strong>"License Key Activation"</strong>, and enter your Email &amp; Key.
                </div>
              </div>

              <div className="auth-step-item">
                <div className="auth-step-num">5</div>
                <div className="auth-step-content">
                  <strong>Offline ERP &amp; Auto-Sync</strong>: Work at ultra-fast speeds 100% offline. Data automatically syncs with Cloud when online.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`auth-container ${isLogin ? 'login-mode' : 'signup-mode'}`}>

        {/* Sidebar */}
        <div className="auth-sidebar">
          <div>
            <div className="logo-section">
              <div className="logo-box">L</div>
              <h1>LedgerX</h1>
            </div>
            <p className="sidebar-desc">
              Advanced Enterprise Accounting Solution with keyboard-first intelligence.
            </p>
            <div className="sidebar-features">
              <div className="feature-item">✓ Multi-Company Isolation</div>
              <div className="feature-item">✓ Cloud Session Persistence</div>
              <div className="feature-item">✓ LedgerX-Compatible Shortcuts</div>
            </div>
          </div>
          <div className="sidebar-footer">© 2026 LedgerX ERP Systems | ¥asin</div>
        </div>

        {/* Form Section */}
        <div className="auth-form-section">
          <div className="form-header">
            <h2>{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
            <p>{isLogin ? 'Please enter your credentials to access your dashboard' : 'Fill in the details to register your organization'}</p>
          </div>

          {error && (
            <div className="error-alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {isLogin ? (
            <div>
              {/* Method Switcher Tabs - ONLY in Desktop App */}
              {isDesktopApp && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 18, background: '#f1f5f9', padding: 4, borderRadius: 8 }}>
                  <button
                    type="button"
                    onClick={() => { setLoginMethod('password'); setError(''); }}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: 'none',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      background: loginMethod === 'password' ? '#ffffff' : 'transparent',
                      color: loginMethod === 'password' ? '#0f172a' : '#64748b',
                      boxShadow: loginMethod === 'password' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      transition: 'all 0.2s',
                    }}
                  >
                    🔒 Password Login
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginMethod('license'); setError(''); }}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: 'none',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      background: loginMethod === 'license' ? '#ffffff' : 'transparent',
                      color: loginMethod === 'license' ? '#0284c7' : '#64748b',
                      boxShadow: loginMethod === 'license' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      transition: 'all 0.2s',
                    }}
                  >
                    🔑 License Key Activation
                  </button>
                </div>
              )}

              {/* Connected Server Indicator - ONLY in Desktop App */}
              {isDesktopApp && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 16, fontSize: 11, color: '#64748b' }}>
                  <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }}></span>
                  <span>Connected Server: <strong style={{ color: '#0f172a' }}>{typeof window !== 'undefined' ? window.location.origin : 'Cloud'}</strong></span>
                </div>
              )}

              {(!isDesktopApp || loginMethod === 'password') ? (
                <form onSubmit={handleLogin} className="premium-form">
                  <div className="input-field">
                    <label>USER ID / EMAIL <span className="req">*</span></label>
                    <div className="input-wrapper">
                      <input
                        type="email"
                        required
                        autoFocus
                        placeholder="name@company.com"
                        onKeyDown={handleKeyDown}
                        value={loginData.email}
                        onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="input-field">
                    <label>PASSWORD <span className="req">*</span></label>
                    <div className="input-wrapper">
                      <input
                        type="password"
                        required
                        placeholder="••••••••"
                        onKeyDown={handleKeyDown}
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="submit" disabled={loading} className="btn-primary">
                    {loading ? <span className="auth-loader"></span> : 'SIGN IN'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLicenseLogin} className="premium-form">
                  <div className="input-field">
                    <label>REGISTERED EMAIL <span className="req">*</span></label>
                    <div className="input-wrapper">
                      <input
                        type="email"
                        required
                        autoFocus
                        placeholder="name@company.com"
                        onKeyDown={handleKeyDown}
                        value={licenseInput.email}
                        onChange={(e) => setLicenseInput({ ...licenseInput, email: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="input-field">
                    <label>ACTIVATION LICENSE KEY <span className="req">*</span></label>
                    <div className="input-wrapper">
                      <input
                        type="text"
                        required
                        placeholder="e.g. LX-0001-A9F2-2026"
                        style={{ fontFamily: 'monospace', textTransform: 'uppercase', letterSpacing: 1 }}
                        onKeyDown={handleKeyDown}
                        value={licenseInput.licenseKey}
                        onChange={(e) => setLicenseInput({ ...licenseInput, licenseKey: e.target.value.toUpperCase() })}
                      />
                    </div>
                    <span style={{ fontSize: 11, color: '#64748b', marginTop: 4, display: 'block' }}>
                      Enter your software license key to activate this device offline.
                    </span>
                  </div>
                  <button type="submit" disabled={loading} className="btn-primary" style={{ background: '#0284c7' }}>
                    {loading ? <span className="auth-loader"></span> : 'ACTIVATE & SIGN IN'}
                  </button>
                </form>
              )}
              {isDesktopApp && offlineSyncService.getOfflineToken() && (
                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    onClick={tryOfflineSession}
                    className="btn-primary"
                    style={{ background: 'linear-gradient(135deg, #059669, #10b981)', width: '100%' }}
                  >
                    ⚡ Open Directly (Active License Mode)
                  </button>
                </div>
              )}
              <div className="form-footer">
                Don&apos;t have an account?{' '}
                <button type="button" onClick={() => { setIsLogin(false); setError(''); }}>
                  Register Organization
                </button>
              </div>
            </div>

          ) : step === 1 ? (
            /* SIGNUP FORM STEP 1 */
            <form onSubmit={handleSignupStep1} className="premium-form signup-grid">
              <div className="input-field">
                <label>FULL NAME <span className="req">*</span></label>
                <input type="text" required autoFocus onKeyDown={handleKeyDown}
                  value={signupData.name}
                  onChange={(e) => setSignupData({ ...signupData, name: e.target.value })} />
              </div>
              <div className="input-field">
                <label>ORGANIZATION <span className="req">*</span></label>
                <input type="text" required onKeyDown={handleKeyDown}
                  value={signupData.organizationName}
                  onChange={(e) => setSignupData({ ...signupData, organizationName: e.target.value })} />
              </div>
              <div className="input-field">
                <label>COUNTRY <span className="req">*</span></label>
                <select
                  required
                  value={signupData.country}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSignupData({ ...signupData, country: val });
                    try {
                      localStorage.setItem('ledgerx_detected_country', val);
                    } catch (_) { }
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 6,
                    border: '1.5px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#0f172a',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {ALL_COUNTRY_NAMES.map(cName => (
                    <option key={cName} value={cName}>
                      {cName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-field">
                <label>MOBILE NO <span className="req">*</span></label>
                <input type="text" required onKeyDown={handleKeyDown}
                  value={signupData.mobile}
                  onChange={(e) => setSignupData({ ...signupData, mobile: e.target.value })} />
              </div>
              <div className="input-field full-width">
                <label>PROFESSION <span className="req">*</span></label>
                <input type="text" required onKeyDown={handleKeyDown}
                  value={signupData.profession}
                  onChange={(e) => setSignupData({ ...signupData, profession: e.target.value })} />
              </div>
              <div className="input-field full-width">
                <label>OFFICE ADDRESS <span className="req">*</span></label>
                <input type="text" required onKeyDown={handleKeyDown}
                  value={signupData.address}
                  onChange={(e) => setSignupData({ ...signupData, address: e.target.value })} />
              </div>
              <div className="input-field full-width">
                <label>EMAIL ID (USER ID) <span className="req">*</span></label>
                <input type="email" required onKeyDown={handleKeyDown}
                  value={signupData.email}
                  onChange={(e) => setSignupData({ ...signupData, email: e.target.value })} />
              </div>
              <div className="input-field">
                <label>PASSWORD <span className="req">*</span></label>
                <input type="password" required onKeyDown={handleKeyDown}
                  value={signupData.password}
                  onChange={(e) => setSignupData({ ...signupData, password: e.target.value })} />
              </div>
              <div className="input-field">
                <label>CONFIRM PASSWORD <span className="req">*</span></label>
                <input type="password" required onKeyDown={handleKeyDown}
                  value={signupData.confirmPassword}
                  onChange={(e) => setSignupData({ ...signupData, confirmPassword: e.target.value })} />
              </div>
              <div className="full-width">
                <button type="submit" className="btn-primary">CONTINUE TO PLANS</button>
                <div className="form-footer">
                  Already registered?{' '}
                  <button type="button" onClick={() => { setIsLogin(true); setError(''); }}>
                    Back to Login
                  </button>
                </div>
              </div>
            </form>

          ) : (
            /* PLAN SELECTION STEP 2 */
            <div className="plan-selection">
              <div style={{
                marginBottom: 16,
                padding: '8px 14px',
                background: 'rgba(2, 132, 199, 0.1)',
                border: '1px solid rgba(2, 132, 199, 0.25)',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12,
                color: '#0369a1',
                fontWeight: 700,
                flexWrap: 'wrap',
                gap: 6,
              }}>
                <span>🌏 Localized for <strong>{currentPricing.country}</strong> ({currentPricing.currencyName} - {currentPricing.currencyCode})</span>
                <span style={{ fontSize: 11, background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 4, fontWeight: 'bold' }}>
                  Currency: {currentPricing.currencySymbol}
                </span>
              </div>
              <div className="plan-cards">
                <div className={`plan-card ${selectedPlan === 'TRIAL' ? 'active' : ''}`} onClick={() => setSelectedPlan('TRIAL')}>
                  <h3>7-Day Free Trial</h3>
                  <div className="price">{currentPricing.trial.display}</div>
                  <p>Full access for 7 days to test the platform.</p>
                </div>
                <div className={`plan-card ${selectedPlan === 'MONTHLY' ? 'active' : ''}`} onClick={() => setSelectedPlan('MONTHLY')}>
                  <h3>Monthly</h3>
                  <div className="price">{currentPricing.monthly.display}<span>/mo</span></div>
                  <p>Flexible monthly billing in {currentPricing.currencyCode}.</p>
                </div>
                <div className={`plan-card ${selectedPlan === 'YEARLY' ? 'active' : ''}`} onClick={() => setSelectedPlan('YEARLY')}>
                  <div className="badge">Best Value</div>
                  <h3>Yearly</h3>
                  <div className="price">{currentPricing.yearly.display}<span>/yr</span></div>
                  <p>Save massive amounts with annual billing.</p>
                </div>
                <div className={`plan-card lifetime ${selectedPlan === 'LIFETIME' ? 'active' : ''}`} onClick={() => setSelectedPlan('LIFETIME')}>
                  <div className="badge badge-lifetime">Lifetime</div>
                  <h3>Lifetime</h3>
                  <div className="price">{currentPricing.lifetime.display}<span> one-time</span></div>
                  <p>Pay once, use forever. No renewals.</p>
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: 30 }}>
                <button type="button" className="btn-secondary" onClick={() => setStep(1)} disabled={loading}>
                  Back
                </button>
                <button type="button" className="btn-primary" style={{ flex: 1, marginTop: 0 }}
                  onClick={handleSignupStep2} disabled={loading}>
                  {loading ? <span className="auth-loader"></span> : (selectedPlan === 'TRIAL' ? 'START FREE TRIAL' : 'PAY & REGISTER')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
