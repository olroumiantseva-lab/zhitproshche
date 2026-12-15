// В локальном стенде используем локальный сервер-эмулятор Worker,
// на боевом домене — развёрнутый Cloudflare Worker с D1 и Robokassa.
(() => {
  const isLocal = location.hostname === "127.0.0.1" || location.hostname === "localhost";
  const base = isLocal
    ? "http://127.0.0.1:8787/"
    : "https://zp-stand-v2.olroumiantseva.workers.dev/";
  window.ZHITPRO_CONFIG = {
    apiUrl: base,
    apiBase: base,
  };
})();
