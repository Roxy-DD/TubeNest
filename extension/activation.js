/* 默认在所有 YouTube 页面启用；?tubenest=0 可在当前标签页会话停用，?tubenest=1 重新启用。 */
(() => {
  "use strict";
  try {
    if (window.top !== window.self) return;
    const params = new URLSearchParams(location.search);
    if (!params.has("tubenest")) return;
    sessionStorage.removeItem("tubenest:enabled");
    if (params.get("tubenest") === "0") sessionStorage.setItem("tubenest:disabled", "1");
    else sessionStorage.removeItem("tubenest:disabled");
  } catch {}
})();
