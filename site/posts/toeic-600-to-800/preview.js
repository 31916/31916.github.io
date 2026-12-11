"use strict";

document.querySelectorAll("[data-pdf-preview]").forEach((preview) => {
  const pages = Array.from(preview.querySelectorAll("[data-pdf-page]"));
  const previous = preview.querySelector("[data-pdf-previous]");
  const next = preview.querySelector("[data-pdf-next]");
  const selection = preview.querySelector("[data-pdf-selection]");
  const viewport = preview.querySelector("[data-pdf-viewport]");
  let current = 0;

  function showPage(index) {
    current = Math.max(0, Math.min(pages.length - 1, index));
    pages.forEach((page, pageIndex) => { page.hidden = pageIndex !== current; });
    previous.disabled = current === 0;
    next.disabled = current === pages.length - 1;
    selection.value = String(current + 1);
    viewport.scrollTop = 0;
  }

  previous.addEventListener("click", () => showPage(current - 1));
  next.addEventListener("click", () => showPage(current + 1));
  selection.addEventListener("change", () => showPage(Number(selection.value) - 1));
  showPage(0);
  preview.querySelector("[data-pdf-controls]").hidden = false;
});
