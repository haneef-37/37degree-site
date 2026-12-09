// The one place that turns the calendar's cards (content/calendar/*.json) into what the site reads (js/cms.js).
// scripts/build-content.mjs runs it in Node; the admin panel (admin/) runs the same code in the browser, so what the
// admin previews and publishes is exactly what the build would write.
(function (root) {
  /* ── Text ───────────────────────────────────────────── */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // plain text with *one word* in italics, the way the cards set their accent
  const rich = (s) => (s ? esc(s.trim()).replace(/\*([^*\n]+)\*/g, '<em>$1</em>') : undefined);
  const plain = (s) => (s ? s.trim().replace(/\*([^*\n]+)\*/g, '$1') : '');
  // only plain web links and image paths inside assets/
  const safeHref = (u) => (u && /^https?:\/\/[^\s"'<>]+$/i.test(u.trim()) ? u.trim() : undefined);
  const safeImg = (p) => typeof p === 'string' && /^assets\/[\w\-./]+\.(jpe?g|png|webp|gif|avif)$/i.test(p) && !p.includes('..');
  const safeClip = (p) => typeof p === 'string' && /^assets\/[\w\-./]+\.(mp4|webm|mov)$/i.test(p) && !p.includes('..');
  const words = (a) => (Array.isArray(a) ? a.map((x) => String(x).trim()).filter(Boolean) : []);
  // write-ups come from the rich-text editor: keep only plain formatting tags, and of their attributes only a link's web or
  // mail address and an image's path in assets/ (with its alt); everything else, and anything that could run, is dropped
  const KEEP = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'img', 'hr', 'code', 'pre']);
  const attr = (attrs, name) => { const m = attrs.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : ''; };
  const quote = (v) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  function cleanHTML(h) {
    if (!h || !h.trim()) return undefined;
    return h
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi, (tag, name, attrs) => {
        name = name.toLowerCase();
        if (!KEEP.has(name)) return '';
        if (tag[1] === '/') return `</${name}>`;
        if (name === 'a') {
          const href = attr(attrs, 'href').trim();
          return /^(https?:\/\/|mailto:)[^\s"'<>]+$/i.test(href) ? `<a href="${quote(href)}" target="_blank" rel="noopener">` : '<a>';
        }
        if (name === 'img') {
          const src = attr(attrs, 'src').trim();
          return safeImg(src) ? `<img src="${quote(src)}" alt="${quote(attr(attrs, 'alt'))}" loading="lazy">` : '';
        }
        return `<${name}>`;
      });
  }
  const idOf = (file) => String(file).split('/').pop().replace(/\.json$/, '');

  /* ── Cards → events ─────────────────────────────────── */
  function toEvent(r, byPath) {
    if (!r.date || !r.card) { console.warn(`  skipped "${r.name || r.file}": needs a Date and a Card`); return null; }
    const title = rich(r.name);
    const summary = rich(r.summary);
    const photos = (r.photos || []).filter(safeImg);
    const pics = photos.length ? photos : undefined;
    const clips = (r.clips || []).filter(safeClip);
    // what the sheet shows beyond the card: clips, industry and stack
    const more = { clips: clips.length ? clips : undefined, industry: (r.industry || '').trim() || undefined, stack: words(r.stack).length ? words(r.stack) : undefined };
    const parent = r.part_of && byPath.get(r.part_of);
    const client = (r.client || '').trim();
    const live = safeHref(r.live);
    const base = {
      id: idOf(r.file),
      date: r.date,
      highlight: r.highlight || undefined,
      tbc: r.placeholder_date || undefined,
      // its place in the Projects view, when the order has been set by hand (the admin panel's drag and drop)
      sort: typeof r.work_order === 'number' ? r.work_order : undefined,
      color: r.color ? r.color.toLowerCase() : undefined,
      // the project a card belongs to: groups it under that company in the Projects view
      parent: parent ? idOf(parent.file) : undefined,
      // stand-in facts never reach the site, even if one is marked in the CMS
      facts: (r.facts || []).filter((f) => f.label && f.value && !f.dummy).map((f) => ({ label: rich(f.label), value: rich(f.value) })),
    };
    if (!base.facts.length) delete base.facts;
    switch (r.card) {
      case 'Quote': return { ...base, type: 'quote', title };
      case 'Note': return { ...base, type: 'note', title, detail: summary, photos: pics };
      case 'Logos': return { ...base, type: 'logos', title };
      case 'Snippets': return { ...base, type: 'snippets', title };
      case 'Person': {
        const [name, role = ''] = client.split(/\s+·\s+/);
        const links = live ? [{ label: live.replace(/^https?:\/\/(www\.)?/, ''), href: live }] : [];
        return { ...base, type: 'person', title, photos: pics, who: { name, role, short: name.split(' ')[0], mono: (name[0] || '?').toUpperCase(), bio: summary, links } };
      }
      case 'Testimonial':
        return { ...base, type: 'testimonial', who: { name: plain(r.name), role: client, img: photos[0], quote: plain(r.summary) } };
      case 'Milestone':
        return r.kind === 'Work'
          ? { ...base, type: 'milestone', title, metric: r.metric || undefined, sub: plain(r.summary) || undefined, case: r.case_study || undefined, section: r.case_section || undefined, client: client || parent?.client || undefined }
          : { ...base, type: 'milestone', title, metric: r.metric || undefined, detail: summary };
      case 'Project':
        if (r.case_study) return { ...base, type: 'case', case: r.case_study, services: r.services || undefined, end: r.end || undefined };
        return { ...base, type: 'project', title, client, summary, services: r.services || [], photos: pics, live, end: r.end || undefined, body: cleanHTML(r.body), ...more };
      case 'Moment':
        if (r.case_study) return { ...base, type: 'step', case: r.case_study, section: r.case_section || undefined, title, img: photos[0] };
        return { ...base, type: 'moment', title, client: client || parent?.client, summary, services: r.services || [], photos: pics, live, body: cleanHTML(r.body), ...more };
    }
    console.warn(`  skipped "${r.name}": unknown Card "${r.card}"`);
    return null;
  }

  /* ── Cards → the site's content ─────────────────────── */
  // rows: every card, each with its `file` (content/calendar/<id>.json)
  function build(rows) {
    const byPath = new Map(rows.map((r) => [r.file, r]));
    return rows
      .filter((r) => r.publish)
      // by date; cards on the same day keep their "order within the day", then their name
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.order ?? 999) - (b.order ?? 999) || (a.name || '').localeCompare(b.name || ''))
      .map((r) => toEvent(r, byPath))
      .filter(Boolean);
  }
  // js/cms.js, to the letter
  function render(events, sizes) {
    return `// Generated by scripts/build-content.mjs from content/calendar/ (edit the cards in the admin panel or Pages CMS, not here).
// The next save rebuilds this file.
window.CMS = ${JSON.stringify({ events }, null, 1)};
// [width, height] of every image under assets/img
window.CMS.sizes = ${JSON.stringify(sizes)};
`;
  }

  const api = { build, render, toEvent, cleanHTML, safeImg, safeClip, safeHref, idOf, DIR: 'content/calendar', OUT: 'js/cms.js' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ContentLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
