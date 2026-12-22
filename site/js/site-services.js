"use strict";

(() => {
  const cms = "/CMS";
  const bridge = document.body.hasAttribute("data-cms-exclusion-bridge");
  if (!bridge && window.self === window.top && typeof document.createElement === "function") {
    const style = document.createElement("style");
    style.textContent = "[data-cms-entry]{position:fixed;z-index:2147483646;display:block;width:24px;height:24px;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:3px;background:transparent;color:inherit;font-size:0;line-height:0;touch-action:manipulation;transition:background-color .18s}[data-cms-entry]:hover,[data-cms-entry]:focus-visible{background:rgba(174,196,212,.18)}[data-cms-entry=corner]{top:env(safe-area-inset-top,0px);left:env(safe-area-inset-left,0px)}[data-cms-entry=header]{position:absolute}";
    document.head.append(style);
    let clicks = [];
    const createEntry = position => {
      const button = document.createElement("button");
      button.type = "button"; button.tabIndex = -1;
      button.setAttribute("aria-label", "CMSを開く"); button.dataset.cmsEntry = position;
      button.addEventListener("click", event => {
        event.preventDefault(); event.stopPropagation();
        const now = performance.now(); clicks = clicks.filter(time => now - time <= 1500); clicks.push(now);
        if (clicks.length === 3) { clicks = []; location.assign('/CMS/'); }
      });
      document.body.append(button); return button;
    };
    const corner = createEntry("corner"), dialogs = [...document.querySelectorAll("dialog[open]")];
    const positionCorner = () => {
      const dialog = dialogs.at(-1), parent = dialog ?? document.body;
      if (corner.parentElement !== parent) parent.append(corner);
      if (dialog) {
        const bounds = dialog.getBoundingClientRect(); corner.style.left = `${Math.max(0, bounds.left + 1)}px`; corner.style.top = `${Math.max(0, bounds.top + 1)}px`;
      } else { corner.style.removeProperty("left"); corner.style.removeProperty("top"); }
    };
    const modalSize = new ResizeObserver(positionCorner);
    document.querySelectorAll("dialog").forEach(dialog => modalSize.observe(dialog));
    new MutationObserver(records => {
      for (const record of records) {
        const dialog = record.target;
        if (dialog.tagName !== "DIALOG") continue;
        const index = dialogs.indexOf(dialog); if (index !== -1) dialogs.splice(index, 1);
        if (dialog.open) { dialogs.push(dialog); modalSize.observe(dialog); }
      }
      positionCorner();
    }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
    addEventListener("resize", positionCorner); positionCorner();
    const header = document.querySelector(".site-header");
    const hobbies = header && [...header.querySelectorAll("nav a[href]")].find(link => new URL(link.href).pathname.replace(/^\/(en|de)(?=\/)/, "") === "/hobbies/");
    if (hobbies) {
      const button = createEntry("header"); let scheduled = false;
      const position = () => {
        scheduled = false;
        const target = hobbies.getBoundingClientRect(), bounds = header.getBoundingClientRect();
        button.style.left = `${target.left + scrollX}px`; button.style.top = `${Math.max(bounds.bottom, target.bottom) + scrollY + 5}px`; button.style.width = `${target.width}px`;
      };
      const schedule = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(position); } };
      const observer = new ResizeObserver(schedule);
      for (const target of [header, hobbies, ...header.querySelectorAll(".header-tools,.language-picker")]) observer.observe(target);
      document.fonts?.ready.then(schedule);
      addEventListener("resize", schedule); addEventListener("scroll", schedule, { passive: true });
      document.addEventListener("portfolio:languagechange", schedule); position();
    }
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
    fetch(cms + "/api/track", { method: "POST", body, headers: { "Content-Type": "text/plain;charset=UTF-8" }, credentials: "same-origin", keepalive: true }).then(response => {
      if (response.headers.get("X-Analytics-Excluded") !== "1") return;
      excluded = true; clearTimeout(timer);
      try { localStorage.setItem(exclusionKey, "1"); } catch {}
    }).catch(() => {});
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
