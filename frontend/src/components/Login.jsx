import { useState } from "react";
import { login } from "../services/api";
import { ShieldAlert } from "lucide-react";

const DEMO_USERS = [
  { label: "Admin", code: "U10001" },
  { label: "Manager", code: "U10002" },
  { label: "Analyst", code: "U10003" },
  { label: "Auditor", code: "U10004" },
];

const DEMO_PASSWORD = "Password123!";

function Login({ onLogin, noticeMessage }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");

      const user = await login(email, password);
      onLogin(user);
    } catch (err) {
      console.error(err);
      const status = err.response?.status;
      if (status === 401) {
        setError("That username or password did not match. Try again.");
      } else if (status === 403) {
        setError(err.response?.data?.detail ?? "This account is inactive.");
      } else {
        setError("Cannot reach the API. Check that the backend is running.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoUser = (userCode) => {
    setEmail(userCode);
    setPassword(DEMO_PASSWORD);
    setError("");
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-logo">
            <ShieldAlert size={19} />
          </div>
          <div>
            <h1>RiskLens</h1>
            <p>Sign in to review risk cases.</p>
          </div>
        </div>

        {noticeMessage && (
          <div className="login-alert notice">
            <span>{noticeMessage}</span>
          </div>
        )}

        {error && (
          <div className="login-alert error">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group">
            <label htmlFor="username">Username or email</label>
            <input
              id="username"
              type="text"
              placeholder="U10001 or rahul@example.com"
              value={email}
              autoComplete="username"
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                autoComplete="current-password"
                required
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-submit-auth" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="demo-users-section">
          <span className="demo-label">Demo accounts</span>
          <p className="demo-help">
            All demo accounts use the password <code>{DEMO_PASSWORD}</code>
          </p>
          <div className="demo-chips">
            {DEMO_USERS.map((u) => (
              <button
                key={u.code}
                type="button"
                className="demo-chip-btn"
                onClick={() => fillDemoUser(u.code)}
              >
                <span>{u.label}</span>
                <span className="demo-code">{u.code}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="login-footer">Local demo environment</p>
      </div>
    </div>
  );
}

export default Login;
