import { createClient } from "@supabase/supabase-js";

// Both values are public by design (the live site uses the same ones).
// What a signed-in user may do is decided by the database rules in
// supabase/migrations/003_admin_rls.sql, not by this page.
export const SUPABASE_URL = "https://eelyfumdhmbepgdrymwl.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_5xNiOBY09IPWsHo3Z2zjww_XFn5Xlwo";

const REMEMBER_KEY = "ladyboss-admin-remember";

export function setRememberMe(remember: boolean) {
  if (remember) localStorage.setItem(REMEMBER_KEY, "1");
  else localStorage.removeItem(REMEMBER_KEY);
}

// "Remember me" keeps the session in localStorage; otherwise it lives in
// sessionStorage and ends when the browser tab is closed.
const sessionStore = {
  getItem: (key: string) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem: (key: string, value: string) => {
    const remember = localStorage.getItem(REMEMBER_KEY) === "1";
    (remember ? localStorage : sessionStorage).setItem(key, value);
    (remember ? sessionStorage : localStorage).removeItem(key);
  },
  removeItem: (key: string) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: typeof window === "undefined" ? undefined : sessionStore,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
