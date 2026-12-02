"use strict";

(() => {
  const contents = document.querySelector(".guide-contents");
  const contentsLabel = contents?.querySelector("[data-contents-label]");
  const updateContentsLabel = () => {
    if (contentsLabel) contentsLabel.textContent = contents.open ? "閉じる" : "開く";
  };
  contents?.addEventListener("toggle", updateContentsLabel);
  updateContentsLabel();

  document.querySelectorAll(".guide-image-scroll").forEach((frame) => {
    const image = frame.querySelector("img");
    const hint = frame.parentElement.querySelector("[data-image-hint]");
    const updateHint = () => {
      if (hint) hint.hidden = frame.scrollWidth <= frame.clientWidth + 1;
    };
    new ResizeObserver(updateHint).observe(frame);
    image?.addEventListener("load", updateHint);
    updateHint();
  });

  document.querySelectorAll("[data-copy-code]").forEach((button) => {
    const source = document.getElementById(button.dataset.copyCode);
    const status = document.querySelector("[data-code-copy-status]");
    const copyIcon = button.querySelector("[data-code-copy-icon]");
    const copiedIcon = button.querySelector("[data-code-copied-icon]");
    let resetTimer;
    button.addEventListener("click", async () => {
      if (!source) return;
      clearTimeout(resetTimer);
      button.disabled = true;
      try {
        await navigator.clipboard.writeText(source.textContent.trim() + "\n");
        copyIcon.toggleAttribute("hidden", true);
        copiedIcon.toggleAttribute("hidden", false);
        status.textContent = "サンプルコードをコピーしました。Apps Scriptに貼り付けて保存してください。";
        resetTimer = setTimeout(() => {
          copyIcon.toggleAttribute("hidden", false);
          copiedIcon.toggleAttribute("hidden", true);
          status.textContent = "";
        }, 6000);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = "コードを選択しました。Ctrl＋C（Macは⌘＋C）でコピーしてください。";
      } finally {
        button.disabled = false;
      }
    });
  });
})();
