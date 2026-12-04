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
  var cx = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
  var tok = function (n) { return css.getPropertyValue(n).trim(); };
  var ink = tok("--ink"), line = tok("--line"), accent = tok("--accent"), refuse = tok("--refuse"), muted = tok("--muted");
  var rows = [
    ["quote", "ig posts", "0.005", 1], ["pay", "x402 > buy", "0.005", 1], ["propose", "notice BM+EN", "", 1],
    ["quote", "deep read", "0.007", 0], ["approve", "owner", "", 1], ["vault", "token fill", "", 1],
    ["save", "notice", "", 1], ["verify", "public api", "", 1], ["receipt", "celo 42220", "", 1]
  ];
  var w = 0, h = 0, t0 = performance.now();
  function size() { var r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; w = r.width; h = r.height; cv.width = w * d; cv.height = h * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  function draw(now) {
    var t = still ? 1e9 : now - t0, lh = 44, top = 56, left = 40, y;
    cx.clearRect(0, 0, w, h);
    cx.strokeStyle = line; cx.lineWidth = 1;
    for (y = top; y < h; y += lh) { cx.beginPath(); cx.moveTo(0, y + .5); cx.lineTo(w, y + .5); cx.stroke(); }
    cx.strokeStyle = accent; cx.beginPath(); cx.moveTo(left - 12.5, 0); cx.lineTo(left - 12.5, h); cx.stroke();
    cx.font = "500 13px 'Geist Mono', monospace"; cx.fillStyle = muted; cx.fillText("selaras / ledger", left, 34);
    var cycle = rows.length * 900 + 2400, k = t % cycle;
    rows.forEach(function (r, i) {
      var start = i * 900, p = Math.min(1, Math.max(0, (k - start) / 600)); if (p <= 0) return;
      var yy = top + lh * (i + 1) - 14, txt = (r[0] + "         ").slice(0, 9) + r[1];
      cx.fillStyle = ink; cx.font = "400 13px 'Geist Mono', monospace";
      cx.fillText(txt.slice(0, Math.ceil(txt.length * p)), left, yy);
      if (p < 1) return;
      var ax = left + 215; cx.textAlign = "right"; cx.fillText(r[2], ax, yy); cx.textAlign = "left";
      var s = Math.min(1, (k - start - 600) / 220); if (s <= 0) return;
      var sc = 1.6 - .6 * s, col = r[3] ? accent : refuse;
      cx.save(); cx.translate(ax + 14, yy - 5); cx.rotate(-.09); cx.scale(sc, sc); cx.globalAlpha = Math.min(1, s * 1.4);
      cx.strokeStyle = col; cx.fillStyle = col; cx.lineWidth = 2.5; cx.strokeRect(0, -11, 62, 22);
      cx.font = "800 12px Figtree, sans-serif"; cx.fillText(r[3] ? "OK" : "LIMIT", 8, 5); cx.restore();
    });
    if (!still) requestAnimationFrame(draw);
  }
  size(); addEventListener("resize", size); requestAnimationFrame(draw);
})();
