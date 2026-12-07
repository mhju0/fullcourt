/* b2-strip page: not found. The strip runs out: no game on this line. */
(function () {
  "use strict";
  const { href, shell } = B2;
  function render() {
    document.title = "Page not found · FullCourt";
    let svg = `<svg viewBox="0 0 240 40" aria-hidden="true" focusable="false"><line class="s-base" x1="6" y1="24" x2="150" y2="24"/><line class="s-none" x1="150" y1="24" x2="234" y2="24"/>`;
    for (const x of [30, 54, 102, 126]) svg += `<circle class="s-dot" cx="${x}" cy="24" r="5"/>`;
    svg += `<circle class="s-ring" cx="222" cy="24" r="6.5" style="stroke-dasharray:3 3"/></svg>`;
    shell(`<div class="lede"><h1>This page isn't on the schedule.</h1>
        <p class="sub">The link may be old, or the address has a typo. Everything on FullCourt is one of the pages below.</p></div>
      <div class="lost">${svg}<p class="note">Nothing at this address.</p></div>
      <div class="ways"><a class="btn" href="${href("index.html")}">Tonight's games</a><a class="btn" href="${href("team.html")}">Teams</a><a class="btn" href="${href("sitemap.html")}">Site map</a></div>`);
  }
  B2.pages["404"] = render;
})();
