/* 37degree — admin panel.
   The site itself, framed, drawn with your unpublished changes; beside it, the work: add a project, edit it, set its
   pictures and clips, and drag the order. The long case studies (content/cases/) are edited the same way, section by
   section. Publish makes one commit to GitHub (see config.js): the edited cards in content/calendar/, case studies, new
   images and clips, and js/cms.js rebuilt by the same code the site's build uses (js/content-lib.js). */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, '');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const hex = (n = 4) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => (b % 16).toString(16)).join('');
  const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const L = window.ContentLib;

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('37admin.config') || '{}'); } catch (_) {}
  const CFG = { api: 'https://api.github.com', ...window.ADMIN_CONFIG, ...saved };
  const REPO = `/repos/${CFG.owner}/${CFG.repo}`;
  const SERVICES = ['Branding', 'Website', 'Product design', 'Video', 'Motion', 'Event', 'Copy', 'Naming', 'Pitch deck', 'Campaign', 'Web app', 'Print', 'Strategy'];
  const IMG_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'], CLIP_EXT = ['mp4', 'webm', 'mov'];
  const MAX_IMG = 20 * 1024 * 1024, MAX_CLIP = 60 * 1024 * 1024;

  const icon = {
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M14.5 17.900a9 9 0 0 1-2.5.6C6 18.5 2.5 12 2.5 12a17 17 0 0 1 4-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    grip: '<svg viewBox="0 0 16 16" aria-hidden="true"><g fill="currentColor"><circle cx="6" cy="4" r="1.1"/><circle cx="10" cy="4" r="1.1"/><circle cx="6" cy="8" r="1.1"/><circle cx="10" cy="8" r="1.1"/><circle cx="6" cy="12" r="1.1"/><circle cx="10" cy="12" r="1.1"/></g></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 9.5 8 5.5l4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.5 8 10.5l4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3.5 5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    swap: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6h9l-2.5-2.5M13 10H4l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    arrow: '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z"/></svg>',
  };

  /* ── State ────────────────────────────────────────── */
  const S = {
    token: localStorage.getItem('37admin.token') || '',
    user: null,
    head: null,            // the commit the cards were read at
    tree: new Map(),       // path → blob sha, at that commit
    base: new Map(),       // file → { text, json } as published
    cards: new Map(),      // file → json, with your changes (the cards, and the case studies' own files)
    fresh: new Set(),      // files made here and not yet published (their names are settled on publish)
    uploads: new Map(),    // path → { blob, url, w, h, done }
    tab: 'selected',
    sel: null,             // the file being edited
    page: false,           // the preview shows the selected project's own page
    openBlk: null,         // the case-study section open in the editor
    device: 'desktop',
    busy: false,
  };
  const panel = $('.ad-panel'), statusEl = $('.ad-status'), gate = $('.ad-gate');

  /* ── Small UI: toasts and dialogs ─────────────────── */
  function toast(text, kind = '') {
    const t = Object.assign(document.createElement('div'), { className: `ad-toast ${kind && `ad-toast--${kind}`}`, textContent: text });
    $('.ad-toasts').append(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 300); }, kind === 'bad' ? 7000 : 3600);
  }
  // a small dialog in the site's own paper: resolves to the button pressed (or the text typed), null when dismissed
  function dialog({ title, body = '', input, ok = 'OK', cancel = 'Cancel', danger }) {
    return new Promise((res) => {
      const d = document.createElement('div');
      d.className = 'ad-scrim';
      d.innerHTML = `<form class="ad-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>${body ? `<div class="ad-dialog__b">${body}</div>` : ''}
        ${input ? `<input class="ad-input" name="v" value="${esc(input.value || '')}" placeholder="${esc(input.placeholder || '')}" ${input.type ? `type="${input.type}"` : ''} autocomplete="off">` : ''}
        <div class="ad-dialog__f">${cancel ? `<button type="button" class="ad-btn ad-btn--ghost" data-x>${esc(cancel)}</button>` : ''}<button class="ad-btn ${danger ? 'ad-btn--danger' : 'ad-btn--primary'}">${esc(ok)}</button></div>
      </form>`;
      const done = (v) => { d.remove(); res(v); };
      d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) done(null); });
      d.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(null); });
      $('form', d).addEventListener('submit', (e) => { e.preventDefault(); done(input ? $('input', d).value.trim() : true); });
      document.body.append(d);
      ($('input', d) || $('.ad-btn--primary, .ad-btn--danger', d)).focus();
    });
  }

  /* ── GitHub ───────────────────────────────────────── */
  async function gh(path, opt = {}) {
    const r = await fetch(CFG.api + path, {
      method: opt.method || 'GET',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${S.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    if (!r.ok) {
      let msg = '';
      try { msg = (await r.json()).message || ''; } catch (_) {}
      throw Object.assign(new Error(msg || `GitHub answered ${r.status}`), { status: r.status });
    }
    return r.status === 204 ? null : r.json();
  }
  const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const blobB64 = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  // file texts are kept by their sha, so opening the panel again only fetches what changed
  let blobCache = {};
  try { blobCache = JSON.parse(localStorage.getItem('37admin.blobs') || '{}'); } catch (_) {}
  async function blobText(sha) {
    if (blobCache[sha] != null) return blobCache[sha];
    const b = await gh(`${REPO}/git/blobs/${sha}`);
    return (blobCache[sha] = fromB64(b.content));
  }
  async function inBatches(list, n, fn) {
    const out = [];
    for (let i = 0; i < list.length; i += n) out.push(...await Promise.all(list.slice(i, i + n).map(fn)));
    return out;
  }
  const isCard = (p) => p.startsWith(`${L.DIR}/`) && p.endsWith('.json') && !p.slice(L.DIR.length + 1).includes('/');
  const isCaseFile = (p) => p.startsWith(`${L.CASES_DIR}/`) && p.endsWith('.json') && !p.slice(L.CASES_DIR.length + 1).includes('/');
  const isContent = (p) => isCard(p) || isCaseFile(p);
  async function readTree() {
    const ref = await gh(`${REPO}/git/ref/heads/${CFG.branch}`);
    const commit = await gh(`${REPO}/git/commits/${ref.object.sha}`);
    const t = await gh(`${REPO}/git/trees/${commit.tree.sha}?recursive=1`);
    return { head: ref.object.sha, tree: new Map(t.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha])) };
  }
  // Without a sign-in the panel reads the files of the copy of the site it is served from (it needs a server that lists
  // folders, as `python3 -m http.server` does). Everything works but Publish, which asks for the sign-in.
  async function loadLocal() {
    const list = async (dir) => {
      const r = await fetch(`../${dir}/`, { cache: 'no-store' });
      if (!r.ok) throw new Error('no folder list');
      const names = [...new DOMParser().parseFromString(await r.text(), 'text/html').querySelectorAll('a[href$=".json"]')].map((a) => decodeURIComponent(a.getAttribute('href').split('/').pop()));
      return names.map((n) => `${dir}/${n}`);
    };
    const files = [...await list(L.DIR), ...await list(L.CASES_DIR)].filter(isContent);
    if (!files.length) throw new Error('no cards');
    const texts = await inBatches(files, 12, async (f) => (await fetch(`../${f}`, { cache: 'no-store' })).text());
    S.head = null; S.tree = new Map(files.map((f) => [f, ''])); S.base = new Map(); S.cards = new Map();
    files.forEach((f, i) => { const json = JSON.parse(texts[i]); S.base.set(f, { text: texts[i], json }); S.cards.set(f, clone(json)); });
  }
  async function loadRemote() {
    const { head, tree } = await readTree();
    const files = [...tree.keys()].filter(isContent);
    const texts = await inBatches(files, 12, (f) => blobText(tree.get(f)));
    S.head = head; S.tree = tree; S.base = new Map(); S.cards = new Map();
    files.forEach((f, i) => { const json = JSON.parse(texts[i]); S.base.set(f, { text: texts[i], json }); S.cards.set(f, clone(json)); });
    const keep = new Set(tree.values());
    blobCache = Object.fromEntries(Object.entries(blobCache).filter(([sha]) => keep.has(sha)));
    try { localStorage.setItem('37admin.blobs', JSON.stringify(blobCache)); } catch (_) {}
  }

  /* ── Unpublished changes survive a refresh ────────── */
  const textOf = (json) => JSON.stringify(json, null, 2);
  const isDirty = (f) => !S.base.has(f) || !S.cards.has(f) || textOf(S.cards.get(f)) !== textOf(S.base.get(f).json);
  const dirtyFiles = () => [...new Set([...S.cards.keys(), ...S.base.keys()])].filter(isDirty);
  function saveDraft() {
    const d = { cards: {}, gone: [], fresh: [...S.fresh] };
    for (const f of dirtyFiles()) S.cards.has(f) ? (d.cards[f] = S.cards.get(f)) : d.gone.push(f);
    try { localStorage.setItem('37admin.draft', JSON.stringify(d)); } catch (_) {}
  }
  function loadDraft() {
    let d;
    try { d = JSON.parse(localStorage.getItem('37admin.draft') || 'null'); } catch (_) {}
    if (!d) return;
    Object.entries(d.cards || {}).forEach(([f, json]) => S.cards.set(f, json));
    (d.gone || []).forEach((f) => S.cards.delete(f));
    S.fresh = new Set((d.fresh || []).filter((f) => S.cards.has(f) && !S.base.has(f)));
  }
  // pictures and clips picked here wait in the browser's own store until they're published
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('37admin', 1); r.onupgradeneeded = () => r.result.createObjectStore('uploads'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function idbDo(mode, fn) {
    try { const db = await idb(); return await new Promise((res, rej) => { const tx = db.transaction('uploads', mode), rq = fn(tx.objectStore('uploads')); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => rej(tx.error); }); } catch (_) { return undefined; }
  }
  async function loadUploads() {
    const keys = (await idbDo('readonly', (s) => s.getAllKeys())) || [];
    const vals = (await idbDo('readonly', (s) => s.getAll())) || [];
    keys.forEach((k, i) => {
      const u = vals[i];
      // once published they're only kept for a day, while GitHub Pages catches up
      if (u.done && Date.now() - u.done > 864e5) return idbDo('readwrite', (s) => s.delete(k));
      S.uploads.set(k, { ...u, url: URL.createObjectURL(u.blob) });
    });
  }
  const putUpload = (path, u) => { S.uploads.set(path, u); idbDo('readwrite', (s) => s.put({ blob: u.blob, w: u.w, h: u.h, done: u.done }, path)); };

  /* ── The work, in the site's own order ─────────────── */
  const urlFor = (path) => (S.uploads.has(path) ? S.uploads.get(path).url : `../${path}`);
  const isWorkRow = (r) => r.card === 'Project' || (r.card === 'Moment' && !r.case_study);
  const rowsNow = () => [...S.cards].filter(([file]) => isCard(file)).map(([file, json]) => ({ ...json, file }));
  const caseRowsNow = () => [...S.cards].filter(([file]) => isCaseFile(file)).map(([file, json]) => ({ ...json, file }));
  // a case study is two files: its card on the calendar, and its write-up
  const caseFileOf = (r) => { const f = r && r.card === 'Project' && r.case_study ? `${L.CASES_DIR}/${r.case_study}.json` : null; return f && S.cards.has(f) ? f : null; };
  const plainT = (t) => String(t || '').replace(/\*/g, '').trim();
  const isStill = (src) => /-still\.jpg$/.test(src);
  function workItems() {
    const rows = rowsNow(), byPath = new Map(rows.map((r) => [r.file, r]));
    const items = rows.filter(isWorkRow).map((r) => {
      const ev = L.toEvent({ ...r, date: r.date || today() }, byPath) || {};
      if (ev.type === 'case') {
        const cfile = caseFileOf(r), C = (cfile && S.cards.get(cfile)) || {};
        return { file: r.file, r, ev, isCase: true, cfile, client: C.client || 'Case study', title: plainT(C.title) || r.name, thumb: (C.stack || [])[0], shown: true };
      }
      const clip = ev.clips && ev.clips[0];
      const pics = (ev.photos || []).filter((src) => !src.includes('/img/mock/'));
      const stills = pics.filter(isStill), plain = pics.filter((src) => !isStill(src));
      return { file: r.file, r, ev, client: ev.client || '37degree', title: (r.name || '').replace(/\*/g, '').trim() || 'Untitled project', clip, thumb: clip ? stills[0] : plain[0], shown: !!(clip || pics.length) };
    });
    const rank = (w) => (w.r.highlight ? (w.clip || w.isCase ? 2 : 1) : 0);
    // the site's order: by hand when it has been set, else highlighted films and case studies, other highlights, then the rest, newest first
    const bySite = (a, b) => {
      const sa = a.ev.sort, sb = b.ev.sort;
      if (sa != null || sb != null) return sa == null ? 1 : sb == null ? -1 : sa - sb;
      return rank(b) - rank(a) || ((a.r.date || '') < (b.r.date || '') ? 1 : -1);
    };
    const live = (w) => w.shown && w.r.publish;
    return [...items.filter(live).sort(bySite), ...items.filter((w) => !live(w)).sort(bySite)];
  }
  const listFor = (tab) => workItems().filter((w) => tab === 'all' || (w.r.highlight && w.shown && w.r.publish));
  // dragging rearranges the pieces you can see, in the places they already hold among all the work
  function reorder(visible) {
    const all = workItems().map((w) => w.file), seen = new Set(visible);
    let k = 0;
    const next = all.map((f) => (seen.has(f) ? visible[k++] : f));
    next.forEach((f, i) => { S.cards.get(f).work_order = i; });
    changed();
  }

  /* ── The preview: the site itself, with your changes ── */
  const views = $$('.ad-view');
  let shown = 0, previewTimer = 0, previewN = 0;
  function previewData() {
    const sizes = { ...((window.CMS && window.CMS.sizes) || {}) };
    for (const [path, u] of S.uploads) if (u.w && /\.(jpe?g|png)$/i.test(path)) sizes[path] = [u.w, u.h];
    let json = JSON.stringify({ events: L.build(rowsNow(), S.sel), cases: L.buildCases(caseRowsNow(), rowsNow(), S.sel), sizes });
    // files that aren't on the site yet are shown straight from this browser
    for (const [path, u] of S.uploads) json = json.split(path).join(u.url);
    return json;
  }
  const hashFor = (file) => {
    const r = S.cards.get(file);
    if (!r) return '';
    if (!(r.case_study && r.card === 'Project')) return `#work/${L.idOf(file)}`;
    // a project inside the case study that is open in the editor: the preview shows that project's own page
    const c = S.cards.get(`${L.CASES_DIR}/${r.case_study}.json`), blk = c && S.openBlk && (c.blocks || []).find((b) => b.id === S.openBlk);
    return `#work/${r.case_study}${blk && blk.project ? `/${blk.id}` : ''}`;
  };
  function previewURL() {
    const q = new URLSearchParams({ preview: ++previewN });
    if (S.sel ? isQuoteRow(S.cards.get(S.sel)) : S.tab === 'quotes') { q.set('view', 'stories'); return `../index.html?${q}`; }
    if (S.tab === 'all' || (S.sel && !listFor('selected').some((w) => w.file === S.sel))) q.set('filter', 'all');
    return `../index.html?${q}${S.sel && S.page ? hashFor(S.sel) : ''}`;
  }
  const scrollers = ['.timeline', '.agenda', '.sheet'];
  function refreshPreview(now) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
      try { sessionStorage.setItem('37admin.preview', previewData()); } catch (_) { return toast('The preview ran out of room. Publish or discard some changes.', 'bad'); }
      const cur = views[shown], next = views[1 - shown], n = previewN + 1;
      // where the current one was scrolled to, so the new one lands in the same place
      const at = {};
      try { scrollers.forEach((s) => { const el = cur.contentDocument.querySelector(s); if (el) at[s] = [el.scrollLeft, el.scrollTop]; }); } catch (_) {}
      const focus = S.sel && !S.page ? L.idOf(S.sel) : null;
      next.onload = () => {
        if (n !== previewN) return; // a newer one is already on its way
        const doc = next.contentDocument;
        // no entrance animations in the preview: a change should just appear
        doc.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; }</style>');
        // a picture published a moment ago may not be on this copy of the site yet: it is fetched from GitHub meanwhile
        const fromRepo = (el) => {
          const src = el.getAttribute('src') || '';
          if (el.dataset.retried || !src.startsWith('assets/')) return;
          el.dataset.retried = 1;
          el.src = `https://raw.githubusercontent.com/${CFG.owner}/${CFG.repo}/${CFG.branch}/${src}`;
        };
        doc.addEventListener('error', (e) => { if (e.target.matches && e.target.matches('img, video')) fromRepo(e.target); }, true);
        [...doc.images].filter((i) => i.complete && !i.naturalWidth).forEach(fromRepo);
        // clicking a piece of work in the preview opens it here too
        doc.addEventListener('click', (e) => {
          const t = e.target.closest && e.target.closest('.wk[data-open-id]');
          const f = t && `${L.DIR}/${t.dataset.openId}.json`;
          if (f && S.cards.has(f)) { S.sel = f; S.page = true; renderPanel(); }
        }, true);
        setTimeout(() => {
          if (n !== previewN) return;
          scrollers.forEach((s) => { const el = doc.querySelector(s); if (el && at[s]) { el.scrollLeft = at[s][0]; el.scrollTop = at[s][1]; } });
          const tile = focus && (doc.querySelector(`.col--wall [data-open-id="${focus}"]`) || doc.querySelector(`.ag-wall [data-open-id="${focus}"]`) || doc.querySelector(`.card[data-id="${focus}"]`));
          if (tile && tile !== lastFocus.el && focus !== lastFocus.id) tile.scrollIntoView({ inline: 'center', block: 'center' });
          lastFocus = { id: focus };
          if (wantSec) { showSection(doc, wantSec); wantSec = null; }
          next.classList.add('is-on'); next.removeAttribute('aria-hidden');
          cur.classList.remove('is-on'); cur.setAttribute('aria-hidden', 'true');
          shown = 1 - shown;
        }, 220);
      };
      next.src = previewURL();
    }, now ? 0 : 450);
  }
  let lastFocus = {}, wantSec = null;
  // by where the section sits in the page, not where it is drawn: a page that has just opened is still easing into place
  function showSection(doc, id) {
    const sheet = doc.querySelector('.sheet'), sec = doc.querySelector(`#sec-${CSS.escape(id)}`);
    if (!sheet || !sec) return;
    let y = 0;
    for (let el = sec; el && el !== sheet; el = el.offsetParent) y += el.offsetTop;
    sheet.scrollTop = Math.max(0, y - 24);
  }
  function fitPreview() {
    const stage = $('.ad-stage'), frame = $('.ad-frame');
    const w = stage.clientWidth - 32, h = stage.clientHeight - 60;
    if (w <= 0) return;
    frame.dataset.device = S.device;
    if (S.device === 'phone') {
      const fh = Math.min(844, h);
      Object.assign(frame.style, { width: '390px', height: `${fh}px`, transform: '', left: `${(w + 32 - 390) / 2}px`, top: '16px' });
    } else {
      // a laptop's width at least, scaled down to fit beside the panel, so it reads as it will on a real screen
      const fw = Math.max(w, 1280), k = w / fw;
      Object.assign(frame.style, { width: `${fw}px`, height: `${h / k}px`, transform: k < 1 ? `scale(${k})` : '', left: '16px', top: '16px' });
    }
  }
  addEventListener('resize', fitPreview);

  /* ── Changes ──────────────────────────────────────── */
  function syncTop() {
    const n = changeCount();
    statusEl.textContent = S.busy ? 'Publishing…' : n ? `${n} unpublished change${n > 1 ? 's' : ''}` : 'Everything is published';
    statusEl.classList.toggle('is-dirty', !!n);
    $('[data-act="publish"]').disabled = !n || S.busy;
    $('[data-act="discard"]').hidden = !n || S.busy;
  }
  // a new order touches many cards at once, but it's one change to whoever made it
  const orderOnly = (f) => S.cards.has(f) && S.base.has(f) && textOf({ ...S.cards.get(f), work_order: 0 }) === textOf({ ...S.base.get(f).json, work_order: 0 });
  function changeCount() {
    const d = dirtyFiles(), other = d.filter((f) => !orderOnly(f)).length;
    return other + (d.length > other ? 1 : 0);
  }
  function changed({ soft } = {}) { saveDraft(); syncTop(); refreshPreview(!soft); }
  addEventListener('beforeunload', (e) => { if (S.busy) e.preventDefault(); });

  /* ── Panel: the list ──────────────────────────────── */
  const thumbHTML = (w) => (w.thumb ? `<img src="${esc(urlFor(w.thumb))}" alt="" loading="lazy">` : w.clip ? `<video src="${esc(urlFor(w.clip))}#t=0.5" muted preload="metadata"></video>` : `<i>${esc((w.client || '·')[0])}</i>`);
  const isQuoteRow = (r) => r && r.card === 'Testimonial';
  const quoteItems = () => rowsNow().filter(isQuoteRow).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const visBtn = (r) => `<button class="ad-ico ad-vis" data-vis aria-pressed="${!!r.publish}" title="${r.publish ? 'On the site: click to hide it' : 'Hidden: click to show it on the site'}">${r.publish ? icon.eye : icon.eyeOff}</button>`;
  function quotesListHTML() {
    return quoteItems().map((r) => `<li class="ad-row${isDirty(r.file) ? ' is-dirty' : ''}" data-file="${esc(r.file)}">
        <button class="ad-row__open" data-edit aria-label="Edit ${esc(r.name)}">
          <span class="ad-thumb ad-thumb--face">${(r.photos || [])[0] ? `<img src="${esc(urlFor(r.photos[0]))}" alt="" loading="lazy">` : `<i>${esc((r.name || '·')[0])}</i>`}</span>
          <span class="ad-row__t"><b>${esc(r.name || 'New testimonial')}</b><span>${esc(r.summary || '')}</span><span class="ad-tags">${r.client ? `<span class="ad-tag">${esc(r.client)}</span>` : ''}${r.publish ? '' : '<span class="ad-tag ad-tag--off">Hidden</span>'}</span></span>
        </button>
        <span class="ad-row__acts">${visBtn(r)}</span>
      </li>`).join('') || '<li class="ad-empty">No testimonials yet.</li>';
  }
  function listHTML() {
    const sel = listFor('selected'), all = listFor('all'), list = S.tab === 'all' ? all : sel;
    const row = (w, i) => {
      const badge = w.isCase ? '<span class="ad-tag">Case study</span>' : '';
      const off = !w.r.publish ? '<span class="ad-tag ad-tag--off">Hidden</span>' : !w.shown ? '<span class="ad-tag ad-tag--off">Needs a picture</span>' : '';
      return `<li class="ad-row${isDirty(w.file) || (w.cfile && isDirty(w.cfile)) ? ' is-dirty' : ''}" draggable="true" data-file="${esc(w.file)}">
        <span class="ad-grip" title="Drag to reorder">${icon.grip}</span>
        <button class="ad-row__open" data-edit aria-label="Edit ${esc(w.client)}: ${esc(w.title)}">
          <span class="ad-thumb">${thumbHTML(w)}</span>
          <span class="ad-row__t"><b>${esc(w.client)}</b><span>${esc(w.title)}</span><span class="ad-tags">${badge}${off}</span></span>
        </button>
        <span class="ad-row__acts">
          ${visBtn(w.r)}
          <button class="ad-ico ad-star" data-star aria-pressed="${!!w.r.highlight}" title="${w.r.highlight ? 'In Selected work: click to take it out' : 'Add to Selected work'}">${icon.star}</button>
          <span class="ad-move"><button class="ad-ico" data-move="-1" title="Move up" ${i === 0 ? 'disabled' : ''}>${icon.up}</button><button class="ad-ico" data-move="1" title="Move down" ${i === list.length - 1 ? 'disabled' : ''}>${icon.down}</button></span>
        </span>
      </li>`;
    };
    return `<div class="ad-panel__head">
        <h1>${S.tab === 'quotes' ? 'Testimonials' : 'Work'}</h1>
        ${S.tab === 'quotes' ? `<button class="ad-btn ad-btn--primary ad-btn--sm" data-act="new-quote">${icon.plus}New testimonial</button>` : `<button class="ad-btn ad-btn--primary ad-btn--sm" data-act="new">${icon.plus}New project</button>`}
      </div>
      <div class="ad-tabs" role="tablist">
        <button role="tab" data-tab="selected" aria-selected="${S.tab === 'selected'}">Selected work <i>${sel.length}</i></button>
        <button role="tab" data-tab="all" aria-selected="${S.tab === 'all'}">All work <i>${all.length}</i></button>
        <button role="tab" data-tab="quotes" aria-selected="${S.tab === 'quotes'}">Testimonials <i>${quoteItems().length}</i></button>
      </div>
      <p class="ad-hint">${S.tab === 'quotes' ? 'The notes from clients in Story. Open one to change its words, name or photo; the eye shows or hides it.' : S.tab === 'selected' ? 'What Projects opens on, in this order. Drag to reorder; the star adds or removes a piece.' : 'Every project, in the order “All work” shows them. Hidden ones and ones without a picture sit at the end. The eye shows or hides a piece.'}</p>
      ${S.tab === 'quotes' ? `<ol class="ad-list">${quotesListHTML()}</ol>` : `<ol class="ad-list" data-sort="work">${list.map(row).join('') || '<li class="ad-empty">Nothing here yet.</li>'}</ol>`}`;
  }

  /* ── Panel: one project ───────────────────────────── */
  const field = (label, html, hint = '') => `<label class="ad-f"><span class="ad-f__l">${label}</span>${html}${hint ? `<span class="ad-f__h">${hint}</span>` : ''}</label>`;
  const text = (r, k, ph = '', type = 'text') => `<input class="ad-input" type="${type}" data-k="${k}" value="${esc(r[k])}" placeholder="${esc(ph)}">`;
  const toggle = (r, k, label, hint) => `<label class="ad-switch"><input type="checkbox" data-k="${k}" ${r[k] ? 'checked' : ''}><i></i><span><b>${label}</b><span>${hint}</span></span></label>`;
  function mediaHTML(r) {
    const clips = r.clips || [], photos = r.photos || [];
    const firstPlain = photos.findIndex((p) => !isStill(p)), firstStill = photos.findIndex(isStill);
    const tile = (kind, src, i) => {
      const tag = kind === 'clips' ? (i === 0 ? 'Plays in Projects' : '') : clips.length ? (i === firstStill ? 'Clip thumbnail' : isStill(src) ? 'Still' : '') : (i === firstPlain ? 'Cover' : isStill(src) ? 'Still' : '');
      return `<li class="ad-tile" draggable="true" data-i="${i}">
        ${kind === 'clips' ? `<video src="${esc(urlFor(src))}#t=0.5" muted preload="metadata"></video>` : `<img src="${esc(urlFor(src))}" alt="" loading="lazy">`}
        ${tag ? `<span class="ad-tile__tag">${tag}</span>` : ''}
        <span class="ad-tile__acts"><button class="ad-ico" data-swap="${kind}:${i}" title="Replace">${icon.swap}</button><button class="ad-ico" data-drop="${kind}:${i}" title="Remove">${icon.x}</button></span>
      </li>`;
    };
    return `<div class="ad-sec">
        <h3>Pictures <span>${clips.length ? 'Shown on its page. A clip thumbnail shows while the clip loads.' : 'The first is the cover in Projects; the first three show there. Drag to reorder.'}</span></h3>
        <ul class="ad-tiles" data-sort="photos">${photos.map((s, i) => tile('photos', s, i)).join('')}
          <li class="ad-add"><button data-pick="photos">${icon.plus}<span>Add pictures</span></button></li>
          ${clips.length ? `<li class="ad-add"><button data-pick="still">${icon.plus}<span>Clip thumbnail</span></button></li>` : ''}
        </ul>
      </div>
      <div class="ad-sec">
        <h3>Clips <span>Short silent screen recordings. The first plays in Projects, in place of the pictures.</span></h3>
        <ul class="ad-tiles" data-sort="clips">${clips.map((s, i) => tile('clips', s, i)).join('')}
          <li class="ad-add"><button data-pick="clips">${icon.plus}<span>Add a clip</span></button></li>
        </ul>
      </div>`;
  }
  const factsHTML = (r) => `<div class="ad-sec">
      <h3>Facts <span>Up to two show under the work in Projects, e.g. Backed by / Y Combinator. Leave empty to show the services.</span></h3>
      <ul class="ad-facts">${(r.facts || []).map((f, i) => `<li><input class="ad-input" data-fact="${i}:label" value="${esc(f.label)}" placeholder="Label"><input class="ad-input" data-fact="${i}:value" value="${esc(f.value)}" placeholder="Value"><button class="ad-ico" data-fact-drop="${i}" title="Remove">${icon.x}</button></li>`).join('')}</ul>
      <button class="ad-link" data-act="fact">${icon.plus}Add a fact</button>
    </div>`;
  const servicesHTML = (r) => `<div class="ad-sec"><h3>Services <span>They decide which filters it appears under.</span></h3>
      <div class="ad-chips">${SERVICES.map((s) => `<button class="ad-chip" data-service="${s}" aria-pressed="${(r.services || []).includes(s)}">${s}</button>`).join('')}</div></div>`;
  function editorHTML(file) {
    const r = S.cards.get(file), w = workItems().find((x) => x.file === file) || {};
    if (isQuoteRow(r)) {
      const pic = (r.photos || [])[0];
      return `<div class="ad-panel__head ad-panel__head--ed">
        <button class="ad-ico ad-back" data-act="back" title="Back to the list">${icon.back}</button>
        <div class="ad-crumb"><b>${esc(r.name || 'New testimonial')}</b><span>${esc(r.client || '')}</span></div>
      </div><div class="ad-form">
        ${field('Their words', `<textarea class="ad-input" data-k="summary" rows="5" placeholder="What they said, without quotation marks.">${esc(r.summary)}</textarea>`)}
        <div class="ad-grid2">${field('Name', text(r, 'name', 'Omar Alsafadi'))}${field('Role, company', text(r, 'client', 'Founder, Aria Music'))}</div>
        <div class="ad-sec"><h3>Photo <span>Their face, shown small on the note. Without one, their initial shows.</span></h3>
          <ul class="ad-tiles">${pic ? `<li class="ad-tile"><img src="${esc(urlFor(pic))}" alt=""><span class="ad-tile__acts"><button class="ad-ico" data-swap="photos:0" title="Replace">${icon.swap}</button><button class="ad-ico" data-drop="photos:0" title="Remove">${icon.x}</button></span></li>` : `<li class="ad-add"><button data-pick="face">${icon.plus}<span>Add a photo</span></button></li>`}</ul>
        </div>
        ${field('Date', text(r, 'date', '', 'date'), 'Where the note sits on the Story calendar.')}
        <div class="ad-sec ad-sec--flags">${toggle(r, 'publish', 'Published', 'Off hides it from the site without deleting it.')}</div>
        <button class="ad-link ad-link--danger" data-act="delete">Delete this testimonial</button>
      </div>`;
    }
    const isCase = !!w.isCase;
    const head = `<div class="ad-panel__head ad-panel__head--ed">
        <button class="ad-ico ad-back" data-act="back" title="Back to the list">${icon.back}</button>
        <div class="ad-crumb"><b>${esc(w.client || 'New project')}</b><span>${esc(w.title || '')}</span></div>
        <div class="ad-seg ad-seg--sm" role="radiogroup" aria-label="What the preview shows">
          <button role="radio" data-page="0" aria-checked="${!S.page}">In Projects</button>
          <button role="radio" data-page="1" aria-checked="${!!S.page}" ${w.shown === false && !r.publish ? 'disabled' : ''}>Its page</button>
        </div>
      </div>`;
    const flags = `<div class="ad-sec ad-sec--flags">
        ${toggle(r, 'highlight', 'In Selected work', 'The short list Projects opens on.')}
        ${toggle(r, 'publish', 'Published', 'Off hides it from the site without deleting it.')}
      </div>`;
    if (isCase) {
      const c = w.cfile && S.cards.get(w.cfile);
      if (!c) return `${head}<div class="ad-form">
        <p class="ad-note">This case study’s write-up isn’t in <code>${L.CASES_DIR}/</code> yet, so here you can set where it sits, its dates, services and facts.</p>
        ${flags}
        <div class="ad-grid2">${field('Start date', text(r, 'date', '', 'date'))}${field('End date', text(r, 'end', '', 'date'))}</div>
        ${servicesHTML(r)}${factsHTML(r)}
      </div>`;
      return `${head}<div class="ad-form">
        ${field('Title', cin(c, 'title', 'Launching an AI-native product in *4 days*'), 'Wrap one word in *asterisks* to set it in italics.')}
        <div class="ad-grid2">${field('Client', cin(c, 'client', 'Deccan AI'))}${field('Short name', cin(c, 'short', 'Deccan AI · EnterpriseOS'))}</div>
        ${field('Intro', carea(c, 'lede', 3, 'One or two lines under the title.'))}
        ${flags}
        <div class="ad-sec"><h3>Story and projects <span>${(c.blocks || []).filter((x) => x.project).length ? `${(c.blocks || []).filter((x) => x.project).length} projects, each with its own page, and the sections that tell the overall story. ` : 'The story, top to bottom. '}Drag to reorder; open one to edit it and see it in the preview.</span></h3>
          <ol class="ad-blks" data-sort="blocks">${(c.blocks || []).map((b, i) => blockEd(c, b, i)).join('')}</ol>
          <button class="ad-link" data-cadd-blk>${icon.plus}Add a section</button>
        </div>
        <div class="ad-sec"><h3>Client logo <span>The small mark shown with the case study’s name while its page is open. Use a one-colour PNG on a transparent background; without one, the client’s initial shows.</span></h3>
          <ul class="ad-tiles">${c.logo ? `<li class="ad-tile ad-tile--logo"><img src="${esc(urlFor(c.logo))}" alt="">
              <span class="ad-tile__acts"><button class="ad-ico" data-clogo="pick" title="Replace">${icon.swap}</button><button class="ad-ico" data-clogo="drop" title="Remove">${icon.x}</button></span></li>`
            : `<li class="ad-add"><button data-clogo="pick">${icon.plus}<span>Add a logo</span></button></li>`}</ul>
        </div>
        <div class="ad-sec"><h3>Dates <span>Where it sits on the calendar, and the dates printed at the top of its page.</span></h3>
          <div class="ad-grid2">${field('On the calendar, from', text(r, 'date', '', 'date'))}${field('to', text(r, 'end', '', 'date'))}</div>
          <div class="ad-grid2">${field('On its page, from', cin(c, 'start', '', 'date'))}${field('to', cin(c, 'end', '', 'date'))}</div>
          ${field('Length', cin(c, 'duration', '10 days'), 'Shown on its folder and beside the dates.')}
        </div>
        <div class="ad-sec"><h3>Pictures <span>The first is the cover. They show in Projects, on its folder, and at full width at the end of its page. Drag to reorder.</span></h3>
          ${ctiles(c, 'stack', 'Cover')}</div>
        <div class="ad-sec"><h3>Numbers <span>The big figures under the intro.</span></h3>${pairsHTML(c, 'results', 'Number', 'What it counts', 'Add a number')}</div>
        <div class="ad-sec"><h3>Details <span>The list at the top of its page.</span></h3>${pairsHTML(c, 'meta', 'Label', 'Value', 'Add a detail')}
          ${field('Live link', cin(c, 'live', 'https://', 'url'))}</div>
        ${servicesHTML(r)}${factsHTML(r)}
      </div>`;
    }
    return `${head}<div class="ad-form">
        ${w.shown === false ? '<p class="ad-note ad-note--warn">Add a picture or a clip and it will appear in Projects.</p>' : ''}
        ${field('Title', text(r, 'name', 'Omnipair: an OKLCH brand system'), 'Wrap one word in *asterisks* to set it in italics.')}
        ${field('Client', text(r, 'client', 'Omnipair'))}
        <div class="ad-grid2">${field('Date', text(r, 'date', '', 'date'))}${field('End date', text(r, 'end', '', 'date'), 'Optional')}</div>
        ${field('Summary', `<textarea class="ad-input" data-k="summary" rows="3" placeholder="One or two lines shown at the top of its page.">${esc(r.summary)}</textarea>`)}
        ${flags}
        ${mediaHTML(r)}
        ${servicesHTML(r)}
        ${factsHTML(r)}
        <div class="ad-sec"><h3>Write-up <span>The story on its page, above the pictures.</span></h3>${rteHTML()}</div>
        <div class="ad-sec"><h3>More <span>Shown in the facts on its page.</span></h3>
          ${field('Live link', text(r, 'live', 'https://', 'url'))}
          ${field('Industry', text(r, 'industry', 'Developer tools · AI'))}
          ${field('Built with', `<input class="ad-input" data-list="stack" value="${esc((r.stack || []).join(', '))}" placeholder="Framer, Figma, After Effects">`, 'Separate with commas.')}
        </div>
        <div class="ad-sec ad-sec--end"><button class="ad-link ad-link--danger" data-act="delete">Delete this project</button></div>
      </div>`;
  }

  /* ── Panel: a case study's own fields ─────────────── */
  // fields are addressed by where they sit in the case study's file: title, results.0.1, blocks.2.quote.text
  const getPath = (o, path) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  const parentOf = (o, path) => { const ks = path.split('.'), last = ks.pop(); return [ks.reduce((x, k) => x[k], o), last]; };
  function setPath(o, path, v) { const [at, k] = parentOf(o, path); at[k] = v; }
  const cin = (c, path, ph = '', type = 'text', more = '') => `<input class="ad-input" type="${type}" data-c="${path}" value="${esc(getPath(c, path))}" placeholder="${esc(ph)}" ${more}>`;
  const carea = (c, path, rows, ph = '') => `<textarea class="ad-input" data-c="${path}" rows="${rows}" placeholder="${esc(ph)}">${esc(getPath(c, path))}</textarea>`;
  // rows of two: a number and its label, a point and its line
  const pairsHTML = (c, path, a, b, add, tall) => `<ul class="ad-facts${tall ? ' ad-facts--tall' : ''}">${(getPath(c, path) || []).map((x, i) => `<li>${cin(c, `${path}.${i}.0`, a)}${tall ? carea(c, `${path}.${i}.1`, 2, b) : cin(c, `${path}.${i}.1`, b)}<button class="ad-ico" data-cdel="${path}.${i}" title="Remove">${icon.x}</button></li>`).join('')}</ul>
      <button class="ad-link" data-cadd="${path}">${icon.plus}${add}</button>`;
  const ctiles = (c, path, first = '') => `<ul class="ad-tiles" data-sort="c:${path}">${(getPath(c, path) || []).map((src, i) => `<li class="ad-tile" draggable="true" data-i="${i}">
        <img src="${esc(urlFor(src))}" alt="" loading="lazy">${i === 0 && first ? `<span class="ad-tile__tag">${first}</span>` : ''}
        <span class="ad-tile__acts"><button class="ad-ico" data-cswap="${path}.${i}" title="Replace">${icon.swap}</button><button class="ad-ico" data-cdel="${path}.${i}" title="Remove">${icon.x}</button></span>
      </li>`).join('')}
      <li class="ad-add"><button data-cpick="${path}">${icon.plus}<span>Add pictures</span></button></li></ul>`;
  // what a section can hold besides its heading and text
  const PARTS = [['list', 'Points'], ['img', 'Pictures'], ['video', 'Clip'], ['metrics', 'Numbers'], ['quote', 'Quote'], ['scorecard', 'Scorecard'], ['days', 'Schedule']];
  const NEW_PART = { list: () => [['', '']], img: () => [], metrics: () => [['', '']], quote: () => ({ text: '', who: '', role: '' }), scorecard: () => [['', '']], days: () => ({ total: 5, items: [{ label: '', from: 1, to: 2 }] }) };
  function blockEd(c, b, i) {
    const p = `blocks.${i}`, open = S.openBlk === b.id, n = c.blocks.length;
    const holds = PARTS.filter(([k]) => b[k] != null).map(([, l]) => l.toLowerCase());
    const part = (k, label, hint, html) => (b[k] == null ? '' : `<div class="ad-part"><h4><b>${label}</b><span>${hint}</span><button class="ad-ico" data-cpart-del="${p}.${k}" title="Remove the ${label.toLowerCase()}">${icon.x}</button></h4>${html}</div>`);
    const body = !open ? '' : `<div class="ad-blk__body">
        ${field('Heading', cin(c, `${p}.h`, 'Start where users *already* are'), 'Wrap one word in *asterisks* to set it in italics.')}
        <div class="ad-part ad-part--add"><span>On the client’s page, this is</span><div class="ad-chips"><button class="ad-chip" data-cproj="${i}" aria-pressed="${!!b.project}" title="On: a tile on the client’s page that opens on its own. Off: a section of the story.">A project with its own page</button></div></div>
        ${b.project ? field('When', cin(c, `${p}.when`, 'July 2026'), 'Shown on its tile and its page. Optional.') : ''}
        ${field('Text', `<textarea class="ad-input" data-cp="${p}.p" rows="6" placeholder="What happened, and why it mattered.">${esc((b.p || []).join('\n\n'))}</textarea>`, 'Leave an empty line between paragraphs.')}
        ${part('list', 'Points', 'A short list: a few words in bold, then a line.', pairsHTML(c, `${p}.list`, 'In bold', 'The line after it', 'Add a point', true))}
        ${part('days', 'Schedule', 'A bar for each stage, across the days of the project.', b.days ? `${field('Days in all', cin(c, `${p}.days.total`, '', 'number', 'data-num min="1"'))}
          <ul class="ad-facts ad-facts--days">${(b.days.items || []).map((d, j) => `<li>${cin(c, `${p}.days.items.${j}.label`, 'Stage')}${cin(c, `${p}.days.items.${j}.from`, 'From', 'number', 'data-num min="1" title="From day"')}${cin(c, `${p}.days.items.${j}.to`, 'To', 'number', 'data-num min="1" title="To day"')}<button class="ad-ico" data-cdel="${p}.days.items.${j}" title="Remove">${icon.x}</button></li>`).join('')}</ul>
          <button class="ad-link" data-cadd="${p}.days.items" data-row="day">${icon.plus}Add a stage</button>` : '')}
        ${part('img', 'Pictures', 'Shown side by side under the text. Drag to reorder.', ctiles(c, `${p}.img`))}
        ${part('video', 'Clip', 'A film that plays in the section.', b.video ? `<ul class="ad-tiles"><li class="ad-tile"><video src="${esc(urlFor(b.video))}#t=0.5" muted preload="metadata"></video><span class="ad-tile__acts"><button class="ad-ico" data-cswap="${p}.video" data-kind="clips" title="Replace">${icon.swap}</button></span></li></ul>` : '')}
        ${part('metrics', 'Numbers', 'Big figures at the end of the section.', pairsHTML(c, `${p}.metrics`, 'Number', 'What it counts', 'Add a number'))}
        ${part('quote', 'Quote', 'What the client said.', b.quote ? `${carea(c, `${p}.quote.text`, 3, 'Their words, without quotation marks.')}<div class="ad-grid2">${cin(c, `${p}.quote.who`, 'Name')}${cin(c, `${p}.quote.role`, 'Role, company')}</div>` : '')}
        ${part('scorecard', 'Scorecard', 'A list with a figure on the right of each line.', pairsHTML(c, `${p}.scorecard`, 'What', 'How long, how much', 'Add a line'))}
        ${PARTS.some(([k]) => b[k] == null) ? `<div class="ad-part ad-part--add"><span>Add to this section</span><div class="ad-chips">${PARTS.filter(([k]) => b[k] == null).map(([k, l]) => `<button class="ad-chip" data-cpart="${p}.${k}">${l}</button>`).join('')}</div></div>` : ''}
        <button class="ad-link ad-link--danger" data-cblk-del="${i}">Delete this section</button>
      </div>`;
    return `<li class="ad-blk${open ? ' is-open' : ''}" data-i="${i}">
        <div class="ad-blk__head" draggable="true">
          <span class="ad-grip" title="Drag to reorder">${icon.grip}</span>
          <button class="ad-blk__t" data-blk="${esc(b.id)}" aria-expanded="${open}"><b>${esc(plainT(b.h)) || 'Untitled section'}</b><span>${b.project ? 'Project · ' : ''}${holds.length ? `Text, ${holds.join(', ')}` : 'Text'}</span></button>
          <span class="ad-blk__move"><button class="ad-ico" data-cmove="${i}:-1" title="Move up" ${i === 0 ? 'disabled' : ''}>${icon.up}</button><button class="ad-ico" data-cmove="${i}:1" title="Move down" ${i === n - 1 ? 'disabled' : ''}>${icon.down}</button></span>
        </div>${body}
      </li>`;
  }

  /* ── The write-up: a small rich-text editor ───────── */
  const rteHTML = () => `<div class="ad-rte">
      <div class="ad-rte__bar">
        <button data-cmd="bold" title="Bold"><b>B</b></button><button data-cmd="italic" title="Italic"><i>I</i></button>
        <button data-block="h2" title="Heading">H2</button><button data-block="h3" title="Small heading">H3</button><button data-block="p" title="Paragraph">¶</button>
        <button data-cmd="insertUnorderedList" title="Bulleted list">•</button><button data-cmd="insertOrderedList" title="Numbered list">1.</button>
        <button data-block="blockquote" title="Quote">“</button><button data-rte="link" title="Link">Link</button><button data-rte="image" title="Picture">Picture</button>
      </div>
      <div class="ad-rte__doc" contenteditable="true" data-ph="Tell the story of the project…"></div>
    </div>`;
  // pictures in the write-up are kept by their path in the site; the editor shows them from wherever they are right now
  const bodyIn = (html) => (html || '').replace(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/gi, (m, src) => `<img src="${esc(urlFor(src))}" data-path="${esc(src)}" alt="">`);
  function bodyOut(doc) {
    const c = doc.cloneNode(true);
    $$('img', c).forEach((i) => i.setAttribute('src', i.dataset.path || ''));
    // a first line typed straight into the box has no paragraph around it yet
    let run = null;
    [...c.childNodes].forEach((n) => {
      const block = n.nodeType === 1 && /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE|HR|PRE|IMG)$/.test(n.tagName);
      if (block || (n.nodeType === 3 && !n.textContent.trim() && !run)) { run = null; return; }
      if (!run) { run = document.createElement('p'); n.before(run); }
      run.append(n);
    });
    const html = L.cleanHTML(c.innerHTML.replace(/<div\b[^>]*>/gi, '<p>').replace(/<\/div>/gi, '</p>')) || '';
    return strip(html).trim() || /<img/i.test(html) ? html : '';
  }
  function mountRTE() {
    const doc = $('.ad-rte__doc', panel);
    if (!doc) return;
    doc.innerHTML = bodyIn(S.cards.get(S.sel).body);
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (_) {}
    const sync = () => { setKey(S.cards.get(S.sel), 'body', bodyOut(doc)); changed({ soft: true }); };
    doc.addEventListener('input', sync);
    $('.ad-rte__bar', panel).addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection in the text
    $('.ad-rte__bar', panel).addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      doc.focus();
      if (b.dataset.cmd) document.execCommand(b.dataset.cmd);
      else if (b.dataset.block) document.execCommand('formatBlock', false, b.dataset.block);
      else if (b.dataset.rte === 'link') {
        const range = getSelection().rangeCount && getSelection().getRangeAt(0);
        const href = await dialog({ title: 'Link', input: { placeholder: 'https://', type: 'url' }, ok: 'Add link' });
        if (!href) return;
        if (!L.safeHref(href) && !/^mailto:/i.test(href)) return toast('Links need a full https:// address.', 'bad');
        doc.focus();
        if (range) { getSelection().removeAllRanges(); getSelection().addRange(range); }
        document.execCommand(getSelection().isCollapsed ? 'insertHTML' : 'createLink', false, getSelection().isCollapsed ? `<a href="${esc(href)}">${esc(href)}</a>` : href);
      } else if (b.dataset.rte === 'image') {
        const range = getSelection().rangeCount && getSelection().getRangeAt(0);
        const [path] = await pickFiles('photos', false);
        if (!path) return;
        doc.focus();
        if (range) { getSelection().removeAllRanges(); getSelection().addRange(range); }
        document.execCommand('insertHTML', false, `<img src="${esc(urlFor(path))}" data-path="${esc(path)}" alt="">`);
      }
      sync();
    });
  }

  /* ── Pictures and clips ───────────────────────────── */
  const sizeOfImage = (blob) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight, i]); i.onerror = () => res([0, 0, null]); i.src = URL.createObjectURL(blob); });
  async function takeFile(file, kind) {
    const ext = (file.name.split('.').pop() || '').toLowerCase(), name = slug(file.name.replace(/\.[^.]+$/, '')).slice(0, 40) || 'file';
    if (kind === 'clips') {
      if (!CLIP_EXT.includes(ext)) return toast(`${file.name}: clips need to be mp4, webm or mov.`, 'bad');
      if (file.size > MAX_CLIP) return toast(`${file.name} is over 60 MB. Export a smaller clip.`, 'bad');
      const path = `assets/video/uploads/${name}-${hex()}.${ext}`;
      putUpload(path, { blob: file, url: URL.createObjectURL(file) });
      return path;
    }
    if (!IMG_EXT.includes(ext)) return toast(`${file.name}: pictures need to be jpg, png, webp, gif or avif.`, 'bad');
    if (file.size > MAX_IMG) return toast(`${file.name} is over 20 MB. Export a smaller picture.`, 'bad');
    const [w, h, img] = await sizeOfImage(file);
    if (!w) return toast(`${file.name} couldn't be read as a picture.`, 'bad');
    if (kind === 'still') {
      // a clip's thumbnail is told apart by its name, and is always a jpg
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      c.getContext('2d').drawImage(img, 0, 0);
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
      const path = `assets/img/uploads/${name}-${hex()}-still.jpg`;
      putUpload(path, { blob, url: URL.createObjectURL(blob), w, h });
      return path;
    }
    const path = `assets/img/uploads/${name}-${hex()}.${ext === 'jpeg' ? 'jpg' : ext}`;
    putUpload(path, { blob: file, url: URL.createObjectURL(file), w, h });
    return path;
  }
  function pickFiles(kind, multiple = true) {
    return new Promise((res) => {
      const inp = Object.assign(document.createElement('input'), { type: 'file', multiple: multiple && kind !== 'still', accept: (kind === 'clips' ? CLIP_EXT : IMG_EXT).map((e) => `.${e}`).join(','), className: 'ad-file' });
      inp.dataset.kind = kind;
      document.body.append(inp);
      let settled = false;
      const done = async () => { if (settled) return; settled = true; const out = []; for (const f of inp.files) { const p = await takeFile(f, kind); if (p) out.push(p); } inp.remove(); res(out); };
      inp.addEventListener('change', done);
      inp.addEventListener('cancel', done);
      inp.click();
    });
  }

  /* ── Edits ────────────────────────────────────────── */
  // an emptied field goes back to how the card had it: absent if it never had one
  function setKey(r, k, v) {
    const base = S.base.get(S.sel);
    const empty = v === '' || v == null || (Array.isArray(v) && !v.length);
    if (empty && !(base && k in base.json)) delete r[k];
    else r[k] = empty && base && Array.isArray(base.json[k]) ? [] : empty && typeof (base && base.json[k]) === 'string' ? '' : v;
  }
  function renderPanel({ keep } = {}) {
    const top = keep ? panel.scrollTop : 0;
    if (S.sel && !S.cards.has(S.sel)) S.sel = null;
    panel.innerHTML = S.sel ? editorHTML(S.sel) : listHTML();
    panel.dataset.mode = S.sel ? 'edit' : 'list';
    if (S.sel) mountRTE();
    panel.scrollTop = top;
  }
  function newProject() {
    const file = `${L.DIR}/new-project-${hex(6)}.json`;
    const order = workItems().some((w) => typeof w.r.work_order === 'number');
    S.cards.set(file, { name: '', card: 'Project', kind: 'Work', date: today(), client: '', summary: '', services: [], photos: [], highlight: true, placeholder_date: false, publish: true });
    S.fresh.add(file);
    // when the order is set by hand, a new project starts first
    if (order) reorder([file, ...listFor('all').map((w) => w.file).filter((f) => f !== file)]);
    S.sel = file; S.page = false;
    renderPanel(); changed();
    const t = $('[data-k="name"]', panel); t && t.focus();
  }

  panel.addEventListener('input', (e) => {
    const t = e.target, r = S.sel && S.cards.get(S.sel);
    if (!r || t.closest('.ad-rte')) return;
    if (t.dataset.c || t.dataset.cp) {
      const c = S.cards.get(caseFileOf(r));
      if (!c) return;
      if (t.dataset.cp) {
        const v = t.value.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), [at, k] = parentOf(c, t.dataset.cp);
        v.length ? (at[k] = v) : delete at[k];
      } else setPath(c, t.dataset.c, 'num' in t.dataset ? (t.value === '' ? '' : Number(t.value)) : t.value);
      const crumb = $('.ad-crumb', panel), w = workItems().find((x) => x.file === S.sel);
      if (crumb && w) crumb.innerHTML = `<b>${esc(w.client)}</b><span>${esc(w.title)}</span>`;
      const blk = /^blocks\.\d+\.h$/.test(t.dataset.c || '') && t.closest('.ad-blk');
      if (blk) $('.ad-blk__t b', blk).textContent = plainT(t.value) || 'Untitled section';
      return changed({ soft: true });
    }
    if (t.dataset.k) setKey(r, t.dataset.k, t.type === 'checkbox' ? t.checked : t.value);
    else if (t.dataset.list) setKey(r, t.dataset.list, t.value.split(',').map((s) => s.trim()).filter(Boolean));
    else if (t.dataset.fact) { const [i, k] = t.dataset.fact.split(':'); r.facts[i][k] = t.value; }
    else return;
    if (t.type === 'checkbox') { r[t.dataset.k] = t.checked; renderPanel({ keep: true }); }
    else { const c = $('.ad-crumb', panel), w = workItems().find((x) => x.file === S.sel); if (c && w) c.innerHTML = `<b>${esc(w.client)}</b><span>${esc(w.title)}</span>`; }
    changed({ soft: t.type !== 'checkbox' });
  });
  panel.addEventListener('click', async (e) => {
    const t = e.target, b = t.closest('button');
    if (!b || b.closest('.ad-rte')) return;
    const row = b.closest('.ad-row'), r = S.sel && S.cards.get(S.sel);
    if (b.dataset.tab) { S.tab = b.dataset.tab; renderPanel(); return refreshPreview(true); }
    if (b.dataset.act === 'new') return newProject();
    if (b.dataset.act === 'new-quote') {
      const file = `${L.DIR}/testimonial-${hex(6)}.json`;
      S.cards.set(file, { name: '', card: 'Testimonial', kind: 'Note', date: today(), client: '', summary: '', photos: [], highlight: true, placeholder_date: true, publish: true });
      S.fresh.add(file); S.sel = file; S.page = false;
      renderPanel(); changed();
      const t = $('[data-k="summary"]', panel); return t && t.focus();
    }
    if (row && b.matches('[data-vis]')) { const c = S.cards.get(row.dataset.file); c.publish = !c.publish; renderPanel({ keep: true }); return changed(); }
    if (b.dataset.act === 'back') { if (isQuoteRow(S.cards.get(S.sel))) S.tab = 'quotes'; S.sel = null; S.page = false; S.openBlk = null; renderPanel(); return refreshPreview(true); }
    if (b.dataset.page) { S.page = b.dataset.page === '1'; lastFocus = {}; renderPanel({ keep: true }); return refreshPreview(true); }
    if (row && b.matches('[data-edit]')) { S.sel = row.dataset.file; S.page = !!(S.cards.get(S.sel) || {}).case_study; S.openBlk = null; lastFocus = {}; renderPanel(); return refreshPreview(true); }
    if (row && b.matches('[data-star]')) { const c = S.cards.get(row.dataset.file); c.highlight = !c.highlight; renderPanel({ keep: true }); return changed(); }
    if (row && b.dataset.move) {
      const files = listFor(S.tab).map((w) => w.file), i = files.indexOf(row.dataset.file), j = i + Number(b.dataset.move);
      if (j < 0 || j >= files.length) return;
      files.splice(j, 0, files.splice(i, 1)[0]);
      reorder(files);
      return renderPanel({ keep: true });
    }
    if (!r) return;
    const c = S.cards.get(caseFileOf(r));
    if (c && await caseClick(c, b) !== false) { renderPanel({ keep: true }); return changed(); }
    if (b.dataset.service) { const s = new Set(r.services || []); s.has(b.dataset.service) ? s.delete(b.dataset.service) : s.add(b.dataset.service); setKey(r, 'services', SERVICES.filter((x) => s.has(x))); }
    else if (b.dataset.act === 'fact') (r.facts = r.facts || []).push({ label: '', value: '' });
    else if (b.dataset.factDrop) { r.facts.splice(Number(b.dataset.factDrop), 1); setKey(r, 'facts', r.facts); }
    else if (b.dataset.pick) {
      const kind = b.dataset.pick, paths = await pickFiles(kind);
      if (!paths.length) return;
      const key = kind === 'clips' ? 'clips' : 'photos';
      r[key] = kind === 'face' ? paths.slice(0, 1) : [...(r[key] || []), ...paths];
    } else if (b.dataset.swap) {
      const [kind, i] = b.dataset.swap.split(':');
      const [path] = await pickFiles(kind === 'photos' && isStill(r.photos[i]) ? 'still' : kind, false);
      if (!path) return;
      r[kind][i] = path;
    } else if (b.dataset.drop) { const [kind, i] = b.dataset.drop.split(':'); r[kind].splice(Number(i), 1); setKey(r, kind, r[kind]); }
    else if (b.dataset.act === 'delete') {
      const wasQuote = isQuoteRow(r);
      const ok = await dialog({ title: wasQuote ? 'Delete this testimonial?' : 'Delete this project?', body: '<p>It comes off the site when you publish. To take it down but keep it, switch off “Published” instead.</p>', ok: 'Delete', danger: true });
      if (!ok) return;
      S.cards.delete(S.sel); S.fresh.delete(S.sel); S.sel = null; S.page = false; if (wasQuote) S.tab = 'quotes';
      renderPanel(); return changed();
    } else return;
    renderPanel({ keep: true });
    changed();
  });

  // a press inside a case study's editor: false when it wasn't one of its buttons (or nothing changed)
  async function caseClick(c, b) {
    const d = b.dataset;
    if (d.blk != null) {
      S.openBlk = S.openBlk === d.blk ? null : d.blk;
      renderPanel({ keep: true });
      if (S.openBlk) {
        const li = $('.ad-blk.is-open', panel);
        li && li.scrollIntoView({ block: 'nearest' });
        // the preview turns to the section you opened
        const isPart = (c.blocks || []).some((x) => x.project);
        if (isPart) { S.page = true; wantSec = S.openBlk; renderPanel({ keep: true }); refreshPreview(true); }
        else if (S.page) { try { showSection(views[shown].contentDocument, S.openBlk); } catch (_) {} }
        else { S.page = true; wantSec = S.openBlk; renderPanel({ keep: true }); refreshPreview(true); }
      }
      return false;
    }
    if (d.clogo === 'pick') {
      const [path] = await pickFiles('photos', false);
      if (!path) return false;
      // drawn as a silhouette in the page's ink, so it needs a see-through background
      if (/\.jpe?g$/i.test(path)) { toast('A logo needs a transparent background: use a PNG.', 'bad'); return false; }
      const u = S.uploads.get(path);
      c.logo = path;
      c.logo_ar = u && u.w && u.h ? Math.round((u.w / u.h) * 1000) / 1000 : 4;
    } else if (d.clogo === 'drop') { c.logo = ''; delete c.logo_ar; }
    else if (d.cadd) (getPath(c, d.cadd) || (setPath(c, d.cadd, []), getPath(c, d.cadd))).push(d.row === 'day' ? { label: '', from: 1, to: 1 } : ['', '']);
    else if (d.cdel) { const [arr, i] = parentOf(c, d.cdel); arr.splice(Number(i), 1); }
    else if (d.cpick) {
      const paths = await pickFiles('photos');
      if (!paths.length) return false;
      setPath(c, d.cpick, [...(getPath(c, d.cpick) || []), ...paths]);
    } else if (d.cswap) {
      const [path] = await pickFiles(d.kind || 'photos', false);
      if (!path) return false;
      setPath(c, d.cswap, path);
    } else if (d.cpart) {
      const [blk, k] = parentOf(c, d.cpart);
      if (k === 'video') { const [path] = await pickFiles('clips', false); if (!path) return false; blk.video = path; }
      else blk[k] = NEW_PART[k]();
    } else if (d.cproj != null) { const blk = c.blocks[Number(d.cproj)]; if (blk.project) { delete blk.project; delete blk.when; } else blk.project = true; }
    else if (d.cpartDel) { const [blk, k] = parentOf(c, d.cpartDel); delete blk[k]; }
    else if (d.cmove) {
      const [i, by] = d.cmove.split(':').map(Number), j = i + by;
      if (j < 0 || j >= c.blocks.length) return false;
      c.blocks.splice(j, 0, c.blocks.splice(i, 1)[0]);
    } else if ('caddBlk' in d) {
      const id = `section-${hex()}`;
      (c.blocks = c.blocks || []).push({ id, h: '' });
      S.openBlk = id;
    } else if (d.cblkDel) {
      const blk = c.blocks[Number(d.cblkDel)];
      const ok = await dialog({ title: 'Delete this section?', body: `<p>“${esc(plainT(blk.h) || 'Untitled section')}” comes off the case study when you publish.</p>`, ok: 'Delete', danger: true });
      if (!ok) return false;
      c.blocks.splice(Number(d.cblkDel), 1);
    } else return false;
  }

  /* ── Drag to reorder: the list, and a project's pictures and clips ── */
  let drag = null;
  const sortItem = (t) => t.closest && t.closest('.ad-row, .ad-tile, .ad-blk');
  panel.addEventListener('dragstart', (e) => {
    const it = sortItem(e.target), box = it && it.parentElement.closest('[data-sort]');
    if (!box) return;
    drag = { it, box };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'move');
    // an open section folds while its list is being rearranged, so every section is within reach
    requestAnimationFrame(() => {
      it.classList.add('is-dragging');
      // and the panel scrolls by as much, so the one being dragged stays under the pointer
      const was = it.getBoundingClientRect().top;
      box.classList.add('is-sorting');
      panel.scrollTop += it.getBoundingClientRect().top - was;
    });
  });
  panel.addEventListener('dragover', (e) => {
    // a section is dragged past whole sections, whatever part of one the pointer is over
    const over = drag && e.target.closest && (drag.it.matches('.ad-blk') ? e.target.closest('.ad-blk') : sortItem(e.target));
    if (!over || over.parentElement.closest('[data-sort]') !== drag.box) return;
    e.preventDefault();
    if (over === drag.it) return;
    const b = over.getBoundingClientRect();
    const after = drag.box.matches('.ad-tiles') ? e.clientX > b.left + b.width / 2 : e.clientY > b.top + b.height / 2;
    over[after ? 'after' : 'before'](drag.it);
  });
  panel.addEventListener('drop', (e) => { if (drag) e.preventDefault(); });
  panel.addEventListener('dragend', () => {
    if (!drag) return;
    const { box, it } = drag;
    drag = null;
    it.classList.remove('is-dragging');
    box.classList.remove('is-sorting');
    if (box.dataset.sort === 'work') reorder($$('.ad-row', box).map((r) => r.dataset.file));
    else {
      const r = S.cards.get(S.sel), c = S.cards.get(caseFileOf(r)), k = box.dataset.sort;
      if (k === 'blocks') c.blocks = [...box.children].map((el) => c.blocks[Number(el.dataset.i)]);
      else if (k.startsWith('c:')) { const arr = getPath(c, k.slice(2)); setPath(c, k.slice(2), $$('.ad-tile', box).map((t) => arr[Number(t.dataset.i)])); }
      else r[k] = $$('.ad-tile', box).map((t) => r[k][Number(t.dataset.i)]);
      changed();
    }
    renderPanel({ keep: true });
  });
  // a picture that isn't on this copy of the site yet (someone just published it) is fetched from GitHub
  panel.addEventListener('error', (e) => {
    const t = e.target;
    if (!t.matches || !t.matches('img, video') || t.dataset.retried || !t.getAttribute('src').startsWith('../assets/')) return;
    t.dataset.retried = 1;
    t.src = `https://raw.githubusercontent.com/${CFG.owner}/${CFG.repo}/${CFG.branch}/${t.getAttribute('src').slice(3)}`;
  }, true);

  /* ── Publish: one commit ──────────────────────────── */
  // the build lists image sizes folder by folder, each in name order; keeping to it means its next run changes nothing
  function inBuildOrder(sizes) {
    const cmp = (a, b) => { const x = a.split('/'), y = b.split('/'); for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return x.length - y.length; };
    return Object.fromEntries(Object.keys(sizes).sort(cmp).map((k) => [k, sizes[k]]));
  }
  const usedPaths = () => { const all = JSON.stringify([...S.cards.values()]); return [...S.uploads.keys()].filter((p) => all.includes(p)); };
  function problems() {
    for (const f of dirtyFiles()) {
      const r = S.cards.get(f);
      if (r && isCaseFile(f)) {
        const card = [...S.cards].find(([cf, x]) => isCard(cf) && caseFileOf(x) === f);
        const at = card ? card[0] : f;
        if (!plainT(r.title)) return [at, 'Give the case study a title before publishing.'];
        if (!r.start) return [at, 'Give the case study a start date for its page before publishing.'];
        if (r.live && !L.safeHref(r.live)) return [at, 'The live link needs a full https:// address.'];
        continue;
      }
      if (!r || !isWorkRow(r) || r.case_study) continue;
      if (!(r.name || '').trim()) return [f, 'Give the project a title before publishing.'];
      if (!r.date) return [f, 'Give the project a date before publishing.'];
      if (r.live && !L.safeHref(r.live)) return [f, 'The live link needs a full https:// address.'];
    }
    return null;
  }
  // a new project gets its file name from its title, the way the other cards have theirs
  function settleNames() {
    for (const f of [...S.fresh]) {
      const r = S.cards.get(f);
      if (!r) continue;
      let to;
      do to = `${L.DIR}/${slug(strip(r.name.replace(/\*/g, ''))).slice(0, 36).replace(/-+$/, '') || 'project'}-${hex()}.json`; while (S.cards.has(to) || S.tree.has(to));
      S.cards.delete(f); S.cards.set(to, r);
      S.fresh.delete(f); S.fresh.add(to);
      if (S.sel === f) S.sel = to;
    }
  }
  async function publish() {
    if (!S.token) {
      const ok = await dialog({ title: 'Publishing needs a sign-in', body: '<p>You are working without signing in, so changes stay in this browser. To save them to the site, sign in with a GitHub key. Your changes are kept.</p>', ok: 'Sign in' });
      if (ok) showGate();
      return;
    }
    const bad = problems();
    if (bad) { S.sel = bad[0]; S.page = false; renderPanel(); return toast(bad[1], 'bad'); }
    S.busy = true; syncTop();
    try {
      settleNames();
      let overwrote = [];
      for (let attempt = 0; ; attempt++) {
        // anything published by someone else since this panel opened is taken in first
        const remote = await readTree();
        if (remote.head !== S.head) {
          const files = new Set([...[...remote.tree.keys()].filter(isContent), ...S.base.keys()]);
          for (const f of files) {
            const sha = remote.tree.get(f);
            if (sha === S.tree.get(f)) continue;
            const mine = isDirty(f);
            if (!sha) { S.base.delete(f); if (!mine) S.cards.delete(f); continue; }
            const textNow = await blobText(sha), json = JSON.parse(textNow);
            const old = S.base.has(f) ? S.base.get(f).json : {}, my = S.cards.get(f);
            S.base.set(f, { text: textNow, json });
            if (!mine) S.cards.set(f, clone(json));
            else if (my) {
              // both changed this card: their version, with the fields you changed laid over it
              const merged = clone(json), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
              let clash = false;
              for (const k of new Set([...Object.keys(old), ...Object.keys(my)])) {
                if (same(old[k], my[k])) continue;
                if (!same(json[k], old[k]) && !same(json[k], my[k]) && k !== 'work_order') clash = true;
                if (k in my) merged[k] = my[k]; else delete merged[k];
              }
              S.cards.set(f, merged);
              if (clash) overwrote.push(strip(json.name || json.short || f).replace(/\*/g, ''));
            }
          }
          S.head = remote.head; S.tree = remote.tree;
        }
        const changes = dirtyFiles();
        const entries = changes.map((f) => (S.cards.has(f)
          ? { path: f, mode: '100644', type: 'blob', content: textOf(S.cards.get(f)) + (S.base.has(f) && !S.base.get(f).text.endsWith('\n') ? '' : '\n') }
          : { path: f, mode: '100644', type: 'blob', sha: null }));
        // new pictures and clips
        const fresh = usedPaths().filter((p) => !S.uploads.get(p).done || !S.tree.has(p));
        for (const p of fresh) {
          statusEl.textContent = `Uploading ${p.split('/').pop()}…`;
          const b = await gh(`${REPO}/git/blobs`, { method: 'POST', body: { content: await blobB64(S.uploads.get(p).blob), encoding: 'base64' } });
          entries.push({ path: p, mode: '100644', type: 'blob', sha: b.sha });
        }
        statusEl.textContent = 'Publishing…';
        // the site's content, rebuilt the way the build does it
        const cmsWas = S.tree.has(L.OUT) ? await blobText(S.tree.get(L.OUT)) : '';
        const m = cmsWas.match(/^window\.CMS\.sizes = (\{.*\});$/m);
        const sizes = m ? JSON.parse(m[1]) : {};
        for (const p of fresh) { const u = S.uploads.get(p); if (u.w && /\.(jpe?g|png)$/i.test(p)) sizes[p] = [u.w, u.h]; }
        const cms = L.render(L.build(rowsNow()), inBuildOrder(sizes), L.buildCases(caseRowsNow(), rowsNow()));
        if (cms !== cmsWas) entries.push({ path: L.OUT, mode: '100644', type: 'blob', content: cms });
        if (!entries.length) break;
        const edited = changes.filter((f) => !orderOnly(f)), reordered = edited.length < changes.length;
        const names = [...new Set(edited.map((f) => { const j = S.cards.get(f) || S.base.get(f).json; const cj = isCaseFile(f) ? j : S.cards.get(caseFileOf(j)); return cj ? `${cj.short || cj.client || 'a'} case study` : strip(j.name || '').replace(/\*/g, '') || 'a case study'; }))];
        const message = `Admin: ${[names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : ''), reordered ? 'new order for the work' : ''].filter(Boolean).join('; ')}`;
        const base = await gh(`${REPO}/git/commits/${S.head}`);
        const tree = await gh(`${REPO}/git/trees`, { method: 'POST', body: { base_tree: base.tree.sha, tree: entries } });
        const commit = await gh(`${REPO}/git/commits`, { method: 'POST', body: { message, tree: tree.sha, parents: [S.head] } });
        try {
          await gh(`${REPO}/git/refs/heads/${CFG.branch}`, { method: 'PATCH', body: { sha: commit.sha } });
        } catch (err) {
          if (attempt < 2 && (err.status === 422 || err.status === 409)) continue; // someone published in the same moment: take theirs in and go again
          throw err;
        }
        for (const p of fresh) putUpload(p, { ...S.uploads.get(p), done: Date.now() });
        break;
      }
      S.fresh.clear();
      localStorage.removeItem('37admin.draft');
      const sel = S.sel;
      await loadRemote();
      S.sel = sel && S.cards.has(sel) ? sel : null;
      toast('Published. The live site updates in about a minute.', 'good');
      if (overwrote.length) toast(`Someone else had also changed ${overwrote.slice(0, 3).join(', ')}. Your version was kept.`, 'bad');
    } catch (err) {
      console.error(err);
      toast(err.status === 401 || err.status === 403 || err.status === 404 ? 'GitHub refused the save. Check that your token can write to this repository, then try again. Nothing was lost.' : `Publishing didn’t go through (${err.message}). Your changes are still here; try again.`, 'bad');
    }
    S.busy = false;
    renderPanel({ keep: true }); syncTop(); refreshPreview(true);
  }

  /* ── Top bar ──────────────────────────────────────── */
  $('.ad-top').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.device) {
      S.device = b.dataset.device;
      $$('[data-device]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      fitPreview();
      return refreshPreview(true);
    }
    if (b.dataset.act === 'publish') return publish();
    if (b.dataset.act === 'discard') {
      const n = changeCount();
      const ok = await dialog({ title: 'Discard your changes?', body: `<p>${n} unpublished change${n > 1 ? 's' : ''} will be thrown away. The site stays as it is.</p>`, ok: 'Discard', danger: true });
      if (!ok) return;
      S.cards = new Map([...S.base].map(([f, v]) => [f, clone(v.json)]));
      S.fresh.clear();
      localStorage.removeItem('37admin.draft');
      renderPanel(); syncTop(); return refreshPreview(true);
    }
    if (b.dataset.act === 'account') {
      if (!S.token) return showGate();
      const ok = await dialog({ title: S.user ? `Signed in as ${S.user.name || S.user.login}` : 'Signed in', body: `<p>Saving to <b>${esc(CFG.owner)}/${esc(CFG.repo)}</b>, branch <b>${esc(CFG.branch)}</b>.</p><p>Unpublished changes stay in this browser.</p>`, ok: 'Sign out', cancel: 'Close' });
      if (ok) { localStorage.removeItem('37admin.token'); location.reload(); }
    }
  });

  /* ── Signing in ───────────────────────────────────── */
  function showGate(error = '') {
    $('.ad-main').hidden = true;
    gate.hidden = false;
    gate.innerHTML = `<form class="ad-card">
        <h1>Sign in to <em>edit</em> the site</h1>
        <p>The panel saves straight to GitHub, so it needs a key from a GitHub account that can edit <b>${esc(CFG.owner)}/${esc(CFG.repo)}</b>.</p>
        <ol>
          <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → New fine-grained token</a>.</li>
          <li>Under <b>Repository access</b>, pick <b>Only select repositories</b> and choose <b>${esc(CFG.repo)}</b>.</li>
          <li>Under <b>Permissions → Repository</b>, set <b>Contents</b> to <b>Read and write</b>.</li>
          <li>Generate it, and paste it here.</li>
        </ol>
        <input class="ad-input" name="token" type="password" placeholder="github_pat_…" autocomplete="off" required>
        ${error ? `<p class="ad-err">${esc(error)}</p>` : ''}
        <button class="ad-btn ad-btn--primary">Continue<i>${icon.arrow}</i></button>
        <p class="ad-fine">The key is kept in this browser only and is sent to GitHub, nowhere else.</p>
        ${CFG.signIn === false ? '<p class="ad-fine"><a href="./" data-skip>Not now: carry on without signing in</a></p>' : ''}
      </form>`;
    $('form', gate).addEventListener('submit', (e) => { e.preventDefault(); S.token = e.target.token.value.trim(); start(); });
    $('input', gate).focus();
  }
  async function start() {
    if (!S.token && CFG.signIn !== false) return showGate();
    gate.hidden = false;
    gate.innerHTML = '<div class="ad-card ad-card--wait"><span class="ad-spin"></span><p>Opening the work…</p></div>';
    if (!S.token) {
      try { await loadLocal(); } catch (_) { return showGate('Without a sign-in the panel can only open a copy of the site running on your own computer.'); }
    } else try {
      const repo = await gh(REPO);
      if (repo.permissions && !repo.permissions.push) return showGate('That key can read the repository but not save to it. Set Contents to “Read and write”.');
      try { S.user = await gh('/user'); } catch (_) {}
      await loadRemote();
    } catch (err) {
      if (err.status === 401) { localStorage.removeItem('37admin.token'); return showGate('GitHub didn’t accept that key. Check it was copied whole and hasn’t expired.'); }
      if (err.status === 404 || err.status === 403) return showGate(`That key can’t reach ${CFG.owner}/${CFG.repo} (branch ${CFG.branch}). Check the repository it was made for.`);
      return showGate(`Couldn’t reach GitHub (${err.message}). Check the connection and try again.`);
    }
    if (S.token) localStorage.setItem('37admin.token', S.token);
    await loadUploads();
    loadDraft();
    gate.hidden = true;
    $('.ad-main').hidden = false;
    $('.ad-seg', $('.ad-top')).hidden = false;
    $('.ad-top__end').hidden = false;
    const who = $('.ad-who');
    who.title = S.token ? '' : 'Not signed in: sign in to publish';
    who.innerHTML = S.user && S.user.avatar_url ? `<img src="${esc(S.user.avatar_url)}" alt="">` : `<i>${esc(((S.user && (S.user.name || S.user.login)) || '?')[0].toUpperCase())}</i>`;
    renderPanel(); syncTop(); fitPreview(); refreshPreview(true);
  }
  start();
})();
