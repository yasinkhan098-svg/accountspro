"use client";

const TOKEN_KEY = "tally_auth_token";
const USER_KEY = "tally_auth_user";

/**
 * Clears all unscoped/shared browser tenant caches so switching accounts or starting
 * a new Trial / Paid registration NEVER leaks another customer's companies, ledgers, or vouchers.
 */
export function clearSharedTenantBrowserCaches(): void {
  if (typeof window === "undefined") return;
  const exactKeys = [
    "ledgerx_companies_meta",
    "ledgerx_company_folders_index",
    "ledgerx_active_company_code",
    "ledgerx_offline_data_backup",
    "ledgerx_sync_queue",
    "ledgerx_last_sync_time",
    "tally_companies",
    "tally_allLedgers",
    "tally_allVouchers",
    "tally_allStockItems",
    "tally_activeCompany",
  ];
  try {
    exactKeys.forEach((k) => localStorage.removeItem(k));
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith("ledgerx_company_folder_") ||
          key.startsWith("ledgerx_pos_purchase_list_"))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
  try {
    sessionStorage.removeItem("ledgerx_is_client_mode");
    sessionStorage.removeItem("ledgerx_is_lan_client");
    sessionStorage.removeItem("ledgerx_is_online_client");
  } catch {}
}

export const authClient = {
  setSession: (token: string, user: any, offlineToken?: string | null) => {
    if (typeof window !== "undefined") {
      try {
        const prevRaw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
        const prevUser = prevRaw ? JSON.parse(prevRaw) : null;
        const prevId = prevUser?.id !== undefined ? String(prevUser.id) : "";
        const nextId = user?.id !== undefined ? String(user.id) : "";
        const prevEmail = String(prevUser?.email || "").toLowerCase().trim();
        const nextEmail = String(user?.email || "").toLowerCase().trim();
        if ((prevId && nextId && prevId !== nextId) || (prevEmail && nextEmail && prevEmail !== nextEmail) || !prevRaw) {
          clearSharedTenantBrowserCaches();
        }
      } catch {
        clearSharedTenantBrowserCaches();
      }
      try {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        if (offlineToken) {
          localStorage.setItem('ledgerx_offline_license_token', offlineToken);
          if ((window as any).desktopBridge?.saveOfflineToken) {
            (window as any).desktopBridge.saveOfflineToken(offlineToken);
          }
        }
      } catch {}
      try {
        sessionStorage.setItem(TOKEN_KEY, token);
        sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      } catch {}
    }
  },

  getToken: () => {
    if (typeof window !== "undefined") {
      const t = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
      if (t && t !== 'offline_license_session') return t;
      const off = localStorage.getItem('ledgerx_offline_license_token') || localStorage.getItem('ledgerx_license_vault');
      if (off) return off;
      return t;
    }
    return null;
  },

  getUser: () => {
    if (typeof window !== "undefined") {
      const user = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
      return user ? JSON.parse(user) : null;
    }
    return null;
  },

  logout: () => {
    if (typeof window !== "undefined") {
      clearSharedTenantBrowserCaches();
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } catch {}
      try {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
      } catch {}
    }
  },

  isAuthenticated: () => {
    if (typeof window !== "undefined") {
      return !!(localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY));
    }
    return false;
  }
};
