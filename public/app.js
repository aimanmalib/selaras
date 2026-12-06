// Headline word swap and the ledger page drawn behind the phone. Canvas 2D only, no filters (WebKit).
(function () {
  "use strict";
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-swap]").forEach(function (s) {
    var kids = Array.prototype.slice.call(s.children), i = 0;
    if (!still && kids.length > 1) setInterval(function () { kids[i].classList.remove("on"); i = (i + 1) % kids.length; kids[i].classList.add("on"); }, 2400);
  });
  var cv = document.getElementById("kanvas-lejar");
  if (!cv) return;
  var cx = cv.getContext("2d"), ink, line, accent, refuse, muted;
  // Colour tokens are read again until the stylesheet has applied; an early read returns empty strings (seen in WebKit).
  function cols() {
    var css = getComputedStyle(document.documentElement), tok = function (n) { return css.getPropertyValue(n).trim(); };
    ink = tok("--ink"); line = tok("--line"); accent = tok("--accent"); refuse = tok("--refuse"); muted = tok("--muted");
  }
  // Labels and amounts come from the page (locales + config), so /ms draws Malay and the prices match the rules.
  var data = JSON.parse(cv.getAttribute("data-lejar") || "{}"), rows = data.baris || [], pad = 0, colW = 0;
  rows.forEach(function (r) { pad = Math.max(pad, r[0].length + 2); });
  var w = 0, h = 0, t0 = performance.now();
  function pad1(x) { while (x.length < pad) x += " "; return x; }
  function size() { colW = 0; var r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; w = r.width; h = r.height; cv.width = w * d; cv.height = h * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  function draw(now) {
    var t = still ? 1e9 : now - t0, lh = 44, top = 56, left = 40, y;
    if (!accent) cols();
    cx.clearRect(0, 0, w, h);
    cx.strokeStyle = line; cx.lineWidth = 1;
    for (y = top; y < h; y += lh) { cx.beginPath(); cx.moveTo(0, y + .5); cx.lineTo(w, y + .5); cx.stroke(); }
    cx.strokeStyle = accent; cx.beginPath(); cx.moveTo(left - 12.5, 0); cx.lineTo(left - 12.5, h); cx.stroke();
    cx.font = "500 13px 'Geist Mono', monospace"; cx.fillStyle = muted; cx.fillText(data.tajuk || "", left, 34);
    if (!colW) rows.forEach(function (r) { colW = Math.max(colW, cx.measureText(pad1(r[0]) + r[1]).width); });
    var cycle = rows.length * 900 + 2400, k = t % cycle;
    rows.forEach(function (r, i) {
      var start = i * 900, p = Math.min(1, Math.max(0, (k - start) / 600)); if (p <= 0) return;
      var yy = top + lh * (i + 1) - 14, txt = pad1(r[0]) + r[1];
      cx.fillStyle = ink; cx.font = "400 13px 'Geist Mono', monospace";
      cx.fillText(txt.slice(0, Math.ceil(txt.length * p)), left, yy);
      if (p < 1) return;
      // The stamp is as wide as its label and the amount column moves left when the canvas is narrow,
      // so the stamp never runs past the right edge (phones, and the longer Malay labels).
      var label = r[3] ? data.ok : data.had;
      cx.font = "800 12px Figtree, sans-serif"; var sw = cx.measureText(label).width + 16;
      cx.font = "400 13px 'Geist Mono', monospace";
      var ax = Math.min(left + colW + 64, w - sw - 26); cx.textAlign = "right"; cx.fillText(r[2], ax, yy); cx.textAlign = "left";
      var s = Math.min(1, (k - start - 600) / 220); if (s <= 0) return;
      var sc = 1.6 - .6 * s, col = r[3] ? accent : refuse;
      cx.save(); cx.translate(ax + 14, yy - 5); cx.rotate(-.09); cx.scale(sc, sc); cx.globalAlpha = Math.min(1, s * 1.4);
      cx.strokeStyle = col; cx.fillStyle = col; cx.lineWidth = 2.5; cx.strokeRect(0, -11, sw, 22);
      cx.font = "800 12px Figtree, sans-serif"; cx.fillText(label, 8, 5); cx.restore();
    });
    if (!still) requestAnimationFrame(draw);
  }
  size(); if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else addEventListener("resize", size); requestAnimationFrame(draw);
})();
// /cuba: start a run, then poll its job every tinjau ms until it ends. Text goes in with textContent only.
(function () {
  "use strict";
  var f = document.querySelector("[data-cuba]");
  if (!f || !window.fetch) return;
  var btn = f.querySelector("[data-cuba-butang]"), status = f.querySelector("[data-status]"), every = +f.getAttribute("data-tinjau") || 2000;
  var notis = document.querySelector("[data-notis]");
  function say(k) { status.textContent = f.getAttribute("data-t-" + k) || ""; }
  function show(j) {
    j.langkah.forEach(function (l) {
      var li = document.querySelector('[data-langkah="' + l.id + '"]');
      if (!li) return;
      li.setAttribute("data-keadaan", l.keadaan);
      var out = li.querySelector("[data-hasil]");
      out.textContent = "";
      if (!l.teks) return;
      if (l.pautan && /^(https:\/\/|\/)/.test(l.pautan)) { var a = document.createElement("a"); a.href = l.pautan; a.textContent = l.teks; out.appendChild(a); }
      else out.textContent = l.teks;
    });
    if (j.notis) { notis.querySelector("[data-notis-ms]").textContent = j.notis.ms; notis.querySelector("[data-notis-en]").textContent = j.notis.en; notis.hidden = false; }
  }
  function poll(url) {
    fetch(url, { headers: { accept: "application/json" }, cache: "no-store" }).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (j) {
      show(j);
      if (j.status === "jalan") return setTimeout(function () { poll(url); }, every);
      say(j.status === "siap" ? "siap" : "gagal"); btn.disabled = false;
    }).catch(function () { say("ralat"); btn.disabled = false; });
  }
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    btn.disabled = true; say("jalan"); notis.hidden = true;
    document.querySelectorAll("[data-langkah]").forEach(function (li) { li.setAttribute("data-keadaan", "tunggu"); li.querySelector("[data-hasil]").textContent = ""; });
    fetch(f.action, { method: "POST", headers: { accept: "application/json" } }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) { status.textContent = j.ralat || ""; btn.disabled = false; return; } poll(j.tinjau); });
    }).catch(function () { say("ralat"); btn.disabled = false; });
  });
})();
// Demo film: play/pause from our own button. No native controls, because WebKit's control bar injects a <style>
// that the page policy refuses. Without script the button is a plain link to the video file.
(function () {
  "use strict";
  var v = document.querySelector("[data-filem]"), b = document.querySelector("[data-filem-main]");
  if (!v || !b) return;
  var box = b.parentNode;
  function set(on) {
    if (on) box.setAttribute("data-main", ""); else box.removeAttribute("data-main");
    b.setAttribute("aria-label", b.getAttribute(on ? "data-jeda" : "data-main"));
  }
  function toggle(e) { if (e) e.preventDefault(); if (v.paused || v.ended) v.play(); else v.pause(); }
  b.addEventListener("click", toggle);
  v.addEventListener("click", function () { toggle(); });
  v.addEventListener("play", function () { set(true); });
  v.addEventListener("pause", function () { set(false); });
  v.addEventListener("ended", function () { set(false); });
})();
