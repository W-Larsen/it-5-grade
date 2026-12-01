/* DoodleNet — a small ready-trained neural network that guesses doodles (lesson 5).
   Trained offline by tools/doodle/train.js on the open Quick, Draw! dataset (Google, CC BY 4.0);
   the page only runs it, locally: nothing is sent anywhere.
   Works in the browser (window.DoodleNet) and in Node (require).

   rasterize(strokes)  -> Float32Array(784): strokes [[{x,y}|[x,y], ...], ...] drawn like the dataset
                          (centred, longest side ≈ 25 px of 28, line ≈ 2 px, values 0..1)
   decode(state)       -> network weights (Float32Array) from a stored state (int8 + scale, base64)
   forward(net, input) -> { probs: Float32Array(20), hidden: Float32Array(64) }
   Architecture: conv 3×3×8 → pool → conv 3×3×16 → pool → dense 64 → dense N (softmax). */
(function (root) {
"use strict";

var S = 28, C1 = 8, C2 = 16, H = 64;

/* ---------- drawing → 28×28 like the dataset ---------- */
function pt(p) { return Array.isArray(p) ? { x: p[0], y: p[1] } : p; }

/* Distance from (px,py) to segment a–b, squared. */
function segDist2(px, py, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = 0;
  if (l2 > 0) t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  var qx = ax + t * dx - px, qy = ay + t * dy - py;
  return qx * qx + qy * qy;
}

function rasterize(strokes, opts) {
  opts = opts || {};
  var box = opts.box || 24.2, half = (opts.width || 1.9) / 2, sub = 4;
  var out = new Float32Array(S * S);
  var lines = strokes.map(function (s) { return s.map(pt); }).filter(function (s) { return s.length > 0; });
  if (!lines.length) return out;
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  lines.forEach(function (s) { s.forEach(function (p) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }); });
  var k = box / Math.max(x1 - x0, y1 - y0, 1e-6);
  var ox = S / 2 - (x0 + x1) / 2 * k, oy = S / 2 - (y0 + y1) / 2 * k;
  /* segments in 28-px space; a single dot becomes a zero-length segment */
  var segs = [];
  lines.forEach(function (s) {
    var prev = null;
    s.forEach(function (p) {
      var q = { x: p.x * k + ox, y: p.y * k + oy };
      if (!prev) { prev = q; segs.push([q.x, q.y, q.x, q.y]); return; }
      if (Math.abs(q.x - prev.x) + Math.abs(q.y - prev.y) < 0.35) return;
      segs.push([prev.x, prev.y, q.x, q.y]); prev = q;
    });
  });
  var h2 = half * half, r = half + 1;
  for (var i = 0; i < segs.length; i++) {
    var sg = segs[i];
    var gx0 = Math.max(0, Math.floor(Math.min(sg[0], sg[2]) - r)), gx1 = Math.min(S - 1, Math.ceil(Math.max(sg[0], sg[2]) + r));
    var gy0 = Math.max(0, Math.floor(Math.min(sg[1], sg[3]) - r)), gy1 = Math.min(S - 1, Math.ceil(Math.max(sg[1], sg[3]) + r));
    for (var y = gy0; y <= gy1; y++) for (var x = gx0; x <= gx1; x++) {
      var idx = y * S + x;
      if (out[idx] >= 1) continue;
      var hit = 0;
      for (var sy = 0; sy < sub; sy++) for (var sx = 0; sx < sub; sx++) {
        if (segDist2(x + (sx + 0.5) / sub, y + (sy + 0.5) / sub, sg[0], sg[1], sg[2], sg[3]) <= h2) hit++;
      }
      out[idx] = Math.max(out[idx], hit / (sub * sub));
    }
  }
  return out;
}

/* ---------- stored state → weights ---------- */
function b64bytes(s) {
  if (typeof atob === "function") {
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  return new Uint8Array(Buffer.from(s, "base64"));
}
function tensor(t) {
  var bytes = b64bytes(t.q), out = new Float32Array(bytes.length);
  for (var i = 0; i < bytes.length; i++) out[i] = (bytes[i] << 24 >> 24) * t.scale;
  return out;
}
function decode(state) {
  var L = state.layers, net = {};
  Object.keys(L).forEach(function (k) { net[k] = tensor(L[k]); });
  net.classes = net.f2b.length;
  return net;
}

/* ---------- forward pass ---------- */
/* conv 3×3, padding 1, then ReLU and 2×2 max-pool. in: [cin][n][n] → out: [cout][n/2][n/2] */
function convPool(inp, cin, n, w, b, cout) {
  var m = n / 2, out = new Float32Array(cout * m * m), tmp = new Float32Array(n * n);
  for (var o = 0; o < cout; o++) {
    tmp.fill(b[o]);
    for (var c = 0; c < cin; c++) {
      var ib = c * n * n, wb = (o * cin + c) * 9;
      for (var ky = 0; ky < 3; ky++) for (var kx = 0; kx < 3; kx++) {
        var wv = w[wb + ky * 3 + kx]; if (wv === 0) continue;
        var dy = ky - 1, dx = kx - 1;
        for (var y = Math.max(0, -dy); y < Math.min(n, n - dy); y++) {
          var row = ib + (y + dy) * n + dx, trow = y * n;
          for (var x = Math.max(0, -dx); x < Math.min(n, n - dx); x++) tmp[trow + x] += wv * inp[row + x];
        }
      }
    }
    var ob = o * m * m;
    for (var py = 0; py < m; py++) for (var px = 0; px < m; px++) {
      var i0 = (py * 2) * n + px * 2;
      var v = Math.max(tmp[i0], tmp[i0 + 1], tmp[i0 + n], tmp[i0 + n + 1]);
      out[ob + py * m + px] = v > 0 ? v : 0;
    }
  }
  return out;
}
function dense(inp, w, b, nout, relu) {
  var nin = inp.length, out = new Float32Array(nout);
  for (var o = 0; o < nout; o++) {
    var s = b[o], wb = o * nin;
    for (var i = 0; i < nin; i++) s += w[wb + i] * inp[i];
    out[o] = relu && s < 0 ? 0 : s;
  }
  return out;
}
function softmax(z) {
  var mx = -Infinity, sum = 0, out = new Float32Array(z.length), i;
  for (i = 0; i < z.length; i++) mx = Math.max(mx, z[i]);
  for (i = 0; i < z.length; i++) { out[i] = Math.exp(z[i] - mx); sum += out[i]; }
  for (i = 0; i < z.length; i++) out[i] /= sum;
  return out;
}
function forward(net, input) {
  var a1 = convPool(input, 1, S, net.c1w, net.c1b, C1);
  var a2 = convPool(a1, C1, S / 2, net.c2w, net.c2b, C2);
  var hidden = dense(a2, net.f1w, net.f1b, H, true);
  var logits = dense(hidden, net.f2w, net.f2b, net.classes, false);
  return { probs: softmax(logits), hidden: hidden };
}

/* Indices of the k most likely classes. */
function top(probs, k) {
  return Array.prototype.map.call(probs, function (p, i) { return i; })
    .sort(function (a, b) { return probs[b] - probs[a]; }).slice(0, k || 3);
}

var api = { SIZE: S, C1: C1, C2: C2, H: H, rasterize: rasterize, decode: decode, forward: forward, top: top, convPool: convPool };
if (typeof module !== "undefined" && module.exports) module.exports = api;
else root.DoodleNet = api;
})(typeof window !== "undefined" ? window : this);
