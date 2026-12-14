"use strict";

(async () => {
  const cms = "https://31916-cms.sisikokotaro.workers.dev/";
  const token = new URLSearchParams(location.hash.slice(1)).get("token");
  history.replaceState(null, "", location.pathname);
  if (!/^[a-f0-9]{64}$/.test(token ?? "")) {
    document.getElementById("exclusion-status").textContent = "CMSのアクセス画面から設定してください。";
    return;
  }
  const result = new URL(cms);
  const fragment = new URLSearchParams({ "exclusion-token": token, "exclusion-result": "error" });
  try {
    const response = await fetch(cms + "api/analytics/exclusion/redeem", {
      method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
      headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify({ token }),
    });
    if (!response.ok) throw new Error("verification");
    const data = await response.json();
    if (typeof data.excluded !== "boolean") throw new Error("verification");
    if (data.excluded) localStorage.setItem("portfolio:analytics-excluded", "1");
    else localStorage.removeItem("portfolio:analytics-excluded");
    if ((localStorage.getItem("portfolio:analytics-excluded") === "1") !== data.excluded) throw new Error("storage");
    fragment.set("exclusion-result", "ok"); fragment.set("excluded", data.excluded ? "1" : "0");
  } catch {}
  result.hash = fragment.toString(); location.replace(result.href);
})();
