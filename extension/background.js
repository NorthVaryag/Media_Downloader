const DEFAULTS = { port: 8765, folder: "", mode: "video", quality: "best", afmt: "mp3",
                   notify: true, pageButtons: true, thumb: false, subs: false };
const cache = new Map();
const openedYandexAuth = new Set();
const yandexJobTabs = new Map();
let polling = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settings = async () => ({ ...DEFAULTS, ...(await chrome.storage.sync.get(null)) });

async function api(path, body) {
  const s = await settings();
  try {
    const r = await fetch(`http://127.0.0.1:${s.port}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    });
    return await r.json();
  } catch (e) {
    return { error: "Сервер не запущен. Запусти server/server.py" };
  }
}

async function startDownload(url, o = {}, sourceTabId = null) {
  const s = await settings();
  const r = await api("/download", {
    url,
    mode: o.mode ?? s.mode, quality: o.quality ?? s.quality, afmt: o.afmt ?? s.afmt,
    playlist: !!o.playlist, subs: o.subs ?? s.subs, thumb: o.thumb ?? s.thumb,
    folder: o.folder ?? s.folder
  });
  if (r.id) { if (sourceTabId != null) yandexJobTabs.set(r.id, sourceTabId); poll(); }
  return r;
}

function badge(jobs) {
  const n = jobs.filter((j) => j.status === "running" || j.status === "queued").length;
  chrome.action.setBadgeText({ text: n ? String(n) : "" });
  chrome.action.setBadgeBackgroundColor({ color: "#5CC8FF" });
}

async function handle(jobs) {
  const { seen = [] } = await chrome.storage.session.get("seen");
  const { history = [] } = await chrome.storage.local.get("history");
  const s = await settings();
  let h = history, sn = seen, changed = false;
  for (const j of jobs) {
    cache.set(j.id, j);
    // OAuth is initiated only by a Yandex download. Open the provider's consent page
    // in a browser tab; the user still completes/signs in and approves access there.
    const isYandexJob = j.site === "YandexMusic" || /music\.yandex\.(ru|com)/i.test(j.url || "");
    if (isYandexJob && j.stage === "authorizing" && j.auth_url && !openedYandexAuth.has(j.id)) {
      openedYandexAuth.add(j.id);
      try {
        await chrome.tabs.create({ url: j.auth_url, active: true });
        if (j.auth_code) {
          const tabId = yandexJobTabs.get(j.id);
          const payload = { type: "yandex-auth-code", code: j.auth_code, url: j.auth_url };
          if (tabId != null) chrome.tabs.sendMessage(tabId, payload, () => void chrome.runtime.lastError);
          chrome.notifications.create(`yandex-auth-${j.id}`, {
            type: "basic", iconUrl: "icons/icon128.png",
            title: "Авторизация Яндекс Музыки",
            message: `Код ${j.auth_code}. Подтверди его на открывшейся странице Яндекса.`
          });
        }
      } catch (e) {
        openedYandexAuth.delete(j.id);
        console.warn("NorrKald: не удалось открыть страницу авторизации Яндекса", e);
      }
    }
    if (!["done", "error"].includes(j.status) || sn.includes(j.id)) continue;
    sn = [...sn, j.id].slice(-200);
    changed = true;
    if (j.status === "done" && !h.some((x) => x.id === j.id)) {
      h = [{ id: j.id, title: j.title, url: j.url, mode: j.mode, site: j.site,
             folder: j.folder, at: Date.now(), params: j.params }, ...h].slice(0, 150);
    }
    if (s.notify) {
      chrome.notifications.create(j.id, {
        type: "basic", iconUrl: "icons/icon128.png",
        title: j.status === "done" ? "Готово" : "Ошибка загрузки",
        message: j.status === "done" ? j.title : (j.error || "Не удалось скачать").slice(0, 120)
      });
    }
  }
  if (changed) {
    await chrome.storage.session.set({ seen: sn });
    await chrome.storage.local.set({ history: h });
  }
}

async function poll() {
  if (polling) return;
  polling = true;
  try {
    while (true) {
      const r = await api("/jobs");
      if (!r.jobs) break;
      await handle(r.jobs);
      badge(r.jobs);
      if (!r.jobs.some((j) => j.status === "running" || j.status === "queued")) break;
      await sleep(1000);
    }
  } finally { polling = false; }
}

chrome.runtime.onMessage.addListener((m, _s, send) => {
  if (m.type === "download") { startDownload(m.url, m.opts, _s.tab && _s.tab.id).then(send); return true; }
  if (m.type === "job") {
    (async () => {
      if (!cache.has(m.id)) { const r = await api("/jobs"); (r.jobs || []).forEach((j) => cache.set(j.id, j)); }
      send(cache.get(m.id) || null);
    })();
    return true;
  }
  if (m.type === "poll") { poll(); send(true); }
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "nk-video", title: "NorrKald: скачать видео", contexts: ["link", "page", "video"] });
  chrome.contextMenus.create({ id: "nk-audio", title: "NorrKald: скачать аудио (MP3)", contexts: ["link", "page", "video"] });
});

chrome.contextMenus.onClicked.addListener((info) => {
  const url = info.linkUrl || info.pageUrl;
  if (!url || !url.startsWith("http")) return;
  startDownload(url, { mode: info.menuItemId === "nk-audio" ? "audio" : "video", afmt: "mp3" });
});

chrome.notifications.onClicked.addListener((id) => api("/open", { id }));
chrome.runtime.onStartup.addListener(poll);
