
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  BookOpen, Plus, Search, MapPin, LogIn,
  LogOut, Trash2, X, ShieldCheck, Copy, Check, Shuffle
} from "lucide-react";
import "./style.css";
import QuoteConfetti from "./QuoteConfetti.jsx";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

const GUEST_EMAIL = "gast@hetgrotequoteboek.nl";



function ThemePicker({ theme, setTheme }) {
  return (
    <div className="theme-picker" role="group" aria-label="Weergave">
      <button type="button" aria-pressed={theme === "light"} onClick={() => setTheme("light")}>Licht</button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>Donker</button>
    </div>
  );
}

function App() {
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const browserColor = document.querySelector('meta[name="theme-color"]');
    if (browserColor) browserColor.content = theme === "dark" ? "#141622" : "#f6f7fb";
    try {
      localStorage.setItem("quoteboek-theme", theme);
    } catch {}
  }, [theme]);

  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [highlightedId, setHighlightedId] = useState(null);
  const [copyStatus, setCopyStatus] = useState(null);
  const quoteNotes = useRef(new Map());

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    location: "", quote: ""
  });
  const [saving, setSaving] = useState(false);
  const [confetti, setConfetti] = useState(null);
  const [notice, setNotice] = useState("");
  const [session, setSession] = useState(null);

  const [accessCode, setAccessCode] = useState("");
  const [guestBusy, setGuestBusy] = useState(false);

  const [showAdmin, setShowAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);

  const isAdmin = Boolean(
    session?.user?.app_metadata?.role === "admin"
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, next) => setSession(next)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadQuotes() {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("quotes")
      .select("id, location, quote")
      .order("created_at", { ascending: false });

    if (error) {
      setNotice("Quotes laden lukte niet: " + error.message);
    } else {
      setQuotes(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (!supabase) return;

    if (!session) {
      setQuotes([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    loadQuotes();
  }, [session]);

  async function guestLogin(e) {
    e.preventDefault();

    if (!supabase) {
      setNotice("De database is nog niet gekoppeld.");
      return;
    }

    setGuestBusy(true);
    setNotice("");

    const { error } = await supabase.auth.signInWithPassword({
      email: GUEST_EMAIL,
      password: accessCode
    });

    setGuestBusy(false);

    if (error) {
      setNotice("De toegangscode klopt niet. Probeer het opnieuw.");
    } else {
      setAccessCode("");
      setNotice("");
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return quotes;

    return quotes.filter(q =>
      [q.location, q.quote].some(
        v => (v || "").toLowerCase().includes(term)
      )
    );
  }, [quotes, search]);

  useEffect(() => {
    if (!confetti) return;
    const timeout = window.setTimeout(() => setConfetti(null), 1750);
    return () => window.clearTimeout(timeout);
  }, [confetti]);

  function surpriseQuote() {
    const alternatives = filtered.filter(quote => quote.id !== highlightedId);
    const pool = alternatives.length ? alternatives : filtered;
    if (!pool.length) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const note = quoteNotes.current.get(picked.id);
    setHighlightedId(picked.id);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    note?.scrollIntoView?.({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
    note?.focus({ preventScroll: true });
  }

  async function copyQuote(quote) {
    try {
      await navigator.clipboard.writeText(quote.quote);
      setCopyStatus({ id: quote.id, ok: true });
    } catch {
      setCopyStatus({ id: quote.id, ok: false });
    }
  }

  async function submitQuote(e) {
    e.preventDefault();

    if (!supabase || !session) {
      return setNotice("Log eerst in om een quote toe te voegen.");
    }

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("quotes").insert({
      // The database still requires a non-empty legacy person field.
      person: "Anoniem",
      location: form.location.trim() || null,
      quote: form.quote.trim()
    });

    setSaving(false);

    if (error) {
      setNotice("Toevoegen lukte niet: " + error.message);
    } else {
      setForm({
        location: "", quote: ""
      });
      setShowForm(false);
      setNotice("Je quote staat in het grote quote boek!");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setConfetti(previous => ({ id: (previous?.id ?? 0) + 1 }));
      }
      loadQuotes();
    }
  }

  async function adminLogin(e) {
    e.preventDefault();

    if (!supabase) {
      return setNotice("De database is nog niet gekoppeld.");
    }

    setAdminBusy(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword
    });

    setAdminBusy(false);

    if (error) {
      setNotice("Inloggen niet gelukt: " + error.message);
    } else {
      setShowAdmin(false);
      setAdminPassword("");
      setNotice("Je bent ingelogd.");
    }
  }

  async function deleteQuote(id) {
    if (!confirm("Weet je zeker dat je deze quote wilt verwijderen?")) {
      return;
    }

    const { error } = await supabase
      .from("quotes")
      .delete()
      .eq("id", id);

    if (error) {
      setNotice("Verwijderen lukte niet: " + error.message);
    } else {
      setNotice("Quote verwijderd.");
      loadQuotes();
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setNotice("");
  }

  if (!session) {
    return (
    <div className="app-shell">
        <div className="modal-backdrop">
          <form className="modal admin-modal" onSubmit={guestLogin}>
            <div className="login-theme">
              <ThemePicker theme={theme} setTheme={setTheme} />
            </div>
            <h2>Het grote quoteboek</h2>
            <p className="modal-intro">
              Vul de toegangscode in om het boek te openen.
            </p>

            <label>
              Toegangscode
              <input
                type="password"
                required
                value={accessCode}
                onChange={e => setAccessCode(e.target.value)}
                placeholder="Vul de toegangscode in"
              />
            </label>

            <button
              className="primary-button full"
              disabled={guestBusy}
            >
              <LogIn size={17} />
              {guestBusy ? "Even controleren…" : "Naar het quote boek"}
            </button>

            {notice && <div className="notice">{notice}</div>}

            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowAdmin(true)}
            >
              <ShieldCheck size={16} /> Inloggen als beheerder
            </button>
          </form>
        </div>

        {showAdmin && (
          <div
            className="modal-backdrop"
            onMouseDown={e =>
              e.target === e.currentTarget && setShowAdmin(false)
            }
          >
            <form className="modal admin-modal" onSubmit={adminLogin}>
              <button
                type="button"
                className="close"
                aria-label="Sluiten"
                onClick={() => setShowAdmin(false)}
              >
                <X />
              </button>

              <h2>Inloggen als beheerder</h2>

              <label>
                E-mailadres
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={e => setAdminEmail(e.target.value)}
                  placeholder="Beheerders e-mailadres"
                />
              </label>

              <label>
                Wachtwoord
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={e => setAdminPassword(e.target.value)}
                  placeholder="Wachtwoord"
                />
              </label>

              <button className="primary-button full" disabled={adminBusy}>
                <LogIn size={17} />
                {adminBusy ? "Bezig…" : "Inloggen"}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      {confetti && <QuoteConfetti key={confetti.id} />}
      <header className="hero">
        <div className="topline">
          <span className="brand">
            <BookOpen size={18} aria-hidden="true" /> Quoteboek
          </span>

          <div className="top-actions">
            <ThemePicker theme={theme} setTheme={setTheme} />
            <button
              className="admin-link"
              onClick={() => isAdmin ? logout() : setShowAdmin(true)}
            >
              {isAdmin ? (
                <><LogOut size={16} aria-hidden="true" /> Uitloggen</>
              ) : (
                <><ShieldCheck size={16} aria-hidden="true" /> Admin</>
              )}
            </button>
          </div>
        </div>

        <div className="hero-content">
          <h1>Het grote quoteboek<span aria-hidden="true">.</span></h1>
          <p>Voor uitspraken die je wilt bewaren.</p>
        </div>
      </header>

      <main className="main">
        <section className="section-heading">
          <div className="board-heading">
            <h2 id="board-title">Prikbord</h2>
            <span className="count">{quotes.length} {quotes.length === 1 ? "quote" : "quotes"}</span>
          </div>
          <button type="button" className="secondary-button surprise-button" disabled={loading || !filtered.length} onClick={surpriseQuote}>
            <Shuffle size={16} aria-hidden="true" /> Verras me
          </button>
        </section>

        <div className="toolbar">
          <div className="searchbox">
            <Search size={18} aria-hidden="true" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Zoek in het quoteboek…"
              aria-label="Zoek op quote of locatie"
            />
          </div>

          <button
            className="primary-button"
            onClick={() => setShowForm(true)}
          >
            <Plus size={17} /> Nieuwe quote
          </button>
        </div>

        {notice && (
          <div className="notice">
            {notice}
            <button aria-label="Melding sluiten" onClick={() => setNotice("")}><X size={15} /></button>
          </div>
        )}

        {loading ? (
          <div className="empty">Quotes worden geladen…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <BookOpen size={30} />
            <h3>{search ? "Geen resultaten gevonden" : "Het boek is nog leeg"}</h3>
            <p>
              {search
                ? "Probeer een andere zoekterm."
                : "Wees de eerste die een uitspraak toevoegt."}
            </p>
          </div>
        ) : (
          <section className="quote-grid" aria-labelledby="board-title">
            {filtered.map(q => (
              <article
                className={q.id === highlightedId ? "quote-card quote-card-highlighted" : "quote-card"}
                key={q.id}
                tabIndex={-1}
                ref={node => {
                  if (node) quoteNotes.current.set(q.id, node);
                  else quoteNotes.current.delete(q.id);
                }}
              >
                <span className="note-pin" aria-hidden="true" />
                <blockquote className="quote-text">{q.quote}</blockquote>
                {q.location && (
                  <div className="quote-meta-location">
                    <MapPin size={14} aria-hidden="true" />
                    <span>{q.location}</span>
                  </div>
                )}
                <div className="note-actions">
                  <button type="button" className="copy-button" onClick={() => copyQuote(q)}>
                    {copyStatus?.id === q.id && copyStatus.ok
                      ? <><Check size={15} aria-hidden="true" /> Gekopieerd</>
                      : <><Copy size={15} aria-hidden="true" /> Kopieer</>}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => deleteQuote(q.id)}
                      title="Quote verwijderen"
                    >
                      <Trash2 size={15} aria-hidden="true" /> Verwijderen
                    </button>
                  )}
                </div>
                <div className="copy-status" role="status">
                  {copyStatus?.id === q.id && (copyStatus.ok ? "Quote gekopieerd." : "Kopiëren lukt hier niet. Selecteer de tekst om hem te kopiëren.")}
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <footer>
        <BookOpen size={17} />
        <span>Het grote quote boek</span>
      </footer>

      {showForm && (
        <div
          className="modal-backdrop"
          onMouseDown={e =>
            e.target === e.currentTarget && setShowForm(false)
          }
        >
          <form className="modal" onSubmit={submitQuote}>
            <button
              type="button"
              className="close"
                aria-label="Sluiten"
              onClick={() => setShowForm(false)}
            >
              <X />
            </button>

            <h2>Nieuwe quote</h2>

            <label>
              Wat werd er gezegd?
              <textarea
                required
                maxLength="1000"
                rows="3"
                value={form.quote}
                onChange={e => setForm({...form, quote: e.target.value})}
                placeholder="Typ hier de quote…"
              />
            </label>

            <label>
              Waar gebeurde het?
              <input
                maxLength="150"
                value={form.location}
                onChange={e => setForm({...form, location: e.target.value})}
                placeholder="Bijvoorbeeld: Op kantoor"
              />
            </label>

            <button className="primary-button full" disabled={saving}>
              {saving ? "Bezig met opslaan…" : <><Plus size={17} /> Quote toevoegen</>}
            </button>

            <p className="privacy-note">
              Je quote wordt direct zichtbaar voor iedereen met toegang.
            </p>
          </form>
        </div>
      )}

      {showAdmin && (
        <div
          className="modal-backdrop"
          onMouseDown={e =>
            e.target === e.currentTarget && setShowAdmin(false)
          }
        >
          <form className="modal admin-modal" onSubmit={adminLogin}>
            <button
              type="button"
              className="close"
                aria-label="Sluiten"
              onClick={() => setShowAdmin(false)}
            >
              <X />
            </button>

            <h2>Inloggen als beheerder</h2>
            <p className="modal-intro">
              Log in met het beheerdersaccount om quotes te kunnen verwijderen.
            </p>

            <label>
              E-mailadres
              <input
                type="email"
                required
                value={adminEmail}
                onChange={e => setAdminEmail(e.target.value)}
                placeholder="admin@voorbeeld.nl"
              />
            </label>

            <label>
              Wachtwoord
              <input
                type="password"
                required
                value={adminPassword}
                onChange={e => setAdminPassword(e.target.value)}
                placeholder="Wachtwoord"
              />
            </label>

            <button className="primary-button full" disabled={adminBusy}>
              <LogIn size={17} />
              {adminBusy ? "Bezig…" : "Inloggen"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
