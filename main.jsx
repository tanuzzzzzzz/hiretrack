import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  LayoutDashboard,
  BriefcaseBusiness,
  CalendarDays,
  FileSearch,
  Sun,
  Moon,
  Plus,
  X,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CheckCircle2,
  Send,
  MessagesSquare,
  LogOut,
  Download,
  ArrowRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import "@fontsource-variable/inter";
import "./style.css";

const stages = ["Applied", "Interview", "Selected", "Rejected"];
const pages = ["Overview", "Applications", "Calendar", "Resume match"];
const colors = ["#3868dc", "#8c59ce", "#008866", "#ca5467"];
const local = (d) =>
  new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const day = (n = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return local(d).slice(0, 10);
};
const pretty = (s) =>
  new Date(s + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
const sample = () =>
  [
    ["Linear", "Frontend Engineer", 1, 1],
    ["Razorpay", "Software Engineer Intern", 0],
    ["Figma", "Product Engineer", 1, 3],
    ["Stripe", "Backend Engineer", 0],
    ["Notion", "Full Stack Developer", 2],
    ["Vercel", "Frontend Developer", 3],
    ["Postman", "Platform Intern", 1, 8],
    ["Atlassian", "Graduate Engineer", 0],
    ["Canva", "Web Developer", 3],
    ["Slack", "Software Engineer", 0],
    ["Airbnb", "Frontend Intern", 3],
    ["Cred", "Python Developer", 0],
  ].map(([company, role, s, n], i) => ({
    id: i + 1,
    company,
    role,
    status: stages[s],
    applied: day(-[0, 0, 1, 2, 2, 2, 3, 5, 5, 6, 10, 13][i]),
    interview: n
      ? new Date(day(n) + (n === 3 ? "T15:00" : "T10:30")).toISOString()
      : null,
    location: ["Remote", "Bengaluru", "Remote", "Hyderabad"][i % 4],
    notes: "",
  }));
async function api(path, method = "GET", data) {
  const form = data instanceof FormData;
  const response = await fetch("/api/" + path, {
    method,
    body: form ? data : JSON.stringify(data),
    headers: form ? {} : { "Content-Type": "application/json" },
  });
  if (!response.headers.get("content-type")?.includes("json"))
    throw Error("API unavailable. Start the HireTrack server.");
  const result = await response.json();
  if (!response.ok)
    throw Error(
      Array.isArray(result.detail)
        ? result.detail[0].msg
        : result.detail || "Request failed",
    );
  return result;
}
function Logo({ company }) {
  return (
    <span
      className="logo"
      style={{
        background:
          [
            "#5566c9",
            "#2763d3",
            "#252831",
            "#7156d9",
            "#182233",
            "#33465a",
            "#f36d36",
          ][
            [
              "Linear",
              "Razorpay",
              "Figma",
              "Stripe",
              "Notion",
              "Vercel",
              "Postman",
            ].indexOf(company)
          ] || "#087c70",
      }}
    >
      {company[0]?.toUpperCase()}
    </span>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="flex justify-between items-center mb-5">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Activity({ jobs }) {
  const [days, setDays] = useState(7);
  const points = Array.from({ length: days }, (_, i) => {
    const d = day(i - days + 1);
    return {
      date: pretty(d),
      Applications: jobs.filter((j) => j.applied === d).length,
    };
  });
  return (
    <section>
      <div className="between">
        <h2>Application activity</h2>
        <select
          aria-label="Activity range"
          value={days}
          onChange={(e) => setDays(+e.target.value)}
        >
          {[7, 14, 30].map((n) => (
            <option key={n} value={n}>
              Last {n} days
            </option>
          ))}
        </select>
      </div>
      <div className="h-44 mt-5">
        <ResponsiveContainer>
          <AreaChart
            data={points}
            margin={{ right: 20, top: 8, bottom: 0, left: -34 }}
          >
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#12af89" stopOpacity=".32" />
                <stop offset="100%" stopColor="#12af89" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={9}
              minTickGap={12}
            />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                borderRadius: 12,
                borderColor: "var(--border)",
              }}
            />
            <Area
              type="monotone"
              dataKey="Applications"
              stroke="#0da480"
              strokeWidth={3}
              fill="url(#fill)"
              dot={{ r: 4, strokeWidth: 2, fill: "var(--card)" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
function Interviews({ items, open, more }) {
  return (
    <section>
      <div className="between mb-3">
        <h2>Upcoming interviews</h2>
        {more && (
          <button className="link" onClick={more}>
            Calendar <ArrowUpRight />
          </button>
        )}
      </div>
      {!items.length && (
        <p>No interviews scheduled. Add an interview date to an application.</p>
      )}
      {items.map((j) => {
        const d = new Date(j.interview),
          when = local(d).slice(0, 10);
        return (
          <button className="meeting" key={j.id} onClick={() => open(j)}>
            <span className="date">
              {pretty(when).split(" ")[0]}
              <b>{d.getDate()}</b>
            </span>
            <span className="flex-1 truncate">
              {j.company}
              <small>{j.role}</small>
            </span>
            <small>
              <Clock3 />
              {d.toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
              })}
            </small>
          </button>
        );
      })}
    </section>
  );
}
function Calendar({ jobs, open }) {
  const [month, setMonth] = useState(new Date());
  const y = month.getFullYear(),
    m = month.getMonth(),
    offset = new Date(y, m, 1).getDay();
  return (
    <section className="mb-5">
      <div className="between mb-5">
        <h2>
          {month.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })}
        </h2>
        <div className="flex gap-5">
          {[-1, 1].map((n) => (
            <button
              key={n}
              aria-label={n < 0 ? "Previous month" : "Next month"}
              onClick={() => setMonth(new Date(y, m + n, 1))}
            >
              {n < 0 ? <ChevronLeft /> : <ChevronRight />}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-7 text-center">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from(
          { length: offset + new Date(y, m + 1, 0).getDate() },
          (_, i) => {
            const d = local(new Date(y, m, i - offset + 1)).slice(0, 10);
            return (
              <div className={"cell " + (d === day() ? "today" : "")} key={d}>
                {i >= offset && (
                  <>
                    {i - offset + 1}
                    {jobs
                      .filter((j) => local(new Date(j.interview)).startsWith(d))
                      .map((j) => (
                        <button
                          className="truncate"
                          key={j.id}
                          onClick={() => open(j)}
                        >
                          {j.company}
                        </button>
                      ))}
                  </>
                )}
              </div>
            );
          },
        )}
      </div>
    </section>
  );
}
function Matcher() {
  const [result, set] = useState(null),
    [busy, setBusy] = useState(false);
  return (
    <section className="max-w-3xl mx-auto">
      <h2>Compare your resume with a job description</h2>
      <p>
        Text is processed on this server and is not saved by HireTrack. Use a
        text PDF (first five pages) or TXT under 2 MB.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          set(null);
          try {
            set(await api("match", "POST", new FormData(e.target)));
          } catch (err) {
            set(err.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Resume
          <input name="resume" type="file" accept=".pdf,.txt" required />
        </label>
        <label>
          Job description
          <textarea
            name="description"
            rows="7"
            required
            minLength="10"
            maxLength="15000"
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Comparing…" : "Compare text"}
        </button>
      </form>
      {typeof result === "string" ? (
        <p role="alert">{result}</p>
      ) : (
        result && (
          <div className="mt-6" aria-live="polite">
            <h2>{result.score}% text similarity</h2>
            <p>
              TF-IDF compares wording. This score cannot predict hiring
              decisions.
            </p>
            {["shared", "missing"].map((k) => (
              <div key={k}>
                <b>
                  {k === "shared"
                    ? "Shared terms"
                    : "Terms only in the description"}
                </b>
                <p>{result[k].join(" · ") || "None"}</p>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
}
function App() {
  const [user, setUser] = useState(null),
    [jobs, setJobs] = useState(sample),
    [page, go] = useState(0),
    [query, search] = useState(""),
    [status, filter] = useState("All statuses"),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [modal, show] = useState(null),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [ready, loaded] = useState(false);
  const close = () => {
    show(null);
    error("");
  };
  const navigate = (n) => {
    go(n);
    filter("All statuses");
    search("");
  };
  const demo = () => {
    setUser(null);
    setJobs(sample());
    navigate(0);
  };
  async function session(account) {
    setJobs(await api("jobs"));
    setUser(account.email);
    navigate(0);
  }
  useEffect(() => {
    api("me")
      .then(session)
      .catch((e) => {
        if (!e.message.includes("sign in")) error(e.message);
      })
      .finally(() => loaded(true));
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  async function run(action) {
    if (busy) return;
    wait(true);
    error("");
    try {
      await action();
      close();
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  const events = jobs
    .filter((j) => j.interview && j.status === "Interview")
    .sort((a, b) => new Date(a.interview) - new Date(b.interview));
  const upcoming = events.filter((j) => new Date(j.interview) >= new Date());
  const counts = stages.map((s) => jobs.filter((j) => j.status === s).length);
  const list =
    page === 0
      ? jobs.slice(0, 5)
      : jobs.filter(
          (j) =>
            (status === "All statuses" || j.status === status) &&
            [j.company, j.role, j.location]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        );
  const auth = typeof modal === "string";
  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (auth) return run(async () => session(await api(modal, "POST", data)));
    if (!data.company.trim() || !data.role.trim())
      return error("Enter a company and role.");
    data.interview =
      data.status === "Interview" && data.interview
        ? new Date(data.interview).toISOString()
        : null;
    run(async () => {
      const saved = user
        ? await api(
            modal.id ? "jobs/" + modal.id : "jobs",
            modal.id ? "PUT" : "POST",
            data,
          )
        : { ...data, id: modal.id || Date.now() };
      setJobs(
        [saved, ...jobs.filter((j) => j.id !== saved.id)].sort(
          (a, b) => b.applied.localeCompare(a.applied) || b.id - a.id,
        ),
      );
      search("");
      filter("All statuses");
    });
  }
  if (!ready) return <main>Loading workspace…</main>;
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            <i>
              <Layers />
            </i>
            HireTrack
          </div>
          <nav>
            {pages.map((label, i) => {
              const Icon = [
                LayoutDashboard,
                BriefcaseBusiness,
                CalendarDays,
                FileSearch,
              ][i];
              return (
                <button
                  key={i}
                  className={page === i ? "active" : ""}
                  onClick={() => navigate(i)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="flex items-center gap-4">
            <button aria-label="Toggle theme" onClick={() => theme(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            {user ? (
              <button
                title={user}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("logout", "POST");
                    demo();
                  })
                }
              >
                <LogOut />
                Sign out
              </button>
            ) : (
              <button className="signin" onClick={() => show("login")}>
                Sign in <ArrowRight />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="between title">
          <div>
            <small>{user || "Demo workspace · Changes reset on reload"}</small>
            <h1>{page === 0 ? "Application overview" : pages[page]}</h1>
          </div>
          {page !== 3 && (
            <button
              className="primary"
              onClick={() =>
                show({ status: page === 2 ? "Interview" : "Applied" })
              }
            >
              <Plus />
              Add application
            </button>
          )}
        </div>
        {err && !modal && <p role="alert">{err}</p>}
        {page === 0 && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5 mb-5">
              {["Total applications", "Applied", "Interviews", "Selected"].map(
                (label, i) => {
                  const Icon = [
                    BriefcaseBusiness,
                    Send,
                    MessagesSquare,
                    CheckCircle2,
                  ][i];
                  return (
                    <button
                      className="stat"
                      key={i}
                      onClick={() => {
                        navigate(1);
                        if (i) filter(stages[i - 1]);
                      }}
                    >
                      <span>
                        <small>{label}</small>
                        <strong>{[jobs.length, ...counts][i]}</strong>
                      </span>
                      <i style={{ color: ["#0b9677", ...colors][i] }}>
                        <Icon />
                      </i>
                    </button>
                  );
                },
              )}
            </div>
            <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5 mb-5">
              <Activity jobs={jobs} />
              <Interviews
                items={upcoming.slice(0, 3)}
                open={show}
                more={() => navigate(2)}
              />
            </div>
          </>
        )}
        {page === 2 && (
          <>
            <Calendar jobs={events} open={show} />
            <Interviews items={upcoming} open={show} />
          </>
        )}
        {page === 3 && <Matcher />}
        {page < 2 && (
          <section className="listing">
            <div className="between">
              {page === 0 ? (
                <>
                  <h2>Recent applications</h2>
                  <button className="link" onClick={() => navigate(1)}>
                    View all <ArrowRight />
                  </button>
                </>
              ) : (
                <>
                  <input
                    type="search"
                    aria-label="Search"
                    placeholder="Search company, role or location"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <select
                    aria-label="Filter by status"
                    value={status}
                    onChange={(e) => filter(e.target.value)}
                  >
                    {["All statuses", ...stages].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </>
              )}
            </div>
            <div className="row labels">
              <span>Company</span>
              <span>Role</span>
              <span>Location</span>
              <span>Date applied</span>
              <span>Status</span>
            </div>
            {list.map((j) => (
              <button key={j.id} className="row" onClick={() => show(j)}>
                <span>
                  <Logo company={j.company} />
                  {j.company}
                </span>
                <span>{j.role}</span>
                <span>{j.location || "—"}</span>
                <span>
                  {pretty(j.applied)}, {j.applied.slice(0, 4)}
                </span>
                <span>
                  <b
                    className="badge"
                    style={{ color: colors[stages.indexOf(j.status)] }}
                  >
                    {j.status}
                  </b>
                </span>
                <ChevronRight />
              </button>
            ))}
            {!list.length && (
              <p>
                {jobs.length
                  ? "No matching applications. Try another search or status."
                  : "Add your first application to start tracking."}
              </p>
            )}
          </section>
        )}
      </main>
      {modal && (
        <Modal
          title={
            auth
              ? modal === "login"
                ? "Sign in"
                : "Create account"
              : modal.id
                ? "Edit application"
                : "Add application"
          }
          close={close}
        >
          <form onSubmit={save}>
            {auth ? (
              <>
                <p>
                  Use a personal workspace to save your applications. Demo
                  entries stay separate.
                </p>
                <label>
                  Email
                  <input type="email" name="email" required />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    minLength="8"
                    maxLength="128"
                    placeholder="At least 8 characters"
                    required
                  />
                </label>
                <button disabled={busy} className="primary">
                  {modal === "login" ? "Sign in" : "Create account"}
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    error("");
                    show(modal === "login" ? "register" : "login");
                  }}
                >
                  {modal === "login" ? "Create account" : "Back to sign in"}
                </button>
              </>
            ) : (
              <Editor
                job={modal}
                busy={busy}
                remove={() => {
                  if (confirm("Delete this application?"))
                    run(async () => {
                      if (user) await api("jobs/" + modal.id, "DELETE");
                      setJobs(jobs.filter((j) => j.id !== modal.id));
                    });
                }}
              />
            )}
            {err && <p role="alert">{err}</p>}
          </form>
        </Modal>
      )}
    </>
  );
}
function Editor({ job, busy, remove }) {
  const [status, set] = useState(job.status);
  const when = job.interview && new Date(job.interview);
  function exportEvent() {
    const stamp = (d) =>
      d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//HireTrack//EN",
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@hiretrack",
      "DTSTAMP:" + stamp(new Date()),
      "DTSTART:" + stamp(when),
      "DTEND:" + stamp(new Date(+when + 3600000)),
      "SUMMARY:Interview at " + job.company.replace(/[\\,;\r\n]/g, " "),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-PT30M",
      "DESCRIPTION:Interview in 30 minutes",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
    a.download = "interview.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <label>
        Company
        <input
          name="company"
          maxLength="100"
          required
          defaultValue={job.company}
        />
      </label>
      <label>
        Role
        <input name="role" maxLength="120" required defaultValue={job.role} />
      </label>
      <label>
        Location
        <input name="location" maxLength="100" defaultValue={job.location} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          Date applied
          <input
            type="date"
            name="applied"
            required
            defaultValue={job.applied || day()}
          />
        </label>
        <label>
          Status
          <select
            name="status"
            value={status}
            onChange={(e) => set(e.target.value)}
          >
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {status === "Interview" && (
        <>
          <label>
            Interview time (local)
            <input
              name="interview"
              type="datetime-local"
              defaultValue={when ? local(when) : ""}
            />
          </label>
          {when && (
            <button type="button" className="link" onClick={exportEvent}>
              <Download />
              Export saved time · 30 min reminder
            </button>
          )}
        </>
      )}
      <label>
        Notes
        <textarea name="notes" maxLength="5000" defaultValue={job.notes} />
      </label>
      <div className="between">
        <button disabled={busy} className="primary">
          Save application
        </button>
        {job.id && (
          <button
            disabled={busy}
            type="button"
            className="text-red-500"
            onClick={remove}
          >
            Delete
          </button>
        )}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
