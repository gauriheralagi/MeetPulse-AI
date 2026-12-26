import { useState } from "react";
import {
  Mail,
  Lock,
  ArrowRight,
  Brain,
  Eye,
  EyeOff,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Login.css";

const LOGIN_API =
  "http://localhost/MeetPulse-AI/backend/api/login.php";

const RESET_API =
  "http://localhost/MeetPulse-AI/backend/api/forgot-password.php";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const openResetForm = () => {
    setShowReset(true);
    setResetEmail(email);
    setResetError("");
    setResetSuccess("");
  };

  const backToLogin = () => {
    setShowReset(false);
    setResetEmail("");
    setNewPassword("");
    setConfirmPassword("");
    setResetError("");
    setResetSuccess("");
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(LOGIN_API, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setError(result.message || "Invalid email or password.");
        return;
      }

      localStorage.setItem("meetpulse_logged_in", "true");
      localStorage.setItem("meetpulse_user", result.user.email);
      localStorage.setItem(
        "meetpulse_current_user",
        JSON.stringify(result.user)
      );

      navigate("/dashboard");
    } catch {
      setError(
        "Cannot connect to the backend. Make sure Apache is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    setResetError("");
    setResetSuccess("");

    if (!resetEmail.trim() || !newPassword || !confirmPassword) {
      setResetError("Please complete all fields.");
      return;
    }

    if (newPassword.length < 6) {
      setResetError("Password must contain at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetLoading(true);

    try {
      const response = await fetch(RESET_API, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: resetEmail.trim(),
          newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setResetError(
          result.message || "Unable to change password."
        );
        return;
      }

      setResetSuccess(
        "Password changed successfully. You can sign in now."
      );

      setPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setResetError(
        "Cannot connect to the backend. Make sure Apache and MySQL are running."
      );
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-left">
        <div className="login-brand">
          <div className="login-brand-icon">
            <Brain size={21} />
          </div>

          <div>
            <strong>MeetPulse</strong>
            <span>AI</span>
          </div>
        </div>

        <div className="login-content">
          <div className="login-badge">
            <span />
            AI-powered meeting intelligence
          </div>

          <h1>
            Turn every meeting
            <br />
            into <em>momentum.</em>
          </h1>

          <p>
            Capture conversations, uncover decisions, and keep
            your team moving forward with intelligent meeting
            insights.
          </p>

          <div className="login-features">
            <div>
              <span>01</span>
              <strong>Capture</strong>
              <small>Every important conversation</small>
            </div>

            <div>
              <span>02</span>
              <strong>Understand</strong>
              <small>AI-powered meeting insights</small>
            </div>

            <div>
              <span>03</span>
              <strong>Act</strong>
              <small>Never lose an action item</small>
            </div>
          </div>
        </div>

        <div className="login-footer">© 2026 MeetPulse AI</div>
      </div>

      <div className="login-right">
        <div className="login-card">
          <div className="login-heading">
            <span className="login-overline">
              {showReset ? "PASSWORD RECOVERY" : "WELCOME BACK"}
            </span>

            <h2>
              {showReset
                ? "Reset your password"
                : "Sign in to your workspace"}
            </h2>

            <p>
              {showReset
                ? "Create a new password for your account."
                : "Continue where you left off."}
            </p>
          </div>

          {showReset ? (
            <form onSubmit={handleResetPassword}>
              {resetError && (
                <div className="login-error">{resetError}</div>
              )}

              {resetSuccess && (
                <div className="login-success">{resetSuccess}</div>
              )}

              <div className="input-group">
                <label htmlFor="reset-email">Email address</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="reset-email"
                    type="email"
                    placeholder="you@example.com"
                    value={resetEmail}
                    onChange={(event) =>
                      setResetEmail(event.target.value)
                    }
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="input-group">
                <label htmlFor="new-password">New password</label>
                <div className="input-wrapper">
                  <Lock size={18} />
                  <input
                    id="new-password"
                    type="password"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(event) =>
                      setNewPassword(event.target.value)
                    }
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <div className="input-group">
                <label htmlFor="confirm-password">
                  Confirm password
                </label>
                <div className="input-wrapper">
                  <Lock size={18} />
                  <input
                    id="confirm-password"
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="login-submit"
                disabled={resetLoading}
              >
                {resetLoading
                  ? "Changing password..."
                  : "Change password"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin}>
              {error && (
                <div className="login-error">{error}</div>
              )}

              <div className="input-group">
                <label htmlFor="login-email">Email address</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="login-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="input-group">
                <div className="password-label">
                  <label htmlFor="login-password">
                    Password
                  </label>

                  <button
                    type="button"
                    onClick={openResetForm}
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="input-wrapper">
                  <Lock size={18} />

                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    autoComplete="current-password"
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword((value) => !value)
                    }
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="login-submit"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign in"}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>
          )}

          {showReset ? (
            <div className="login-bottom">
              <span>Remember your password?</span>
              <button type="button" onClick={backToLogin}>
                Back to sign in
              </button>
            </div>
          ) : (
            <>
              <div className="login-demo">
                <span>ACCOUNT LOGIN</span>
                <p>
                  Use the email and password you entered during
                  account creation.
                </p>
              </div>

              <div className="login-bottom">
                <span>Don't have an account?</span>
                <button
                  type="button"
                  onClick={() => navigate("/signup")}
                >
                  Create an account
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Login;