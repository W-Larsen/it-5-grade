#!/usr/bin/env node
/* Trains the lesson-5 doodle network on the Quick, Draw! subset from fetch.js (no dependencies).
   Same architecture as shared/doodle/doodle-net.js; float training, int8 export.
   Three states for the page switch «Скільки бачив Біт»: novice (100 drawings), student (1 000), master (all).
   Output: shared/doodle/model.js. Usage: node tools/doodle/train.js [masterEpochs=6]
   Uses worker threads: each one computes gradients for a slice of the batch. */
"use strict";
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { CLASSES } = require("./classes.js");

const S = 28, C1 = 8, C2 = 16, H = 64, K = CLASSES.length;
const PER = 6000, TRAIN = 5000;             // per class: first 5000 train, last 1000 held out
const SHAPES = {                             // name: length
  c1w: C1 * 9, c1b: C1, c2w: C2 * C1 * 9, c2b: C2,
  f1w: H * C2 * 7 * 7, f1b: H, f2w: K * H, f2b: K
};
const NAMES = Object.keys(SHAPES);
const OFF = {}; let NP = 0;
for (const n of NAMES) { OFF[n] = NP; NP += SHAPES[n]; }
const DATA = path.join(__dirname, "data");

function loadData() {
  const buf = new Uint8Array(K * PER * 784);
  CLASSES.forEach((c, i) => {
    const b = fs.readFileSync(path.join(DATA, c.id + ".bin"));
    if (b.length < PER * 784) throw new Error(c.id + ": not enough data, run fetch.js");
    buf.set(b.subarray(0, PER * 784), i * PER * 784);
  });
  return buf;
}

/* ---------- per-sample forward + backward (float) ---------- */
function makeNet(P) {
  const v = {};
  for (const n of NAMES) v[n] = P.subarray(OFF[n], OFF[n] + SHAPES[n]);
  return v;
}

/* conv 3×3 pad 1 → max-pool 2 → ReLU; keeps argmax for backward */
function convF(inp, cin, n, w, b, cout, out, arg, tmp) {
  const m = n / 2;
  for (let o = 0; o < cout; o++) {
    tmp.fill(b[o]);
    for (let c = 0; c < cin; c++) {
      const ib = c * n * n, wb = (o * cin + c) * 9;
      for (let ky = 0; ky < 3; ky++) for (let kx = 0; kx < 3; kx++) {
        const wv = w[wb + ky * 3 + kx], dy = ky - 1, dx = kx - 1;
        const y0 = Math.max(0, -dy), y1 = Math.min(n, n - dy), x0 = Math.max(0, -dx), x1 = Math.min(n, n - dx);
        for (let y = y0; y < y1; y++) {
          const row = ib + (y + dy) * n + dx, trow = y * n;
          for (let x = x0; x < x1; x++) tmp[trow + x] += wv * inp[row + x];
        }
      }
    }
    const ob = o * m * m;
    for (let py = 0; py < m; py++) for (let px = 0; px < m; px++) {
      let i0 = py * 2 * n + px * 2, best = i0;
      if (tmp[i0 + 1] > tmp[best]) best = i0 + 1;
      if (tmp[i0 + n] > tmp[best]) best = i0 + n;
      if (tmp[i0 + n + 1] > tmp[best]) best = i0 + n + 1;
      const v = tmp[best];
      out[ob + py * m + px] = v > 0 ? v : 0;
      arg[ob + py * m + px] = best;
    }
  }
}
/* backward of convF: dOut over pooled outputs → dW, dB, and dIn (if given) */
function convB(inp, cin, n, w, cout, out, arg, dOut, dW, dB, dIn) {
  const m = n / 2;
  for (let o = 0; o < cout; o++) {
    const ob = o * m * m;
    for (let p = 0; p < m * m; p++) {
      if (out[ob + p] <= 0) continue;
      const g = dOut[ob + p]; if (g === 0) continue;
      const z = arg[ob + p], y = (z / n) | 0, x = z - y * n;
      dB[o] += g;
      for (let c = 0; c < cin; c++) {
        const ib = c * n * n, wb = (o * cin + c) * 9;
        for (let ky = 0; ky < 3; ky++) {
          const yy = y + ky - 1; if (yy < 0 || yy >= n) continue;
          for (let kx = 0; kx < 3; kx++) {
            const xx = x + kx - 1; if (xx < 0 || xx >= n) continue;
            dW[wb + ky * 3 + kx] += g * inp[ib + yy * n + xx];
            if (dIn) dIn[ib + yy * n + xx] += g * w[wb + ky * 3 + kx];
          }
        }
      }
    }
  }
}

