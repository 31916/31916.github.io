export async function shareArticle(data, platform, openDialog) {
  if (typeof platform.share === "function") {
    try {
      await platform.share({ title: data.title, url: data.url });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  openDialog();
}

export function shareDataForButton(button, defaults) {
  return {
    title: button.dataset.shareTitle || defaults.title,
    url: button.dataset.shareUrl || defaults.url,
    image: button.dataset.shareImage || defaults.image,
    imageAlt: button.dataset.shareImageAlt || defaults.imageAlt,
  };
}

function setupArticleShare() {
  const buttons = [...document.querySelectorAll("[data-article-share]")];
  if (!buttons.length) return;
  const meta = (name) => document.querySelector(`meta[property="${name}"]`)?.content || "";
  const defaults = {
    title: meta("og:title") || document.querySelector("h1").textContent.trim(),
    url: document.querySelector('link[rel="canonical"]').href,
    image: meta("og:image"),
    imageAlt: meta("og:image:alt"),
  };
  let dialog;
  let selectedData;

  function openDialog(data) {
    selectedData = data;
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "article-share-dialog";
      dialog.setAttribute("aria-labelledby", "article-share-title");
      dialog.innerHTML = `
        <div class="article-share-header">
          <p>この記事を共有</p>
          <button class="article-share-close" type="button" aria-label="共有画面を閉じる" autofocus>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>
        <img class="article-share-image" width="1200" height="630" alt="">
        <h2 id="article-share-title"></h2>
        <label class="article-share-url-label" for="article-share-url">共有URL</label>
        <input class="article-share-url" id="article-share-url" type="url" readonly spellcheck="false">
        <button class="article-share-copy" type="button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>
          <span>URLをコピー</span>
        </button>
        <p class="article-share-status" role="status" aria-live="polite"></p>`;
      const input = dialog.querySelector("input");
      dialog.querySelector(".article-share-close").addEventListener("click", () => dialog.close());
      dialog.querySelector(".article-share-copy").addEventListener("click", async () => {
        const status = dialog.querySelector(".article-share-status");
        try {
          await navigator.clipboard.writeText(selectedData.url);
          status.textContent = "URLをコピーしました。";
        } catch {
          input.focus();
          input.select();
          status.textContent = "URLを選択しました。コピーして共有してください。";
        }
      });
      dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      });
      document.body.append(dialog);
    }
    const image = dialog.querySelector("img");
    const imageURL = new URL(data.image, data.url);
    image.src = imageURL.origin === new URL(data.url).origin
      ? imageURL.pathname + imageURL.search : imageURL.href;
    image.alt = data.imageAlt;
    dialog.querySelector("h2").textContent = data.title;
    dialog.querySelector("input").value = data.url;
    dialog.querySelector(".article-share-status").textContent = "";
    dialog.showModal();
  }

  buttons.forEach((button) => {
    const sizeReference = button.closest(".post-card")?.querySelector(".project-image")
      || button.closest(".article-title-row") || button.parentElement;
    const updateSize = () => {
      const width = sizeReference.getBoundingClientRect().width;
      const size = Math.round(Math.min(32, Math.max(24, width * .075)));
      button.parentElement.style.setProperty("--share-icon-size", `${size}px`);
      const heading = button.parentElement.querySelector("h1, h2");
      if (heading) {
        button.parentElement.style.setProperty("--share-title-line-height", getComputedStyle(heading).lineHeight);
      }
    };
    new ResizeObserver(() => requestAnimationFrame(updateSize)).observe(sizeReference);
    updateSize();
    button.title = typeof navigator.share === "function"
      ? "端末の共有メニューを開く" : "共有URLを表示";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const data = shareDataForButton(button, defaults);
        await shareArticle(data, navigator, () => openDialog(data));
      } finally {
        button.disabled = false;
      }
    });
  });
}

if (typeof document !== "undefined") setupArticleShare();
