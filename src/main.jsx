
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Pin, Plus, Search, MapPin, LogIn,
  LogOut, Trash2, X, ShieldCheck, Shuffle
} from "lucide-react";
import "./style.css";
import { topQuotes } from "./topQuotes.js";
import { monthKey } from "./quoteFilters.js";
import ZoomBoard from "./ZoomBoard.jsx";
import QuoteReactions, { useQuoteReactions } from "./QuoteReactions.jsx";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

const GUEST_EMAIL = "gast@hetgrotequoteboek.nl";



function App() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [myLikes, setMyLikes] = useState(false);
  const [thisMonth, setThisMonth] = useState(false);
  const [highlightedId, setHighlightedId] = useState(null);
  const quoteNotes = useRef(new Map());

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    location: "", quote: ""
  });
  const [saving, setSaving] = useState(false);
  const [pinnedId, setPinnedId] = useState(null);
  const [pendingNote, setPendingNote] = useState(null);
  const topDialog = useRef(null);
  const [notice, setNotice] = useState("");
  const [session, setSession] = useState(null);

  const [accessCode, setAccessCode] = useState("");
  const [guestBusy, setGuestBusy] = useState(false);

  const [showAdmin, setShowAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);

  const reactions = useQuoteReactions(supabase, session, quotes);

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
      .select("id, location, quote, created_at")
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

  const currentMonth = monthKey(Date.now());
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return quotes.filter(q =>
      (!myLikes || reactions.summary[q.id]?.liked === true) &&
      (!thisMonth || monthKey(q.created_at) === currentMonth) &&
      (!term || [q.location, q.quote].some(v => (v || "").toLowerCase().includes(term)))
    );
  }, [quotes, search, myLikes, thisMonth, currentMonth, reactions.summary]);

  function clearQuoteFilters() {
    setSearch("");
    setMyLikes(false);
    setThisMonth(false);
  }

  const leaders = useMemo(() => topQuotes(quotes, id => reactions.summary[id]?.likes),
    [quotes, reactions.summary]);

  function openNote(id) {
    const note = quoteNotes.current.get(id);
    if (!note) return;
    setHighlightedId(id);
    note.closest(".zoom-board")?.dispatchEvent(new CustomEvent("pinboard:read-note", { detail: note }));
    note.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!pendingNote || !quoteNotes.current.has(pendingNote)) return;
    const frame = requestAnimationFrame(() => {
      openNote(pendingNote);
      setPendingNote(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingNote, filtered]);

  function openRankedNote(id) {
    topDialog.current?.close();
    clearQuoteFilters();
    setPendingNote(id);
  }

  function surpriseQuote() {
    const alternatives = filtered.filter(quote => quote.id !== highlightedId);
    const pool = alternatives.length ? alternatives : filtered;
    if (pool.length) openNote(pool[Math.floor(Math.random() * pool.length)].id);
  }

  async function submitQuote(e) {
    e.preventDefault();

    if (!supabase || !session) {
      return setNotice("Log eerst in om een quote toe te voegen.");
    }

    setSaving(true);
    setNotice("");

    const { data: added, error } = await supabase.from("quotes").insert({
      // The database still requires a non-empty legacy person field.
      person: "Anoniem",
      location: form.location.trim() || null,
      quote: form.quote.trim()
    }).select("id, location, quote, created_at").single();

    setSaving(false);

    if (error) {
      setNotice("Toevoegen lukte niet: " + error.message);
    } else {
      setForm({
        location: "", quote: ""
      });
      setShowForm(false);
      setNotice("Je quote staat in het archief!");
      setQuotes(previous => [added, ...previous.filter(quote => quote.id !== added.id)]);
      clearQuoteFilters();
      setPinnedId(added.id);
      setPendingNote(added.id);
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
          <form className="modal admin-modal login-paper" onSubmit={guestLogin}>
            <Pin className="login-pin" size={24} aria-hidden="true" />
            <h2>Het grote quote archief</h2>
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
              {guestBusy ? "Even controleren…" : "Naar het archief"}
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
      <header className="hero">
        <div className="topline">
          <span className="brand">
            <Pin size={18} aria-hidden="true" /> Quote archief
          </span>

          <div className="top-actions">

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
          <h1>Het grote quote archief<span aria-hidden="true">.</span></h1>
          <p>Voor uitspraken die je wilt bewaren.</p>
        </div>
      </header>

      <main className="main">
        <section className="section-heading">
          <div className="board-heading">
            <h2 id="board-title">Prikbord</h2>
            <span className="count">{quotes.length} {quotes.length === 1 ? "quote" : "quotes"}</span>
          </div>
          <div className="board-heading-actions">
            <button type="button" className="secondary-button" disabled={loading} onClick={() => topDialog.current?.showModal()}>
              Frikandel Top 5
            </button>
          <button type="button" className="secondary-button surprise-button" disabled={loading || !filtered.length} onClick={surpriseQuote}>
            <Shuffle size={16} aria-hidden="true" /> Verras me
          </button>
          </div>
        </section>

        <div className="toolbar">
          <div className="searchbox">
            <Search size={18} aria-hidden="true" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Zoek in het archief…"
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

        <div className="quote-filters" role="group" aria-label="Quotes filteren">
          <button type="button" className="quote-filter" aria-pressed={myLikes} onClick={() => setMyLikes(value => !value)}>Mijn likes</button>
          <button type="button" className="quote-filter" aria-pressed={thisMonth} onClick={() => setThisMonth(value => !value)}>Deze maand</button>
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
            <Pin size={30} />
            <h3>{search || myLikes || thisMonth ? "Geen passende quotes" : "Het archief is nog leeg"}</h3>
            <p>
              {search || myLikes || thisMonth
                ? "Pas je zoekterm of filters aan."
                : "Wees de eerste die een uitspraak toevoegt."}
            </p>
          </div>
        ) : (
          <>
          {reactions.error && <p className="reaction-average" role="status">{reactions.error}</p>}
          <ZoomBoard>
            {filtered.map((q, index) => (
              <article
                className={"quote-card" + (q.id === highlightedId ? " quote-card-highlighted" : "") + (q.id === pinnedId ? " just-pinned" : "")}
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
                <QuoteReactions stats={reactions.summary[q.id]} onReact={fields => reactions.react(q.id, fields)} />
                <div className="note-actions">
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
                  <span className="note-position">{index + 1} van {filtered.length}</span>
                </div>
              </article>
            ))}
          </ZoomBoard>
          </>
        )}
      </main>

      <footer>
        <Pin size={17} />
        <span>Het grote quote archief</span>
      </footer>

      <dialog className="modal top-quotes-dialog" aria-labelledby="top-quotes-title" ref={topDialog}>
        <button type="button" className="close" aria-label="Sluiten" onClick={() => topDialog.current?.close()}><X /></button>
        <h2 id="top-quotes-title">Frikandel Top 5</h2>
        <p className="modal-intro">De meest gelikete quotes. Tik op een quote om het briefje te openen.</p>
        {reactions.error ? <p>{reactions.error}</p> : leaders.length ? <ol>{leaders.map(({ quote, likes }) => (
          <li key={quote.id}><button type="button" className="top-quotes-entry" onClick={() => openRankedNote(quote.id)}>
            <span>{quote.quote}</span><span>{likes} {likes === 1 ? "like" : "likes"}</span>
          </button></li>
        ))}</ol> : <p>Nog geen likes op het prikbord.</p>}
      </dialog>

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
