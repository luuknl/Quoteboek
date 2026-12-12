const EDGE = 8;
const PREFERRED_READING_SCALE = 1.18;
const READING_MARGIN = 14;
const MAX_ZOOM = 2;
const STEP = 1.3;
const ZOOM_DURATION = 240;
const DOUBLE_TAP_INTERVAL = 350;
const SWIPE_DISTANCE = 48;
const MIN_READABLE_OVERVIEW_SCALE = .83;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function mountBoardZoom(root) {
  const view = root.querySelector(".board-viewport");
  const position = root.querySelector(".board-position");
  const frame = root.querySelector(".board-frame");
  const board = root.querySelector(".quote-grid");
  const listeners = new AbortController();
  const pointers = new Map();
  let scale = 1, fit = 1, overview = true, moved = false, suppressClick = false;

  let animation = 0, targetScale, lastTap, readingNote;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function updatePosition() {
    const notes = board.querySelectorAll(".quote-card");
    const index = readingNote ? Array.prototype.indexOf.call(notes, readingNote) : -1;
    const label = index < 0 ? "" : `${index + 1} van ${notes.length}`;
    if (position.textContent !== label) position.textContent = label;
  }

  function setReadingNote(note) {
    readingNote?.removeAttribute("data-reading-note");
    readingNote = note;
    readingNote?.setAttribute("data-reading-note", "");
    root.classList.toggle("has-reading-note", Boolean(note));
    updatePosition();
  }

  function paint() {
    frame.style.width = Math.ceil(board.offsetWidth * scale) + "px";
    frame.style.height = Math.ceil(board.offsetHeight * scale) + "px";
    frame.style.setProperty("--board-zoom", scale);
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
  function read(note, animated = true) {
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
    const readableScale = Math.min(
      Math.max(targetScale ?? scale, PREFERRED_READING_SCALE, fit * STEP),
      scale * (view.clientWidth - READING_MARGIN * 2) / Math.max(1, rect.width),
      scale * (view.clientHeight - READING_MARGIN * 2) / Math.max(1, rect.height),
    );
    const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    if (animated) animateZoom(readableScale, from, center(), bringToCenter);
    else {
      stopAnimation();
      zoomTo(readableScale, from, center());
      bringToCenter();
    }
  }
  function showReadableStart() {
    // When the whole board would make the text too small, open the first
    // note at its reading size. "Hele bord" still restores the full overview.
    if (fit < MIN_READABLE_OVERVIEW_SCALE) read(board.querySelector(".quote-card"), false);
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
  on(root, "pinboard:read-note", e => {
    lastTap = undefined;
    read(e.detail);
  });
  on(view, "keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && (readingNote || (targetScale ?? scale) > fit + .001)) {
      showOverview();
      view.focus({ preventScroll: true });
      e.preventDefault();
      return;
    }
    if (e.target !== view) return;
    if (e.key === "+" || e.key === "=") step(STEP);
    else if (e.key === "-") step(1 / STEP);
    else if (e.key === "0") showOverview();
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      lastTap = undefined;
      if (isReading()) navigateNotes(readingNote, e.key === "ArrowRight" ? 1 : -1);
    }
    else return;
    e.preventDefault();
  });
  const point = e => ({ x: e.clientX, y: e.clientY });
  const interactive = e => e.target.closest("button, a, input, select, textarea");
  on(view, "pointerdown", e => {
    if (e.button !== 0 || (e.pointerType === "mouse" && interactive(e))) return;
    if (!pointers.size) { moved = false; suppressClick = false; }
    const p = point(e);
    const swipeFrom = !pointers.size && e.pointerType === "touch" && !interactive(e) && isReading()
      ? readingNote
      : null;
    pointers.set(e.pointerId, { start: p, swipeFrom });
    // Multi-touch is not a board gesture, even if a swipe already started.
    if (pointers.size > 1) {
      lastTap = undefined;
      moved = true;
      for (const item of pointers.values()) {
        item.swipeFrom = null;
        item.swiping = false;
      }
    }
  });
  on(view, "pointermove", e => {
    const item = pointers.get(e.pointerId);
    if (!item || pointers.size !== 1 || item.swiping) return;
    const next = point(e);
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
    if (!moved && distance(item.start, next) >= 10) {
      lastTap = undefined;
      moved = true;
    }
  });
  function end(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (moved) suppressClick = true;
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
      reset();
      showReadableStart();
    } else updatePosition();
  });
  notesObserver.observe(board, { childList: true });
  reset();
  showReadableStart();
  return () => {
    stopAnimation();
    setReadingNote();
    notesObserver.disconnect();
    observer.disconnect();
    listeners.abort();
  };
}
