"use strict";

(() => {
  const languages = ["ja", "en", "de"];
  const storageKey = "31916-language";
  const selector = document.getElementById("site-language");
  if (!selector) return;
  const normalize = (value) => value.replace(/\s+/g, " ").trim();
  const original = JSON.parse(document.getElementById("portfolio-i18n-source")?.textContent ?? "{}");
  const records = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (
      node.parentElement.closest(
        "script, style, noscript, [data-no-translate], [data-i18n-dynamic]",
      )
    )
      continue;
    const source = normalize(node.textContent);
    if (source)
      records.push({
        node,
        source: original.text?.[records.length] ?? source,
        prefix: node.textContent.match(/^\s*/)[0],
        suffix: node.textContent.match(/\s*$/)[0],
      });
  }
  const attributes = [];
  for (const name of ["alt", "title", "aria-label"]) {
    document.querySelectorAll(`[${name}]`).forEach((node) => {
      if (!node.closest("[data-no-translate]"))
        attributes.push({
          node,
          name,
          source: node.getAttribute(`data-i18n-source-${name}`) ?? normalize(node.getAttribute(name)),
        });
    });
  }
  document
    .querySelectorAll(
      'meta[name="description"], meta[property="og:description"], meta[property="og:title"]',
    )
    .forEach((node) => {
      attributes.push({
        node,
        name: "content",
        source: node.getAttribute("data-i18n-source-content") ?? normalize(node.content),
      });
    });
  const title = original.title ?? document.title;
  const links = [...document.querySelectorAll("a[href]")].map((node) => ({
    node,
    source: node.getAttribute("href"),
  }));
  const portfolioPaths = new Set([
    "/",
    "/projects/",
    "/posts/",
    "/resume/",
    "/about/",
    "/hobbies/",
    "/space/",
    "/syukei/",
    "/404.html",
  ]);
  const localizedPaths = new Set(["/", "/projects/", "/posts/", "/resume/", "/hobbies/"]);
  const basePath = (path) => path.replace(/^\/(en|de)(?=\/)/, "").replace(/\/index\.html$/, "/");
  const languagePath = (path, next) => next === "ja" ? basePath(path) : `/${next}${basePath(path)}`;
  const socialImages = [
    ...document.querySelectorAll(
      'img[src="/IMELayoutRouter/social-ja.png"], img[src="/IMELayoutRouter/social-en.png"]',
    ),
  ];
  let translations;
  let language = "ja";

  function readPreference() {
    const requested = new URL(location.href).searchParams.get("lang");
    if (languages.includes(requested)) return requested;
    const pathLanguage = location.pathname.match(/^\/(en|de)(?:\/|$)/)?.[1];
    if (pathLanguage) return pathLanguage;
    try {
      const saved = localStorage.getItem(storageKey);
      if (languages.includes(saved)) return saved;
    } catch {}
    const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
    return preferred.map(value => value.toLowerCase().split(/[-_]/)[0])
      .find(value => languages.includes(value)) ?? "en";
  }

  function translate(source) {
    return translations?.[language]?.[source] ?? source;
  }

  function applyLanguage(next, remember = false) {
    if (!languages.includes(next)) return;
    language = next;
    document.documentElement.lang = language;
    document.title = translate(title);
    records.forEach(({ node, source, prefix, suffix }) => {
      node.textContent = prefix + translate(source) + suffix;
    });
    attributes.forEach(({ node, name, source }) =>
      node.setAttribute(name, translate(source)),
    );
    links.forEach(({ node, source }) => {
      if (source.startsWith("#")) return;
      const url = new URL(source, location.href);
      if (url.origin !== location.origin) return;
      const path = basePath(url.pathname);
      if (portfolioPaths.has(path)) {
        url.searchParams.delete("v");
        if (localizedPaths.has(path)) {
          url.pathname = languagePath(path, language);
          url.searchParams.delete("lang");
        } else if (language === "ja") url.searchParams.delete("lang");
        else url.searchParams.set("lang", language);
        node.setAttribute("href", url.pathname + url.search + url.hash);
      } else if (source === "/ime/" || source === "/IMELayoutRouter/") {
        node.setAttribute(
          "href",
          language === "ja" ? "/ime/" : "/ime/en/",
        );
      }
    });
    socialImages.forEach((image) => {
      image.src = `/IMELayoutRouter/social-${language === "ja" ? "ja" : "en"}.png`;
    });
    selector.value = language;
    selector.closest(".language-picker").hidden = false;
    if (remember) {
      try {
        localStorage.setItem(storageKey, language);
      } catch {}
    }
    const url = new URL(location.href);
    if (localizedPaths.has(basePath(url.pathname))) {
      url.pathname = languagePath(url.pathname, language);
      url.searchParams.delete("lang");
      url.searchParams.delete("v");
      const canonical = url.origin + url.pathname;
      document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
      document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonical);
      history.replaceState(history.state, "", url);
    } else if (remember) {
      if (language === "ja") url.searchParams.delete("lang");
      else url.searchParams.set("lang", language);
      history.replaceState(history.state, "", url);
    }
    document.dispatchEvent(
      new CustomEvent("portfolio:languagechange", { detail: { language } }),
    );
  }

  window.portfolioI18n = {
    translate,
    formatCount: (count, posts = false) =>
      translate(posts ? "{count}件の投稿を表示" : "{count}件の制作物を表示").replace("{count}", String(count)),
  };

  fetch("/assets/translations.json?v=20261215-project-categories")
    .then((response) => {
      if (!response.ok) throw new Error("Translations unavailable");
      return response.json();
    })
    .then((messages) => {
      translations = messages;
      selector.addEventListener("change", () =>
        applyLanguage(selector.value, true),
      );
      window.addEventListener("popstate", () =>
        applyLanguage(readPreference()),
      );
      applyLanguage(readPreference());
    })
    .catch(() => {});
})();