function worker() {
  const { pSab, gSab, dataSab } = workerData;
  const P = new Float32Array(pSab), G = new Float32Array(gSab), data = new Uint8Array(dataSab);
  const net = makeNet(P), grad = makeNet(G);
  const x = new Float32Array(784), a1 = new Float32Array(C1 * 196), r1 = new Int32Array(C1 * 196);
  const a2 = new Float32Array(C2 * 49), r2 = new Int32Array(C2 * 49), hid = new Float32Array(H), lg = new Float64Array(K);
  const t28 = new Float32Array(784), t14 = new Float32Array(196);
  const dh = new Float32Array(H), da2 = new Float32Array(C2 * 49), da1 = new Float32Array(C1 * 196);
  parentPort.on("message", ({ items, augment }) => {
    G.fill(0);
    let loss = 0, correct = 0;
    for (let it = 0; it < items.length; it += 3) {
      const idx = items[it], sx = augment ? items[it + 1] : 0, sy = augment ? items[it + 2] : 0;
      const cls = (idx / PER) | 0, base = idx * 784;
      x.fill(0);
      for (let y = 0; y < S; y++) {
        const yy = y - sy; if (yy < 0 || yy >= S) continue;
        for (let xx = 0; xx < S; xx++) {
          const sx2 = xx - sx; if (sx2 < 0 || sx2 >= S) continue;
          x[y * S + xx] = data[base + yy * S + sx2] / 255;
        }
      }
      convF(x, 1, 28, net.c1w, net.c1b, C1, a1, r1, t28);
      convF(a1, C1, 14, net.c2w, net.c2b, C2, a2, r2, t14);
      for (let o = 0; o < H; o++) {
        let s = net.f1b[o]; const wb = o * 784;
        for (let i = 0; i < 784; i++) s += net.f1w[wb + i] * a2[i];
        hid[o] = s > 0 ? s : 0;
      }
      let mx = -Infinity;
      for (let o = 0; o < K; o++) {
        let s = net.f2b[o]; const wb = o * H;
        for (let i = 0; i < H; i++) s += net.f2w[wb + i] * hid[i];
        lg[o] = s; if (s > mx) mx = s;
      }
      let sum = 0, best = 0;
      for (let o = 0; o < K; o++) { lg[o] = Math.exp(lg[o] - mx); sum += lg[o]; if (lg[o] > lg[best]) best = o; }
      loss -= Math.log(lg[cls] / sum + 1e-9);
      if (best === cls) correct++;
      /* backward */
      dh.fill(0);
      for (let o = 0; o < K; o++) {
        const g = lg[o] / sum - (o === cls ? 1 : 0), wb = o * H;
        grad.f2b[o] += g;
        for (let i = 0; i < H; i++) { grad.f2w[wb + i] += g * hid[i]; dh[i] += g * net.f2w[wb + i]; }
      }
      da2.fill(0);
      for (let o = 0; o < H; o++) {
        if (hid[o] <= 0) continue;
        const g = dh[o], wb = o * 784;
        grad.f1b[o] += g;
        for (let i = 0; i < 784; i++) { grad.f1w[wb + i] += g * a2[i]; da2[i] += g * net.f1w[wb + i]; }
      }
      da1.fill(0);
      convB(a1, C1, 14, net.c2w, C2, a2, r2, da2, grad.c2w, grad.c2b, da1);
      convB(x, 1, 28, net.c1w, C1, a1, r1, da1, grad.c1w, grad.c1b, null);
    }
    parentPort.postMessage({ loss, correct });
  });
}

