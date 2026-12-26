/* Markdown to HTML for notes. All text is escaped; addresses are only https and mail; pictures come only from the account's own files. */
const MD = (() => {
  const LIST = /^(\s*)([-*+]|\d{1,9}[.)])\s+(\[[ xX]\]\s+)?(.*)$/, CUT = 20000;
  // the pieces that are drawn and edited one by one; joined with an empty line they give the text back
  const blocks = (text) => {
    const out = []; let cur = [], fence = '', kind = ''; const end = () => { if (cur.length) out.push(cur.join('\n')); cur = []; kind = ''; };
    for (const l of String(text).replace(/\r\n?/g, '\n').split('\n')) {
      if (fence) { cur.push(l); if (l.trim() === fence) { fence = ''; end(); } continue; }
      const f = /^(```+|~~~+)/.exec(l); if (f) { end(); fence = f[1]; cur.push(l); continue; }
      if (!l.trim()) { end(); continue; }
      const k = /^#{1,6}\s/.test(l) ? 'h' : /^(-{3,}|\*{3,}|_{3,})$/.test(l.trim()) ? 'hr' : LIST.test(l) ? 'l' : /^\s*\|/.test(l) ? 't' : /^>/.test(l) ? 'q' : kind === 'l' && /^\s{2,}/.test(l) ? 'l' : 'p';
      if (k !== kind || k === 'h' || k === 'hr') end(); kind = k; cur.push(l); if (k === 'h' || k === 'hr') end();
    }
    end(); return out;
  };
  // "key: value" lines between two lines of --- at the top
  const props = (text) => { const m = /^---\n([\s\S]{0,5000}?)\n---(?:\n|$)/.exec(text), o = {}; if (m) for (const l of m[1].split('\n')) { const p = /^([^:\n]{1,60}):\s*(.*)$/.exec(l); if (p) o[p[1].trim()] = p[2].trim().replace(/^["']|["']$/g, ''); } return { o, rest: m ? text.slice(m[0].length) : text }; };

  const inline = (s, c) => {
    if (s.length > CUT) return esc(s); const kept = [], put = (h) => '\u0001' + (kept.push(h) - 1) + '\u0002';
    s = s.replace(/[\u0001\u0002]/g, '').replace(/`([^`\n]+)`/g, (_, x) => put('<code>' + esc(x) + '</code>'))
      .replace(/!\[([^\]\n]{0,300})\]\(file:([a-f0-9]{64})\)/g, (_, n, id) => put(/\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(n) ? `<img class="nimg" data-file="${id}" alt="${esc(n)}">` : `<button type="button" class="chip" data-act="nFile" data-id="${id}" data-n="${esc(n)}">${glyph('receipt')} ${esc(n || id.slice(0, 8))}</button>`))
      .replace(/\[\[([^\]\n|]{1,200})(?:\|([^\]\n]{1,200}))?\]\]/g, (_, t, a) => { const id = c.find?.(t.split('#')[0]); return put(`<a class="wl ${id ? '' : 'no'}" href="#" data-act="nLink" data-t="${esc(t)}">${esc(a || t)}</a>`); })
      .replace(/\[([^\]\n]{1,500})\]\((https?:\/\/[^\s()]{1,2000}|mailto:[^\s()]{3,300})\)/g, (_, t, u) => put(link(u, t))).replace(/https?:\/\/[^\s<>"'()]{3,1000}/g, (u) => put(link(u, u.length > 70 ? u.slice(0, 69) + '…' : u)));
    return esc(s).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[^\w*])\*([^*\n]+)\*(?![\w*])/g, '$1<i>$2</i>').replace(/(^|[^\w_])_([^_\n]+)_(?![\w_])/g, '$1<i>$2</i>').replace(/~~([^~\n]+)~~/g, '<s>$1</s>').replace(/==([^=\n]+)==/g, '<mark>$1</mark>')
      .replace(/(^|[\s(])#([\p{L}\p{N}_/-]{1,50})/gu, (_, a, t) => (/^\d+$/.test(t) ? `${a}#${t}` : `${a}<button type="button" class="ntag" data-act="nTag" data-id="${t}">#${t}</button>`)).replace(/\u0001(\d+)\u0002/g, (_, i) => kept[+i] || '');
  };
  const link = (u, t) => (u.startsWith('mailto:') ? esc(t) : `<a class="lnk" href="${esc(u.replace(/^http:/, 'https:'))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`);
  const items = (ls, c, bi) => {
    const rows = ls.map((l, i) => { const m = LIST.exec(l); return m ? { d: Math.floor(m[1].replace(/\t/g, '    ').length / 2), n: /\d/.test(m[2]), box: m[3] ? /x/i.test(m[3]) : null, t: m[4], i } : { more: l.trim(), i }; }); let at = 0;
    const level = (d) => { let h = '', num = false; const first = rows[at]; num = !!first?.n; while (at < rows.length) { const r = rows[at]; if (r.more !== undefined) { h += ' ' + inline(r.more, c); at++; continue; } if (r.d < d) break; if (r.d > d) { h += level(r.d); continue; } at++; let sub = ''; while (at < rows.length && (rows[at].more !== undefined || rows[at].d > d)) sub += rows[at].more !== undefined ? '<br>' + inline(rows[at++].more, c) : level(rows[at].d); h += r.box === null ? `<li>${inline(r.t, c)}${sub}</li>` : `<li class="box ${r.box ? 'done' : ''}"><input type="checkbox" data-nbox="${bi}:${r.i}" ${r.box ? 'checked' : ''} aria-label="${esc(r.t.slice(0, 80))}"><span>${inline(r.t, c)}</span>${sub}</li>`; } return num ? `<ol>${h}</ol>` : `<ul>${h}</ul>`; };
    return level(rows[0]?.d || 0);
  };
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((x) => x.replace(/\\\|/g, '|').trim());
  const COLOUR = { note: 'acc', info: 'acc', tip: 'pos', success: 'pos', question: 'sun', warning: 'sun', danger: 'bad', bug: 'bad', quote: 'mut' };
  // c: { find(name) -> id, query(kind, text) -> html }; bi: the number of the block, for its ticks
  const html = (b, c = {}, bi = 0) => {
    const ls = b.split('\n'), l0 = ls[0]; let m;
    if ((m = /^(```+|~~~+)\s*([\w-]*)/.exec(l0))) { const body = ls.slice(1, ls.at(-1).trim() === m[1] && ls.length > 1 ? -1 : undefined).join('\n'); if (['notes', 'tasks'].includes(m[2]) && c.query) return c.query(m[2], body); return `<div class="ncode"><button type="button" class="btn s" data-act="nCopyCode">${L('copy')}</button><pre><code>${esc(body)}</code></pre></div>`; }
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l0))) return `<h${Math.min(6, m[1].length + 1)} class="nh${m[1].length}">${inline(m[2], c)}</h${Math.min(6, m[1].length + 1)}>`;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(b.trim())) return '<hr>';
    if (LIST.test(l0)) return items(ls, c, bi);
    if (/^\s*\|/.test(l0) && ls.length > 1 && /^[\s|:-]+$/.test(ls[1]) && ls[1].includes('-')) { const al = cells(ls[1]).map((x) => (/^:-+:$/.test(x) ? 'center' : /-:$/.test(x) ? 'right' : '')), tr = (l, t) => '<tr>' + cells(l).map((x, i) => `<${t}${al[i] ? ` style="text-align:${al[i]}"` : ''}>${inline(x, c)}</${t}>`).join('') + '</tr>'; return `<div class="nscroll"><table class="ntab"><thead>${tr(l0, 'th')}</thead><tbody>${ls.slice(2, 1000).map((l) => tr(l, 'td')).join('')}</tbody></table></div>`; }
    if (/^>/.test(l0)) { const t = ls.map((l) => l.replace(/^>\s?/, '')); m = /^\[!(\w{1,20})\]([-+]?)\s*(.*)$/.exec(t[0]); if (!m) return `<blockquote>${body(t.join('\n'), c)}</blockquote>`; const h = body(t.slice(1).join('\n'), c), k = COLOUR[m[1].toLowerCase()] || 'acc', name = inline(m[3] || m[1], c); return m[2] ? `<details class="ncall ${k}" ${m[2] === '+' ? 'open' : ''}><summary>${name}</summary>${h}</details>` : `<div class="ncall ${k}"><b>${name}</b>${h}</div>`; }
    return `<p>${ls.map((l) => inline(l, c)).join('<br>')}</p>`;
  };
  let deep = 0; const body = (text, c) => { if (deep > 6) return `<p>${esc(text)}</p>`; deep++; try { return blocks(text).map((b) => html(b, { ...c, query: null }).replace(/ data-nbox="[^"]*"/g, ' disabled')).join(''); } finally { deep--; } };
  const links = (t) => [...new Set([...String(t).matchAll(/\[\[([^\]\n|#]{1,200})/g)].map((m) => m[1].trim()))], tags = (t) => [...new Set([...String(t).replace(/```[\s\S]*?```|`[^`\n]*`/g, '').matchAll(/(?:^|[\s(])#([\p{L}\p{N}_/-]{1,50})/gu)].map((m) => m[1]).filter((x) => !/^\d+$/.test(x)))];
  const plain = (t) => String(t).replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/!\[[^\][]*\]\([^()]*\)/g, '').replace(/\[\[([^\][|]*\|)?([^\][|]*)\]\]/g, '$2').replace(/\[([^\][]*)\]\([^()]*\)/g, '$1').replace(/^[ \t]*[-*+] \[[ xX]\] |^> ?\[!\w{1,20}\][-+]?/gm, '').replace(/[#>*_`~=|-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { blocks, props, html, links, tags, plain, LIST };
})();
