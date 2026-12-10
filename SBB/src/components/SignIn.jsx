
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import {
  checkSuperAdminPassword,
  isSuperAdminEmail,
  SUPER_ADMIN,
} from "../data/superAdmin";
import AuthShell from "./AuthShell";

function SignIn() {
  const navigate = useNavigate();
  const { signIn } = useApp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Django API URL
  const API_URL =
    "https://sbb-bookkeeping-records-be2.onrender.com/SBB/v1/api/signin";

  useEffect(() => {
    document.title = "Sign In · Bookkeeply";
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    // --------------------------------
    // 1. Validate required fields
    // --------------------------------

    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }

    // --------------------------------
    // 2. Validate email
    // --------------------------------

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    // --------------------------------
    // 3. Validate password
    // --------------------------------

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    // --------------------------------
    // 4. Super admin login
    // --------------------------------

    if (isSuperAdminEmail(email.trim())) {
      if (!checkSuperAdminPassword(password)) {
        setError("That super admin password is not correct.");
        return;
      }

      setSubmitting(true);

      try {
        signIn({
          userid: SUPER_ADMIN.userid,
          first_name: SUPER_ADMIN.first_name,
          last_name: SUPER_ADMIN.last_name,
          email: SUPER_ADMIN.email,
          platform_role: "super_admin",
        });

        navigate("/admin", { replace: true });
      } catch (err) {
        console.error("Super admin login error:", err);
        setError("Unable to sign in. Please try again.");
        setSubmitting(false);
      }

      return;
    }

    // --------------------------------
    // 5. Business user login
    // --------------------------------

    try {
      setSubmitting(true);

      // Prepare login data
      const loginData = {
        email: email.trim(),
        password: password,
      };

      // Send POST request to Django
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify(loginData),
      });

      // Read API response
      const data = await response.json();

      // --------------------------------
      // 6. Handle authentication errors
      // --------------------------------

      if (!response.ok) {
        throw new Error(
          data.detail ||
          data.error ||
          "Invalid email or password."
        );
      }

      // --------------------------------
      // 7. Get JWT access token
      // --------------------------------

      const accessToken = data.access;

      if (!accessToken) {
        throw new Error(
          "Login response did not contain an access token."
        );
      }

      // --------------------------------
      // 8. Decode JWT payload
      // --------------------------------

      const tokenParts = accessToken.split(".");

      if (tokenParts.length !== 3) {
        throw new Error("Invalid authentication token.");
      }

      const base64 = tokenParts[1]
        .replace(/-/g, "+")
        .replace(/_/g, "/");

      const paddedBase64 = base64.padEnd(
        base64.length + (4 - (base64.length % 4)) % 4,
        "="
      );

      const tokenPayload = JSON.parse(
        atob(paddedBase64)
      );

      // --------------------------------
      // 9. Prepare authenticated user
      // --------------------------------

      const authenticatedUser = {
        userid: tokenPayload.userid,
        email: tokenPayload.email || email.trim(),
        access: accessToken,
        access_token: accessToken,
        authenticated: true,
      };

      if (!authenticatedUser.userid) {
        throw new Error(
          "User ID was not found in the authentication token."
        );
      }

      // --------------------------------
      // 10. Save user in AppContext
      // --------------------------------

      signIn(authenticatedUser);

      console.log("Login successful:", {
        userid: authenticatedUser.userid,
        email: authenticatedUser.email,
      });

      // --------------------------------
      // 11. Redirect to application
      // --------------------------------

      navigate("/app", { replace: true });

    } catch (err) {
      console.error("Sign in error:", err);

      setError(
        err.message ||
        "Unable to connect to the server. Please try again."
      );

    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h1>Welcome Back</h1>

        <p className="auth-lead">
          Sign in to your account
        </p>

        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="signin-email">
            Email address
          </label>

          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@business.com"
            disabled={submitting}
          />

          <label htmlFor="signin-password">
            Password
          </label>

          <input
            id="signin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            disabled={submitting}
          />

          <button
            className="auth-submit"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className="auth-hint">
          Sign in using your registered email address and password.
        </p>

        <p className="auth-footer">
          Don't have an account?
          <Link to="/signup"> Create Account</Link>
        </p>

        <p className="auth-footer">
          <Link to="/">← Back to home</Link>
        </p>
      </div>
    </AuthShell>
  );
}

export default SignIn;
