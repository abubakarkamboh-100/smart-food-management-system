import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { tokenStorage, notifications } from "../services/api";
import "./insights.css";

async function api(path, body) {
  const token = tokenStorage.get(),
    form = body instanceof FormData;
  const r = await fetch(
    (import.meta.env.VITE_API_BASE_URL || "") + "/api/lab/" + path,
    {
      method: body ? "POST" : "GET",
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(!form && body ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? body : JSON.stringify(body),
    },
  );
  if (r.ok && path.startsWith("qr/"))
    return URL.createObjectURL(await r.blob());
  const data = await r.json();
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Check inputs and account permissions.",
    );
  return data;
}
function Action({ run, children, label }) {
  const [message, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        set("");
        try {
          set(
            (await run(Object.fromEntries(new FormData(e.currentTarget)))) ||
              "",
          );
        } catch (err) {
          set(err.message);
        } finally {
          wait(false);
        }
      }}
    >
      {children}
      <button disabled={busy}>{busy ? "Working…" : label}</button>
      <output aria-live="polite">{message}</output>
    </form>
  );
}
export function Reset() {
  const token = location.hash.slice(1);
  return (
    <main className="lab">
      <article>
        <h1>Account recovery</h1>
        <Action
          label={token ? "Save password" : "Send reset link"}
          run={async (d) =>
            (await api(token ? "reset" : "forgot", token ? { ...d, token } : d))
              .message
          }
        >
          {token ? (
            <input
              name="password"
              type="password"
              required
              minLength="10"
              placeholder="New password"
            />
          ) : (
            <input
              name="email"
              type="email"
              required
              placeholder="Account email"
            />
          )}
        </Action>
        <Link to="/login">Back to sign in</Link>
      </article>
    </main>
  );
}
export function Track() {
  const { id, signature } = useParams(),
    [msg, set] = useState("Checking…");
  useEffect(() => {
    api("track/" + id + "/" + signature)
      .then((d) => set(d.status.replaceAll("_", " ")))
      .catch(() => set("Link unavailable"));
  }, [id, signature]);
  return (
    <main className="lab">
      <article>
        <h1>Delivery #{id}</h1>
        <h2>{msg}</h2>
      </article>
    </main>
  );
}
export function Alerts() {
  const { user } = useAuth(),
    [note, set] = useState(null);
  useEffect(() => {
    set(null);
    if (!user) return;
    let active = true;
    const refresh = () =>
      notifications
        .list()
        .then((d) => {
          if (active) set(d.find((x) => !x.is_read));
        })
        .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.id]);
  return note ? (
    <aside
      className="bg-emerald-950 text-white text-center text-sm p-2"
      role="status"
    >
      {note.title} · {note.body}{" "}
      <button
        className="ml-3 underline"
        onClick={() => notifications.markRead(note.id).then(() => set(null))}
      >
        Dismiss
      </button>
    </aside>
  ) : null;
}
function Forecast({ admin }) {
  const [data, set] = useState(null),
    [source, choose] = useState("BreadBasket • historical sales benchmark");
  useEffect(() => {
    api("benchmark")
      .then(set)
      .catch((e) => set({ notice: e.message }));
  }, []);
  return (
    <article>
      <h2>Demand forecast</h2>
      {admin && (
        <Action
          label="Use requests"
          run={async (d) => {
            set(await api("demand?" + new URLSearchParams(d)));
            choose(
              "Requests • " + (d.category || "All categories") + " • " + d.unit,
            );
          }}
        >
          <input name="category" placeholder="Category e.g. Bakery" />
          <input
            name="unit"
            required
            defaultValue="kg"
            aria-label="Quantity unit"
          />
        </Action>
      )}
      {admin && (
        <details>
          <summary>Import daily history with weather & events</summary>
          <p>
            CSV columns in order:
            date,city,category,unit,quantity,temperature,ramadan,eid,capacity,previous_donations.
            One series. Use 42–730 consecutive days and seven future rows with
            empty quantities. Use only context known at forecast time.
          </p>
          <Action
            label="Forecast CSV"
            run={async (d) => {
              const f = new FormData();
              f.append("file", d.file);
              set(await api("import", f));
              choose("Imported series • " + d.file.name);
            }}
          >
            <input type="file" required name="file" accept=".csv" />
          </Action>
        </details>
      )}
      <p>{source}</p>
      {data?.notice ||
        (!data ? (
          "Calculating…"
        ) : (
          <>
            <h3>
              7 days from {data.first_day} · {data.selected}
            </h3>
            <div className="bars">
              {data.forecast.map((n, i) => (
                <div key={i}>
                  <b>{n}</b>
                  <i
                    style={{
                      height: Math.max(
                        2,
                        (n / Math.max(1, ...data.forecast)) * 85,
                      ),
                    }}
                  />
                  Day {i + 1}
                </div>
              ))}
            </div>
            <p>
              Selected on validation MAE. Final {data.actual.length} of{" "}
              {data.history} days held out.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Method</th>
                  <th>MAE</th>
                  <th>RMSE</th>
                  <th>R²</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((m) => (
                  <tr key={m.model}>
                    <td>{m.model}</td>
                    <td>{m.mae}</td>
                    <td>{m.rmse}</td>
                    <td>{m.r2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Holdout · actual vs {data.selected}</h3>
            <svg
              viewBox="0 0 360 106"
              role="img"
              aria-label="Actual in green and prediction in orange"
            >
              {[
                data.actual,
                data.results.find((m) => m.model === data.selected).predictions,
              ].map((arr, i) => (
                <polyline
                  key={i}
                  fill="none"
                  stroke={i ? "#d57822" : "#077357"}
                  strokeWidth="2.4"
                  points={arr
                    .map((n, j) =>
                      [
                        4 + (j * 352) / (arr.length - 1),
                        100 -
                          (94 * n) /
                            Math.max(
                              1,
                              ...data.actual,
                              ...data.results.flatMap((x) => x.predictions),
                            ),
                      ].join(","),
                    )
                    .join(" ")}
                />
              ))}
            </svg>
            <p>Green · actual &nbsp; / &nbsp; Orange · forecast</p>
            <details>
              <summary>XGBoost • day one TreeSHAP contributions</summary>
              {Object.entries(data.shap).map(([k, v]) => (
                <p key={k}>
                  {k} <b>{v}</b>
                </p>
              ))}
            </details>
          </>
        ))}
    </article>
  );
}
function Sensors() {
  const [rows, set] = useState([]),
    [err, error] = useState("");
  const load = () =>
    api("readings")
      .then((x) => {
        set(x);
        error("");
      })
      .catch((e) => error(e.message));
  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <article>
      <h2>Chiller monitor</h2>
      <p>
        Single station · demo alert band 0–5 °C. Readings alone cannot establish
        food safety.
      </p>
      <Action
        label="Simulate reading"
        run={async (d) => {
          await api("simulate", d);
          await load();
        }}
      >
        {["temperature", "humidity", "kg"].map((n, i) => (
          <label key={n}>
            {["°C", "% RH", "kg"][i]}{" "}
            <input
              name={n}
              type="number"
              step="any"
              required
              defaultValue={[6, 65, 8][i]}
            />
          </label>
        ))}
      </Action>
      {err ||
        (!rows.length
          ? "Waiting for readings"
          : rows.slice(0, 5).map((r) => (
              <p key={r.id}>
                <b>{r.source}</b> · {new Date(r.recorded).toLocaleString()} ·{" "}
                {r.temperature}°C / {r.humidity}% / {r.kg} kg{" "}
                {(r.temperature > 5 || r.temperature < 0) && "⚠ Inspect"}
              </p>
            )))}
    </article>
  );
}
function Assistant() {
  const [reply, set] = useState("");
  const topics = [
    [
      "request donation food khana کھانا درخواست",
      "Verified NGOs can request a quantity in Available Food.",
      "تصدیق شدہ ادارے دستیاب کھانے کی فہرست سے درخواست دیں۔",
    ],
    [
      "pickup delivery volunteer rider task رضاکار ترسیل",
      "Accept a task in the volunteer dashboard and update its status after each handoff.",
      "رضاکار اپنے ڈیش بورڈ سے کام قبول کریں اور ہر مرحلے پر حالت بدلیں۔",
    ],
    [
      "storage expired expiry safety temperature خراب درجہ",
      "Check storage records and use-by time. Do not distribute expired food.",
      "ذخیرہ اور تاریخ چیک کریں۔ میعاد ختم ہونے پر خوراک تقسیم نہ کریں۔",
    ],
    [
      "forecast prediction demand مانگ پیشگوئی",
      "Only admins can switch the sales benchmark to stored requests.",
      "صرف منتظم اصل درخواستوں سے مانگ کی پیشگوئی کر سکتا ہے۔",
    ],
  ];
  return (
    <article>
      <h2>Help desk · English / اردو</h2>
      <p>Local TF-IDF guide for requests, delivery, storage and forecasts.</p>
      <Action
        label="Ask"
        run={async (d) => {
          const { topic } = await api(
            "guide?q=" + encodeURIComponent(d.question),
          );
          set(
            topic >= 0
              ? topics[topic][d.lang === "Urdu" ? 2 : 1]
              : "Try “pickup”, “food”, “forecast” or “storage”.",
          );
        }}
      >
        <input name="question" placeholder="How do I request food?" required />
        <select name="lang">
          <option>English</option>
          <option>Urdu</option>
        </select>
      </Action>
      <p dir="auto">{reply}</p>
    </article>
  );
}
export default function Insights() {
  const { user } = useAuth(),
    [dark, toggle] = useState(false),
    [photo, show] = useState(null),
    [matches, set] = useState(null),
    [qr, image] = useState("");
  const admin = user?.role === "admin";
  return (
    <div className={"lab " + (dark ? "night" : "")}>
      <header>
        <button style={{ float: "right" }} onClick={() => toggle(!dark)}>
          {dark ? "Light" : "Dark"}
        </button>
        <small>SMART FOOD / OPERATIONS</small>
        <h1>Distribution insights</h1>
        {!user && (
          <Link to="/login">
            Sign in to inspect a banana photo and track deliveries →
          </Link>
        )}
      </header>
      <div className="labgrid">
        <div>
          <Forecast admin={admin} />
          {(admin || user?.role === "food_provider") && (
            <article>
              <h2>NGO recommendations</h2>
              <p>
                Distance, urgency, capacity and preferences. Completion
                estimates require 40 resolved requests and adequate NGO history.
              </p>
              <Action
                label="Rank partners"
                run={async (d) => {
                  set(await api("partners/" + d.id));
                }}
              >
                <input
                  name="id"
                  type="number"
                  min="1"
                  placeholder="Listing ID"
                  required
                />
              </Action>
              {matches?.length === 0
                ? "No verified candidates"
                : matches?.map((m, i) => (
                    <details key={i}>
                      <summary>
                        {m.name} · {m.score}/100
                      </summary>
                      Weighted {m.weighted} · Completion estimate{" "}
                      {m.completion == null
                        ? "unavailable"
                        : m.completion + "%"}
                      <p>{m.reasons.join(" ")}</p>
                    </details>
                  ))}
            </article>
          )}
        </div>
        <div>
          {admin && <Sensors />}
          {user && (
            <>
              <article>
                <h2>Banana appearance</h2>
                <p>
                  Experimental MobileNetV2 classifier. Use one banana per photo.
                  Does not detect pathogens or determine edibility.
                </p>
                <Action
                  label="Inspect"
                  run={async (d) => {
                    show(null);
                    const f = new FormData();
                    f.append("file", d.file);
                    show(await api("photo", f));
                  }}
                >
                  <input
                    required
                    type="file"
                    name="file"
                    accept="image/jpeg,image/png,image/webp"
                  />
                </Action>
                {photo && (
                  <>
                    <img
                      alt="Grad-CAM"
                      src={"data:image/jpeg;base64," + photo.overlay}
                    />
                    <p>
                      Grad-CAM · Orange highlights evidence for the{" "}
                      {photo.score >= 50 ? "decay" : "fresh appearance"} class,
                      not a damage boundary.
                    </p>
                    <h3>Visible decay class score · {photo.score}%</h3>
                    <p>
                      Small test sample of {photo.evaluation.test} photos.
                      Confusion matrix (fresh, rotten){" "}
                      {JSON.stringify(photo.evaluation.matrix)}. Inspect
                      manually.
                    </p>
                  </>
                )}
              </article>
              <article>
                <h2>Delivery QR</h2>
                <p>Anyone with this code can see task status only.</p>
                <Action
                  label="Show code"
                  run={async (d) => {
                    image(await api("qr/" + d.id));
                  }}
                >
                  <input
                    name="id"
                    required
                    type="number"
                    min="1"
                    placeholder="Task ID"
                  />
                </Action>
                {qr && (
                  <img
                    width="200"
                    alt="Scan for current task status"
                    src={qr}
                  />
                )}
              </article>
            </>
          )}
          <article>
            <h2>Carbon scenario</h2>
            <p>
              Enter your own documented emission factor. This estimate excludes
              delivery emissions.
            </p>
            <Action
              label="Estimate"
              run={(d) =>
                (+d.kg * d.factor).toFixed(2) + " kg CO₂e potential savings"
              }
            >
              <input
                type="number"
                step="any"
                min="0"
                required
                name="kg"
                placeholder="Rescued kg"
              />
              <input
                type="number"
                step="any"
                min="0"
                required
                name="factor"
                placeholder="kg CO₂e per kg"
              />
            </Action>
          </article>
          <Assistant />
        </div>
      </div>
    </div>
  );
}
