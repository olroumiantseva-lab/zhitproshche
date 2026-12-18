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

  // Remove only drafts created by previous releases, never access tokens.
  const legacyDrafts = ["answer", "contract", "claim", "analizy", "zhkh", "pismo", "gift", "compare"];
  try { legacyDrafts.forEach(name => localStorage.removeItem("zhitpro_" + name + "_draft_v1")); } catch {}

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

  function userError(message, code) {
    return Object.assign(new Error(message), { userMessage: message, code });
  }

  function errorMessage(err, fallback) {
    return err?.userMessage || fallback;
  }

  async function fetchJson(url, options, timeoutMs = 60000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      // Keep the timeout active while receiving the response body.
      const raw = await response.text();
      let data;
      try { data = JSON.parse(raw); } catch { data = null; }
      return { status: response.status, ok: response.ok, data };
    } catch (err) {
      if (controller.signal.aborted) {
        throw userError("Сервис не ответил вовремя. Запрос мог быть обработан. Проверьте доступ перед повторной попыткой.", "timeout");
      }
      throw userError("Не удалось связаться с сервисом. Проверьте интернет и повторите попытку.", "network");
    } finally { clearTimeout(timer); }
  }

  function isDailyLimit(status, data) {
    return (status === 429 || status === 403 || status === 402 || (status >= 200 && status < 300)) && data?.error === "daily_limit";
  }

  function ensureResponse(response) {
    if (response.status === 429) throw userError("Сервис перегружен. Попробуйте чуть позже.", "rate_limit");
    if (response.status >= 500) throw userError("Сервис временно недоступен. Попробуйте позже.", "server");
    if (!response.ok || !response.data || typeof response.data !== "object" || response.data.error)
      throw userError("Не удалось получить результат. Проверьте введённые данные и попробуйте ещё раз.", "bad_response");
    return response.data;
  }

  function hasActiveAccess(info) {
    return info?.status === "paid" &&
      ((info.plan === "single_99" && Number(info.credits_left) > 0) ||
       (info.plan === "month_990" && Number(info.expires_at) > Date.now()));
  }

  function isNormalIndicator(value) {
    return new Set(["норма", "в норме", "нормальный", "нормальное", "в пределах нормы", "normal", "within range"])
      .has(String(value ?? "").trim().toLowerCase().replace(/\s+/g, " "));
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
      const r = await fetchJson(apiEndpoint("access-status"), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }, 12000);
      if (!r.ok) return null;
      return r.data;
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
      '<p style="margin:0 0 14px;color:var(--muted,#666)">Выберите вариант доступа. Текст и фото не сохраняются после перехода: при необходимости скопируйте текст и приложите фото заново после оплаты.</p>' +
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

    // Free text and medical/document content must not survive navigation as drafts.
    function saveDraft() {}
    try { localStorage.removeItem(draftKey); } catch {}
    let pending = false;
    const rawSubmit = form.querySelector('button[type="submit"]');
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "secondary zp-clear-form";
    clear.textContent = "Очистить форму";
    clear.style.cssText = "margin:8px 0;display:block";
    rawSubmit.insertAdjacentElement("afterend", clear);
    clear.addEventListener("click", () => {
      if (pending) return;
      form.reset();
      fieldIds.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.tagName !== "SELECT") el.value = "";
      });
      form.dispatchEvent(new Event("zp-clear"));
      const target = document.getElementById(({ "analizy-form": "an-results", "zhkh-form": "zh-results", "pismo-form": "pi-results", "contract-form": "doc-results" })[form.id] || form.id.replace(/-form$/, "-results"));
      if (target) { target.hidden = true; target.replaceChildren(); }
      paywallBox.hidden = true;
      if (statusEl) statusEl.textContent = "Форма очищена.";
    });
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
            try {
              const entry = JSON.parse(saved);
              if (entry.expires > Date.now() && typeof entry.text === "string" &&
                  setFieldPrefill(document.getElementById(prefill.textFieldId), entry.text)) applied = true;
            } catch {}
          }
        }
      } catch {}
      try {
        const url = new URL(location.href);
        let cleaned = false;
        for (const [param, elId] of Object.entries(prefill.params || {})) {
          const field = document.getElementById(elId);
          if (field && field.tagName !== "SELECT" && url.searchParams.has(param)) {
            url.searchParams.delete(param); cleaned = true;
          }
        }
        if (cleaned) history.replaceState(null, "", url.toString());
      } catch {}
    }
    applyPrefill();

    async function refreshNote() {
      if (!noteEl) return null;
      const token = getAccessToken();
      const info = await fetchAccessStatus();
      if (token && !info) {
        noteEl.textContent = "Не удалось проверить оплаченный доступ. Повторите проверку позже.";
      } else {
        noteEl.textContent = formatAccessLabel(info);
      }
      return info;
    }
    const returningPaid = new URLSearchParams(location.search).get("paid") === "1";
    refreshNote().then(info => {
      if (!returningPaid || !statusEl || statusEl.textContent) return;
      statusEl.textContent = hasActiveAccess(info)
        ? "Оплата подтверждена. Заполните форму и нажмите «" + submitBtnText + "»."
        : "Активный оплаченный доступ пока не подтверждён. Проверьте статус оплаты.";
    });

    async function request(endpoint, payload) {
      if (pending) throw userError("Запрос уже выполняется. Дождитесь результата.", "busy");
      pending = true;
      clear.disabled = true;
      paywallBox.hidden = true;
      try {
        const headers = { "Content-Type": "text/plain;charset=UTF-8" };
        const token = getAccessToken();
        if (token) headers["x-access-token"] = token;
        const response = await fetchJson(apiEndpoint(endpoint), {
          method: "POST", headers,
          body: JSON.stringify({ ...payload, anonymous_id: getAnonymousId() }),
        });
        if (isDailyLimit(response.status, response.data)) {
          reachMetric("subscription_paywall_view", { section: fromSlug });
          paywallBox.hidden = false;
          paywallBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
          if (statusEl) statusEl.textContent = "Бесплатный лимит исчерпан.";
          return { limited: true, data: response.data };
        }
        const data = ensureResponse(response);
        if (data.access?.mode === "single_99" && Number(data.access.creditsLeft) <= 0) {
          setAccessToken("");
        }
        refreshNote();
        return { ok: true, data };
      } finally { pending = false; clear.disabled = false; }
    }

    return { saveDraft, refreshNote, request };
  }

  function compressImageFile(file, { maxSide = 1600, quality = 0.85 } = {}) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) return reject(new Error("unsupported_image_type"));
      if (file.size > 15 * 1024 * 1024 || !file.size) return reject(new Error("image_size"));
      const reader = new FileReader();
      const img = new Image();
      const timer = setTimeout(() => finish(new Error("image_timeout")), 15000);
      let done = false;
      function finish(err, value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reader.onload = reader.onerror = img.onload = img.onerror = null;
        err ? reject(err) : resolve(value);
      }
      reader.onerror = () => finish(new Error("read_failed"));
      img.onerror = () => finish(new Error("decode_failed"));
      reader.onload = () => { if (!done) img.src = String(reader.result || ""); };
      img.onload = () => {
        try {
          if (!img.width || !img.height || img.width * img.height > 60e6) throw new Error("image_dimensions");
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("canvas_failed");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          if (!dataUrl.startsWith("data:image/jpeg;base64,") || dataUrl.length > 3e6) throw new Error("encode_failed");
          finish(null, { dataUrl, name: file.name || "photo.jpg", sizeKb: Math.round(dataUrl.length * 0.75 / 1024) });
        } catch (err) { finish(err); }
      };
      try { reader.readAsDataURL(file); } catch (err) { finish(err); }
    });
  }

  function createPhotoController({ input, list, clearButton, submitButton, statusEl, form }) {
    let images = [], generation = 0, busy = false, submitting = false;
    function render() {
      list.replaceChildren();
      images.forEach((img, i) => {
        const chip = document.createElement("span");
        chip.className = "photo-chip";
        chip.textContent = "Фото " + (i + 1) + ": " + img.name + " (" + img.sizeKb + " КБ)";
        list.append(chip);
      });
      clearButton.hidden = !busy && !images.length;
      clearButton.disabled = submitting;
      input.disabled = submitting;
      submitButton.disabled = busy || submitting;
    }
    function clear() {
      if (submitting) return;
      generation++; busy = false; images = []; input.value = "";
      statusEl.textContent = ""; render();
    }
    input.addEventListener("change", async () => {
      if (submitting) return;
      const id = ++generation;
      const files = Array.from(input.files || []);
      busy = false; images = []; render();
      if (!files.length) { statusEl.textContent = ""; return; }
      if (files.length > 2) {
        input.value = ""; statusEl.textContent = "Выберите не больше двух фото."; return;
      }
      busy = true; render(); statusEl.textContent = "Подготавливаем фото…";
      try {
        const prepared = await Promise.all(files.map(file => compressImageFile(file)));
        if (id !== generation) return;
        images = prepared; statusEl.textContent = "";
      } catch {
        if (id !== generation) return;
        input.value = ""; statusEl.textContent = "Не удалось прочитать фото. Выберите JPG, PNG или WEBP до 15 МБ каждое.";
      } finally {
        if (id === generation) { busy = false; render(); }
      }
    });
    clearButton.addEventListener("click", clear);
    form.addEventListener("zp-clear", clear);
    render();
    return {
      getImages: () => images.slice(),
      canSubmit: () => !busy && !submitting,
      setSubmitting: value => { submitting = value; render(); },
      clear,
    };
  }

  function activateCard(card, handler) {
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.style.cursor = "pointer";
    card.addEventListener("click", handler);
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); handler(); }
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
    createToolController, fetchJson, isDailyLimit, ensureResponse, errorMessage, isNormalIndicator, hasActiveAccess, createPhotoController, activateCard,
  };
})();
