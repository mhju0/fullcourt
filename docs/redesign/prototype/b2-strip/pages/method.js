/* b2-strip page: method (one "Behind the data" article per topic, ?topic=<slug>) */
(function () {
  "use strict";
  const { esc, href, shell, Q } = B2;
  const D = window.B2DATA.methodTopics;

  // Article copy carries "@page", "@page#hash" and "@method?topic=slug" link tokens; turn them into prototype hrefs.
  const links = (h) => h.replace(/href="@([a-z-]+)(?:\?topic=([a-z-]+))?(#[a-z-]+)?"/g, (m, p, t, hash) => {
    if (p === "method") return `href="${esc(href("method.html", { topic: t }))}"`;
    return `href="${esc(href(p + ".html", null, hash))}"`;
  });
  // "42.4% (4,527 / 10,670)": the rate on one line, its counts beneath.
  const cell = (c) => { const m = /^(.+?) \((.+)\)$/.exec(c); const f = (x) => esc(x).replace(/ \/ /g, "\u00a0/\u00a0"); return m ? `${f(m[1])}<small>(${f(m[2])})</small>` : f(c); };
  const tbl = (t) => {
    const txt = t.left ? " txt" : "";
    return `<div class="tbl-wrap${txt}" tabindex="0" role="group" aria-label="${esc(t.cap)}, scrolls sideways"><table><caption>${esc(t.cap)}</caption>
      <thead><tr>${t.head.map((h, i) => `<th scope="col"${i === 0 ? ' class="l"' : ""}>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row" class="l">${esc(c)}</th>` : `<td>${cell(c)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  };
  const block = (b) => {
    if (typeof b === "string") return `<p>${links(b)}</p>`;
    if (b.h3) return `<h3>${esc(b.h3)}</h3>`;
    if (b.pre) return `<pre class="fm" tabindex="0" aria-label="Formula, scrolls sideways"><code>${esc(b.pre)}</code></pre>`;
    if (b.ul) return `<ul class="never plain">${b.ul.map((x) => `<li>${links(x)}</li>`).join("")}</ul>`;
    if (b.note) return `<p class="note">${links(b.note)}</p>`;
    if (b.facts) return `<dl class="facts">${b.facts.map(([l, v, n]) => `<div><dt>${esc(l)}</dt><dd><b>${esc(v)}</b><span>${esc(n)}</span></dd></div>`).join("")}</dl>`;
    if (b.table) return tbl(b.table);
    return "";
  };

  function pageMethod() {
    const raw = Q.get("topic") || "";
    const slug = D.alias[raw] || raw;
    const a = D.topics[slug];
    const back = `<a class="textlink back" href="${esc(href("methods.html"))}"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M14 8H3M7 4 3 8l4 4"/></svg>How it’s measured</a>`;
    if (!a) {
      document.title = "Method not found · FullCourt";
      shell(`<div class="mtop">${back}</div>
        <div class="lede"><h1>We don’t have a method article called “${esc(raw || "that")}”.</h1>
          <p class="sub">It may have been renamed. Every method article is listed on the hub page.</p></div>
        <p class="mnf"><a class="btn" href="${esc(href("methods.html"))}">See all method articles</a></p>
        <ul class="never plain mnf-l">${D.order.map((k) => `<li><a class="textlink" href="${esc(href("method.html", { topic: k }))}">${esc(D.topics[k].nav)}</a></li>`).join("")}</ul>`);
      return;
    }
    document.title = `${a.nav} · How it’s measured · FullCourt`;
    const toc = a.sections.map((s) => [s.id, s.h]).concat([["shows-up", "Where this shows up"], ["sources", "Sources"]]);
    const idx = D.order.indexOf(slug), nxt = D.topics[D.order[idx + 1]];
    shell(`<div class="mtop">${back}</div>
      <div class="lede"><h1>${esc(a.h1)}</h1><p class="sub">${esc(a.sub)}</p></div>
      <p class="honest"><b>Keep in mind.</b> ${esc(a.keep)}</p>
      <div class="mlayout">
      <nav class="toc" aria-label="On this page"><details${matchMedia("(min-width: 62rem)").matches ? " open" : ""}><summary>On this page</summary><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join("")}</ol></details></nav>
      <div class="mbody">
      ${a.sections.map((s) => `<section id="${s.id}" aria-labelledby="${s.id}-h"><h2 id="${s.id}-h">${esc(s.h)}</h2>${s.b.map(block).join("")}</section>`).join("")}
      <section id="shows-up" aria-labelledby="shows-up-h"><h2 id="shows-up-h">Where this shows up</h2>
        <ul class="wsl">${a.where.map(([t, p, hash]) => `<li><a href="${esc(href(p, null, hash))}">${esc(t)}<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 8h11M9 4l4 4-4 4"/></svg></a></li>`).join("")}</ul></section>
      <section id="sources" aria-labelledby="sources-h"><h2 id="sources-h">Sources</h2>
        <ul class="never plain">${a.sources.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="chip-ill">Copy and figures from the site’s “Behind the data” article, ${esc(a.source.replace(/^real:/, ""))}</p></section>
      <div class="mfoot">${back}${nxt ? `<a class="textlink" href="${esc(href("method.html", { topic: D.order[idx + 1] }))}">Next: ${esc(nxt.nav)}<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 8h11M9 4l4 4-4 4"/></svg></a>` : ""}</div>
      </div></div>`);
  }
  B2.pages["method"] = pageMethod;
})();
