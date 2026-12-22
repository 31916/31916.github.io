"use strict";

document.querySelectorAll("[data-copy-source]").forEach((button) => {
  const source = document.getElementById(button.dataset.copySource);
  const status = document.getElementById("code-copy-status");
  const icon = button.querySelector("svg");
  const originalIcon = icon.innerHTML;
  let resetTimer;
  button.hidden = false;
  button.addEventListener("click", async () => {
    if (!source) return;
    clearTimeout(resetTimer);
    try {
      await navigator.clipboard.writeText(source.textContent.trim() + "\n");
      icon.innerHTML = '<path d="m5 12 4 4 10-10"/>';
      status.textContent = `${button.dataset.copyLabel}をコピーしました。`;
      resetTimer = setTimeout(() => {
        icon.innerHTML = originalIcon;
        status.textContent = "";
      }, 1800);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "コードを選択しました。端末のコピー操作を使ってください。";
    }
  });
});
