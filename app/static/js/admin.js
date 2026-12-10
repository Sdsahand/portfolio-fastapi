/**
 * Admin panel – admin.js
 * Logs in with the ADMIN_TOKEN, lists messages, lets you delete them.
 * The token is kept in sessionStorage only (cleared when the tab closes).
 */
(() => {
  "use strict";

  const TOKEN_KEY = "admin_token";
  const TEXT = {
    loading: "در حال بارگذاری…",
    empty: "هنوز پیامی نیامده است.",
    wrongToken: "توکن اشتباه است.",
    tooMany: "تعداد تلاش‌های ناموفق زیاد است. چند دقیقه بعد دوباره امتحان کنید.",
    failed: "ارتباط با سرور برقرار نشد.",
    confirmDelete: "این پیام برای همیشه حذف شود؟",
  };

  const $ = (id) => document.getElementById(id);
  const loginForm = $("loginForm");
  const tokenInput = $("token");
  const loginStatus = $("loginStatus");
  const panel = $("panel");
  const list = $("list");
  const count = $("count");
  const actions = $("panelActions");

  let token = "";
  try { token = sessionStorage.getItem(TOKEN_KEY) || ""; } catch { /* storage blocked */ }

  /* API ------------------------------------------------------------------- */
  class ApiError extends Error {
    constructor(status) { super(`HTTP ${status}`); this.status = status; }
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { "X-Admin-Token": token },
    });
    if (!response.ok) throw new ApiError(response.status);
    return response.status === 204 ? null : response.json();
  }

  function errorText(error) {
    if (error.status === 401) return TEXT.wrongToken;
    if (error.status === 429) return TEXT.tooMany;
    return TEXT.failed;
  }

  /* Rendering ------------------------------------------------------------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text; // textContent: never parses HTML
    return node;
  }

  function formatDate(value) {
    // SQLite stores UTC as "YYYY-MM-DD HH:MM:SS"
    const date = new Date(value.replace(" ", "T") + "Z");
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("fa-IR");
  }

  function messageCard(message) {
    const card = el("article", "msg");

    const head = el("div", "msg-head");
    head.append(el("span", "msg-name", message.name), el("span", "msg-date", formatDate(message.created_at)));

    const email = el("a", "msg-email", message.email);
    email.href = `mailto:${message.email}`;

    const footer = el("div", "msg-footer");
    const reply = el("a", "btn btn--secondary", "پاسخ با ایمیل");
    reply.href = `mailto:${message.email}`;
    const remove = el("button", "btn btn--secondary btn--danger", "حذف");
    remove.type = "button";
    remove.addEventListener("click", () => deleteMessage(message.id));
    footer.append(reply, remove);

    card.append(head, email, el("p", "msg-body", message.message), footer);
    return card;
  }

  function render(messages) {
    count.textContent = `${messages.length.toLocaleString("fa-IR")} پیام`;
    list.replaceChildren(
      ...(messages.length ? messages.map(messageCard) : [el("p", "admin-empty", TEXT.empty)])
    );
  }

  /* Actions --------------------------------------------------------------- */
  function showPanel(visible) {
    panel.hidden = !visible;
    actions.hidden = !visible;
    loginForm.hidden = visible;
  }

  async function load() {
    count.textContent = TEXT.loading;
    try {
      render(await api("/api/messages"));
      showPanel(true);
    } catch (error) {
      logout();
      loginStatus.textContent = error.status ? errorText(error) : TEXT.failed;
    }
  }

  async function deleteMessage(id) {
    if (!window.confirm(TEXT.confirmDelete)) return;
    try {
      await api(`/api/messages/${id}`, { method: "DELETE" });
      await load();
    } catch (error) {
      count.textContent = errorText(error);
    }
  }

  function logout() {
    token = "";
    try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
    showPanel(false);
  }

  /* Events ---------------------------------------------------------------- */
  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    token = tokenInput.value.trim();
    loginStatus.textContent = TEXT.loading;
    try { sessionStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ }
    tokenInput.value = "";
    load();
  });

  $("refresh").addEventListener("click", load);
  $("logout").addEventListener("click", () => { logout(); loginStatus.textContent = ""; });

  if (token) load();
})();
