const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DEFAULTS = { port: 8765, folder: "", mode: "video", quality: "best", afmt: "mp3",
                   notify: true, pageButtons: true, thumb: false, subs: false };
const S = { cfg: { ...DEFAULTS }, mode: "video", quality: "best", afmt: "mp3", info: null, jobs: [], tab: "dl" };

async function api(path, body) {
  try {
    const r = await fetch(`http://127.0.0.1:${S.cfg.port}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {})
    });
    return await r.json();
  } catch (e) { return { error: "offline" }; }
}
const fmtDur = (s) => { if (!s) return ""; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const fmtSpeed = (b) => !b ? "" : b > 1048576 ? (b / 1048576).toFixed(1) + " МБ/с" : Math.round(b / 1024) + " КБ/с";
const safeImg = (u) => /^https?:\/\//.test(u || "") ? esc(u) : "";
const urls = () => $("#url").value.split(/\s+/).filter((u) => /^https?:\/\//.test(u));

/* ---------- init ---------- */
async function init() {
  S.cfg = { ...DEFAULTS, ...(await chrome.storage.sync.get(null)) };
  S.mode = S.cfg.mode; S.quality = S.cfg.quality; S.afmt = S.cfg.afmt;
  $("#oSubs").checked = S.cfg.subs; $("#oThumb").checked = S.cfg.thumb;
  fillSettings(); applyChips(); bind();
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (t && t.url && t.url.startsWith("http")) { $("#url").value = t.url; analyze(); }
  tick(); setInterval(tick, 1000); renderHistory();
}

function bind() {
  $$(".tabs button").forEach((b) => b.onclick = () => setTab(b.dataset.tab));
  $("#paste").onclick = async () => { try { $("#url").value = (await navigator.clipboard.readText()).trim(); analyze(); } catch (e) { msg("Нет доступа к буферу обмена", "err"); } };
  $("#thisTab").onclick = async () => { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); if (t?.url) { $("#url").value = t.url; analyze(); } };
  let tm; $("#url").oninput = () => { clearTimeout(tm); tm = setTimeout(analyze, 600); };
  $$("#modeSeg button").forEach((b) => b.onclick = () => { S.mode = b.dataset.m; applyChips(); });
  $$("#vopts button").forEach((b) => b.onclick = () => { S.quality = b.dataset.q; applyChips(); });
  $$("#aopts button").forEach((b) => b.onclick = () => { S.afmt = b.dataset.a; applyChips(); });
  $("#go").onclick = start;
  $("#clearDone").onclick = async () => { await api("/clear"); tick(); };
  $("#openDir").onclick = () => api("/open", { folder: S.cfg.folder });
  $("#hq").oninput = renderHistory;
  $("#hclear").onclick = async () => { await chrome.storage.local.set({ history: [] }); renderHistory(); };
  $("#save").onclick = saveSettings;
}

function setTab(t) {
  S.tab = t;
  $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  ["dl", "q", "h", "s"].forEach((x) => $("#tab-" + x).hidden = x !== t);
  if (t === "q") renderQueue();
  if (t === "h") renderHistory();
}

function msg(t, cls = "") { const m = $("#msg"); m.textContent = t; m.className = "msg " + cls; }

function applyChips() {
  $$("#modeSeg button").forEach((b) => b.classList.toggle("on", b.dataset.m === S.mode));
  $("#vopts").hidden = S.mode !== "video"; $("#aopts").hidden = S.mode !== "audio";
  $("#subsWrap").hidden = S.mode === "audio";
  const maxH = S.info?.heights?.[0];
  $$("#vopts button").forEach((b) => {
    const q = b.dataset.q;
    b.disabled = !!(maxH && q !== "best" && Number(q) > maxH + 40);
    b.classList.toggle("on", q === S.quality);
  });
  $$("#aopts button").forEach((b) => b.classList.toggle("on", b.dataset.a === S.afmt));
}

/* ---------- анализ ссылки ---------- */
async function analyze() {
  const u = urls()[0], box = $("#preview"); S.info = null;
  if (!u) { box.hidden = true; applyChips(); return; }
  box.hidden = false; box.innerHTML = '<div class="skel"></div>';
  const r = await api("/info", { url: u });
  if (urls()[0] !== u) return;
  if (r.error) {
    box.innerHTML = `<div class="hint">${r.error === "offline" ? "Сервер не запущен." : "Не удалось получить данные."} Ссылку всё равно можно отправить на скачивание.</div>`;
    return;
  }
  S.info = r;
  if (r.isPlaylist) $("#oPlaylist").checked = true;
  box.innerHTML = `${safeImg(r.thumbnail) ? `<img src="${safeImg(r.thumbnail)}" alt="">` : ""}<div style="min-width:0">
    <div class="t">${esc(r.title)}</div>
    <div class="m">${r.site ? `<span class="tag">${esc(r.site)}</span>` : ""}${esc(r.uploader || "")}${r.duration ? " · " + fmtDur(r.duration) : ""}${r.isPlaylist ? ` · плейлист${r.count ? ", " + r.count + " шт." : ""}` : ""}</div></div>`;
  applyChips();
}

/* ---------- запуск ---------- */
async function start() {
  const list = urls();
  if (!list.length) return msg("Вставь хотя бы одну ссылку (http/https)", "err");
  $("#go").disabled = true; msg("");
  const opts = { mode: S.mode, quality: S.quality, afmt: S.afmt, playlist: $("#oPlaylist").checked,
                 subs: $("#oSubs").checked, thumb: $("#oThumb").checked, folder: S.cfg.folder };
  let fail = "";
  for (const url of list) {
    const r = await chrome.runtime.sendMessage({ type: "download", url, opts });
    if (!r || !r.id) fail = (r && r.error) || "Не удалось отправить";
  }
  $("#go").disabled = false;
  if (fail) return msg(fail, "err");
  $("#url").value = ""; $("#preview").hidden = true; S.info = null;
  setTab("q"); tick();
}

/* ---------- очередь ---------- */
async function tick() {
  const r = await api("/ping");
  const on = !!r.ok;
  $("#srv").classList.toggle("on", on); $("#srv span").textContent = on ? "сервер online" : "сервер offline";
  if (!on) { S.jobs = []; $("#qn").hidden = true; if (S.tab === "q") renderQueue(); return; }
  const j = await api("/jobs"); S.jobs = j.jobs || [];
  const act = S.jobs.filter((x) => x.status === "running" || x.status === "queued").length;
  $("#qn").hidden = !act; $("#qn").textContent = act;
  if (S.tab === "q") renderQueue();
}

function statusLine(j) {
  if (j.status === "queued") return "В очереди";
  if (j.status === "running") {
    if (j.stage === "processing") return "Обработка…";
    const eta = j.eta ? " · ещё " + fmtDur(j.eta) : "";
    return `${Math.round(j.progress)}% ${fmtSpeed(j.speed)}${eta}${j.item ? " · " + j.item : ""}`;
  }
  if (j.status === "done") return "Готово" + (j.item ? " · " + j.item : "") + (j.warn ? " · " + j.warn : "");
  if (j.status === "cancelled") return "Отменено";
  return "Ошибка: " + (j.error || "неизвестно");
}

function renderQueue() {
  const box = $("#qlist");
  if (!S.jobs.length) { box.innerHTML = `<div class="empty">Очередь пуста</div>`; return; }
  box.innerHTML = S.jobs.map((j) => `<div class="job ${j.status}" data-id="${esc(j.id)}">
    <div class="top">${safeImg(j.thumb) ? `<img src="${safeImg(j.thumb)}" alt="">` : ""}
    <div style="min-width:0;flex:1"><div class="t">${esc(j.title)}</div><div class="m">${esc(statusLine(j))}</div></div></div>
    <div class="pb"><i style="width:${j.status === "done" ? 100 : j.progress || 0}%"></i></div>
    <div class="acts">
      ${j.status === "running" || j.status === "queued" ? `<button data-a="cancel">Отмена</button>` : ""}
      ${j.status === "done" ? `<button data-a="open">Папка</button>` : ""}
      ${j.status === "error" || j.status === "cancelled" ? `<button data-a="retry">Повторить</button>` : ""}
      <button data-a="copy">Копировать ссылку</button></div></div>`).join("");
  $$("#qlist .acts button").forEach((b) => b.onclick = async () => {
    const id = b.closest(".job").dataset.id, j = S.jobs.find((x) => x.id === id);
    if (b.dataset.a === "cancel") await api("/cancel", { id });
    if (b.dataset.a === "open") await api("/open", { id });
    if (b.dataset.a === "copy") navigator.clipboard.writeText(j.url);
    if (b.dataset.a === "retry") await chrome.runtime.sendMessage({ type: "download", url: j.url, opts: j.params });
    tick();
  });
}

/* ---------- история ---------- */
async function renderHistory() {
  const { history = [] } = await chrome.storage.local.get("history");
  const q = $("#hq").value.toLowerCase();
  const list = history.filter((h) => !q || (h.title + h.url + (h.site || "")).toLowerCase().includes(q));
  const box = $("#hlist");
  if (!list.length) { box.innerHTML = `<div class="empty">Здесь появятся завершённые загрузки</div>`; return; }
  box.innerHTML = list.map((h) => `<div class="hit" data-id="${esc(h.id)}"><div class="t">${esc(h.title)}</div>
    <div class="m">${h.site ? `<span class="tag">${esc(h.site)}</span>` : ""}${h.mode === "audio" ? "аудио" : "видео"} · ${new Date(h.at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
    <div class="acts"><button data-a="again">Скачать снова</button><button data-a="copy">Ссылка</button><button data-a="del">Удалить</button></div></div>`).join("");
  $$("#hlist .acts button").forEach((b) => b.onclick = async () => {
    const id = b.closest(".hit").dataset.id, h = history.find((x) => x.id === id);
    if (b.dataset.a === "copy") navigator.clipboard.writeText(h.url);
    if (b.dataset.a === "again") { await chrome.runtime.sendMessage({ type: "download", url: h.url, opts: h.params }); setTab("q"); }
    if (b.dataset.a === "del") { await chrome.storage.local.set({ history: history.filter((x) => x.id !== id) }); renderHistory(); }
  });
}

/* ---------- настройки ---------- */
function fillSettings() {
  $("#sPort").value = S.cfg.port; $("#sFolder").value = S.cfg.folder;
  $("#sMode").value = S.cfg.mode; $("#sQuality").value = S.cfg.quality; $("#sAfmt").value = S.cfg.afmt;
  $("#sPage").checked = S.cfg.pageButtons; $("#sNotify").checked = S.cfg.notify;
  $("#sSubs").checked = S.cfg.subs; $("#sThumb").checked = S.cfg.thumb;
}
async function saveSettings() {
  const c = { port: Number($("#sPort").value) || 8765, folder: $("#sFolder").value.trim(),
    mode: $("#sMode").value, quality: $("#sQuality").value, afmt: $("#sAfmt").value,
    pageButtons: $("#sPage").checked, notify: $("#sNotify").checked,
    subs: $("#sSubs").checked, thumb: $("#sThumb").checked };
  await chrome.storage.sync.set(c); S.cfg = { ...S.cfg, ...c };
  S.mode = c.mode; S.quality = c.quality; S.afmt = c.afmt; applyChips();
  $("#smsg").textContent = "Сохранено ✓"; $("#smsg").className = "msg ok";
  setTimeout(() => $("#smsg").textContent = "", 2500);
}
init();
