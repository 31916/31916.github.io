"use strict";

(() => {
  const cms = "https://31916-cms.sisikokotaro.workers.dev";
  const header = document.querySelector(".site-header");
  const hobbies = header && [...header.querySelectorAll("nav a[href]")].find(link => new URL(link.href).pathname.replace(/^\/(en|de)(?=\/)/, "") === "/hobbies/");
  if (hobbies && window.self === window.top) {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.setAttribute("aria-label", "CMSを開く");
    button.setAttribute("data-cms-entry", "");
    const style = document.createElement("style");
    style.textContent = "[data-cms-entry]{position:absolute;z-index:12;height:24px;padding:0;border:0;border-radius:3px;background:transparent;transition:background-color .18s}[data-cms-entry]:hover,[data-cms-entry]:focus-visible{background:rgba(174,196,212,.18)}@media(max-width:960px){[data-cms-entry]{display:none}}";
    document.head.append(style); document.body.append(button);
    let clicks = [], scheduled = false;
    const position = () => {
      scheduled = false;
      const target = hobbies.getBoundingClientRect(), bounds = header.getBoundingClientRect();
      button.style.left = `${target.left + scrollX}px`;
      button.style.top = `${Math.max(bounds.bottom, target.bottom) + scrollY + 5}px`;
      button.style.width = `${target.width}px`;
    };
    const schedule = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(position); } };
    const observer = new ResizeObserver(schedule);
    for (const target of [header, hobbies, ...header.querySelectorAll(".header-tools,.language-picker")]) observer.observe(target);
    document.fonts?.ready.then(schedule);
    addEventListener("resize", schedule); addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("portfolio:languagechange", schedule); position();
    button.addEventListener("click", event => {
      if (innerWidth <= 960) return;
      event.preventDefault();
      const now = performance.now(); clicks = clicks.filter(time => now - time <= 1500); clicks.push(now);
      if (clicks.length === 3) {
        clicks = [];
        location.assign(cms);
      }
    });
  }
  if (document.body.hasAttribute("data-cms-exclusion-bridge") || location.hostname !== "31916.ch" || navigator.webdriver || navigator.doNotTrack === "1" || !crypto.randomUUID) return;
  const exclusionKey = "portfolio:analytics-excluded";
  const isExcluded = () => { try { return localStorage.getItem(exclusionKey) === "1"; } catch { return false; } };
  let excluded = isExcluded();
  let id = crypto.randomUUID(), active = 0, visibleAt = null, hiddenAt = null, timer, parentVisible = true;
  const visible = () => document.visibilityState === "visible" && parentVisible;
  function measure() {
    const now = performance.now();
    if (visibleAt !== null) active += now - visibleAt;
    visibleAt = visible() ? now : null;
  }
  function send(type, beacon = false) {
    if (excluded || isExcluded()) return;
    measure();
    const url = new URL(location.href), requested = url.pathname.match(/^\/(en|de)\//)?.[1] ?? url.searchParams.get("lang");
    const language = ["ja", "en", "de"].includes(requested) ? requested : document.documentElement.lang;
    const body = JSON.stringify({ type, id, path: url.pathname, language, activeMs: Math.round(active) });
    if (beacon && navigator.sendBeacon?.(cms + "/api/track", new Blob([body], { type: "text/plain;charset=UTF-8" }))) return;
    fetch(cms + "/api/track", { method: "POST", body, headers: { "Content-Type": "text/plain;charset=UTF-8" }, credentials: "omit", keepalive: true }).catch(() => {});
  }
  function heartbeat() {
    clearTimeout(timer);
    if (!excluded && visible()) timer = setTimeout(() => { send("time"); heartbeat(); }, 60_000);
  }
  function visibility() {
    measure();
    if (!visible()) { hiddenAt ??= Date.now(); send("time", true); }
    else {
      if (hiddenAt && Date.now() - hiddenAt >= 30 * 60_000) { id = crypto.randomUUID(); active = 0; send("view"); }
      hiddenAt = null;
    }
    heartbeat();
  }
  try {
    if (window.frameElement) {
      const observer = new parent.IntersectionObserver(entries => { measure(); parentVisible = entries[0].isIntersecting; visibility(); });
      observer.observe(window.frameElement);
    }
  } catch {}
  addEventListener("storage", event => {
    if (event.key !== exclusionKey && event.key !== null) return;
    const next = isExcluded();
    if (next === excluded) return;
    excluded = next; active = 0; visibleAt = null; hiddenAt = null; clearTimeout(timer);
    if (!excluded) { id = crypto.randomUUID(); send("view"); heartbeat(); }
  });
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("portfolio:languagechange", () => send("time"));
  addEventListener("pagehide", () => { send("time", true); clearTimeout(timer); });
  addEventListener("pageshow", event => { if (event.persisted) { id = crypto.randomUUID(); active = 0; visibleAt = null; send("view"); heartbeat(); } });
  send("view"); heartbeat();
})();
