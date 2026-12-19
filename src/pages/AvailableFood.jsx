import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { donations } from "../services/api";
import { useAuth } from "../contexts/AuthContext";

export function Listings({ limit = Infinity }) {
  const [items, set] = useState(null),
    [q, search] = useState(""),
    [error, fail] = useState(""),
    [msg, notify] = useState({});
  const { user } = useAuth();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const r = await fetch(
          (import.meta.env.VITE_API_BASE_URL || "") + "/api/lab/directory",
        );
        if (!r.ok) throw Error();
        const data = await r.json();
        if (active) {
          set(data);
          fail("");
        }
      } catch {
        if (active) fail("Directory unavailable. Retrying in 20 seconds.");
      }
    }
    refresh();
    const timer = setInterval(refresh, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const rows = items
    ?.filter((x) =>
      (x.name + " " + x.category).toLowerCase().includes(q.toLowerCase()),
    )
    .slice(0, limit);
  return (
    <section className="mt-6">
      {limit === Infinity && (
        <input
          type="search"
          placeholder="Search food or category"
          className="w-full p-4 rounded-xl border mb-5"
          onChange={(e) => search(e.target.value)}
        />
      )}
      {error ||
        (!items
          ? "Loading listings…"
          : !rows.length
            ? "No matching surplus available. Check back later."
            : null)}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {!error &&
          rows?.map((x) => (
            <article
              key={x.id}
              className="rounded-2xl bg-white shadow-sm border p-6 space-y-3"
            >
              <small className="text-primary font-bold">
                #{x.id} · {x.category}
              </small>
              <h2 className="font-bold text-2xl">{x.name}</h2>
              <b>
                {x.quantity} {x.unit}
              </b>
              <p>Use by {new Date(x.expires).toLocaleString()}</p>
              <p>Storage • {x.storage || "Check with provider"}</p>
              <p>Allergens • {x.allergens || "Unknown"}</p>
              {user?.role === "ngo" ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    let message = "Request submitted. See your NGO dashboard.";
                    try {
                      await donations.create({
                        surplus_food_id: x.id,
                        unit: x.unit,
                        requested_quantity: +e.currentTarget.qty.value,
                      });
                    } catch (err) {
                      message = err.message;
                    }
                    notify((m) => ({ ...m, [x.id]: message }));
                  }}
                >
                  <input
                    className="border p-2 rounded w-24"
                    name="qty"
                    required
                    type="number"
                    step=".001"
                    min=".001"
                    max={x.quantity}
                    defaultValue={x.quantity}
                  />
                  <button className="bg-primary rounded text-white p-2 ml-2">
                    Request
                  </button>
                  <p role="status">{msg[x.id]}</p>
                </form>
              ) : (
                <Link
                  className="text-primary font-bold"
                  to={user ? "/insights" : "/login"}
                >
                  {user ? "Open insights" : "Sign in as a verified NGO"}
                </Link>
              )}
            </article>
          ))}
      </div>
    </section>
  );
}
export default function AvailableFood() {
  return (
    <main className="bg-cream min-h-screen py-16">
      <div className="mx-auto max-w-6xl px-5">
        <h1 className="font-bold text-4xl text-dark-green">Available food</h1>
        <p className="mt-3">
          Active listings in expiry order. Only verified NGOs can request food.
        </p>
        <Listings />
      </div>
    </main>
  );
}
