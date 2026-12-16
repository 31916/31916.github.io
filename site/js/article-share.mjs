function imageShareData(data, file) {
  return { title: data.title, text: `${data.title}\n${data.url}`, files: [file] };
}

export function canShareArticleImage(data, platform, file) {
  if (!file || typeof platform.share !== "function" || typeof platform.canShare !== "function") return false;
  try {
    return platform.canShare(imageShareData(data, file)) === true;
  } catch {
    return false;
  }
}

export async function createArticleShareFile(data, fetchImage = globalThis.fetch) {
  const imageURL = new URL(data.image, data.url);
  const response = await fetchImage(imageURL.href, { cache: "force-cache", credentials: "omit" });
  if (!response.ok) throw new Error("Article thumbnail is unavailable");
  const blob = await response.blob();
  const type = blob.type.split(";")[0].toLowerCase();
  const extension = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" }[type];
  if (!extension || !blob.size) throw new Error("Article thumbnail must be a nonempty raster image");
  const stem = imageURL.pathname.split("/").pop().replace(/\.[^.]*$/, "") || "article-thumbnail";
  return new File([blob], `${stem}.${extension}`, { type });
}

export async function shareArticle(data, platform, openDialog, file) {
  if (canShareArticleImage(data, platform, file)) {
    try {
      await platform.share(imageShareData(data, file));
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  openDialog();
  return "unavailable";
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
  let selectedFile;
  let loadVersion = 0;
  const thumbnailFiles = new Map();

  function openDialog(data) {
    selectedData = data;
    selectedFile = null;
    const version = ++loadVersion;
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
        <button class="article-share-send" type="button" hidden disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><use href="/assets/art/share.svg#share"></use></svg>
          <span>画像とリンクを共有</span>
        </button>
        <div class="article-share-actions">
          <button class="article-share-copy" type="button">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>
            <span>URLをコピー</span>
          </button>
          <a class="article-share-download" download>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4"/></svg>
            <span>サムネイルを保存</span>
          </a>
        </div>
        <p class="article-share-help">保存したサムネイルは、記事URLと一緒に共有先へ添付できます。</p>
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
      dialog.querySelector(".article-share-send").addEventListener("click", async () => {
        const data = selectedData;
        const file = selectedFile;
        const button = dialog.querySelector(".article-share-send");
        const status = dialog.querySelector(".article-share-status");
        button.disabled = true;
        try {
          const result = await shareArticle(data, navigator, () => {
            if (selectedData === data) status.textContent = "画像付き共有を利用できません。サムネイルを保存して記事URLと一緒に添付してください。";
          }, file);
          if (selectedData === data && result === "shared") status.textContent = "共有先にサムネイルと記事URLを渡しました。";
        } finally {
          if (selectedData === data) button.disabled = false;
        }
      });
      dialog.addEventListener("close", () => {
        loadVersion++;
        selectedData = null;
        selectedFile = null;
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
    const download = dialog.querySelector(".article-share-download");
    download.href = image.src;
    download.download = imageURL.pathname.split("/").pop() || "article-thumbnail.png";
    dialog.querySelector("h2").textContent = data.title;
    dialog.querySelector("input").value = data.url;
    dialog.querySelector(".article-share-status").textContent = "";
    const nativeButton = dialog.querySelector(".article-share-send");
    nativeButton.hidden = typeof navigator.share !== "function" || typeof navigator.canShare !== "function";
    nativeButton.disabled = true;
    dialog.showModal();
    if (nativeButton.hidden) return;
    const status = dialog.querySelector(".article-share-status");
    status.textContent = "サムネイルを準備しています。";
    if (!thumbnailFiles.has(image.src)) {
      const source = image.src;
      thumbnailFiles.set(source, createArticleShareFile({ ...data, image: source }).catch((error) => {
        thumbnailFiles.delete(source);
        throw error;
      }));
    }
    thumbnailFiles.get(image.src).then((file) => {
      if (version !== loadVersion || !dialog.open) return;
      selectedFile = file;
      nativeButton.hidden = !canShareArticleImage(data, navigator, file);
      nativeButton.disabled = false;
      status.textContent = "";
    }).catch(() => {
      if (version !== loadVersion || !dialog.open) return;
      nativeButton.hidden = true;
      status.textContent = "画像付き共有を準備できませんでした。サムネイルを保存して記事URLと一緒に添付してください。";
    });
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
    button.title = "サムネイル付きの共有画面を開く";
    button.addEventListener("click", () => openDialog(shareDataForButton(button, defaults)));
  });
}

if (typeof document !== "undefined") setupArticleShare();
