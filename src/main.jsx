
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  BookOpen, Plus, Search, MapPin, UserRound, LogIn,
  LogOut, Trash2, X, Quote as QuoteIcon, ShieldCheck
} from "lucide-react";
import "./style.css";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

const GUEST_EMAIL = "gast@hetgrotequoteboek.nl";

function Confetti() {
  const pieces = Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.8,
    rotation: Math.random() * 360,
    color: ["#D8A7B1", "#E6C27A", "#A8B5A0", "#9DB7D5", "#C6A6D8"][i % 5]
  }));

  return (
    <div className="confetti-container">
      {pieces.map((piece, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${piece.left}%`,
            animationDelay: `${piece.delay}s`,
            backgroundColor: piece.color,
            transform: `rotate(${piece.rotation}deg)`
          }}
        />
      ))}
    </div>
  );
}

function App() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    person: "", location: "", description: "", quote: ""
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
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
      .select("*")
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
      [q.person, q.location, q.description, q.quote].some(
        v => (v || "").toLowerCase().includes(term)
      )
    );
  }, [quotes, search]);

  async function submitQuote(e) {
    e.preventDefault();

    if (!supabase || !session) {
      return setNotice("Log eerst in om een quote toe te voegen.");
    }

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("quotes").insert({
      person: form.person.trim(),
      location: form.location.trim() || null,
      description: form.description.trim() || null,
      quote: form.quote.trim()
    });

    setSaving(false);

    if (error) {
      setNotice("Toevoegen lukte niet: " + error.message);
    } else {
      setForm({
        person: "", location: "", description: "", quote: ""
      });
      setShowForm(false);
      setNotice("Je quote staat in het grote quote boek!");
      setShowConfetti(true);
setTimeout(() => setShowConfetti(false), 3500);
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
  <>
    {showConfetti && <Confetti />}
    <div className="app-shell">
        <div className="modal-backdrop">
          <form className="modal admin-modal" onSubmit={guestLogin}>
            <div className="eyebrow dark">WELKOM BIJ</div>
            <h2>Het grote quote boek</h2>
            <p className="modal-intro">
              Vul de gezamenlijke toegangscode in om het quote boek te bekijken.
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

            <p className="privacy-note">
              Alleen mensen met de toegangscode kunnen naar binnen.
            </p>

            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowAdmin(true)}
            >
              <ShieldCheck size={16} /> Beheerder login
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
                onClick={() => setShowAdmin(false)}
              >
                <X />
              </button>

              <div className="eyebrow dark">BESCHERMD GEDEELTE</div>
              <h2>Admin login</h2>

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
      <header className="hero">
        <div className="topline">
          <span className="brand">
            <BookOpen size={19} /> HET GROTE QUOTE BOEK
          </span>

          <button
            className="admin-link"
            onClick={() => isAdmin ? logout() : setShowAdmin(true)}
          >
            {isAdmin ? (
              <><LogOut size={16} /> Uitloggen admin</>
            ) : (
              <><ShieldCheck size={16} /> Admin</>
            )}
          </button>
        </div>

        <div className="hero-content">
          <div className="eyebrow">
            EEN VERZAMELING VAN ONVERGETELIJKE MOMENTEN
          </div>
          <h1>Het grote<br /><em>quote boek.</em></h1>
          <p>Iedere uitspraak verdient een plekje.</p>
          <button
            className="primary-button"
            onClick={() => setShowForm(true)}
          >
            <Plus size={18} /> Voeg een quote toe
          </button>
        </div>

        <div className="hero-mark">
          <QuoteIcon size={170} strokeWidth={0.7} />
        </div>
      </header>

      <main className="main">
        <section className="section-heading">
          <div>
            <div className="eyebrow dark">DE VERZAMELING</div>
            <h2>Alle quotes</h2>
          </div>
          <div className="count">
            {quotes.length} {quotes.length === 1 ? "quote" : "quotes"}
          </div>
        </section>

        <div className="toolbar">
          <div className="searchbox">
            <Search size={18} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Zoek op quote, persoon of locatie…"
            />
          </div>

          <button
            className="secondary-button"
            onClick={() => setShowForm(true)}
          >
            <Plus size={17} /> Nieuwe quote
          </button>
        </div>

        {notice && (
          <div className="notice">
            {notice}
            <button onClick={() => setNotice("")}><X size={15} /></button>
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
          <div className="quote-grid">
            {filtered.map(q => (
              <article className="quote-card" key={q.id}>
                <div className="quote-symbol">“</div>
                <div className="quote-heading">
  <p className="quote-text">{q.quote}</p>
  <div className="quote-meta-person">
    <UserRound size={16} />
    <strong>{q.person}</strong>
  </div>
</div>

                {q.description && (
                  <p className="description">{q.description}</p>
                )}
    {q.location && (
      <div className="quote-meta-location">
        <MapPin size={14} />
        <span>{q.location}</span>
      </div>
    )}
  </div>
</div>

                {isAdmin && (
                  <button
                    className="delete-button"
                    onClick={() => deleteQuote(q.id)}
                    title="Quote verwijderen"
                  >
                    <Trash2 size={15} /> Verwijderen
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </main>

      <footer>
        <BookOpen size={17} />
        <span>Het grote quote boek</span>
        <span className="footer-note">
          Samen bewaren we de mooiste uitspraken.
        </span>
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
              onClick={() => setShowForm(false)}
            >
              <X />
            </button>

            <div className="eyebrow dark">
              VOEG IETS TOE AAN DE VERZAMELING
            </div>
            <h2>Nieuwe quote</h2>

            <label>
              Wie zei het?
              <input
                required
                maxLength="100"
                value={form.person}
                onChange={e => setForm({...form, person: e.target.value})}
                placeholder="Naam van de persoon"
              />
            </label>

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

            <label>
              Beschrijving <span className="optional">(optioneel)</span>
              <textarea
                maxLength="500"
                rows="2"
                value={form.description}
                onChange={e => setForm({...form, description: e.target.value})}
                placeholder="Extra context of het verhaal erachter…"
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
              onClick={() => setShowAdmin(false)}
            >
              <X />
            </button>

            <div className="eyebrow dark">BESCHERMD GEDEELTE</div>
            <h2>Admin login</h2>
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
      </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
