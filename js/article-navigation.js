"use strict";

(() => {
  const sidebar = document.querySelector(".guide-sidebar");
  const heroBack = document.querySelector(".guide-hero .guide-back-link");
  const sidebarBack = sidebar?.querySelector(".guide-sidebar-back");
  const toggle = document.querySelector("[data-article-menu]");
  if (!sidebar || !heroBack || !sidebarBack || !toggle) return;

  const wide = window.matchMedia("(min-width: 1101px)");
  const root = document.documentElement;
  const header = document.querySelector(".site-header");
  const entries = [...sidebar.querySelectorAll('.guide-toc ol a[href^="#"]')]
    .map((link) => ({ link, target: document.getElementById(link.hash.slice(1)) }))
    .filter((entry) => entry.target);
  if (!entries.length) return;

  sidebar.querySelectorAll(".guide-contents").forEach((contents) => {
    const label = contents.querySelector("[data-contents-label]");
    const updateLabel = () => {
      if (label) label.textContent = contents.open ? "閉じる" : "開く";
    };
    contents.addEventListener("toggle", updateLabel);
    updateLabel();
  });

  const drawer = document.createElement("dialog");
  drawer.id = "article-drawer";
  toggle.setAttribute("aria-controls", drawer.id);
  drawer.className = "guide-drawer";
  drawer.setAttribute("aria-labelledby", "article-drawer-title");
  drawer.innerHTML = `
    <div class="guide-drawer-header">
      <h2 id="article-drawer-title">目次</h2>
      <button class="guide-drawer-close" type="button" aria-label="目次を閉じる" autofocus>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <div class="guide-drawer-body"></div>`;
  const drawerBody = drawer.querySelector(".guide-drawer-body");
  const drawerBack = sidebarBack.cloneNode(true);
  drawerBack.classList.remove("guide-sidebar-back");
  drawerBack.hidden = false;
  const drawerToc = document.createElement("nav");
  drawerToc.className = "guide-toc";
  drawerToc.setAttribute("aria-label", "この記事の目次");
  drawerToc.append(sidebar.querySelector(".guide-toc ol").cloneNode(true));
  drawer.insertBefore(drawerBack, drawerBody);
  drawerBody.append(drawerToc);
  document.body.append(drawer);

  const allTocLinks = [...document.querySelectorAll('.guide-toc ol a[href^="#"]')];
  let activeId = null;
  let scheduled = false;
  let restoreToggleFocus = true;

  const headerBottom = () => header && getComputedStyle(header).position === "sticky"
    ? Math.max(0, header.getBoundingClientRect().bottom) : 0;

  function updateNavigation() {
    scheduled = false;
    const top = headerBottom();
    sidebarBack.hidden = !wide.matches || heroBack.getBoundingClientRect().bottom > top + 1;
    const readingLine = top + Math.min(120, (innerHeight - top) * .2);
    let current = entries[0];
    for (const entry of entries) {
      if (entry.target.getBoundingClientRect().top <= readingLine) current = entry;
    }
    if (scrollY + innerHeight >= root.scrollHeight - 4) current = entries[entries.length - 1];
    if (current.target.id === activeId) return;
    activeId = current.target.id;
    allTocLinks.forEach((link) => {
      if (link.hash.slice(1) === activeId) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  function scheduleUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateNavigation);
  }

  function clearDrawerState() {
    root.classList.remove("guide-menu-open");
    toggle.setAttribute("aria-expanded", "false");
  }

  function closeDrawer(restoreFocus = true) {
    restoreToggleFocus = restoreFocus;
    clearDrawerState();
    drawer.close();
  }

  toggle.addEventListener("click", () => {
    if (wide.matches || drawer.open) return;
    restoreToggleFocus = true;
    updateNavigation();
    root.classList.add("guide-menu-open");
    toggle.setAttribute("aria-expanded", "true");
    drawer.showModal();
    drawerToc.querySelector('[aria-current="location"]')?.scrollIntoView({ block: "nearest" });
  });
  drawer.querySelector(".guide-drawer-close").addEventListener("click", () => closeDrawer());
  drawer.addEventListener("close", () => {
    clearDrawerState();
    if (restoreToggleFocus && !toggle.hidden) toggle.focus({ preventScroll: true });
    scheduleUpdate();
  });
  drawer.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const controls = [...drawer.querySelectorAll('button:not([disabled]), a[href]')];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  drawer.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (link) {
      closeDrawer(false);
      const target = link.hash ? document.getElementById(link.hash.slice(1)) : null;
      if (target) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
      return;
    }
    if (event.target !== drawer) return;
    const bounds = drawer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) closeDrawer();
  });

  const supportsDialog = typeof drawer.showModal === "function";
  if (supportsDialog) root.classList.add("article-nav-ready");
  function syncLayout() {
    toggle.hidden = wide.matches || !supportsDialog;
    if (wide.matches && drawer.open) closeDrawer(false);
    updateNavigation();
  }
  wide.addEventListener("change", syncLayout);
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  document.addEventListener("load", scheduleUpdate, true);
  new ResizeObserver(scheduleUpdate).observe(document.querySelector(".guide-article"));
  document.fonts?.ready.then(scheduleUpdate);
  syncLayout();
})();
