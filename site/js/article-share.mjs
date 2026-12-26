export function articleShareData(data) {
  return { title: data.title, url: data.url };
}

export function canShareArticle(data, platform) {
  if (typeof platform.share !== "function") return false;
  try {
    return typeof platform.canShare !== "function" || platform.canShare(articleShareData(data)) === true;
  } catch {
    return false;
  }
}

export async function shareArticle(data, platform) {
  if (canShareArticle(data, platform)) {
    try {
      await platform.share(articleShareData(data));
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  await platform.clipboard.writeText(data.url);
  return "copied";
}

export function shareDataForButton(button, defaults) {
  return {
    title: button.dataset.shareTitle || defaults.title,
    url: button.dataset.shareUrl || defaults.url,
  };
}

function setupArticleShare() {
  const buttons = [...document.querySelectorAll("[data-article-share]")];
  if (!buttons.length) return;
  const meta = (name) => document.querySelector(`meta[property="${name}"]`)?.content || "";
  const defaults = {
    title: meta("og:title") || document.querySelector("h1").textContent.trim(),
    url: document.querySelector('link[rel="canonical"]').href,
  };
  const status = document.createElement("p");
  status.className = "sr-only";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  document.body.append(status);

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
    const icon = button.querySelector("svg");
    const originalIcon = icon.innerHTML;
    let resetTimer;
    button.addEventListener("click", async () => {
      clearTimeout(resetTimer);
      icon.innerHTML = originalIcon;
      button.disabled = true;
      button.title = "共有";
      status.textContent = "";
      try {
        const result = await shareArticle(shareDataForButton(button, defaults), navigator);
        if (result === "copied") {
          status.textContent = "記事URLをコピーしました。";
          button.title = status.textContent;
          icon.innerHTML = '<path d="m5 12 4 4 10-10"/>';
          resetTimer = setTimeout(() => {
            icon.innerHTML = originalIcon;
            button.title = "共有";
          }, 1800);
        }
      } catch {
        status.textContent = "URLをコピーできませんでした。記事を開き、アドレス欄のURLをコピーしてください。";
        button.title = status.textContent;
      } finally {
        button.disabled = false;
      }
    });
  });
}

if (typeof document !== "undefined") setupArticleShare();
