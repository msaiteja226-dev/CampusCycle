import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [resendEmail, setResendEmail] = useState(user?.email || "");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const queryToken = searchParams.get("token");
    if (queryToken) {
      setToken(queryToken);
    }
  }, [searchParams]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      const res = await apiRequest("/api/auth/verify-email", {
        method: "POST",
        body: { token: token.trim() },
        token: "",
      });
      setStatusMsg(res.message || "Email verified successfully.");
      await refreshUser();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      const res = await apiRequest("/api/auth/resend-verification", {
        method: "POST",
        body: { email: resendEmail.trim() },
        token: "",
      });
      setStatusMsg(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="card auth-shell">
        <h1 style={{ marginTop: 0 }}>Verify College Email</h1>
        {user?.verifiedAt ? (
          <div className="alert alert-success">
            Your email is verified! <Link to="/">Browse marketplace</Link>
          </div>
        ) : (
          <p className="muted">
            Paste the verification token from your email (or server console log).
          </p>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {statusMsg && <div className="alert alert-success">{statusMsg}</div>}

        <form className="form-grid" onSubmit={handleVerify}>
          <div className="field">
            <label htmlFor="verify-token">Verification Token</label>
            <input
              id="verify-token"
              className="input"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token here"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Verify Email
          </button>
        </form>

        <hr style={{ margin: "1.5rem 0", border: "none", borderTop: "1px solid var(--border)" }} />

        <form className="form-grid" onSubmit={handleResend}>
          <div className="field">
            <label htmlFor="resend-email">Need a new link? Resend verification</label>
            <input
              id="resend-email"
              type="email"
              className="input"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="student@gmail.com"
              required
            />
          </div>
          <button type="submit" className="btn btn-secondary" disabled={busy}>
            Resend Verification Link
          </button>
        </form>
      </div>
    </div>
  );
}
