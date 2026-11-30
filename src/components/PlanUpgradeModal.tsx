"use client";
import React, { useState, useEffect } from 'react';
import { authClient } from '@/lib/auth-client';
import { detectCountryFromClient, autoDetectCountryAsync, getCountryPricing, ALL_COUNTRY_NAMES, CountryPricingTier } from '@/lib/countryCurrencyPricing';

interface Props {
  currentUser: any;
  onUpgradeSuccess: (newUser: any) => void;
  onClose: () => void;
}

const PLAN_RANK: Record<string, number> = { TRIAL: 0, MONTHLY: 1, YEARLY: 2, LIFETIME: 3 };

export default function PlanUpgradeModal({ currentUser, onUpgradeSuccess, onClose }: Props) {
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>(currentUser?.country || 'India');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const currentRank = PLAN_RANK[currentUser?.plan || 'TRIAL'] ?? 0;

  useEffect(() => {
    if (!currentUser?.country) {
      const auto = detectCountryFromClient();
      if (auto) setSelectedCountry(auto);
      autoDetectCountryAsync().then((c) => {
        if (c) setSelectedCountry(c);
      });
    }
  }, [currentUser?.country]);

  const pricingTier: CountryPricingTier = getCountryPricing(selectedCountry);

  useEffect(() => {
    // Default selection: next plan up
    if (currentRank < 1) setSelectedPlan('MONTHLY');
    else if (currentRank < 2) setSelectedPlan('YEARLY');
    else setSelectedPlan('LIFETIME');
  }, [currentRank]);

  const loadRazorpay = () => new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  const handlePay = async () => {
    if (!selectedPlan) return;
    setLoading(true);
    setError('');
    try {
      const resRazorpay = await loadRazorpay();
      if (!resRazorpay) throw new Error('Razorpay SDK load failed. Check internet.');

      const cloudBase = (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'))
        ? 'https://www.ledgerxerp.com'
        : '';

      const { offlineSyncService } = await import('@/lib/offlineSyncService');
      const machineId = await offlineSyncService.getMachineId();

      // 1. Create order
      const orderRes = await fetch(`${cloudBase}/api/payment/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: selectedPlan,
          email: currentUser?.email,
          name: currentUser?.name,
          country: selectedCountry,
        })
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || 'Order creation failed');

      // 2. Open Razorpay
      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'LedgerX ERP',
        description: selectedPlan === 'LIFETIME' ? 'Lifetime Access — One Time' : `Upgrade to ${selectedPlan} Plan`,
        order_id: orderData.id,
        handler: async (response: any) => {
          try {
            // 3. Verify & upgrade
            const token = authClient.getToken();
            const verifyRes = await fetch(`${cloudBase}/api/payment/upgrade-plan`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                plan: selectedPlan,
                email: currentUser?.email,
                licenseKey: currentUser?.licenseKey,
                machineId,
                country: selectedCountry,
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              if (verifyData.offlineToken) {
                await offlineSyncService.saveOfflineToken(verifyData.offlineToken);
              }
              // Update sessionStorage
              const userStr = sessionStorage.getItem('tally_auth_user');
              if (userStr) {
                const userObj = JSON.parse(userStr);
                userObj.plan = selectedPlan;
                userObj.subscriptionExpiry = verifyData.user.subscriptionExpiry;
                sessionStorage.setItem('tally_auth_user', JSON.stringify(userObj));
              }
              alert(selectedPlan === 'LIFETIME'
                ? '🎉 Congratulations! You now have Lifetime Access. You will never need to renew again!'
                : `✅ Plan upgraded to ${selectedPlan} successfully!`);
              onUpgradeSuccess(verifyData.user);
            } else {
              setError(verifyData.error || 'Payment verification failed');
            }
          } catch {
            setError('Payment verification failed. Contact support.');
          }
        },
        prefill: { name: currentUser.name, email: currentUser.email },
        theme: { color: selectedPlan === 'LIFETIME' ? '#7c3aed' : '#1c5282' }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();

    } catch (err: any) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const plans = [
    {
      key: 'MONTHLY',
      label: 'Monthly',
      price: pricingTier.monthly.display,
      suffix: '/mo',
      desc: 'Flexible monthly billing.',
      badge: null,
      badgeCls: '',
    },
    {
      key: 'YEARLY',
      label: 'Yearly',
      price: pricingTier.yearly.display,
      suffix: '/yr',
      desc: 'Best Value! Annual billing.',
      badge: 'Best Value',
      badgeCls: 'ubadge-best',
    },
    {
      key: 'LIFETIME',
      label: 'Lifetime',
      price: pricingTier.lifetime.display,
      suffix: ' one-time',
      desc: 'Pay once, use forever. Lifetime offline storage.',
      badge: 'Lifetime',
      badgeCls: 'ubadge-life',
    },
  ];

  const currentPlanLabel =
    currentUser?.plan === 'TRIAL' ? '7-Day Free Trial'
      : currentUser?.plan === 'MONTHLY' ? 'Monthly'
        : currentUser?.plan === 'YEARLY' ? 'Yearly'
          : currentUser?.plan === 'LIFETIME' ? 'Lifetime'
            : currentUser?.plan;

  return (
    <div className="upgrade-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="upgrade-box">
        <div className="upgrade-head">
          <h2>🚀 Upgrade Your Plan</h2>
          <p>Switch to a better plan anytime — no re-registration needed.</p>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
            <div className="upgrade-current">📋 Current Plan: {currentPlanLabel}</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 20, padding: '4px 14px' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>🌍 Country:</span>
              <select
                value={selectedCountry}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCountry(val);
                  try {
                    localStorage.setItem('ledgerx_detected_country', val);
                  } catch (_) { }
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontWeight: 700,
                  fontSize: 13,
                  color: '#1c5282',
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {ALL_COUNTRY_NAMES.map((c) => (
                  <option key={c} value={c}>
                    {c} ({getCountryPricing(c).currencyCode} - {getCountryPricing(c).currencySymbol})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error && <div className="upgrade-error">⚠️ {error}</div>}

        <div className="upgrade-plan-grid">
          {plans.map((p) => {
            const rank = PLAN_RANK[p.key];
            const isCurrent = currentUser?.plan === p.key;
            const isDisabled = rank <= currentRank && !isCurrent;
            const isSelected = selectedPlan === p.key;
            const isLifetime = p.key === 'LIFETIME';

            return (
              <div
                key={p.key}
                className={[
                  'upgrade-plan-card',
                  isSelected ? 'selected' : '',
                  isSelected && isLifetime ? 'lifetime-pick' : '',
                  isDisabled ? 'disabled-card' : '',
                ].join(' ')}
                onClick={() => { if (!isDisabled) setSelectedPlan(p.key); }}
              >
                {isCurrent && <div className="ubadge ubadge-current">Current</div>}
                {!isCurrent && p.badge && (
                  <div className={`ubadge ${p.badgeCls}`}>{p.badge}</div>
                )}
                <h3>{p.label}</h3>
                <div className={`uprice ${isLifetime ? 'lifetime-pick' : ''}`}>
                  {p.price}<span>{p.suffix}</span>
                </div>
                <p>{p.desc}</p>
                {isSelected && isLifetime && (
                  <div className="upgrade-lf-features">
                    <div>✓ Lifetime Offline Access (Pay once, use forever)</div>
                    <div>✓ 1-Year Free Cloud Auto-Sync included</div>
                    <div>✓ After 1 year, continue offline forever with 0 renewal</div>
                    <div>✓ All data stored safely on your computer</div>
                    <div>✓ All future desktop updates free</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="upgrade-footer">
          <button className="upgrade-btn-cancel" onClick={onClose}>Cancel</button>
          <button
            className={`upgrade-btn-pay ${selectedPlan === 'LIFETIME' ? 'lf-btn' : ''}`}
            onClick={handlePay}
            disabled={loading || !selectedPlan || currentUser?.plan === selectedPlan}
          >
            {loading ? 'Processing...' : selectedPlan === 'LIFETIME'
              ? '💎 Get Lifetime Access — ₹11,999'
              : `Upgrade to ${selectedPlan} Plan`}
          </button>
        </div>

        <div className="upgrade-note">
          🔒 Secure payment via Razorpay. Upgrade takes effect immediately after payment.
        </div>
      </div>
    </div>
  );
}
