const EDGE = 12;
const MAX_ZOOM = 2;
const STEP = 1.3;
const ZOOM_DURATION = 240;
const DOUBLE_TAP_INTERVAL = 350;
const SWIPE_DISTANCE = 48;
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function mountBoardZoom(root) {
  const view = root.querySelector(".board-viewport");
  const frame = root.querySelector(".board-frame");
  const board = root.querySelector(".quote-grid");
  const out = root.querySelector("[data-zoom='out']");
  const plus = root.querySelector("[data-zoom='in']");
  const home = root.querySelector("[data-zoom='home']");
  const level = root.querySelector(".board-zoom-level");
  const listeners = new AbortController();
  const pointers = new Map();
  let scale = 1, fit = 1, overview = true, moved = false, suppressClick = false;

  let animation = 0, targetScale, lastTap, readingNote;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function setReadingNote(note) {
    readingNote?.classList.remove("reading-note");
    readingNote = note;
    readingNote?.classList.add("reading-note");
    root.classList.toggle("has-reading-note", Boolean(note));
  }

  function paint() {
    frame.style.width = Math.ceil(board.offsetWidth * scale) + "px";
    frame.style.height = Math.ceil(board.offsetHeight * scale) + "px";
    frame.style.setProperty("--board-zoom", scale);
    level.textContent = Math.round(scale * 100) + "%";
    out.disabled = (targetScale ?? scale) <= fit + .001;
    plus.disabled = (targetScale ?? scale) >= MAX_ZOOM - .001;
  }
  function resize() {
    fit = Math.max(.04, Math.min(1, (view.clientWidth - EDGE * 2) / board.offsetWidth,
      (view.clientHeight - EDGE * 2) / board.offsetHeight));
    scale = overview ? fit : Math.max(fit, scale);
    paint();
  }
  function center() {
    const rect = view.getBoundingClientRect();
    return { x: rect.left + view.clientWidth / 2, y: rect.top + view.clientHeight / 2 };
  }
  function zoomTo(value, from = center(), to = from) {
    const before = frame.getBoundingClientRect();
    const x = (from.x - before.left) / scale;
    const y = (from.y - before.top) / scale;
    scale = Math.min(MAX_ZOOM, Math.max(fit, value));
    overview = scale <= fit + .001;
    if (readingNote && overview && (targetScale ?? scale) <= fit + .001) setReadingNote();
    paint();
    const after = frame.getBoundingClientRect();
    view.scrollLeft += after.left + x * scale - to.x;
    view.scrollTop += after.top + y * scale - to.y;
  }
  function stopAnimation() {
    if (animation) cancelAnimationFrame(animation);
    animation = 0;
    targetScale = undefined;
  }
  function animateZoom(value, from = center(), to = from, finish) {
    stopAnimation();
    const target = Math.min(MAX_ZOOM, Math.max(fit, value));
    if (reducedMotion.matches || (Math.abs(target - scale) < .001 && distance(from, to) < .5)) {
      zoomTo(target, from, to);
      finish?.();
      return;
    }
    const startScale = scale;
    const startTime = performance.now();
    let anchor = from;
    targetScale = target;
    paint();
    function tick(now) {
      const t = Math.max(0, Math.min(1, (now - startTime) / ZOOM_DURATION));
      const eased = 1 - (1 - t) ** 3;
      const next = { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
      if (t === 1) { animation = 0; targetScale = undefined; }
      zoomTo(startScale + (target - startScale) * eased, anchor, next);
      anchor = next;
      if (t < 1) animation = requestAnimationFrame(tick);
      else finish?.();
    }
    animation = requestAnimationFrame(tick);
  }
  function step(multiplier) {
    lastTap = undefined;
    animateZoom((targetScale ?? scale) * multiplier);
  }
  function reset() {
    stopAnimation();
    overview = true;
    setReadingNote();
    resize();
    view.scrollTo(0, 0);
  }
  function read(note) {
    if (!note || !board.contains(note)) return;
    setReadingNote(note);
    const bringToCenter = () => {
      if (!board.contains(note)) return;
      const rect = note.getBoundingClientRect();
      const at = center();
      view.scrollLeft += rect.left + rect.width / 2 - at.x;
      view.scrollTop += rect.top + rect.height / 2 - at.y;
    };
    const rect = note.getBoundingClientRect();
    animateZoom(Math.max(targetScale ?? scale, 1, fit * STEP), { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      center(), bringToCenter);
  }
  function navigateNotes(note, direction) {
    const notes = [...board.querySelectorAll(".quote-card")];
    const index = notes.indexOf(note);
    if (index >= 0 && notes[index + direction]) read(notes[index + direction]);
  }
  function isReading() {
    return (targetScale ?? scale) > fit + .001 && readingNote && board.contains(readingNote);
  }
  const opts = { signal: listeners.signal };
  const on = (el, event, fn, options = {}) => el.addEventListener(event, fn, { ...opts, ...options });
  const showOverview = () => {
    lastTap = undefined;
    setReadingNote();
    animateZoom(fit, center(), undefined, reset);
  };
  on(plus, "click", () => step(STEP));
  on(out, "click", () => step(1 / STEP));
  on(home, "click", showOverview);
  on(root, "pinboard:read-note", e => {
    lastTap = undefined;
    read(e.detail);
  });
  on(view, "keydown", e => {
    if (e.target !== view || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") step(STEP);
    else if (e.key === "-") step(1 / STEP);
    else if (e.key === "0") showOverview();
    else if (isReading() && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      lastTap = undefined;
      navigateNotes(readingNote, e.key === "ArrowRight" ? 1 : -1);
    }
    else return;
    e.preventDefault();
  });
  const point = e => ({ x: e.clientX, y: e.clientY });
  const interactive = e => e.target.closest("button, a, input, select, textarea");
  on(view, "pointerdown", e => {
    if (e.button !== 0 || (e.pointerType === "mouse" && interactive(e))) return;
    if (!pointers.size) { moved = false; suppressClick = false; }
    if (pointers.size >= 2) return;
    const p = point(e);
    const swipeFrom = !pointers.size && e.pointerType === "touch" && !interactive(e) && isReading()
      ? (e.target.closest(".quote-card") || readingNote)
      : null;
    pointers.set(e.pointerId, { start: p, latest: p, swipeFrom });
    if (pointers.size === 2) {
      lastTap = undefined;
      stopAnimation();
      paint();
      moved = true;
      for (const [id, item] of pointers) {
        item.swipeFrom = null;
        item.swiping = false;
        view.setPointerCapture?.(id);
      }
    }
  });
  on(view, "pointermove", e => {
    const item = pointers.get(e.pointerId);
    if (!item) return;
    const old = item.latest, next = point(e);
    item.latest = next;
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== e.pointerId)[1].latest;
      const before = distance(old, other);
      if (before >= 1) zoomTo(scale * distance(next, other) / before, midpoint(old, other), midpoint(next, other));
      return;
    }
    if (item.swiping) return;
    if (!moved && item.swipeFrom) {
      const dx = Math.abs(next.x - item.start.x);
      const dy = Math.abs(next.y - item.start.y);
      if (Math.max(dx, dy) < 10) return;
      if (dx > dy * 1.3) {
        lastTap = undefined;
        item.swiping = moved = true;
        view.setPointerCapture?.(e.pointerId);
        return;
      }
    }
    if (!moved && distance(item.start, next) < 6) return;
    if (!moved) {
      lastTap = undefined;
      stopAnimation();
      paint();
      moved = true;
      view.setPointerCapture?.(e.pointerId);
    }
    view.scrollLeft -= next.x - old.x;
    view.scrollTop -= next.y - old.y;
    view.classList.add("is-dragging");
  });
  function end(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (moved) suppressClick = true;
    if (!pointers.size) view.classList.remove("is-dragging");
  }
  on(view, "pointerup", e => {
    const item = pointers.get(e.pointerId);
    end(e);
    if (!item?.swiping) return;
    const dx = e.clientX - item.start.x;
    const dy = e.clientY - item.start.y;
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.3) {
      navigateNotes(item.swipeFrom, dx < 0 ? 1 : -1);
    }
  });
  on(view, "pointercancel", e => {
    lastTap = undefined;
    end(e);
  });
  on(view, "lostpointercapture", e => {
    // Implicit touch capture starts on the pressed child. Its loss bubbles
    // here when the viewport takes over; that is not the end of the swipe.
    if (e.target === view) end(e);
  });
  on(view, "pointerleave", e => { if (!view.hasPointerCapture?.(e.pointerId) && e.pointerType === "mouse") end(e); });
  on(view, "click", e => {
    if (suppressClick && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); return; }
    const note = !interactive(e) && e.target.closest(".quote-card");
    if (!note || !board.contains(note)) {
      lastTap = undefined;
      return;
    }
    const now = performance.now();
    if (lastTap?.note === note && now - lastTap.time <= DOUBLE_TAP_INTERVAL) {
      lastTap = undefined;
      if ((targetScale ?? scale) > fit + .001) showOverview();
      return;
    }
    lastTap = { note, time: now };
    if (note !== readingNote) read(note);
  }, { capture: true });
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  observer.observe(board);
  const notesObserver = new MutationObserver(() => {
    if (readingNote && !board.contains(readingNote)) {
      lastTap = undefined;
      setReadingNote();
    }
  });
  notesObserver.observe(board, { childList: true });
  reset();
  return () => {
    stopAnimation();
    setReadingNote();
    notesObserver.disconnect();
    observer.disconnect();
    listeners.abort();
  };
}
