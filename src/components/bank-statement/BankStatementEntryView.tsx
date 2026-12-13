import React, { useState, useEffect, useRef, useMemo } from 'react';
import { BankStatementEntry, BankStatementState } from './types';
import { getBankStatementState, saveBankStatementState, removeBankStatementEntry } from './bankStatementStorage';

interface Props {
  companyId: number;
  ledgers: any[];
  vouchers: any[];
  onSaveVoucher: (voucherData: any) => Promise<any>;
  onBack: () => void;
  onOpenUpload: () => void;
  onOpenAltC?: (onCreated: (newLedger: any) => void) => void;
  isExternalModalOpen?: boolean;
}

export default function BankStatementEntryView({
  companyId,
  ledgers,
  vouchers,
  onSaveVoucher,
  onBack,
  onOpenUpload,
  onOpenAltC,
  isExternalModalOpen = false
}: Props) {
  const [statementState, setStatementState] = useState<BankStatementState | null>(null);
  const [activeSide, setActiveSide] = useState<'payment' | 'receipt'>('payment');

  // Ledger search & opposite-side ledger list state
  const [activeEntry, setActiveEntry] = useState<BankStatementEntry | null>(null);
  const [ledgerSearch, setLedgerSearch] = useState<string>('');
  const [dropdownOpenForId, setDropdownOpenForId] = useState<string | null>(null);
  const [highlightedLedgerIdx, setHighlightedLedgerIdx] = useState<number>(-1);
  const [userNavigatedDropdown, setUserNavigatedDropdown] = useState<boolean>(false);

  // Confirmation modal state
  const [pendingConfirm, setPendingConfirm] = useState<{
    entry: BankStatementEntry;
    ledger: any;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bankLedgerWarning, setBankLedgerWarning] = useState<string | null>(null);

  // Refs for input elements, opposite panel click-outside detection, and keyboard scroll
  const inputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const ledgerPanelRef = useRef<HTMLDivElement | null>(null);
  const highlightedRowRef = useRef<HTMLDivElement | null>(null);
  const pendingAltCSearchRef = useRef<{ entryId: string; ledgerName: string } | null>(null);

  const closeLedgerPanel = () => {
    setDropdownOpenForId(null);
    setActiveEntry(null);
    setLedgerSearch('');
    setHighlightedLedgerIdx(-1);
    setUserNavigatedDropdown(false);
  };

  // Verify if statement's bank ledger exists in company ledgers
  const currentBankLedger = useMemo(() => {
    const isBank = (l: any) => {
      const gn = (l.groupName || '').toLowerCase();
      return gn.includes('bank account') || gn.includes('bank od') || gn.includes('bank occ');
    };

    if (statementState?.bankAccountNo) {
      const cleanDet = String(statementState.bankAccountNo).replace(/[\s\-]/g, '').toLowerCase();
      const found = ledgers.find(l => {
        if (!isBank(l) || !l.accountNo) return false;
        const cleanBl = String(l.accountNo).replace(/[\s\-]/g, '').toLowerCase();
        return cleanBl === cleanDet || cleanBl.includes(cleanDet) || cleanDet.includes(cleanBl);
      });
      if (found) return found;
    }

    if (statementState?.bankLedgerId) {
      const found = ledgers.find(l => l.id === statementState.bankLedgerId && isBank(l));
      if (found) return found;
    }

    if (statementState?.bankLedgerName) {
      const found = ledgers.find(l => isBank(l) && l.name.toLowerCase() === statementState.bankLedgerName.toLowerCase());
      if (found) return found;
    }

    return null;
  }, [ledgers, statementState]);

  const checkBankLedgerBeforeAction = () => {
    if (!currentBankLedger) {
      const acNo = statementState?.bankAccountNo || 'Unknown';
      setBankLedgerWarning(
        `Account No. "${acNo}" was found in the statement, but no matching Bank Ledger was found in Company Masters! You cannot save this entry until a Bank Ledger is created for Account No. "${acNo}".`
      );
      return false;
    }
    return true;
  };

  // Load statement state on mount or companyId change
  useEffect(() => {
    const loaded = getBankStatementState(companyId);
    setStatementState(loaded);
  }, [companyId]);

  // Toast auto-hide
  useEffect(() => {
    if (toastMsg) {
      const timer = setTimeout(() => setToastMsg(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMsg]);

  // Auto-dismiss ledger panel when an external modal (e.g. Alt+C Quick Ledger Creation) opens
  useEffect(() => {
    if (isExternalModalOpen) {
      closeLedgerPanel();
    }
  }, [isExternalModalOpen]);

  // Dismiss ledger panel when clicking anywhere outside active ledger input & opposite ledger panel
  useEffect(() => {
    if (!dropdownOpenForId) return;
    const handlePointerDownOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (ledgerPanelRef.current && ledgerPanelRef.current.contains(target)) {
        return;
      }
      if (target.closest('[data-bank-ledger-input="true"]')) {
        return;
      }
      closeLedgerPanel();
    };
    document.addEventListener('mousedown', handlePointerDownOutside);
    return () => document.removeEventListener('mousedown', handlePointerDownOutside);
  }, [dropdownOpenForId]);

  // Keep keyboard-highlighted ledger scrolled into view inside opposite panel
  useEffect(() => {
    if (dropdownOpenForId && highlightedLedgerIdx >= 0 && highlightedRowRef.current) {
      highlightedRowRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [dropdownOpenForId, highlightedLedgerIdx]);

  // Global key listener for Esc / Alt+C / Confirm modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isExternalModalOpen) {
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'c') {
        closeLedgerPanel();
        return;
      }
      if (bankLedgerWarning) {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          setBankLedgerWarning(null);
          return;
        }
      } else if (pendingConfirm) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleConfirmSave();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setPendingConfirm(null);
        }
      } else if (dropdownOpenForId) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeLedgerPanel();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bankLedgerWarning, pendingConfirm, dropdownOpenForId, isExternalModalOpen, onBack]);

  // Filter ledgers for ledger list panel (exclude the bank ledger itself)
  const filteredLedgers = React.useMemo(() => {
    const bankId = statementState?.bankLedgerId;
    const query = ledgerSearch.toLowerCase().trim();
    return ledgers.filter(l => {
      if (bankId && l.id === bankId) return false;
      if (!query) return true;
      return l.name.toLowerCase().includes(query) || (l.groupName && l.groupName.toLowerCase().includes(query));
    });
  }, [ledgers, statementState?.bankLedgerId, ledgerSearch]);

  // Resolve active entry cleanly BEFORE any early return to satisfy React Rules of Hooks
  const resolvedActiveEntry = useMemo(() => {
    if (!dropdownOpenForId) return null;
    const pmts = statementState?.payments || [];
    const rcts = statementState?.receipts || [];
    return (
      pmts.find(e => e.id === dropdownOpenForId) ||
      rcts.find(e => e.id === dropdownOpenForId) ||
      activeEntry
    );
  }, [dropdownOpenForId, statementState, activeEntry]);

  // Focus helper
  const focusInput = (id: string) => {
    setTimeout(() => {
      const el = inputRefs.current[id];
      if (el) {
        el.focus();
        el.select();
      }
    }, 50);
  };

  // Trigger Alt+C Quick Ledger Creation cleanly after closing ledger panel
  const triggerAltCForEntry = (entry: BankStatementEntry | null) => {
    const entryId = entry?.id || '';
    closeLedgerPanel();
    if (onOpenAltC) {
      onOpenAltC((newLedger: any) => {
        const createdName = typeof newLedger === 'string' ? newLedger : newLedger?.name;
        if (entryId && createdName) {
          pendingAltCSearchRef.current = { entryId, ledgerName: createdName };
        }
      });
    }
  };

  // Handle input focus: open opposite-side List of Ledgers panel (or apply newly created Alt+C ledger search)
  const handleLedgerInputFocus = (entry: BankStatementEntry, side: 'payment' | 'receipt') => {
    if (isExternalModalOpen) return;
    if (!checkBankLedgerBeforeAction()) {
      return;
    }
    const pendingCreated = pendingAltCSearchRef.current;
    let initialSearch = entry.selectedLedgerName || '';
    let initialIdx = entry.selectedLedgerName ? 0 : -1;
    let initialNavigated = false;
    if (pendingCreated && pendingCreated.entryId === entry.id) {
      initialSearch = pendingCreated.ledgerName;
      initialIdx = 0;
      initialNavigated = true;
      pendingAltCSearchRef.current = null;
    }
    setActiveSide(side);
    setActiveEntry(entry);
    setDropdownOpenForId(entry.id);
    setLedgerSearch(initialSearch);
    setHighlightedLedgerIdx(initialIdx);
    setUserNavigatedDropdown(initialNavigated);
  };

  // Handle input blur when tabbing/focusing non-input controls outside ledger panel
  const handleLedgerInputBlur = (e: React.FocusEvent<HTMLInputElement>, entryId: string) => {
    const nextTarget = e.relatedTarget as HTMLElement | null;
    if (nextTarget && ledgerPanelRef.current && ledgerPanelRef.current.contains(nextTarget)) {
      return;
    }
    if (nextTarget && nextTarget.closest('[data-bank-ledger-input="true"]')) {
      return;
    }
    setDropdownOpenForId(prev => (prev === entryId ? null : prev));
  };

  // Keyboard navigation between rows & opposite-side ledger list handling
  const handleInputKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    entry: BankStatementEntry,
    list: BankStatementEntry[],
    index: number
  ) => {
    if (e.altKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      e.nativeEvent.stopPropagation();
      triggerAltCForEntry(entry);
      return;
    }
    // If ledger list panel is open for this row
    if (dropdownOpenForId === entry.id) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filteredLedgers.length > 0) {
          setUserNavigatedDropdown(true);
          setHighlightedLedgerIdx(prev => {
            if (prev === -1) return 0;
            return (prev + 1) % filteredLedgers.length;
          });
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filteredLedgers.length > 0) {
          setUserNavigatedDropdown(true);
          setHighlightedLedgerIdx(prev => {
            if (prev <= 0) return filteredLedgers.length - 1;
            return prev - 1;
          });
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const hasTyped = (ledgerSearch || '').trim().length > 0;

        // If the user typed to search OR explicitly navigated the ledger list with arrow keys:
        if ((hasTyped || userNavigatedDropdown) && filteredLedgers.length > 0) {
          const targetIdx = highlightedLedgerIdx >= 0 ? highlightedLedgerIdx : 0;
          const selected = filteredLedgers[targetIdx];
          if (selected) {
            handleSelectLedger(entry, selected);
            return;
          }
        }

        // Blank cursor / no search typed and no arrow key selection -> Skip to next entry!
        closeLedgerPanel();
        if (index < list.length - 1) {
          focusInput(list[index + 1].id);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLedgerPanel();
        return;
      }
      if (e.key === 'Tab') {
        closeLedgerPanel();
        if (!e.shiftKey && index < list.length - 1) {
          e.preventDefault();
          focusInput(list[index + 1].id);
        } else if (e.shiftKey && index > 0) {
          e.preventDefault();
          focusInput(list[index - 1].id);
        }
        return;
      }
    }

    // If ledger list is NOT open:
    if (e.key === 'Enter') {
      e.preventDefault();
      if (index < list.length - 1) {
        focusInput(list[index + 1].id);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (index < list.length - 1) {
        focusInput(list[index + 1].id);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (index > 0) {
        focusInput(list[index - 1].id);
      }
    }
  };

  // When a ledger is picked from ledger list
  const handleSelectLedger = (entry: BankStatementEntry, ledger: any) => {
    if (!checkBankLedgerBeforeAction()) {
      closeLedgerPanel();
      return;
    }
    closeLedgerPanel();
    setPendingConfirm({
      entry,
      ledger
    });
  };

  // Save the confirmed voucher in the background
  const handleConfirmSave = async () => {
    if (!pendingConfirm || !statementState) return;

    const { entry, ledger } = pendingConfirm;
    const isPayment = entry.type === 'payment';

    // Ensure bank ledger exists in company ledgers
    const bankLedger = ledgers.find(l => l.id === statementState.bankLedgerId) ||
      ledgers.find(l => statementState.bankAccountNo && l.accountNo && String(l.accountNo).trim() === String(statementState.bankAccountNo).trim()) ||
      ledgers.find(l => l.name.toLowerCase() === statementState.bankLedgerName.toLowerCase());

    if (!bankLedger) {
      alert(`⚠️ Bank Account (${statementState.bankLedgerName || statementState.bankAccountNo}) ka Ledger Company Masters me nahi mila! Pehle Bank Ledger banayein, tabhi entry ho sakti hai.`);
      return;
    }

    const bankLedgerId = bankLedger.id;
    const bankLedgerName = bankLedger.name;

    setIsSaving(true);

    try {
      // In Tally Payment & Receipt vouchers:
      // Header Account (partyName) = Bank Ledger (e.g. Punjab National Bank 155)
      // Particulars = Selected Party/Expense Ledger (e.g. Shri Shukhmani Plastic)
      // Payment: Dr = Selected Party/Expense, Cr = Bank
      // Receipt: Dr = Bank, Cr = Selected Party/Income
      const voucherData = {
        companyId,
        type: isPayment ? 'Payment' : 'Receipt',
        date: entry.rawDate || entry.date,
        voucherNo: `${isPayment ? 'PMT' : 'RCT'}-${Date.now().toString().slice(-6)}`,
        narration: entry.narration,
        partyName: bankLedgerName,
        partyId: bankLedgerId,
        total: entry.amount,
        amount: entry.amount,
        entries: isPayment ? [
          {
            id: 1,
            ledgerId: ledger.id,
            ledgerName: ledger.name,
            amount: entry.amount,
            entryType: 'Dr'
          },
          {
            id: 2,
            ledgerId: bankLedgerId,
            ledgerName: bankLedgerName,
            amount: entry.amount,
            entryType: 'Cr'
          }
        ] : [
          {
            id: 1,
            ledgerId: bankLedgerId,
            ledgerName: bankLedgerName,
            amount: entry.amount,
            entryType: 'Dr'
          },
          {
            id: 2,
            ledgerId: ledger.id,
            ledgerName: ledger.name,
            amount: entry.amount,
            entryType: 'Cr'
          }
        ]
      };

      await onSaveVoucher(voucherData);

      // Remove only this entry from state and localStorage
      const updatedState = removeBankStatementEntry(companyId, entry.id, entry.type);
      setStatementState(updatedState ? { ...updatedState } : null);

      setToastMsg(`✓ ${isPayment ? 'Payment' : 'Receipt'} Voucher saved for ₹${entry.amount.toLocaleString('en-IN')}!`);

      // Find next entry to focus
      const currentList = isPayment ? statementState.payments : statementState.receipts;
      const currentIndex = currentList.findIndex(e => e.id === entry.id);
      let nextEntryId: string | null = null;
      if (currentIndex !== -1 && currentIndex < currentList.length - 1) {
        nextEntryId = currentList[currentIndex + 1].id;
      } else if (currentList.length > 1) {
        nextEntryId = currentList[0].id === entry.id ? currentList[1]?.id : currentList[0]?.id;
      }

      setPendingConfirm(null);
      setLedgerSearch('');

      if (nextEntryId) {
        focusInput(nextEntryId);
      }

    } catch (err: any) {
      console.error('Failed to auto-save voucher:', err);
      alert('Error saving voucher: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSaving(false);
    }
  };

  // If no statement is loaded yet
  if (!statementState || (statementState.payments.length === 0 && statementState.receipts.length === 0)) {
    return (
      <div style={{
        height: 'calc(100vh - 40px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8fafc',
        fontFamily: 'Segoe UI, Tahoma, sans-serif'
      }}>
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 12,
          padding: '40px 48px',
          textAlign: 'center',
          maxWidth: 480,
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
        }}>
          <div style={{ fontSize: 52, marginBottom: 16 }}>🏦</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>
            No Active Bank Statement
          </h2>
          <p style={{ color: '#64748b', fontSize: 13, lineHeight: 1.5, marginBottom: 24 }}>
            Please upload a bank statement Excel or CSV file to start auto-categorizing and saving Payment and Receipt vouchers.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button
              onClick={onOpenUpload}
              style={{
                background: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: 6,
                padding: '10px 20px',
                fontWeight: 600,
                fontSize: 14,
                cursor: 'pointer'
              }}
            >
              📤 Upload Bank Statement
            </button>
            <button
              onClick={onBack}
              style={{
                background: '#f1f5f9',
                color: '#475569',
                border: '1px solid #cbd5e1',
                borderRadius: 6,
                padding: '10px 20px',
                fontWeight: 600,
                fontSize: 14,
                cursor: 'pointer'
              }}
            >
              Back to Gateway (Esc)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const payments = statementState.payments || [];
  const receipts = statementState.receipts || [];

  // Shared Tally-style Opposite-Side List of Ledgers panel
  // (Displayed on Receipt side when selecting Payment ledger, and on Payment side when selecting Receipt ledger)
  const renderOppositeLedgerPanel = (entrySide: 'payment' | 'receipt') => {
    if (isExternalModalOpen || !dropdownOpenForId || !resolvedActiveEntry || activeSide !== entrySide) {
      return null;
    }
    const accentColor = entrySide === 'payment' ? '#991b1b' : '#15803d';
    const highlightBg = entrySide === 'payment' ? '#1c5282' : '#15803d';

    return (
      <div
        ref={ledgerPanelRef}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 50,
          background: '#eef2f7',
          borderLeft: entrySide === 'payment' ? '2px solid #1c5282' : 'none',
          borderRight: entrySide === 'receipt' ? '2px solid #15803d' : 'none',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.16)'
        }}
      >
        {/* Tally Panel Header */}
        <div
          style={{
            background: '#1c5282',
            color: '#ffffff',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '2px solid #0f172a'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontWeight: 'bold', fontSize: 13 }}>
              📋 List of Ledgers ({filteredLedgers.length})
            </span>
            <span
              style={{
                background: accentColor,
                color: '#ffffff',
                fontSize: 10,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 4,
                letterSpacing: 0.3
              }}
            >
              {entrySide === 'payment' ? 'FOR PAYMENT (Dr)' : 'FOR RECEIPT (Cr)'}
            </span>
          </div>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              closeLedgerPanel();
            }}
            style={{
              background: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 4,
              padding: '2px 8px',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            ✕ Close (Esc)
          </button>
        </div>

        {/* Active Row Context Bar */}
        <div
          style={{
            background: '#f8fafc',
            borderBottom: '1px solid #cbd5e1',
            padding: '6px 14px',
            fontSize: 11.5,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10
          }}
        >
          <div style={{ color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <strong style={{ color: '#0f172a' }}>{resolvedActiveEntry.date}</strong>
            <span style={{ margin: '0 6px', color: '#94a3b8' }}>|</span>
            <span title={resolvedActiveEntry.narration}>{resolvedActiveEntry.narration}</span>
          </div>
          <div style={{ fontWeight: 'bold', color: accentColor, whiteSpace: 'nowrap' }}>
            ₹{resolvedActiveEntry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* Alt+C Quick Create Strip */}
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            triggerAltCForEntry(resolvedActiveEntry);
          }}
          style={{
            padding: '6px 14px',
            color: '#8B4000',
            fontSize: 11.5,
            fontWeight: 'bold',
            cursor: 'pointer',
            background: '#fffbe6',
            borderBottom: '1px solid #f0d060',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <span>⚡ Alt+C: Create New Ledger</span>
          {ledgerSearch.trim() && (
            <span style={{ fontSize: 11, color: '#0369a1', fontWeight: 600 }}>
              Filter: &quot;{ledgerSearch}&quot;
            </span>
          )}
        </div>

        {/* Scrollable Ledger Accounts List */}
        <div style={{ flex: 1, overflowY: 'auto', background: '#ffffff' }}>
          {filteredLedgers.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: '#64748b', fontSize: 12 }}>
              <div style={{ marginBottom: 6 }}>No ledger found matching &quot;{ledgerSearch}&quot;</div>
              <div style={{ fontSize: 11, color: '#8B4000', fontWeight: 600 }}>
                Press <strong>Alt+C</strong> or click above to create a new ledger immediately.
              </div>
            </div>
          ) : (
            filteredLedgers.map((l, lIdx) => {
              const isHighlighted = highlightedLedgerIdx === lIdx;
              return (
                <div
                  key={l.id}
                  ref={isHighlighted ? highlightedRowRef : null}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectLedger(resolvedActiveEntry, l);
                  }}
                  onMouseEnter={() => {
                    setHighlightedLedgerIdx(lIdx);
                    setUserNavigatedDropdown(true);
                  }}
                  style={{
                    padding: '7px 14px',
                    fontSize: 12.5,
                    cursor: 'pointer',
                    background: isHighlighted ? highlightBg : lIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                    color: isHighlighted ? '#ffffff' : '#0f172a',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '1px solid #f1f5f9'
                  }}
                >
                  <span style={{ fontWeight: isHighlighted ? 700 : 500 }}>{l.name}</span>
                  <span style={{ fontSize: 11, opacity: isHighlighted ? 0.9 : 0.72 }}>{l.groupName}</span>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Shortcut Hint */}
        <div
          style={{
            background: '#e2e8f0',
            borderTop: '1px solid #cbd5e1',
            padding: '5px 14px',
            fontSize: 10.5,
            color: '#475569',
            display: 'flex',
            justifyContent: 'space-between'
          }}
        >
          <span>↑↓ Navigate &nbsp;|&nbsp; Enter: Select &amp; Save &nbsp;|&nbsp; Esc: Close</span>
          <span>Click anywhere outside to close</span>
        </div>
      </div>
    );
  };

  return (
    <div style={{
      height: 'calc(100vh - 40px)',
      display: 'flex',
      flexDirection: 'column',
      background: '#f1f5f9',
      fontFamily: 'Segoe UI, Tahoma, sans-serif',
      userSelect: 'none'
    }}>
      {/* Toast Notification */}
      {toastMsg && (
        <div style={{
          position: 'fixed',
          top: 50,
          right: 30,
          background: '#15803d',
          color: '#ffffff',
          padding: '10px 18px',
          borderRadius: 6,
          fontWeight: 600,
          fontSize: 13,
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          gap: 8
        }}>
          {toastMsg}
        </div>
      )}

      {/* Top Header Bar */}
      <div style={{
        background: '#0f172a',
        color: '#ffffff',
        padding: '10px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '2px solid #334155'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20 }}>🏦</span>
            <span style={{ fontWeight: 'bold', fontSize: 16 }}>Bank Statement Entry</span>
          </div>
          <div style={{
            background: '#1e293b',
            border: '1px solid #475569',
            borderRadius: 4,
            padding: '3px 10px',
            fontSize: 12,
            color: '#38bdf8'
          }}>
            Bank: <strong>{statementState.bankLedgerName}</strong>
            {statementState.bankAccountNo && <span> | A/c: {statementState.bankAccountNo}</span>}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>
            File: {statementState.fileName}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ fontSize: 12, display: 'flex', gap: 10 }}>
            <span style={{ background: '#7f1d1d', color: '#fecaca', padding: '3px 8px', borderRadius: 4, fontWeight: 600 }}>
              Payments Pending: {payments.length}
            </span>
            <span style={{ background: '#14532d', color: '#bbf7d0', padding: '3px 8px', borderRadius: 4, fontWeight: 600 }}>
              Receipts Pending: {receipts.length}
            </span>
          </div>

          <button
            onClick={onOpenUpload}
            style={{
              background: '#0284c7',
              color: '#ffffff',
              border: 'none',
              borderRadius: 4,
              padding: '5px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            📤 Upload New
          </button>

          <button
            onClick={onBack}
            style={{
              background: '#334155',
              color: '#ffffff',
              border: 'none',
              borderRadius: 4,
              padding: '5px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Esc: Back
          </button>
        </div>
      </div>

      {/* Main Split-Screen Container */}
      <div style={{
        flex: 1,
        display: 'flex',
        overflow: 'hidden'
      }}>
        {/* ================= LEFT COLUMN: PAYMENTS (WITHDRAWALS) ================= */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          borderRight: '2px solid #cbd5e1',
          background: '#ffffff',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Opposite-side Ledger List shown over Payments column when selecting a Receipt ledger */}
          {renderOppositeLedgerPanel('receipt')}
          {/* Section Header */}
          <div style={{
            background: '#991b1b',
            color: '#ffffff',
            padding: '8px 16px',
            fontWeight: 'bold',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>💸 PAYMENTS (Withdrawals / Dr entries)</span>
            <span style={{ fontSize: 11, background: '#7f1d1d', padding: '2px 8px', borderRadius: 4 }}>
              {payments.length} items
            </span>
          </div>

          {/* Table Headers */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '90px 1.4fr 1.6fr 100px',
            background: '#fee2e2',
            color: '#991b1b',
            fontSize: 11,
            fontWeight: 700,
            padding: '8px 12px',
            borderBottom: '1px solid #fca5a5'
          }}>
            <div>DATE</div>
            <div>PARTICULARS / NARRATION</div>
            <div>LEDGER SELECTION</div>
            <div style={{ textAlign: 'right' }}>WITHDRAWAL AMT</div>
          </div>

          {/* List of Payments */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {payments.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                ✓ All payment entries completed!
              </div>
            ) : (
              payments.map((entry, idx) => (
                <div
                  key={entry.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '90px 1.4fr 1.6fr 100px',
                    alignItems: 'center',
                    padding: '6px 12px',
                    fontSize: 12,
                    borderBottom: '1px solid #f1f5f9',
                    background: idx % 2 === 0 ? '#ffffff' : '#fff5f5',
                    position: 'relative'
                  }}
                >
                  {/* Date: Clean Text */}
                  <div style={{ color: '#334155', fontWeight: 500 }}>
                    {entry.date}
                  </div>

                  {/* Narration: Full Multi-line Text */}
                  <div
                    title={entry.narration}
                    style={{
                      color: '#475569',
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      overflowWrap: 'anywhere',
                      lineHeight: 1.35,
                      fontSize: 11.5,
                      paddingRight: 10
                    }}
                  >
                    {entry.narration}
                  </div>

                  {/* Ledger Selection Box: The ONLY visible input box */}
                  <div style={{ position: 'relative', paddingRight: 10 }}>
                    <input
                      ref={el => { inputRefs.current[entry.id] = el; }}
                      data-bank-ledger-input="true"
                      type="text"
                      placeholder="Select Ledger (Type to search)..."
                      value={dropdownOpenForId === entry.id ? ledgerSearch : (entry.selectedLedgerName || '')}
                      onFocus={() => handleLedgerInputFocus(entry, 'payment')}
                      onBlur={(e) => handleLedgerInputBlur(e, entry.id)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (dropdownOpenForId !== entry.id) {
                          setActiveSide('payment');
                          setActiveEntry(entry);
                          setDropdownOpenForId(entry.id);
                        }
                        setLedgerSearch(val);
                        setHighlightedLedgerIdx(val.trim() ? 0 : -1);
                        setUserNavigatedDropdown(false);
                      }}
                      onKeyDown={(e) => handleInputKeyDown(e, entry, payments, idx)}
                      style={{
                        width: '100%',
                        padding: '5px 8px',
                        fontSize: 12,
                        borderRadius: 4,
                        border: dropdownOpenForId === entry.id ? '2px solid #0284c7' : '1.5px solid #0284c7',
                        background: dropdownOpenForId === entry.id ? '#f0f9ff' : '#ffffff',
                        outline: 'none',
                        boxShadow: dropdownOpenForId === entry.id ? '0 0 0 2px rgba(2, 132, 199, 0.3)' : 'none'
                      }}
                    />
                  </div>

                  {/* Amount: Clean Text (Red Accent) */}
                  <div style={{
                    textAlign: 'right',
                    fontWeight: 'bold',
                    color: '#dc2626',
                    fontSize: 12
                  }}>
                    ₹{entry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ================= RIGHT COLUMN: RECEIPTS (DEPOSITS) ================= */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          background: '#ffffff',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Opposite-side Ledger List shown over Receipts column when selecting a Payment ledger */}
          {renderOppositeLedgerPanel('payment')}
          {/* Section Header */}
          <div style={{
            background: '#15803d',
            color: '#ffffff',
            padding: '8px 16px',
            fontWeight: 'bold',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>💰 RECEIPTS (Deposits / Cr entries)</span>
            <span style={{ fontSize: 11, background: '#166534', padding: '2px 8px', borderRadius: 4 }}>
              {receipts.length} items
            </span>
          </div>

          {/* Table Headers */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '90px 1.4fr 1.6fr 100px',
            background: '#dcfce7',
            color: '#15803d',
            fontSize: 11,
            fontWeight: 700,
            padding: '8px 12px',
            borderBottom: '1px solid #86efac'
          }}>
            <div>DATE</div>
            <div>PARTICULARS / NARRATION</div>
            <div>LEDGER SELECTION</div>
            <div style={{ textAlign: 'right' }}>DEPOSIT AMT</div>
          </div>

          {/* List of Receipts */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {receipts.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                ✓ All receipt entries completed!
              </div>
            ) : (
              receipts.map((entry, idx) => (
                <div
                  key={entry.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '90px 1.4fr 1.6fr 100px',
                    alignItems: 'center',
                    padding: '6px 12px',
                    fontSize: 12,
                    borderBottom: '1px solid #f1f5f9',
                    background: idx % 2 === 0 ? '#ffffff' : '#f0fdf4',
                    position: 'relative'
                  }}
                >
                  {/* Date: Clean Text */}
                  <div style={{ color: '#334155', fontWeight: 500 }}>
                    {entry.date}
                  </div>

                  {/* Narration: Full Multi-line Text */}
                  <div
                    title={entry.narration}
                    style={{
                      color: '#475569',
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      overflowWrap: 'anywhere',
                      lineHeight: 1.35,
                      fontSize: 11.5,
                      paddingRight: 10
                    }}
                  >
                    {entry.narration}
                  </div>

                  {/* Ledger Selection Box: The ONLY visible input box */}
                  <div style={{ position: 'relative', paddingRight: 10 }}>
                    <input
                      ref={el => { inputRefs.current[entry.id] = el; }}
                      data-bank-ledger-input="true"
                      type="text"
                      placeholder="Select Ledger (Type to search)..."
                      value={dropdownOpenForId === entry.id ? ledgerSearch : (entry.selectedLedgerName || '')}
                      onFocus={() => handleLedgerInputFocus(entry, 'receipt')}
                      onBlur={(e) => handleLedgerInputBlur(e, entry.id)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (dropdownOpenForId !== entry.id) {
                          setActiveSide('receipt');
                          setActiveEntry(entry);
                          setDropdownOpenForId(entry.id);
                        }
                        setLedgerSearch(val);
                        setHighlightedLedgerIdx(val.trim() ? 0 : -1);
                        setUserNavigatedDropdown(false);
                      }}
                      onKeyDown={(e) => handleInputKeyDown(e, entry, receipts, idx)}
                      style={{
                        width: '100%',
                        padding: '5px 8px',
                        fontSize: 12,
                        borderRadius: 4,
                        border: dropdownOpenForId === entry.id ? '2px solid #16a34a' : '1.5px solid #16a34a',
                        background: dropdownOpenForId === entry.id ? '#f0fdf4' : '#ffffff',
                        outline: 'none',
                        boxShadow: dropdownOpenForId === entry.id ? '0 0 0 2px rgba(22, 163, 74, 0.3)' : 'none'
                      }}
                    />
                  </div>

                  {/* Amount: Clean Text (Green Accent) */}
                  <div style={{
                    textAlign: 'right',
                    fontWeight: 'bold',
                    color: '#16a34a',
                    fontSize: 12
                  }}>
                    ₹{entry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ================= CONFIRMATION MODAL ================= */}
      {pendingConfirm && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999999,
          backdropFilter: 'blur(2px)'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 8,
            width: 480,
            maxWidth: '90vw',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
            border: '2px solid #334155'
          }}>
            {/* Header */}
            <div style={{
              background: pendingConfirm.entry.type === 'payment' ? '#991b1b' : '#15803d',
              color: '#ffffff',
              padding: '12px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <span style={{ fontWeight: 'bold', fontSize: 15 }}>
                {pendingConfirm.entry.type === 'payment' ? '💸 Save Payment Voucher?' : '💰 Save Receipt Voucher?'}
              </span>
              <span style={{ fontSize: 12, opacity: 0.8 }}>Press Enter for Yes / Esc for No</span>
            </div>

            {/* Body */}
            <div style={{ padding: 20 }}>
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                padding: 14,
                marginBottom: 16,
                fontSize: 13
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: '#64748b' }}>Date:</span>
                  <strong style={{ color: '#0f172a' }}>{pendingConfirm.entry.date}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: '#64748b' }}>Bank A/c:</span>
                  <strong style={{ color: '#0f172a' }}>{statementState.bankLedgerName}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: '#64748b' }}>Selected Ledger:</span>
                  <strong style={{ color: '#0284c7', fontSize: 14 }}>{pendingConfirm.ledger.name}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: '#64748b' }}>Amount:</span>
                  <strong style={{
                    color: pendingConfirm.entry.type === 'payment' ? '#dc2626' : '#16a34a',
                    fontSize: 15
                  }}>
                    ₹{pendingConfirm.entry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>

                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
                  <span style={{ color: '#64748b', fontSize: 11, display: 'block', marginBottom: 2 }}>Narration:</span>
                  <div style={{ color: '#334155', fontSize: 12, fontStyle: 'italic' }}>
                    {pendingConfirm.entry.narration}
                  </div>
                </div>
              </div>

              {/* Yes / No Buttons */}
              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  onClick={handleConfirmSave}
                  disabled={isSaving}
                  autoFocus
                  style={{
                    flex: 1,
                    padding: '10px 0',
                    background: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 6,
                    fontWeight: 'bold',
                    fontSize: 14,
                    cursor: isSaving ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  {isSaving ? '⏳ Saving...' : 'Yes, Save (Enter)'}
                </button>

                <button
                  onClick={() => setPendingConfirm(null)}
                  disabled={isSaving}
                  style={{
                    flex: 1,
                    padding: '10px 0',
                    background: '#f1f5f9',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    borderRadius: 6,
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: isSaving ? 'not-allowed' : 'pointer'
                  }}
                >
                  No, Cancel (Esc)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= ENGLISH WARNING MODAL WHEN BANK LEDGER IS MISSING ================= */}
      {bankLedgerWarning && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999999,
          backdropFilter: 'blur(3px)'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 8,
            width: 540,
            maxWidth: '92vw',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
            overflow: 'hidden',
            border: '2px solid #dc2626'
          }}>
            <div style={{
              background: '#dc2626',
              color: '#ffffff',
              padding: '14px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <span style={{ fontWeight: 'bold', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>⚠️</span>
                <span>Bank Ledger Required</span>
              </span>
              <button
                onClick={() => setBankLedgerWarning(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: 18,
                  cursor: 'pointer',
                  lineHeight: 1
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: 24 }}>
              <div style={{
                background: '#fef2f2',
                border: '1.5px solid #f87171',
                borderRadius: 6,
                padding: '16px 18px',
                color: '#991b1b',
                fontSize: 14,
                lineHeight: 1.6,
                marginBottom: 22,
                fontWeight: 500
              }}>
                {bankLedgerWarning}
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  onClick={() => {
                    setBankLedgerWarning(null);
                    onBack();
                  }}
                  style={{
                    flex: 1.2,
                    padding: '11px 0',
                    background: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 6,
                    fontWeight: 'bold',
                    fontSize: 13,
                    cursor: 'pointer'
                  }}
                >
                  Go to Masters to Create Bank Ledger
                </button>
                <button
                  onClick={() => setBankLedgerWarning(null)}
                  autoFocus
                  style={{
                    flex: 0.8,
                    padding: '11px 0',
                    background: '#f1f5f9',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    borderRadius: 6,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer'
                  }}
                >
                  OK / Dismiss (Esc)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
