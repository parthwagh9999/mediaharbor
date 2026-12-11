const $ = (id) => document.getElementById(id);

let assets = [];
const selectedKeys = new Set();
let renderLimit = 120;
let toastTimer = null;

function toast(msg, ms = 1800) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

const VALID_EXTS = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif", "svg", "ico", "bmp", "tiff"]);

function inferExtFromAsset(asset) {
  if (asset.type === "svg") return "svg";
  const url = asset.url || "";
  if (url.startsWith("data:")) {
    const mimeMatch = url.match(/^data:image\/([a-z0-9+.-]+)/i);
    if (mimeMatch) {
      const sub = mimeMatch[1].toLowerCase().split("+")[0];
      if (sub === "jpeg") return "jpg";
      if (VALID_EXTS.has(sub)) return sub;
    }
    return "png";
  }
  try {
    const u = new URL(url);
    const base = u.pathname.split("/").pop() || "";
    const extMatch = base.match(/\.([a-z0-9]{2,5})$/i);
    if (extMatch) {
      const ext = extMatch[1].toLowerCase();
      if (VALID_EXTS.has(ext)) return ext;
    }
    const fmtParam = u.searchParams.get("format") || u.searchParams.get("fm") || u.searchParams.get("ext");
    if (fmtParam && VALID_EXTS.has(fmtParam.toLowerCase())) {
      return fmtParam.toLowerCase();
    }
  } catch {}
  return "png";
}

function buildFilename(asset, index) {
  const ext = inferExtFromAsset(asset);
  let stem = `asset_${index + 1}`;
  if (asset.type === "svg") {
    stem = `vector_${index + 1}`;
  } else if (asset.url && !asset.url.startsWith("data:") && !asset.url.startsWith("blob:")) {
    try {
      const u = new URL(asset.url);
      const rawBase = decodeURIComponent(u.pathname.split("/").pop() || "");
      const clean = rawBase.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 42);
      if (clean && clean.length >= 2) stem = clean;
    } catch {}
  }
  return `MediaHarbor/${stem}.${ext}`;
}

function getVisibleAssets() {
  const minW = Number($("minW").value) || 0;
  const fmt = $("fmtFilter").value || "all";
  return assets.filter((a) => {
    if (fmt !== "all" && a.type !== fmt) return false;
    if (a.type === "svg") return true;
    return a.w >= minW || (minW === 0);
  });
}

function updateActionLabels(visible) {
  const selVisible = visible.filter((a) => selectedKeys.has(a.key));
  const dlBtn = $("dlAllBtn");
  if (selVisible.length > 0) {
    dlBtn.textContent = `Download Selected (${selVisible.length})`;
  } else {
    dlBtn.textContent = `Download All Visible (${visible.length})`;
  }
  $("cntSub").textContent = assets.length
    ? `${visible.length} visible · ${assets.length} total`
    : "Click Scan Page";
}

function render() {
  const visible = getVisibleAssets();
  updateActionLabels(visible);
  const g = $("grid");
  g.textContent = "";

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "card empty";
    empty.style.gridColumn = "1 / -1";
    empty.textContent = assets.length
      ? "No assets match the current filters. Try lowering minimum width or clicking Reset."
      : "Click Scan Page on any website to collect images, CSS backgrounds & SVGs.";
    g.appendChild(empty);
    return;
  }

  const slice = visible.slice(0, renderLimit);
  slice.forEach((a, idx) => {
    const tile = document.createElement("div");
    const isSelected = selectedKeys.has(a.key);
    tile.className = "tile" + (isSelected ? " selected" : "");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "tile-check";
    cb.checked = isSelected;
    cb.title = "Select asset for batch download";
    cb.addEventListener("change", () => {
      if (cb.checked) selectedKeys.add(a.key);
      else selectedKeys.delete(a.key);
      tile.classList.toggle("selected", cb.checked);
      updateActionLabels(visible);
    });

    const badge = document.createElement("span");
    badge.className = "tile-badge";
    badge.textContent = a.type === "svg" ? "SVG" : a.type === "bg" ? "CSS BG" : inferExtFromAsset(a).toUpperCase();

    const th = document.createElement("div");
    th.className = "thumb";
    const im = document.createElement("img");
    im.src = a.url;
    im.alt = a.source || a.type;
    im.loading = "lazy";
    im.addEventListener("error", () => {
      im.remove();
      const fb = document.createElement("div");
      fb.className = "thumb-fallback";
      fb.textContent = `${badge.textContent} preview blocked (${a.w || "?"}×${a.h || "?"})`;
      th.appendChild(fb);
    });
    th.appendChild(im);

    const meta = document.createElement("div");
    meta.className = "meta";
    const dim = document.createElement("span");
    dim.className = "tabular";
    dim.textContent = a.w || a.h ? `${a.w}×${a.h}` : (a.type === "svg" ? "SVG" : "Unknown");

    const actions = document.createElement("div");
    actions.className = "meta-actions";

    if (a.type === "svg") {
      const copyBtn = document.createElement("button");
      copyBtn.className = "btn btn-ghost btn-sm";
      copyBtn.style.padding = "2px 6px";
      copyBtn.textContent = "Copy";
      copyBtn.title = "Copy raw SVG markup";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(a.rawSvg);
          toast("SVG markup copied!");
        } catch {
          toast("Clipboard write blocked");
        }
      });
      actions.appendChild(copyBtn);
    }

    const saveBtn = document.createElement("button");
    saveBtn.className = "btn btn-ghost btn-sm";
    saveBtn.style.padding = "2px 6px";
    saveBtn.textContent = "Save";
    saveBtn.title = `Save as ${buildFilename(a, idx)}`;
    saveBtn.addEventListener("click", () => {
      chrome.downloads.download({
        url: a.url,
        filename: buildFilename(a, idx),
        conflictAction: "uniquify"
      });
      toast(`Saving ${inferExtFromAsset(a).toUpperCase()}...`);
    });
    actions.appendChild(saveBtn);

    meta.append(dim, actions);
    tile.append(cb, badge, th, meta);
    g.appendChild(tile);
  });

  if (visible.length > renderLimit) {
    const moreBtn = document.createElement("button");
    moreBtn.className = "btn";
    moreBtn.style.gridColumn = "1 / -1";
    moreBtn.textContent = `Show More (${visible.length - renderLimit} remaining)`;
    moreBtn.addEventListener("click", () => {
      renderLimit += 120;
      render();
    });
    g.appendChild(moreBtn);
  }
}

