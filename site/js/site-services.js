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
  const measurementId = "G-1LP12JF5VV", consentKey = "portfolio:google-analytics-consent";
  let googlePolicy = "blocked", googleStarted = false, googlePending = false, consentChoice, consentPanel, consentSettings;
  const googleWords = {
    ja: ["アクセス解析用Cookieを許可しますか？", "許可する", "拒否する", "プライバシーポリシー", "Cookie設定"],
    en: ["Allow cookies for website analytics?", "Allow", "Decline", "Privacy policy", "Cookie settings"],
    de: ["Cookies für die Website-Analyse erlauben?", "Erlauben", "Ablehnen", "Datenschutzerklärung", "Cookie-Einstellungen"],
  };
  const googleText = () => googleWords[document.documentElement.lang] ?? googleWords.en;
  function googleConsent() {
    if (consentChoice !== undefined) return consentChoice;
    try {
      const saved = JSON.parse(localStorage.getItem(consentKey));
      if (typeof saved?.granted === "boolean" && saved.expires > Date.now()) return saved.granted;
    } catch {}
    return null;
  }
  function stopGoogleAnalytics() {
    window["ga-disable-" + measurementId] = true;
    consentPanel?.remove(); consentSettings?.remove(); consentPanel = consentSettings = null;
    for (const entry of document.cookie?.split(";") ?? []) {
      const name = entry.trim().split("=", 1)[0];
      if (name !== "_ga" && !name.startsWith("_ga_")) continue;
      for (const domain of ["", "; Domain=31916.ch", "; Domain=.31916.ch"]) document.cookie = name + "=; Path=/; Max-Age=0" + domain;
    }
  }
  function consentControls(open = false) {
    if (window.self !== window.top || excluded || isExcluded() || navigator.globalPrivacyControl) return;
    if (!consentSettings) {
      let style = document.querySelector("[data-ga-consent-style]");
      if (!style) {
        style = document.createElement("style");
        style.textContent = "[data-ga-consent]{position:fixed;z-index:2147483645;inset:auto 12px 12px auto;box-sizing:border-box;width:min(420px,calc(100% - 24px));padding:16px;background:#f5efe1;color:#352b26;border:1px solid #e5d3af;border-radius:8px;box-shadow:0 4px 24px #0002;font:400 14px/1.6 sans-serif;text-align:left}[data-ga-consent] p{margin:0 0 12px}[data-ga-consent] div{display:flex;gap:8px;flex-wrap:wrap}[data-ga-consent] button{flex:1;margin:0;padding:8px 12px;min-height:40px;border:1px solid #790d16;border-radius:24px;background:transparent;color:#790d16;font:inherit;cursor:pointer}[data-ga-consent] a{display:inline-block;margin-top:10px;color:#352b26;font:inherit;text-decoration:underline}[data-ga-settings]{position:fixed;z-index:2147483644;inset:auto 12px 12px auto;width:auto;margin:0;padding:5px 9px;border:1px solid #e5d3af;border-radius:4px;background:#f5efe1;color:#352b26;font:12px/1.5 sans-serif;cursor:pointer}";
        style.dataset.gaConsentStyle = ""; document.head.append(style);
      }
      consentSettings = document.createElement("button"); consentSettings.type = "button"; consentSettings.dataset.gaSettings = "";
      consentSettings.addEventListener("click", () => consentControls(true)); document.body.append(consentSettings);
    }
    consentSettings.textContent = googleText()[4];
    if (!open || consentPanel) return;
    const words = googleText();
    consentPanel = document.createElement("section"); consentPanel.dataset.gaConsent = "";
    consentPanel.setAttribute("role", "region"); consentPanel.setAttribute("aria-label", words[4]);
    const text = document.createElement("p"); text.textContent = words[0];
    const actions = document.createElement("div");
    for (const [index, granted] of [[1, true], [2, false]]) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = words[index];
      button.addEventListener("click", () => {
        consentChoice = granted;
        try { localStorage.setItem(consentKey, JSON.stringify({ granted, expires: Date.now() + 180 * 86_400_000 })); } catch {}
        consentPanel.remove(); consentPanel = null;
        if (!granted) { stopGoogleAnalytics(); consentControls(); }
        else { window["ga-disable-" + measurementId] = false; startGoogleAnalytics(); }
      });
      actions.append(button);
    }
    const policy = document.createElement("a"); policy.href = "/privacy/"; policy.textContent = words[3];
    consentPanel.append(text, actions, policy); document.body.append(consentPanel);
  }
  function startGoogleAnalytics() {
    if (excluded || isExcluded() || !visible() || navigator.globalPrivacyControl || !["allowed", "consent-required"].includes(googlePolicy)) return;
    const page = new URL(location.href);
    if (/^\/(?:CMS|cms-exclusion)(?:\/|$)/i.test(page.pathname)) return;
    try { if (window.frameElement && !window.frameElement.getClientRects().length) return; } catch {}
    const choice = googleConsent();
    if (googlePolicy === "consent-required" || choice !== null) consentControls(choice === null);
    if (choice === false || (googlePolicy === "consent-required" && choice !== true)) return;
    window["ga-disable-" + measurementId] = false;
    if (!googlePending) return;
    let referrer = "";
    try { const from = new URL(document.referrer); referrer = from.origin + (from.origin === page.origin ? from.pathname : "/"); } catch {}
    const fields = { page_location: page.origin + page.pathname, page_referrer: referrer };
    if (!googleStarted) {
      googleStarted = true; window["ga-disable-" + measurementId] = false;
      window.dataLayer ??= [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      window.gtag("set", "ads_data_redaction", true);
      window.gtag("set", { ...fields, send_page_view: false });
      window.gtag("js", new Date());
      window.gtag("config", measurementId, { ...fields, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      const tag = document.createElement("script"); tag.async = true; tag.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId; document.head.append(tag);
    }
    googlePending = false; window.gtag("event", "page_view", fields);
  }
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
      if (!response.ok) return;
      if (response.headers.get("X-Analytics-Excluded") === "1") {
        excluded = true; googlePolicy = "blocked"; stopGoogleAnalytics(); clearTimeout(timer);
        try { localStorage.setItem(exclusionKey, "1"); } catch {}
      } else if (type === "view") {
        googlePolicy = response.headers.get("X-Google-Analytics"); googlePending = true; startGoogleAnalytics();
      }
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
    startGoogleAnalytics(); heartbeat();
  }
  try {
    if (window.frameElement) {
      const observer = new parent.IntersectionObserver(entries => { measure(); parentVisible = entries[0].isIntersecting; visibility(); });
      observer.observe(window.frameElement);
    }
  } catch {}
  addEventListener("storage", event => {
    if (event.key === consentKey || event.key === null) {
      consentChoice = undefined;
      if (googleConsent() === false) stopGoogleAnalytics();
      startGoogleAnalytics();
    }
    if (event.key !== exclusionKey && event.key !== null) return;
    const next = isExcluded();
    if (next === excluded) return;
    excluded = next; if (excluded) stopGoogleAnalytics(); active = 0; visibleAt = null; hiddenAt = null; clearTimeout(timer);
    if (!excluded) { id = crypto.randomUUID(); send("view"); heartbeat(); }
  });
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("portfolio:languagechange", () => {
    send("time");
    if (consentPanel) { consentPanel.remove(); consentPanel = null; consentControls(true); }
    else if (consentSettings) consentControls();
  });
  addEventListener("pagehide", () => { send("time", true); clearTimeout(timer); });
  addEventListener("pageshow", event => { if (event.persisted) { id = crypto.randomUUID(); active = 0; visibleAt = null; send("view"); heartbeat(); } });
  send("view"); heartbeat();
})();
