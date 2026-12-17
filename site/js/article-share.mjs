export function articleShareData(data) {
  return { title: data.title, text: data.title, url: data.url };
}

export function canShareArticle(data, platform) {
  if (typeof platform.share !== "function") return false;
  try {
    return typeof platform.canShare !== "function" || platform.canShare(articleShareData(data)) === true;
  } catch {
    return false;
  }
}

export function articleShareTargets(data) {
  const line = new URL("https://social-plugins.line.me/lineit/share");
  const x = new URL("https://x.com/intent/tweet");
  for (const target of [line, x]) {
    target.searchParams.set("url", data.url);
    target.searchParams.set("text", data.title);
  }
  return {
    line: line.href,
    x: x.href,
    email: `mailto:?subject=${encodeURIComponent(data.title)}&body=${encodeURIComponent(`${data.title}\r\n${data.url}`)}`,
  };
}

export async function shareArticle(data, platform, showWebTargets) {
  if (canShareArticle(data, platform)) {
    try {
      await platform.share(articleShareData(data));
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  showWebTargets();
  return "web";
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
        <button class="article-share-send" type="button" aria-controls="article-share-targets" aria-expanded="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><use href="/assets/art/share.svg#share"></use></svg>
          <span>共有</span>
        </button>
        <nav class="article-share-targets" id="article-share-targets" aria-label="共有先" hidden>
          <a data-share-target="line" target="_blank" rel="noopener noreferrer">LINEで送る</a>
          <a data-share-target="x" target="_blank" rel="noopener noreferrer">Xで共有</a>
          <a data-share-target="email">メールで共有</a>
        </nav>
        <p class="article-share-status" role="status" aria-live="polite"></p>`;
      dialog.querySelector(".article-share-close").addEventListener("click", () => dialog.close());
      dialog.querySelector(".article-share-send").addEventListener("click", async () => {
        const data = selectedData;
        const button = dialog.querySelector(".article-share-send");
        const status = dialog.querySelector(".article-share-status");
        button.disabled = true;
        status.textContent = "";
        try {
          const result = await shareArticle(data, navigator, () => {
            if (selectedData !== data) return;
            const targets = dialog.querySelector(".article-share-targets");
            targets.hidden = false;
            button.setAttribute("aria-expanded", "true");
            status.textContent = "共有先を選んでください。";
            targets.querySelector("a").focus();
          });
          if (selectedData === data && result === "shared") status.textContent = "共有画面に記事URLを渡しました。";
        } finally {
          if (selectedData === data) button.disabled = false;
        }
      });
      dialog.addEventListener("close", () => {
        selectedData = null;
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
    const status = dialog.querySelector(".article-share-status");
    status.textContent = "";
    const nativeButton = dialog.querySelector(".article-share-send");
    nativeButton.disabled = false;
    nativeButton.setAttribute("aria-expanded", "false");
    dialog.querySelector(".article-share-targets").hidden = true;
    for (const [target, url] of Object.entries(articleShareTargets(data))) {
      dialog.querySelector(`[data-share-target="${target}"]`).href = url;
    }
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
    button.title = "共有";
    button.addEventListener("click", () => openDialog(shareDataForButton(button, defaults)));
  });
}

if (typeof document !== "undefined") setupArticleShare();