$("scanBtn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !/^https?:|^file:/i.test(tab.url)) {
    toast("Open a webpage to scan media");
    return;
  }
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const seen = new Set();
        const out = [];

        const toAbs = (raw) => {
          if (!raw) return null;
          const trimmed = raw.trim();
          if (!trimmed || trimmed.startsWith("javascript:") || trimmed.startsWith("data:image/gif;base64,R0lGOD")) return null;
          try {
            return new URL(trimmed, location.href).href;
          } catch {
            return null;
          }
        };

        // Parse srcset cleanly even when CDN URLs contain commas (e.g. /cdn-cgi/image/w=800,f=auto/pic.jpg 800w)
        const parseSrcsetBest = (srcset) => {
          if (!srcset) return null;
          const entries = [];
          const parts = srcset.trim().split(/,\s+(?=[^\s]+(?:\s+\d+(?:\.\d+)?[wx])?(?:\s*,|\s*$))|(?<=[wx])\s*,\s*/);
          for (const part of parts) {
            const m = part.trim().match(/^(\S+?)(?:\s+(\d+(?:\.\d+)?)(w|x))?$/);
            if (!m) continue;
            const rawUrl = m[1].replace(/,$/, "");
            const val = m[2] ? parseFloat(m[2]) : 1;
            const unit = m[3] || "x";
            const score = unit === "w" ? val : val * 1000;
            const abs = toAbs(rawUrl);
            if (abs) entries.push({ url: abs, score });
          }
          if (!entries.length) return null;
          entries.sort((a, b) => b.score - a.score);
          return entries[0].url;
        };

        const addAsset = (type, url, w, h, extra = {}) => {
          if (!url) return;
          const key = `${type}::${url}`;
          if (seen.has(key)) return;
          seen.add(key);
          out.push({ key, type, url, w: Math.round(w || 0), h: Math.round(h || 0), ...extra });
        };

        // 1. <img> and lazy-load attributes + srcset
        document.querySelectorAll("img").forEach((im) => {
          const rect = im.getBoundingClientRect();
          const w = im.naturalWidth || im.width || rect.width || 0;
          const h = im.naturalHeight || im.height || rect.height || 0;
          if (im.naturalWidth > 0 && im.naturalWidth <= 2 && !im.srcset) return;

          const bestSrcset = parseSrcsetBest(im.getAttribute("srcset") || im.getAttribute("data-srcset"));
          if (bestSrcset) {
            addAsset("img", bestSrcset, w || 400, h || 300, { source: "srcset" });
          }
          const lazy = im.getAttribute("data-src") || im.getAttribute("data-lazy-src") || im.getAttribute("data-original");
          if (lazy) {
            addAsset("img", toAbs(lazy), w || 300, h || 200, { source: "data-src" });
          }
          const primary = im.currentSrc || im.getAttribute("src");
          if (primary) {
            addAsset("img", toAbs(primary), w, h, { source: "img" });
          }
        });

        // 2. <picture><source>
        document.querySelectorAll("picture source").forEach((srcEl) => {
          const best = parseSrcsetBest(srcEl.getAttribute("srcset") || srcEl.getAttribute("data-srcset"));
          if (best) {
            const pic = srcEl.closest("picture");
            const img = pic ? pic.querySelector("img") : null;
            const w = img ? (img.naturalWidth || img.width || 400) : 400;
            const h = img ? (img.naturalHeight || img.height || 300) : 300;
            addAsset("img", best, w, h, { source: "picture" });
          }
        });

        // 3. <video poster>
        document.querySelectorAll("video[poster]").forEach((v) => {
          const r = v.getBoundingClientRect();
          addAsset("img", toAbs(v.getAttribute("poster")), r.width || 480, r.height || 270, { source: "poster" });
        });

        // 4. Favicons / apple-touch-icons
        document.querySelectorAll('link[rel*="icon"]').forEach((lnk) => {
          const href = toAbs(lnk.getAttribute("href"));
          if (!href) return;
          const sizesAttr = lnk.getAttribute("sizes") || "";
          const sizeMatch = sizesAttr.match(/(\d+)x(\d+)/i);
          const w = sizeMatch ? Number(sizeMatch[1]) : 32;
          const h = sizeMatch ? Number(sizeMatch[2]) : 32;
          addAsset("img", href, w, h, { source: "icon" });
        });

        // 5. CSS background-image across full DOM + ::before / ::after
        const extractUrls = (bgStr, w, h) => {
          if (!bgStr || bgStr === "none" || !bgStr.includes("url(")) return;
          const urlRe = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
          let m;
          while ((m = urlRe.exec(bgStr)) !== null) {
            const abs = toAbs(m[1]);
            if (abs) addAsset("bg", abs, w, h, { source: "css-bg" });
          }
        };

        const allEls = document.querySelectorAll("*");
        for (let i = 0; i < allEls.length; i++) {
          const el = allEls[i];
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          extractUrls(cs.backgroundImage, r.width, r.height);
          const beforeBg = getComputedStyle(el, "::before").backgroundImage;
          if (beforeBg && beforeBg !== "none") extractUrls(beforeBg, r.width, r.height);
          const afterBg = getComputedStyle(el, "::after").backgroundImage;
          if (afterBg && afterBg !== "none") extractUrls(afterBg, r.width, r.height);
        }

        // 6. Inline SVGs (clone before serializing so live DOM is NEVER mutated!)
        const svgs = document.querySelectorAll("svg");
        let svgCount = 0;
        for (let i = 0; i < svgs.length && svgCount < 150; i++) {
          const s = svgs[i];
          const r = s.getBoundingClientRect();
          if (r.width < 12 || r.height < 12) continue;
          const clone = s.cloneNode(true);
          if (!clone.getAttribute("xmlns")) {
            clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
          }
          // Resolve <use href="#id"> symbols into cloned SVG <defs> if missing
          const uses = clone.querySelectorAll("use");
          if (uses.length) {
            const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
            let addedDef = false;
            uses.forEach((u) => {
              const ref = u.getAttribute("href") || u.getAttribute("xlink:href");
              if (ref && ref.startsWith("#")) {
                const target = document.getElementById(ref.slice(1));
                if (target && !clone.querySelector(ref)) {
                  defs.appendChild(target.cloneNode(true));
                  addedDef = true;
                }
              }
            });
            if (addedDef) clone.insertBefore(defs, clone.firstChild);
          }
          const raw = new XMLSerializer().serializeToString(clone);
          const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(raw);
          const key = `svg::${raw.slice(0, 120)}::${raw.length}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ key, type: "svg", url, rawSvg: raw, w: Math.round(r.width), h: Math.round(r.height), source: "svg" });
            svgCount++;
          }
        }

        return out;
      }
    });
    assets = result || [];
    selectedKeys.clear();
    renderLimit = 120;
    render();
    toast(`Found ${assets.length} asset(s)`);
  } catch {
    toast("Cannot scan this page");
  }
});

$("dlAllBtn").addEventListener("click", () => {
  const visible = getVisibleAssets();
  const selVisible = visible.filter((a) => selectedKeys.has(a.key));
  const queue = selVisible.length > 0 ? selVisible : visible;
  if (!queue.length) {
    toast("Nothing to download");
    return;
  }
  queue.forEach((a, i) => {
    setTimeout(() => {
      chrome.downloads.download({
        url: a.url,
        filename: buildFilename(a, i),
        conflictAction: "uniquify"
      });
    }, i * 120);
  });
  toast(`Queued ${queue.length} download(s)`);
});

$("selectAllBtn").addEventListener("click", () => {
  const visible = getVisibleAssets();
  visible.forEach((a) => selectedKeys.add(a.key));
  render();
});

$("deselectAllBtn").addEventListener("click", () => {
  selectedKeys.clear();
  render();
});

$("resetFiltersBtn").addEventListener("click", () => {
  $("fmtFilter").value = "all";
  $("minW").value = "120";
  renderLimit = 120;
  render();
  toast("Filters reset");
});

$("clearScanBtn").addEventListener("click", () => {
  assets = [];
  selectedKeys.clear();
  renderLimit = 120;
  render();
  toast("Scan cleared");
});

$("fmtFilter").addEventListener("change", () => {
  renderLimit = 120;
  render();
});
$("minW").addEventListener("change", () => {
  renderLimit = 120;
  render();
});

render();