/* ---------- main: Adam over worker gradients ---------- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

async function trainState({ name, perClass, epochs, seed }, dataSab, nWorkers) {
  const rand = rng(seed);
  const pSab = new SharedArrayBuffer(NP * 4), P = new Float32Array(pSab);
  const net = makeNet(P);
  const he = (arr, fanIn) => { for (let i = 0; i < arr.length; i++) { const u = rand() + 1e-9, v = rand(); arr[i] = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * Math.sqrt(2 / fanIn); } };
  he(net.c1w, 9); he(net.c2w, C1 * 9); he(net.f1w, 784); he(net.f2w, H);
  const gSabs = [], workers = [];
  for (let i = 0; i < nWorkers; i++) {
    gSabs.push(new SharedArrayBuffer(NP * 4));
    workers.push(new Worker(__filename, { workerData: { pSab, gSab: gSabs[i], dataSab } }));
  }
  const Gs = gSabs.map(s => new Float32Array(s));
  const m = new Float32Array(NP), v = new Float32Array(NP);
  const ids = [];
  for (let c = 0; c < K; c++) for (let i = 0; i < perClass; i++) ids.push(c * PER + i);
  const batch = 64, steps = Math.ceil(ids.length / batch);
  const lr0 = 0.002, b1 = 0.9, b2 = 0.999; let t = 0;
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    const lr = lr0 * (ep < epochs * 0.6 ? 1 : ep < epochs * 0.85 ? 0.3 : 0.1);
    let loss = 0, correct = 0;
    for (let s = 0; s < steps; s++) {
      const chunk = ids.slice(s * batch, (s + 1) * batch);
      const parts = workers.map(() => []);
      chunk.forEach((id, k) => parts[k % nWorkers].push(id, Math.round(rand() * 2 - 1), Math.round(rand() * 2 - 1)));
      const res = await Promise.all(workers.map((w, k) => new Promise(r => { w.once("message", r); w.postMessage({ items: parts[k], augment: true }); })));
      res.forEach(r => { loss += r.loss; correct += r.correct; });
      t++;
      const n = chunk.length, c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t);
      for (let i = 0; i < NP; i++) {
        let g = 0; for (let k = 0; k < nWorkers; k++) g += Gs[k][i];
        g /= n;
        m[i] = b1 * m[i] + (1 - b1) * g; v[i] = b2 * v[i] + (1 - b2) * g * g;
        P[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8);
      }
    }
    if (epochs <= 10 || ep % 10 === 9 || ep === epochs - 1)
      console.log(`${name} epoch ${ep + 1}/${epochs}: loss ${(loss / ids.length).toFixed(3)}, train acc ${(100 * correct / ids.length).toFixed(1)}%`);
  }
  await Promise.all(workers.map(w => w.terminate()));
  return Float32Array.from(P);
}

/* int8 per tensor */
function exportState(P) {
  const layers = {};
  for (const n of NAMES) {
    const a = P.subarray(OFF[n], OFF[n] + SHAPES[n]);
    let mx = 0; for (const x of a) mx = Math.max(mx, Math.abs(x));
    const scale = mx / 127 || 1, q = new Int8Array(a.length);
    for (let i = 0; i < a.length; i++) q[i] = Math.round(a[i] / scale);
    layers[n] = { scale: +scale.toPrecision(6), q: Buffer.from(q.buffer).toString("base64") };
  }
  return { layers };
}

function evaluate(state, data) {
  const DN = require("../../shared/doodle/doodle-net.js");
  const net = DN.decode(state), x = new Float32Array(784);
  let ok = 0, top3 = 0, n = 0;
  for (let c = 0; c < K; c++) for (let i = TRAIN; i < PER; i++) {
    const base = (c * PER + i) * 784;
    for (let j = 0; j < 784; j++) x[j] = data[base + j] / 255;
    const t = DN.top(DN.forward(net, x).probs, 3);
    if (t[0] === c) ok++; if (t.includes(c)) top3++; n++;
  }
  return { acc: ok / n, top3: top3 / n };
}

async function main() {
  const masterEpochs = Number(process.argv[2]) || 6;
  const raw = loadData(), dataSab = new SharedArrayBuffer(raw.length);
  new Uint8Array(dataSab).set(raw);
  const nWorkers = Math.max(1, Math.min(16, os.cpus().length - 2));
  const plan = [
    { name: "novice", seen: K, perClass: 1, epochs: 300, seed: 11 },
    { name: "student", seen: 1000, perClass: 50, epochs: 40, seed: 12 },
    { name: "master", seen: K * TRAIN, perClass: TRAIN, epochs: masterEpochs, seed: 13 }
  ];
  const states = [];
  for (const p of plan) {
    const t0 = Date.now();
    const P = await trainState(p, dataSab, nWorkers);
    const st = exportState(P), ev = evaluate(st, raw);
    console.log(`${p.name}: held-out top-1 ${(100 * ev.acc).toFixed(1)}%, top-3 ${(100 * ev.top3).toFixed(1)}% (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    states.push({ key: p.name, seen: p.seen, acc: +ev.acc.toFixed(3), top3: +ev.top3.toFixed(3), layers: st.layers });
  }
  const model = {
    source: "Quick, Draw! dataset, Google, CC BY 4.0 — https://github.com/googlecreativelab/quickdraw-dataset",
    classes: CLASSES,
    states
  };
  const out = path.join(__dirname, "..", "..", "shared", "doodle", "model.js");
  fs.writeFileSync(out,
    "/* Generated by tools/doodle/train.js — do not edit. Weights of the lesson-5 doodle network (int8, base64).\n" +
    "   Trained on the Quick, Draw! dataset (Google, CC BY 4.0). */\n" +
    "var DOODLE_MODEL = " + JSON.stringify(model) + ";\n" +
    "if (typeof module !== \"undefined\" && module.exports) module.exports = DOODLE_MODEL;\n");
  console.log("wrote", out, (fs.statSync(out).size / 1024).toFixed(0), "KB");
}

if (isMainThread) main().catch(e => { console.error(e); process.exit(1); });
else worker();
