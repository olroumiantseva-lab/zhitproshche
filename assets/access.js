// Общий помощник для анонимного ID, оплаченного токена доступа, черновиков форм и paywall.
(() => {
  const ANON_KEY = "zp_anonymous_id";
  const TOKEN_KEY = "zp_access_token";
  const ALLOWED_RETURNS = new Set([
    "/prigotovit/",
    "/otvetit/",
    "/podarit/",
    "/vybrat/",
    "/pretenziya/",
    "/dogovor/",
    "/analizy/",
    "/zhkh/",
    "/pismo/",
  ]);

  function getAnonymousId() {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = "zp_" + crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  }

  function getAccessToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setAccessToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  function sanitizeReturnPath(raw) {
    if (!raw || typeof raw !== "string") return "/otvetit/";
    return ALLOWED_RETURNS.has(raw) ? raw : "/otvetit/";
  }

  function apiEndpoint(path) {
    const base = window.ZHITPRO_CONFIG?.apiBase || window.ZHITPRO_CONFIG?.apiUrl || "";
    return base.replace(/\/+$/, "") + "/" + String(path || "").replace(/^\/+/, "");
  }

  async function fetchAccessStatus(invId = 0, confirm = null) {
    const token = getAccessToken();
    if (!token && !invId) return null;
    try {
      const headers = { "Content-Type": "text/plain;charset=UTF-8" };
      if (token) headers["x-access-token"] = token;
      const body = invId
        ? {
            inv_id: Number(invId),
            anonymous_id: getAnonymousId(),
            ...(confirm && confirm.out_sum && confirm.signature_value
              ? {
                  out_sum: confirm.out_sum,
                  signature_value: confirm.signature_value,
                  shp_params: confirm.shp_params || {},
                }
              : {}),
          }
        : { token };
      const r = await fetch(apiEndpoint("access-status"), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  function formatAccessLabel(info) {
    if (!info || info.status !== "paid") {
      return "Бесплатно: до 2 запросов в день. Без регистрации.";
    }
    if (info.plan === "month_990" && Number(info.expires_at) > Date.now()) {
      const until = new Date(Number(info.expires_at)).toLocaleDateString("ru-RU");
      return "Активен доступ на 30 дней (до " + until + ").";
    }
    if (info.plan === "single_99" && Number(info.credits_left) > 0) {
      return "Доступен 1 оплаченный запрос (99 ₽).";
    }
    return "Оплаченный доступ закончился. Бесплатно: до 2 запросов в день.";
  }

  function reachMetric(goal, params = {}) {
    try {
      if (typeof window.ym === "function") window.ym(113177540, "reachGoal", goal, params);
    } catch {}
  }

  async function copyTextSafe(text, btn, defaultLabel) {
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Скопировано ✓";
      setTimeout(() => { btn.textContent = defaultLabel; }, 1600);
    } catch {
      btn.textContent = "Выделите текст вручную";
      setTimeout(() => { btn.textContent = defaultLabel; }, 2200);
    }
  }

  function ensurePaywallBox(formEl, fromSlug, returnPath) {
    let box = formEl.querySelector(".zp-paywall-box");
    if (box) return box;
    box = document.createElement("div");
    box.className = "zp-paywall-box";
    box.hidden = true;
    box.style.cssText = "margin-top:16px;padding:18px;border:1px solid var(--line,#e5e0d8);border-radius:16px;background:var(--card,#fff)";
    const safeReturn = sanitizeReturnPath(returnPath);
    const encReturn = encodeURIComponent(safeReturn);
    const encFrom = encodeURIComponent(fromSlug);
    box.innerHTML =
      '<p style="margin:0 0 10px;font-weight:700">Бесплатные попытки на сегодня закончились</p>' +
      '<p style="margin:0 0 14px;color:var(--muted,#666)">Ваш текст сохранён. Выберите удобный вариант, чтобы сразу получить результат без регистрации и скрытых списаний:</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px">' +
      `<a class="primary" href="/podpiska/?plan=single_99&from=${encFrom}&return=${encReturn}" style="text-decoration:none;display:inline-block;padding:12px 18px;border-radius:10px">1 разбор за 99 ₽ →</a>` +
      `<a class="secondary" href="/podpiska/?plan=month_990&from=${encFrom}&return=${encReturn}" style="text-decoration:none;display:inline-block;padding:12px 18px;border-radius:10px;color:var(--ink,#1d241f);background:var(--bg,#faf8f4);border:1px solid var(--line,#d8d1c5);font-weight:700">Доступ на 30 дней за 990 ₽</a>` +
      "</div>";
    formEl.appendChild(box);
    return box;
  }

  function setFieldPrefill(el, rawVal) {
    if (!el || typeof rawVal !== "string") return false;
    const val = rawVal.trim();
    if (!val) return false;
    if (el.tagName === "SELECT") {
      const opt = Array.from(el.options).find((o) => o.value === val || o.textContent.trim() === val);
      if (!opt) return false;
      el.value = opt.value;
      return true;
    }
    el.value = val;
    return true;
  }

  function createToolController({ form, fieldIds, draftKey, statusEl, noteEl, fromSlug, returnPath, submitBtnText, prefill }) {
    const paywallBox = ensurePaywallBox(form, fromSlug, returnPath);

    function saveDraft() {
      try {
        const d = {};
        fieldIds.forEach((id) => {
          const el = document.getElementById(id);
          if (el) d[id] = el.value;
        });
        localStorage.setItem(draftKey, JSON.stringify(d));
      } catch {}
    }

    function loadDraft() {
      try {
        const raw = localStorage.getItem(draftKey);
        if (!raw) return;
        const d = JSON.parse(raw);
        fieldIds.forEach((id) => {
          const el = document.getElementById(id);
          if (el && typeof d[id] === "string" && !el.value) el.value = d[id];
        });
      } catch {}
    }

    fieldIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", saveDraft);
      el.addEventListener("change", saveDraft);
    });
    loadDraft();

    function applyPrefill() {
      if (!prefill) return;
      let applied = false;
      try {
        const qs = new URLSearchParams(location.search);
        if (prefill.params) {
          Object.entries(prefill.params).forEach(([param, elId]) => {
            const v = qs.get(param);
            if (v && setFieldPrefill(document.getElementById(elId), v)) applied = true;
          });
        }
        if (prefill.storageKey && prefill.textFieldId) {
          const saved = sessionStorage.getItem(prefill.storageKey);
          if (saved) {
            sessionStorage.removeItem(prefill.storageKey);
            if (setFieldPrefill(document.getElementById(prefill.textFieldId), saved)) applied = true;
          }
        }
      } catch {}
      if (applied) saveDraft();
    }
    applyPrefill();

    async function refreshNote() {
      if (!noteEl) return;
      const info = await fetchAccessStatus();
      noteEl.textContent = formatAccessLabel(info);
    }
    refreshNote();

    if (new URLSearchParams(location.search).get("paid") === "1" && statusEl) {
      statusEl.textContent = "Оплата подтверждена. Нажмите «" + submitBtnText + "», данные уже сохранены.";
    }

    async function request(endpoint, payload) {
      saveDraft();
      paywallBox.hidden = true;
      const headers = { "Content-Type": "text/plain;charset=UTF-8" };
      const token = getAccessToken();
      if (token) headers["x-access-token"] = token;

      const r = await fetch(apiEndpoint(endpoint), {
        method: "POST",
        headers,
        body: JSON.stringify({ ...payload, anonymous_id: getAnonymousId() }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.status === 429 || data.error === "daily_limit") {
        reachMetric("subscription_paywall_view", { section: fromSlug });
        paywallBox.hidden = false;
        paywallBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return { limited: true, data };
      }
      if (!r.ok) return { error: true, status: r.status, data };

      if (data.access?.mode === "single_99" && Number(data.access.creditsLeft) <= 0) {
        setAccessToken("");
      }
      refreshNote();
      return { ok: true, data };
    }

    return { saveDraft, refreshNote, request };
  }

  function compressImageFile(file, { maxSide = 1600, quality = 0.85 } = {}) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
        reject(new Error("unsupported_image_type"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read_failed"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("decode_failed"));
        img.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve({
            dataUrl,
            name: file.name || "photo.jpg",
            sizeKb: Math.round((dataUrl.length * 0.75) / 1024),
          });
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  }

  window.ZHITPRO_ACCESS = {
    getAnonymousId,
    getAccessToken,
    setAccessToken,
    sanitizeReturnPath,
    apiEndpoint,
    fetchAccessStatus,
    formatAccessLabel,
    reachMetric,
    copyTextSafe,
    compressImageFile,
    createToolController,
  };
})();
