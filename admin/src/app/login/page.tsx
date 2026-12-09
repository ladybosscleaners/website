"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminApiError, apiRequest } from "@/lib/api";
import { setRememberMe as storeRememberMe, supabase } from "@/lib/supabase";

export default function AdminLoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    // A password-reset email link lands here with a recovery session.
    const recovering = window.location.hash.includes("type=recovery");
    if (recovering) setRecoveryMode(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
    });
    if (!recovering) {
      apiRequest("/api/admin/auth/me")
        .then(() => window.location.replace("/admin/dashboard/"))
        .catch(() => {});
    }
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSetPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword.length < 10) {
      setError("Use at least 10 characters for the new password.");
      return;
    }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setLoading(false);
    if (updateError) {
      setError("The reset link has expired or was already used. Request a new one.");
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    window.location.replace("/admin/dashboard/");
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    storeRememberMe(rememberMe);
    try {
      await apiRequest("/api/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password, remember: rememberMe }),
      });
      window.location.replace("/admin/dashboard/");
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        setError("Check your admin username or email and password, then try again.");
      } else {
        setError(err instanceof AdminApiError ? err.message : "The admin service could not be reached. Try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    setResetMessage("");
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>(
        "/api/admin/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email: resetEmail }),
        },
      );
      setResetMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="card login-card" aria-labelledby="login-heading">
        <p style={{ margin: 0, fontWeight: 700, color: "var(--teal)" }}>
          LADYBOSS CLEANERS
        </p>
        <h1 id="login-heading" style={{ margin: "6px 0 8px", fontSize: "1.75rem" }}>
          {recoveryMode ? "Choose a New Password" : forgotMode ? "Reset Admin Password" : "Administrator Sign In"}
        </h1>
        <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: "0.95rem" }}>
          {forgotMode
            ? "Enter your administrator email address to receive a password reset link."
            : "Private portal for authorized Ladyboss Cleaners staff only."}
        </p>

        {error && (
          <p
            role="alert"
            style={{
              padding: "10px 12px",
              background: "#fdecec",
              color: "var(--danger)",
              borderRadius: 8,
              margin: "0 0 14px",
            }}
          >
            {error}
          </p>
        )}

        {resetMessage && (
          <p
            role="status"
            style={{
              padding: "10px 12px",
              background: "#e3f5ec",
              color: "var(--success)",
              borderRadius: 8,
              margin: "0 0 14px",
            }}
          >
            {resetMessage}
          </p>
        )}

        {recoveryMode ? (
          <form onSubmit={handleSetPassword} style={{ display: "grid", gap: 14 }}>
            <label>
              <span style={{ display: "block", fontWeight: 700, marginBottom: 6 }}>
                New Password
              </span>
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <button className="btn" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save New Password"}
            </button>
          </form>
        ) : forgotMode ? (
          <form onSubmit={handleForgotPassword} style={{ display: "grid", gap: 14 }}>
            <label>
              <span style={{ display: "block", fontWeight: 700, marginBottom: 6 }}>
                Admin Email
              </span>
              <input
                className="input"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="ladybosscleaners@outlook.com"
              />
            </label>
            <button className="btn" type="submit" disabled={loading}>
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError("");
              }}
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} style={{ display: "grid", gap: 14 }}>
            <label>
              <span style={{ display: "block", fontWeight: 700, marginBottom: 6 }}>
                Admin ID or Email
              </span>
              <input
                className="input"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin or ladybosscleaners@outlook.com"
              />
            </label>

            <label>
              <span style={{ display: "block", fontWeight: 700, marginBottom: 6 }}>
                Password
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(true);
                  setError("");
                }}
                style={{
                  background: "none",
                  border: 0,
                  color: "var(--teal)",
                  cursor: "pointer",
                  fontWeight: 600,
                  padding: 0,
                }}
              >
                Forgot password?
              </button>
            </div>

            <button className="btn" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
