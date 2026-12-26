import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Brain,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

function Signup() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((currentData) => ({
      ...currentData,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

 const handleSubmit = async (event) => {
  event.preventDefault();

  setError("");
  setSuccess("");

  if (
    !formData.name.trim() ||
    !formData.email.trim() ||
    !formData.password ||
    !formData.confirmPassword
  ) {
    setError("Please fill in all fields.");
    return;
  }

  const emailPattern =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(formData.email.trim())) {
    setError("Please enter a valid email address.");
    return;
  }

  if (formData.password.length < 6) {
    setError(
      "Password must contain at least 6 characters."
    );
    return;
  }

  if (
    formData.password !==
    formData.confirmPassword
  ) {
    setError("Passwords do not match.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(
      "http://localhost/MeetPulse-AI/backend/api/signup.php",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      setError(
        result.message || "Unable to create account."
      );
      setLoading(false);
      return;
    }

    setSuccess(
      "Account created successfully! Redirecting to sign in..."
    );

    setLoading(false);

    setTimeout(() => {
      navigate("/login");
    }, 1200);
  } catch {
    setError(
      "Cannot connect to the backend. Make sure Apache is running."
    );
    setLoading(false);
  }
};

  return (
    <div className="auth-page">

      <div className="auth-brand-section">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <Brain size={28} />
          </div>

          <div>
            <h2>MeetPulse</h2>
            <span>AI</span>
          </div>
        </div>

        <div className="auth-brand-content">
          <div className="auth-badge">
            <ShieldCheck size={15} />
            Start your meeting intelligence journey
          </div>

          <h1>
            Make meetings
            <br />
            <span>actually productive.</span>
          </h1>

          <p>
            Create your MeetPulse AI account and
            transform the way you capture, analyze
            and follow up on meetings.
          </p>
        </div>

        <div className="auth-footer-text">
          Intelligent meetings. Better outcomes.
        </div>
      </div>

      <div className="auth-form-section">
        <div className="auth-form-container">

          <div className="mobile-logo">
            <div className="auth-brand-icon">
              <Brain size={25} />
            </div>

            <strong>
              MeetPulse<span> AI</span>
            </strong>
          </div>

          <div className="auth-heading">
            <p className="auth-eyebrow">
              GET STARTED
            </p>

            <h1>
              Create your account
            </h1>

            <p>
              Start making your meetings more productive.
            </p>
          </div>

          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          {success && (
            <div className="auth-success">
              {success}
            </div>
          )}

          <form
            className="auth-form"
            onSubmit={handleSubmit}
          >
            <div className="form-group">
              <label htmlFor="name">
                Full name
              </label>

              <div className="input-wrapper">
                <User size={18} />

                <input
                  id="name"
                  type="text"
                  name="name"
                  placeholder="Enter your name"
                  value={formData.name}
                  onChange={handleChange}
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="email">
                Email address
              </label>

              <div className="input-wrapper">
                <Mail size={18} />

                <input
                  id="email"
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">
                Password
              </label>

              <div className="input-wrapper">
                <Lock size={18} />

                <input
                  id="password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  name="password"
                  placeholder="Minimum 6 characters"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPassword((current) => !current)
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

            <div className="form-group">
              <label htmlFor="confirmPassword">
                Confirm password
              </label>

              <div className="input-wrapper">
                <Lock size={18} />

                <input
                  id="confirmPassword"
                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }
                  name="confirmPassword"
                  placeholder="Enter your password again"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowConfirmPassword(
                      (current) => !current
                    )
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="auth-primary-button"
              disabled={loading}
            >
              {loading
                ? "Creating account..."
                : "Create account"}

              {!loading && (
                <ArrowRight size={18} />
              )}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account?

            <Link to="/login">
              Sign in
            </Link>
          </p>

          <p className="auth-security">
            <ShieldCheck size={14} />
            Your information is securely stored.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Signup;