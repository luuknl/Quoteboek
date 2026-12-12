import React, { useEffect, useRef, useState } from "react";
import { ThumbsUp } from "lucide-react";

const storageKey = "quote-archief-voter-v1";
const format = new Intl.NumberFormat("nl-NL");
const isUuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function browserId() {
  try {
    let value = localStorage.getItem(storageKey);
    if (!isUuid.test(value ?? "")) {
      value = crypto.randomUUID();
      localStorage.setItem(storageKey, value);
    }
    return value;
  } catch {
    // Don't permit repeat votes if the browser cannot remember its identity.
    return null;
  }
}

export function useQuoteReactions(api, session, quotes) {
  const [voter] = useState(browserId);
  const [summary, setSummary] = useState({});
  const [error, setError] = useState("");
  const versions = useRef(new Map());
  useEffect(() => {
    if (!api || !voter || !session || !quotes.length) return;
    let active = true;
    const ids = quotes.map(q => q.id);
    const snapshot = new Map(versions.current);
    const jobs = [];
    for (let i = 0; i < ids.length; i += 200) {
      jobs.push(api.rpc("quote_reactions", { p_browser: voter, p_quotes: ids.slice(i, i + 200) }));
    }
    Promise.all(jobs).then(results => {
      if (!active) return;
      if (results.some(result => result.error)) {
        setError("Reacties laden lukt nu niet.");
        return;
      }
      setError("");
      setSummary(previous => {
        const updated = { ...previous };
        for (const { data } of results) {
          for (const row of data ?? []) {
            if (versions.current.get(row.quote_id) === snapshot.get(row.quote_id)) updated[row.quote_id] = row;
          }
        }
        return updated;
      });
    });
    return () => { active = false; };
  }, [api, session, quotes, voter]);

  async function react(id, fields) {
    if (!voter || !session) throw new Error("Niet beschikbaar");
    versions.current.set(id, (versions.current.get(id) ?? 0) + 1);
    const { data, error: saveError } = await api.rpc("quote_reactions", {
      p_browser: voter, p_quotes: [id], ...fields
    });
    if (saveError || !data?.[0]) throw new Error("Reactie opslaan is niet gelukt.");
    setSummary(previous => ({ ...previous, [id]: data[0] }));
  }
  return { summary, react, error: voter ? error : "Sta browseropslag toe om te reageren." };
}

function Frikandel() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" strokeLinecap="round" strokeLinejoin="round">
    <path className="snack-shape" d="M4.6 14.4 15 4.7a4 4 0 0 1 5.7 5.6l-9.9 10.1a4.25 4.25 0 0 1-6.2-6Z"/>
    <path className="snack-mark" d="m8 13 3 3m.1-6.1 3.1 3m.3-6 2.8 2.8"/>
  </svg>;
}

export default function QuoteReactions({ stats, onReact }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const rating = stats?.rating ?? 0;
  const total = stats ? format.format(stats.likes) : "…";
  const label = stats ? (stats.likes === 1 ? "1 like" : total + " likes") : "Likes laden";
  async function handle(event, fields, success) {
    if (!stats || busy || !event.currentTarget.closest("[data-reading-note]")) return;
    setBusy(true);
    try {
      await onReact(fields);
      setMessage(success);
    } catch {
      setMessage("Reactie opslaan is niet gelukt. Probeer opnieuw.");
    } finally { setBusy(false); }
  }
  return <div className="note-reactions">
    <div className="note-reaction-buttons">
      <button type="button" className="note-like" disabled={!stats || busy} aria-pressed={stats?.liked ?? false}
        aria-label={"Like, " + label}
        onClick={e => handle(e, { p_liked: !stats?.liked }, stats?.liked ? "Like verwijderd." : "Like toegevoegd.")}>
        <ThumbsUp aria-hidden="true" /><span className="like-count" aria-hidden="true">{total}</span>
      </button>
      <div className="note-stars" role="group" aria-label="Jouw beoordeling uit vijf frikandellen">
        {[1,2,3,4,5].map(n => <button key={n} type="button" disabled={!stats || busy}
          aria-label={n === 1 ? "1 frikandel" : n + " frikandellen"}
          className={n <= rating ? "filled" : ""}
          aria-pressed={n === rating}
          onClick={e => handle(e, { p_rating: n === rating ? 0 : n }, n === rating ? "Beoordeling verwijderd." : n + " van 5 frikandellen.")}>
          <Frikandel />
        </button>)}
      </div>
    </div>
    {stats?.ratings > 0 && <span className="reaction-average">Gemiddeld {format.format(stats.average)} van 5</span>}
    <span role="status" className={message.startsWith("Reactie opslaan") ? "reaction-average" : "screen-reader-only"}>{message}</span>
  </div>;
}
