(() => {
  const host = location.hostname;
  const SKIN = (host.endsWith("music.yandex.ru") || host.endsWith("music.yandex.com")) ? "ym"
    : host.endsWith("youtube.com") ? "yt"
    : (host.endsWith("vk.com") || host.endsWith("vkvideo.ru")) ? "vk"
    : host.endsWith("tiktok.com") ? "tt" : "gen";

  const isShorts = () => SKIN === "yt" && location.pathname.startsWith("/shorts/");
  const isVideoPage = () => {
    const p = location.pathname;
    if (SKIN === "yt") return p === "/watch" || p.startsWith("/shorts/");
    if (SKIN === "tt") return /\/video\//.test(p);
    if (SKIN === "vk") return /video|clip/.test(p + location.search);
    if (host.endsWith("rutube.ru")) return p.startsWith("/video/") || p.startsWith("/shorts/");
    return false;
  };

  function isDark() {
    const de = document.documentElement;
    if (SKIN === "yt") return de.hasAttribute("dark");
    for (const el of [document.body, de]) {
      if (!el) continue;
      const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
      if (m && m.length >= 3 && (m.length < 4 || +m[3] > 0.1))
        return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255 < 0.5;
    }
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box}
  .wrap{--r:18px;--font:Roboto,"Segoe UI",Arial,sans-serif;position:relative;color:var(--tx);font-family:var(--font)}
  .wrap{--bg:rgba(255,255,255,.1);--bgh:rgba(255,255,255,.2);--tx:#f1f1f1;--mut:#aaa;--menu:#282828;--solid:#272727;
        --line:rgba(255,255,255,.14);--acc:#3ea6ff;--sh:0 8px 32px rgba(0,0,0,.55)}
  .wrap[data-theme=light]{--bg:rgba(0,0,0,.05);--bgh:rgba(0,0,0,.1);--tx:#0f0f0f;--mut:#606060;--menu:#fff;--solid:#fff;
        --line:rgba(0,0,0,.12);--acc:#065fd4;--sh:0 4px 32px rgba(0,0,0,.2)}
  .vk{--r:8px;--font:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
  .vk{--bg:#2c2d2e;--bgh:#38393a;--menu:#232324;--solid:#232324;--acc:#4986cc}
  .vk[data-theme=light]{--bg:#f2f3f5;--bgh:#e7e8ec;--tx:#000;--menu:#fff;--solid:#fff;--acc:#0077ff;--mut:#6d7885}
  .tt{--r:18px;--font:TikTok,"Proxima Nova",Arial,sans-serif;--acc:#fe2c55}
  .tt{--bg:rgba(255,255,255,.12);--bgh:rgba(255,255,255,.2);--menu:#252525;--solid:#252525}
  .tt[data-theme=light]{--bg:rgba(22,24,35,.06);--bgh:rgba(22,24,35,.12);--tx:#161823;--menu:#fff;--solid:#fff;--mut:#5f6168}

  .main{position:relative;overflow:hidden;display:flex;align-items:center;gap:6px;height:36px;padding:0 16px 0 12px;
    border:0;border-radius:var(--r);background:var(--bg);color:var(--tx);font:500 14px/36px var(--font);cursor:pointer;transition:background .12s}
  .main:hover{background:var(--bgh)}
  .main svg{width:20px;height:20px;flex:none;fill:currentColor}
  .bar{position:absolute;left:0;bottom:0;height:2px;width:0;background:var(--acc);transition:width .3s}
  .cap{display:none}

  .float .main{background:var(--solid);border:1px solid var(--line);box-shadow:var(--sh);height:40px;line-height:38px}
  .float .main:hover{background:var(--solid);border-color:var(--acc)}

  .short{display:flex;flex-direction:column;align-items:center;gap:6px}
  .short .main{width:48px;height:48px;padding:0;justify-content:center;border-radius:50%}
  .short .main svg{width:24px;height:24px}
  .short .lbl,.short .bar{display:none}
  .short .cap{display:block;font:400 12px/16px var(--font);color:var(--tx);text-shadow:0 0 4px rgba(0,0,0,.35)}
  .wrap.short[data-theme=light] .cap{text-shadow:none}

  .menu{position:absolute;z-index:10;min-width:230px;padding:8px 0;border-radius:12px;background:var(--menu);
    border:1px solid var(--line);box-shadow:var(--sh);display:none}
  .wrap.open .menu{display:block}
  .float .menu{bottom:50px;right:0}
  .short .menu{top:50%;left:60px;transform:translateY(-50%)}
  .short.left .menu{left:auto;right:60px}
  /* меню для встроенной кнопки живёт на уровне body, чтобы панель сайта его не обрезала */
  .pop .menu,.pop .toast{position:fixed;top:0;left:0}
  .h{padding:8px 16px 4px;font:500 11px var(--font);letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
  .it{display:flex;justify-content:space-between;align-items:center;width:100%;height:36px;padding:0 16px;border:0;background:transparent;
    color:var(--tx);font:400 14px var(--font);cursor:pointer;text-align:left}
  .it:hover{background:var(--bg)}
  .it small{margin-left:14px;color:var(--mut);font-size:12px}
  .toast{position:absolute;display:none;white-space:normal;width:280px;padding:8px 12px;border-radius:8px;
    background:var(--menu);border:1px solid #e5484d;color:var(--tx);font:13px/1.35 var(--font);box-shadow:var(--sh)}
  .toast.on{display:block}
  .float .toast{bottom:50px;right:0}.short .toast{top:56px;left:0}
  .nk-ym-download{display:inline-flex;align-items:center;justify-content:center;margin-left:10px;padding:5px 10px;
    border:1px solid rgba(255,255,255,.2);border-radius:8px;background:#292929;color:#fff;font:500 12px/1.2 Arial,sans-serif;
    cursor:pointer;white-space:nowrap;vertical-align:middle}
  .nk-ym-download:hover{background:#444}.nk-ym-download:disabled{opacity:.65;cursor:default}`;

  const ICON = '<svg viewBox="0 0 24 24"><path d="M17 18v1H6v-1h11zm-.5-6.6-.7-.7-3.8 3.7V4h-1v10.4l-3.8-3.8-.7.7 5 5 5-5z"/></svg>';
  const ITEMS = [
    ["Видео", [["Лучшее качество", { mode: "video", quality: "best" }, "mp4"], ["1080p", { mode: "video", quality: "1080" }, ""],
               ["720p", { mode: "video", quality: "720" }, ""], ["480p", { mode: "video", quality: "480" }, ""]]],
    ["Аудио", [["MP3", { mode: "audio", afmt: "mp3" }, "192 kbps"], ["M4A", { mode: "audio", afmt: "m4a" }, ""], ["FLAC", { mode: "audio", afmt: "flac" }, "без потерь"]]],
    ["Дополнительно", [["Видео с субтитрами", { mode: "video", quality: "best", subs: true }, "ru / en"],
                       ["Плейлист · видео", { mode: "video", quality: "720", playlist: true }, ""],
                       ["Плейлист · MP3", { mode: "audio", afmt: "mp3", playlist: true }, ""]]]
  ];
  const MENU_HTML = ITEMS.map(([h, list]) => `<div class="h">${h}</div>` +
    list.map(([t, , s], i) => `<button class="it" data-g="${h}" data-i="${i}"><span>${t}</span><small>${s}</small></button>`).join("")).join("");
  const STALE = "Расширение обновили — обнови страницу (F5)";

  function createWidget(kind) {
    const inline = kind === "inline";
    const el = document.createElement("div");
    el.dataset.nk = "1";
    if (inline) el.style.cssText = "display:inline-flex;margin-left:8px;vertical-align:middle";
    else el.style.cssText = "position:fixed;z-index:2147483646;" + (kind === "float" ? "right:22px;bottom:22px" : "left:-200px;top:0");
    const root = el.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>${CSS}</style><div class="wrap ${kind} ${SKIN}" data-theme="dark">
      <button class="main" aria-label="Скачать">${ICON}<span class="lbl">Скачать</span><i class="bar"></i></button>
      <span class="cap">Скачать</span>
      ${inline ? "" : `<div class="menu">${MENU_HTML}</div><div class="toast"></div>`}</div>`;
    const wrap = root.querySelector(".wrap"), btn = root.querySelector(".main"), lbl = root.querySelector(".lbl"),
          cap = root.querySelector(".cap"), bar = root.querySelector(".bar");
    let ui = null, popHost = null, theme = "dark", busy = false;
    const label = (t) => { lbl.textContent = t; cap.textContent = t; };

    function buildUi(scope, wrapEl) {
      ui = { wrap: wrapEl, menu: scope.querySelector(".menu"), toast: scope.querySelector(".toast") };
      scope.querySelectorAll(".it").forEach((b) => b.addEventListener("click", () => {
        closeMenu();
        start(ITEMS.find((g) => g[0] === b.dataset.g)[1][b.dataset.i][1]);
      }));
    }
    if (!inline) buildUi(root, wrap);

    function ensurePop() {
      if (ui) return;
      popHost = document.createElement("div");
      popHost.dataset.nkpop = "1";
      popHost.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647";
      const pr = popHost.attachShadow({ mode: "closed" });
      pr.innerHTML = `<style>${CSS}</style><div class="wrap pop ${SKIN}" data-theme="${theme}">
        <div class="menu">${MENU_HTML}</div><div class="toast"></div></div>`;
      document.body.appendChild(popHost);
      buildUi(pr, pr.querySelector(".wrap"));
    }
    function place(node) {
      if (!inline) return;
      const r = btn.getBoundingClientRect();
      node.style.top = r.bottom + 8 + "px";
      node.style.left = Math.max(8, Math.min(r.left, innerWidth - 300)) + "px";
    }
    function closeMenu() { ui && ui.wrap.classList.remove("open"); }

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (busy) return;
      if (inline) ensurePop();
      place(ui.menu);
      if (kind === "short") ui.wrap.classList.toggle("left", el.getBoundingClientRect().right + 270 > innerWidth);
      ui.wrap.classList.toggle("open");
    });

    const onDoc = (e) => {
      const p = e.composedPath();
      if (!p.includes(el) && !(popHost && p.includes(popHost))) closeMenu();
    };
    document.addEventListener("click", onDoc);
    if (inline) { addEventListener("scroll", closeMenu, true); addEventListener("resize", closeMenu); }

    function showErr(t) {
      if (inline) ensurePop();
      place(ui.toast);
      ui.toast.textContent = t; ui.toast.classList.add("on");
      setTimeout(() => ui.toast.classList.remove("on"), 6000);
    }
    const reset = () => { busy = false; label("Скачать"); bar.style.width = "0"; };

    function start(opts) {
      busy = true; label("Запуск…");
      try {
        chrome.runtime.sendMessage({ type: "download", url: location.href, opts }, (res) => {
          if (chrome.runtime.lastError || !res || !res.id) {
            showErr((res && res.error) || STALE); return reset();
          }
          track(res.id);
        });
      } catch (e) { showErr(STALE); reset(); }
    }

    function track(id) {
      let miss = 0;
      const t = setInterval(() => {
        try {
          chrome.runtime.sendMessage({ type: "job", id }, (j) => {
            if (chrome.runtime.lastError || !j) { if (++miss > 4) { clearInterval(t); reset(); } return; }
            if (j.status === "queued") label("В очереди…");
            else if (j.status === "running") { label(j.stage === "processing" ? "Обработка…" : `${Math.round(j.progress)}%`); bar.style.width = j.progress + "%"; }
            else {
              clearInterval(t);
              if (j.status === "done") { label("Готово ✓"); bar.style.width = "100%"; }
              else { label("Ошибка"); if (j.status === "error") showErr(j.error || "Не удалось скачать"); }
              setTimeout(reset, 3000);
            }
          });
        } catch (e) { clearInterval(t); reset(); }
      }, 1000);
    }

    return {
      el, kind,
      setTheme(t) { theme = t; wrap.setAttribute("data-theme", t); if (ui && ui.wrap !== wrap) ui.wrap.setAttribute("data-theme", t); },
      destroy() {
        document.removeEventListener("click", onDoc);
        removeEventListener("scroll", closeMenu, true); removeEventListener("resize", closeMenu);
        el.remove(); popHost && popHost.remove();
      }
    };
  }

  // Отдельная кнопка скачивания у каждой строки трека Яндекс Музыки.
  const ymButtons = new Map();
  function syncYandexTracks() {
    if (SKIN !== "ym") return;
    document.querySelectorAll('a[href*="/album/"][href*="/track/"]').forEach((a) => {
      let u;
      try { u = new URL(a.href, location.origin); } catch (_) { return; }
      if (!/\/album\/\d+\/track\/\d+/.test(u.pathname)) return;
      u.search = ""; u.hash = "";
      const url = u.href;
      if (ymButtons.has(url) && ymButtons.get(url).isConnected) return;
      const row = a.closest('[data-testid*="track"], [class*="d-track"], [class*="track__"], tr');
      const target = row || a.parentElement;
      if (!target || target.querySelector('.nk-ym-download')) return;
      const button = document.createElement("button");
      button.type = "button"; button.className = "nk-ym-download";
      button.textContent = "↓ Скачать"; button.title = "Скачать этот трек через NorrKald";
      button.addEventListener("click", (e) => {
        e.preventDefault(); e.stopPropagation();
        if (button.disabled) return;
        button.disabled = true; button.textContent = "Запуск…";
        chrome.runtime.sendMessage({ type: "download", url, opts: { mode: "audio", afmt: "mp3" } }, (res) => {
          if (chrome.runtime.lastError || !res || !res.id) {
            button.disabled = false; button.textContent = "Ошибка";
            button.title = (res && res.error) || "Не удалось связаться с NorrKald";
            setTimeout(() => { button.textContent = "↓ Скачать"; }, 3500); return;
          }
          button.textContent = "В очереди…";
          const timer = setInterval(() => chrome.runtime.sendMessage({ type: "job", id: res.id }, (job) => {
            if (chrome.runtime.lastError || !job) return;
            if (job.status === "queued") button.textContent = "В очереди…";
            else if (job.status === "running") button.textContent = job.stage === "processing" ? "Обработка…" : `${Math.round(job.progress || 0)}%`;
            else {
              clearInterval(timer); button.disabled = false;
              button.textContent = job.status === "done" ? "Готово ✓" : "Ошибка";
              if (job.status !== "done") button.title = job.error || "Не удалось скачать трек";
              setTimeout(() => { button.textContent = "↓ Скачать"; }, 4000);
            }
          }), 1000);
        });
      });
      target.appendChild(button); ymButtons.set(url, button);
    });
  }

  let enabled = true, current = null;
  chrome.storage.sync.get("pageButtons", (r) => { enabled = r.pageButtons !== false; });
  chrome.storage.onChanged.addListener((c) => { if (c.pageButtons) enabled = c.pageButtons.newValue !== false; });

  const ytBar = () => document.querySelector(
    "ytd-watch-metadata #top-level-buttons-computed, #actions #top-level-buttons-computed, ytd-watch-metadata yt-flexible-actions-view-model");

  function placeShort(el) {
    let best = null, area = 0;
    document.querySelectorAll("video").forEach((v) => {
      const r = v.getBoundingClientRect();
      const vis = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) * r.width;
      if (vis > area) { area = vis; best = r; }
    });
    if (!best) return;
    let left = best.right + 10, top = best.top + best.height * 0.46;
    if (left + 60 > innerWidth) left = best.right - 62;
    top = Math.max(70, Math.min(top, innerHeight - 140));
    el.style.left = left + "px"; el.style.top = top + "px";
  }

  function sync() {
    try {
      syncYandexTracks();
      if (current && !current.el.isConnected) { current.destroy(); current = null; }
      const want = !enabled || !isVideoPage() ? null : isShorts() ? "short" : (SKIN === "yt" && ytBar()) ? "inline" : "float";
      if (current && current.kind !== want) { current.destroy(); current = null; }
      if (!current && want) {
        current = createWidget(want);
        if (want === "inline") ytBar().appendChild(current.el); else document.body.appendChild(current.el);
      }
      if (current) {
        current.setTheme(isDark() ? "dark" : "light");
        if (current.kind === "short") placeShort(current.el);
      }
    } catch (e) { /* контекст расширения мог обновиться */ }
  }

  // Show the one-time Yandex OAuth code inside the browser page, never in the server console only.
  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== "yandex-auth-code") return;
    let panel = document.getElementById("norrkald-yandex-auth-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "norrkald-yandex-auth-panel";
      panel.style.cssText = "position:fixed;z-index:2147483647;right:20px;bottom:20px;width:320px;padding:16px;border-radius:12px;background:#202124;color:#fff;font:14px Arial,sans-serif;box-shadow:0 6px 28px #0008";
      document.documentElement.appendChild(panel);
    }
    panel.innerHTML = "<div style='font-size:16px;font-weight:700;margin-bottom:8px'>Авторизация Яндекс Музыки</div><div style='margin-bottom:8px'>Введите этот код на открывшейся странице Яндекса:</div><div id='nk-yandex-code' style='font-size:25px;font-weight:700;letter-spacing:3px;padding:10px;background:#34363a;border-radius:8px;text-align:center'></div><div style='display:flex;gap:8px;margin-top:12px'><button id='nk-yandex-copy' style='flex:1;padding:9px;border:0;border-radius:7px;cursor:pointer'>Копировать код</button><button id='nk-yandex-close' style='padding:9px;border:0;border-radius:7px;cursor:pointer'>Закрыть</button></div>";
    panel.querySelector("#nk-yandex-code").textContent = message.code || "Код не получен";
    panel.querySelector("#nk-yandex-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(message.code || ""); panel.querySelector("#nk-yandex-copy").textContent = "Скопировано ✓"; }
      catch (_) { panel.querySelector("#nk-yandex-copy").textContent = "Не удалось скопировать"; }
    });
    panel.querySelector("#nk-yandex-close").addEventListener("click", () => panel.remove());
  });

  setInterval(sync, 1000);
  setInterval(() => { if (current && current.kind === "short") { try { placeShort(current.el); } catch (e) {} } }, 250);
  document.addEventListener("yt-navigate-finish", () => { if (current) { current.destroy(); current = null; } sync(); });
})();
