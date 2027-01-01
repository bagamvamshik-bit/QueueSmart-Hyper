import Auth from "./Auth";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
import { QRCodeSVG } from "qrcode.react";
import "./style.css";
const base = import.meta.env.VITE_API_URL || "http://localhost:5000";
function App() {
  const [session, S] = useState(null),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [queue, Q] = useState({
      tickets: [],
      waiting: 0,
      active: 0,
      completed: 0,
      avg: 5,
    }),
    [services, V] = useState([]),
    [counters, C] = useState([]),
    [history, H] = useState([]),
    [analytics, A] = useState([]),
    [adminServices, D] = useState([]),
    [requests, setRequests] = useState([]);
  async function api(path, method = "GET", body) {
    const res = await fetch(base + "/api" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.message);
    return data;
  }
  async function refresh() {
    if (!session) return;
    try {
      const [q, v, c, h] = await Promise.all([
        api("/queue"),
        api("/services"),
        api("/counters"),
        api("/history"),
      ]);
      Q(q);
      V(v);
      C(c);
      H(h);
      if (session.role === "admin") {
        A(await api("/analytics"));
        D(await api("/admin/services"));
        setRequests(await api("/admin/employee-requests"));
      }
    } catch (e) {
      E(e.message);
    }
  }
  useEffect(() => {
    if (!session) return;
    refresh();
    const socket = io(base, { auth: { token: session.token } });
    if (session.role === "admin") socket.on("employees:changed", refresh);
    socket.on("queue:changed", refresh);
    socket.on("connect", refresh);
    const timer = setInterval(refresh, 15000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, [session]);
  async function run(fn) {
    B(true);
    E("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  function form(e, fn) {
    e.preventDefault();
    const el = e.currentTarget;
    const data = Object.fromEntries(new FormData(el));
    run(async () => {
      await fn(data);
      el.reset();
    });
  }
  const customer = session?.role === "customer",
    admin = session?.role === "admin";
  const pendingCount = requests.filter(
    (r) => r.approvalStatus === "pending",
  ).length;
  if (!session) {
    return <Auth api={api} onLogin={S} />;
  }
  return (
    <main>
      <header>
        <div>
          <small>SMART CAMPUS SERVICE DESK</small>
          <h1>QueueSmart Hyper</h1>
          <p>Digital tokens · Live service counters</p>
        </div>
        {session && (
          <nav>
            {session.name} · {session.role}
            {admin && (
              <article id="employee-requests" style={{ scrollMarginTop: 20 }}>
                <h2>Employee Registration Requests ({pendingCount} pending)</h2>
                {!requests.length && <p>No registration requests yet.</p>}
                {requests.map((r) => (
                  <article
                    key={r._id}
                    style={{ border: "1px solid #cbd5e1", marginBottom: 12 }}
                  >
                    <h3>{r.name}</h3>
                    <p>{r.email}</p>
                    <p>
                      Requested:{" "}
                      {r.requestedAt
                        ? new Date(r.requestedAt).toLocaleString()
                        : "—"}
                    </p>
                    <p>
                      Status: <strong>{r.approvalStatus.toUpperCase()}</strong>
                    </p>
                    {r.approvalStatus === "pending" && (
                      <div
                        style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
                      >
                        <button
                          disabled={busy}
                          style={{ background: "#15803d", color: "white" }}
                          onClick={() =>
                            run(() =>
                              api(
                                "/admin/employee-requests/" + r._id,
                                "PATCH",
                                { approvalStatus: "approved" },
                              ),
                            )
                          }
                        >
                          Approve
                        </button>
                        <button
                          disabled={busy}
                          style={{ background: "#b91c1c", color: "white" }}
                          onClick={() =>
                            run(() =>
                              api(
                                "/admin/employee-requests/" + r._id,
                                "PATCH",
                                { approvalStatus: "rejected" },
                              ),
                            )
                          }
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </article>
            )}
            {admin && (
              <button
                type="button"
                aria-label={`${pendingCount} pending employee requests`}
                onClick={() =>
                  document
                    .getElementById("employee-requests")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                🔔 Requests ({pendingCount})
              </button>
            )}
            <button
              onClick={() => {
                S(null);
                setRequests([]);
                E("");
              }}
            >
              Sign out
            </button>
          </nav>
        )}
      </header>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="stats">
        {[
          ["Waiting", queue.waiting],
          ["Serving", queue.active],
          ["Completed", queue.completed],
          ["Avg service", queue.avg + " min"],
        ].map(([k, v]) => (
          <article key={k}>
            <small>{k}</small>
            <h2>{v}</h2>
          </article>
        ))}
      </section>
      {customer ? (
        <article>
          <h2>Join queue</h2>
          <form onSubmit={(e) => form(e, (d) => api("/tickets", "POST", d))}>
            <label>
              Service
              <select name="service" required>
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={busy || !services.length}>Generate token</button>
          </form>
          <h2>Your active tokens</h2>
          {queue.tickets
            .filter((t) => t.mine)
            .map((t) => (
              <article key={t._id}>
                <h2>Q-{t.number}</h2>
                <p>
                  {t.service} · {t.status}
                </p>
                {t.status === "waiting" ? (
                  <>
                    <p>
                      Position {t.position} · Approx. {t.eta} min
                    </p>
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api("/tickets/" + t._id, "PATCH", {
                            status: "cancelled",
                          }),
                        )
                      }
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <p>Proceed to counter {t.counter}</p>
                )}
              </article>
            ))}
        </article>
      ) : (
        <article>
          <h2>Service counters</h2>
          <section className="columns">
            {counters.map((c) => {
              const t = queue.tickets.find(
                (t) => t.counter === c._id && t.status === "serving",
              );
              return (
                <article key={c._id}>
                  <h3>Counter {c._id}</h3>
                  {t ? (
                    <>
                      <p>
                        Q-{t.number} · {t.service}
                      </p>
                      {["completed", "skipped"].map((status) => (
                        <button
                          key={status}
                          disabled={busy}
                          onClick={() =>
                            run(() =>
                              api("/tickets/" + t._id, "PATCH", { status }),
                            )
                          }
                        >
                          {status}
                        </button>
                      ))}
                    </>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api("/counters/" + c._id + "/next", "POST", {}),
                        )
                      }
                    >
                      Call next
                    </button>
                  )}
                </article>
              );
            })}
          </section>
        </article>
      )}
      {admin && (
        <section className="columns">
          <article>
            <h2>Manage services</h2>
            <form onSubmit={(e) => form(e, (d) => api("/services", "POST", d))}>
              <input name="name" placeholder="New service" required />
              <button disabled={busy}>Add service</button>
            </form>
            {adminServices.map((s) => (
              <p key={s._id}>
                {s.name}{" "}
                <button
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      api("/services/" + s._id, "PATCH", {
                        enabled: !s.enabled,
                      }),
                    )
                  }
                >
                  {s.enabled ? "Disable" : "Enable"}
                </button>
              </p>
            ))}
          </article>
          <article>
            <h2>Add counter</h2>
            <form onSubmit={(e) => form(e, (d) => api("/counters", "POST", d))}>
              <input name="id" type="number" min="1" max="20" required />
              <button disabled={busy}>Add counter</button>
            </form>
          </article>
          <article>
            <h2>Service analytics</h2>
            {analytics.map((a) => (
              <div key={a._id}>
                <p>
                  {a._id}: {a.completed}/{a.total} completed
                </p>
                <progress max={a.total} value={a.completed} />
              </div>
            ))}
          </article>
          <article>
            <h2>Scan to join</h2>
            <QRCodeSVG value={window.location.origin} size={160} />
            <p>Use a reachable deployed URL for other devices.</p>
          </article>
        </section>
      )}
      <article>
        <h2>Live queue</h2>
        <Table rows={queue.tickets} />
      </article>
      <article>
        <h2>Token history</h2>
        <Table rows={history} />
      </article>
    </main>
  );
}
function Table({ rows }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Token</th>
            <th>Service</th>
            <th>Status</th>
            <th>Counter</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t._id}>
              <td>Q-{t.number}</td>
              <td>{t.service}</td>
              <td>{t.status}</td>
              <td>{t.counter || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No records yet.</p>}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
