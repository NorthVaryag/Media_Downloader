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
  .float .toast{bottom:50px;right:0}.short .toast{top:56px;left:0}`;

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
      if (kind === "short" && ui.wrap.classList.contains("open")) {
        ui.menu.style.transform = "translateY(-50%)";
        const m = ui.menu.getBoundingClientRect();
        const dy = m.top < 8 ? 8 - m.top : m.bottom > innerHeight - 8 ? innerHeight - 8 - m.bottom : 0;
        if (dy) ui.menu.style.transform = `translateY(calc(-50% + ${dy}px))`;
      }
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

  // ---------- Яндекс Музыка: аккуратная кнопка скачивания у каждого трека ----------
  // Кнопки живут в DOM страницы (не в shadow), поэтому стили вставляем в <head>.
  const YM_CSS = `
  .nk-ym-download{--nk-c:rgba(255,255,255,.62);--nk-h:#fff;--nk-bg:rgba(255,255,255,.14);--nk-acc:#ffdb4d;--nk-err:#ff5a5f;
    position:relative;flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;margin:0 6px;padding:0;
    border:0;border-radius:50%;background:transparent;color:var(--nk-c);cursor:pointer;vertical-align:middle;outline:0;
    transition:background .15s,color .15s,transform .15s;-webkit-tap-highlight-color:transparent}
  html[data-nk-theme=light] .nk-ym-download{--nk-c:rgba(0,0,0,.55);--nk-h:#000;--nk-bg:rgba(0,0,0,.09);--nk-acc:#e0a800}
  .nk-ym-download.nk-abs{position:absolute;right:132px;top:50%;margin:-16px 0 0}
  .nk-ym-download:hover{background:var(--nk-bg);color:var(--nk-h)}
  .nk-ym-download:active{transform:scale(.9)}
  .nk-ym-download:focus-visible{box-shadow:0 0 0 2px var(--nk-acc)}
  .nk-ym-download svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
  .nk-ym-download::before{content:"";position:absolute;inset:0;border-radius:50%;opacity:0;transition:opacity .15s;pointer-events:none;
    background:conic-gradient(var(--nk-acc) calc(var(--p,0)*1%),var(--nk-bg) 0);
    -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 2.5px),#000 calc(100% - 2.5px));
            mask:radial-gradient(farthest-side,transparent calc(100% - 2.5px),#000 calc(100% - 2.5px))}
  .nk-ym-download[data-state=wait]::before,.nk-ym-download[data-state=busy]::before{opacity:1}
  .nk-ym-download[data-state=wait]::before{--p:28;animation:nk-spin .9s linear infinite}
  .nk-ym-download[data-state=wait],.nk-ym-download[data-state=busy]{color:var(--nk-h);cursor:default}
  .nk-ym-download[data-state=done]{color:var(--nk-acc)}
  .nk-ym-download[data-state=err]{color:var(--nk-err)}
  @keyframes nk-spin{to{transform:rotate(360deg)}}`;
  const YM_ICONS = {
    idle: '<svg viewBox="0 0 24 24"><path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/></svg>',
    done: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    err:  '<svg viewBox="0 0 24 24"><path d="M12 6.5v7"/><path d="M12 17.5h.01"/></svg>'
  };
  const YM_LIKE = 'button[aria-label*="равится" i],button[title*="равится" i],button[aria-label*="like" i],[data-test-id*="like" i]';
  const ymBtnOf = new WeakMap();

  function ymStyle() {
    if (document.getElementById("nk-ym-style") || !document.head) return;
    const st = document.createElement("style");
    st.id = "nk-ym-style"; st.textContent = YM_CSS;
    document.head.appendChild(st);
  }
  function ymState(btn, state, p, tip) {
    if (btn.dataset.state !== state) {
      btn.dataset.state = state;
      btn.innerHTML = state === "done" ? YM_ICONS.done : state === "err" ? YM_ICONS.err : YM_ICONS.idle;
    }
    btn.style.setProperty("--p", p || 0);
    btn.title = tip; btn.setAttribute("aria-label", tip);
  }
  const ymTrackId = (href) => { const m = /\/album\/(\d+)\/track\/(\d+)/.exec(href || ""); return m ? m[1] + "/" + m[2] : null; };
  function ymFindLike(root) {
    for (const b of root.querySelectorAll(YM_LIKE)) {
      const t = ((b.getAttribute("aria-label") || "") + " " + (b.getAttribute("title") || "") + " " + (b.getAttribute("data-test-id") || "")).toLowerCase();
      if (/(^|[^а-яё])не нравится|dislike/.test(t)) continue;
      return b;
    }
    return null;
  }
  // Поднимаемся от ссылки на трек до строки, в которой есть только этот трек; ищем в ней кнопку «Нравится».
  function ymLocate(a, id) {
    let node = a, fallbackRow = null;
    for (let i = 0; i < 12 && node.parentElement; i++) {
      node = node.parentElement;
      if (node === document.body) break;
      let foreign = false;
      for (const o of node.querySelectorAll('a[href*="/track/"]')) {
        const oid = ymTrackId(o.getAttribute("href"));
        if (oid && oid !== id) { foreign = true; break; }
      }
      if (foreign) break;
      const like = ymFindLike(node);
      if (like) return { row: node, like };
      const r = node.getBoundingClientRect();
      if (r.height >= 36 && r.height <= 120 && r.width > 250) fallbackRow = node;
    }
    return { row: fallbackRow, like: null };
  }
  function ymMount(btn, a, loc) {
    if (loc.like) {
      let n = loc.like;
      while (n.parentElement && n.parentElement !== loc.row && n.parentElement.children.length === 1) n = n.parentElement;
      n.parentElement.insertBefore(btn, n);
    } else if (loc.row) {
      if (getComputedStyle(loc.row).position === "static") loc.row.style.position = "relative";
      btn.classList.add("nk-abs"); loc.row.appendChild(btn);
    } else a.insertAdjacentElement("afterend", btn);
  }
  function ymDownload(btn, url) {
    if (btn.dataset.state === "wait" || btn.dataset.state === "busy") return;
    ymState(btn, "wait", 0, "Запуск…");
    chrome.runtime.sendMessage({ type: "download", url, opts: { mode: "audio", afmt: "mp3" } }, (res) => {
      if (chrome.runtime.lastError || !res || !res.id) {
        ymState(btn, "err", 0, (res && res.error) || "Не удалось связаться с NorrKald");
        setTimeout(() => ymState(btn, "idle", 0, "Скачать MP3"), 3500); return;
      }
      ymState(btn, "wait", 0, "В очереди…");
      const timer = setInterval(() => chrome.runtime.sendMessage({ type: "job", id: res.id }, (job) => {
        if (chrome.runtime.lastError || !job) return;
        if (job.status === "queued") ymState(btn, "wait", 0, "В очереди…");
        else if (job.status === "running") {
          if (job.stage === "processing") ymState(btn, "wait", 0, "Обработка…");
          else ymState(btn, "busy", Math.round(job.progress || 0), `Скачивание ${Math.round(job.progress || 0)}%`);
        } else {
          clearInterval(timer);
          if (job.status === "done") ymState(btn, "done", 0, "Готово");
          else ymState(btn, "err", 0, job.error || "Не удалось скачать трек");
          setTimeout(() => ymState(btn, "idle", 0, "Скачать MP3"), 4000);
        }
      }), 1000);
    });
  }
  function syncYandexTracks() {
    if (SKIN !== "ym") return;
    ymStyle();
    document.documentElement.dataset.nkTheme = isDark() ? "dark" : "light";
    document.querySelectorAll('a[href*="/album/"][href*="/track/"]').forEach((a) => {
      const known = ymBtnOf.get(a);
      if (known && known.isConnected) return;
      let u;
      try { u = new URL(a.href, location.origin); } catch (_) { return; }
      const id = ymTrackId(u.pathname);
      if (!id) return;
      u.search = ""; u.hash = "";
      const url = u.href;
      const loc = ymLocate(a, id);
      const host = loc.row || a.parentElement;
      const existing = host && host.querySelector(".nk-ym-download");
      if (existing) { ymBtnOf.set(a, existing); return; }
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "nk-ym-download";
      ymState(btn, "idle", 0, "Скачать MP3");
      btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); ymDownload(btn, url); });
      ymMount(btn, a, loc);
      ymBtnOf.set(a, btn);
    });
  }

  let enabled = true, current = null;
  chrome.storage.sync.get("pageButtons", (r) => { enabled = r.pageButtons !== false; });
  chrome.storage.onChanged.addListener((c) => { if (c.pageButtons) enabled = c.pageButtons.newValue !== false; });

  const ytBar = () => document.querySelector(
    "ytd-watch-metadata #top-level-buttons-computed, #actions #top-level-buttons-computed, ytd-watch-metadata yt-flexible-actions-view-model");

  // Shorts: ставим кнопку над нативной колонкой действий (лайк, дизлайк, комментарии…),
  // координаты берём у самих кнопок YouTube — так она не наезжает ни на каком размере окна.
  function activeReel() {
    let best = null, area = 0;
    document.querySelectorAll("ytd-reel-video-renderer").forEach((r) => {
      const b = r.getBoundingClientRect();
      const vis = Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0)) *
                  Math.max(0, Math.min(b.right, innerWidth) - Math.max(b.left, 0));
      if (vis > area) { area = vis; best = r; }
    });
    return best;
  }
  function shortsActionRects(reel) {
    for (const sel of ["#actions", "reel-action-bar-view-model", "#button-bar"]) {
      const c = reel.querySelector(sel);
      if (!c) continue;
      const rs = [];
      c.querySelectorAll("button, [role=button]").forEach((b) => {
        const r = b.getBoundingClientRect();
        if (r.width >= 30 && r.width <= 90 && r.height >= 30 && r.height <= 90 &&
            r.bottom > 0 && r.top < innerHeight) rs.push(r);
      });
      if (rs.length >= 2) return rs;
    }
    return null;
  }
  let lastPos = "";
  function placeShort(el) {
    const reel = activeReel();
    const rs = reel && shortsActionRects(reel);
    const H = 70, GAP = 12;                      // высота кнопки с подписью и отступ
    let left, top;
    if (rs) {
      const first = rs.reduce((a, b) => (b.top < a.top ? b : a));
      const last = rs.reduce((a, b) => (b.bottom > a.bottom ? b : a));
      left = first.left + first.width / 2 - 24;
      top = first.top - H - GAP;
      if (top < 64) top = Math.min(last.bottom + 24 + GAP, innerHeight - H - 8);   // сверху нет места — под колонку
    } else {
      let best = null, area = 0;
      document.querySelectorAll("video").forEach((v) => {
        const r = v.getBoundingClientRect();
        const vis = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) * r.width;
        if (vis > area) { area = vis; best = r; }
      });
      if (!best) return;
      left = best.right + 10; top = best.top + best.height * 0.22;
      if (left + 60 > innerWidth) left = best.right - 62;
    }
    left = Math.max(4, Math.min(left, innerWidth - 56));
    top = Math.max(64, Math.min(top, innerHeight - H - 8));
    const pos = Math.round(left) + "," + Math.round(top);
    if (pos === lastPos) return;
    lastPos = pos;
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
  document.addEventListener("yt-navigate-finish", () => { if (current) { current.destroy(); current = null; } lastPos = ""; sync(); });
})();
