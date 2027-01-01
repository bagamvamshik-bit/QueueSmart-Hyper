import React, { useState } from "react";

const portals = [
  "Customer Login",
  "Customer Registration",
  "Employee Login",
  "Employee Registration",
  "Admin Login",
];

export default function Auth({ api, onLogin }) {
  const [page, setPage] = useState("Customer Login");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const registration = page.includes("Registration");

  const role = page.startsWith("Customer")
    ? "customer"
    : page.startsWith("Employee")
      ? "employee"
      : "admin";

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    const data = Object.fromEntries(new FormData(e.currentTarget));

    try {
      if (registration && data.password !== data.confirmPassword) {
        throw new Error("Passwords do not match");
      }

      // Employee registration request

      if (registration && role === "employee") {
        const result = await api("/register/employee", "POST", data);

        // Never automatically log in an employee

        if (result.approvalStatus !== "pending" || result.token) {
          throw new Error(
            "Registration approval configuration error. Please contact the administrator.",
          );
        }

        setPage("Employee Login");

        setSuccess(
          "Your registration request has been sent to the administrator. " +
            "Please wait for approval before logging in.",
        );

        return;
      }

      // Customer registration or normal login

      const endpoint = registration ? "/register" : "/login";

      const result = await api(endpoint, "POST", { ...data, role });

      if (result.role !== role) {
        throw new Error("Select the correct login portal");
      }

      if (!result.token) {
        throw new Error("Login session could not be created");
      }

      onLogin(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-sidebar">
        <div className="brand">
          <div className="brand-logo">Q</div>
          <h2>QueueSmart</h2>
          <p>Smart Queue Management</p>
        </div>

        <div className="portal-label">SELECT YOUR PORTAL</div>

        <nav className="portal-navigation">
          {portals.map((portal) => (
            <button
              key={portal}
              type="button"
              className={
                page === portal ? "portal-button active" : "portal-button"
              }
              disabled={loading}
              onClick={() => {
                setPage(portal);
                setError("");
                setSuccess("");
              }}
            >
              {portal}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">QueueSmart Hyper © 2027</div>
      </aside>

      <section className="auth-content">
        <div className="auth-card">
          <div className="auth-avatar">
            {role === "admin" ? "A" : role === "employee" ? "E" : "C"}
          </div>

          <h1>{page}</h1>

          <p className="auth-subtitle">
            {registration
              ? role === "employee"
                ? "Submit your registration for administrator approval."
                : "Create your QueueSmart account"
              : "Welcome back! Sign in to continue."}
          </p>

          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div
              className="auth-success"
              role="status"
              style={{
                background: "#ecfdf5",
                color: "#166534",
                border: "1px solid #86efac",
                borderRadius: "8px",
                padding: "14px",
                marginBottom: "18px",
                fontSize: "14px",
                lineHeight: "1.6",
              }}
            >
              <strong>Registration Request Submitted</strong>

              <p>{success}</p>

              <strong>Status: Pending Approval</strong>
            </div>
          )}

          <form key={page} onSubmit={handleSubmit}>
            {registration && (
              <label>
                Full Name
                <input
                  name="name"
                  placeholder="Enter your full name"
                  maxLength={80}
                  required
                />
              </label>
            )}

            <label>
              Email Address
              <input
                type="email"
                name="email"
                placeholder="Enter your email"
                autoComplete="email"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                autoComplete={
                  registration ? "new-password" : "current-password"
                }
                minLength={8}
                required
              />
            </label>

            {registration && (
              <label>
                Confirm Password
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Confirm your password"
                  autoComplete="new-password"
                  required
                />
              </label>
            )}

            {page === "Employee Registration" && (
              <label>
                Employee Invitation Code
                <input
                  type="password"
                  name="inviteCode"
                  placeholder="Enter invitation code"
                  required
                />
              </label>
            )}

            {page === "Employee Registration" && (
              <div
                style={{
                  background: "#fff7ed",
                  color: "#9a3412",
                  border: "1px solid #fed7aa",
                  padding: "12px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  lineHeight: "1.5",
                }}
              >
                Your registration will be reviewed by the administrator. You
                cannot access the employee dashboard until your request is
                approved.
              </div>
            )}

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : registration
                  ? role === "employee"
                    ? "Send Registration Request"
                    : "Create Account"
                  : "Sign In"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
