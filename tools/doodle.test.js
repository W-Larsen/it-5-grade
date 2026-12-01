"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DN = require("../shared/doodle/doodle-net.js");
const MODEL = require("../shared/doodle/model.js");
const GALLERY = require("../shared/doodle/gallery.js");

const ids = MODEL.classes.map(c => c.id);
const nets = Object.fromEntries(MODEL.states.map(s => [s.key, DN.decode(s)]));
const guess = (key, x) => ids[DN.top(DN.forward(nets[key], x).probs, 1)[0]];

test("rasterize: empty drawing is blank", () => {
  const x = DN.rasterize([]);
  assert.equal(x.length, 784);
  assert.ok(x.every(v => v === 0));
});

test("rasterize: drawing is scaled and centred like the dataset", () => {
  const x = DN.rasterize([[[10, 50], [500, 50]]]);           // long horizontal line, any canvas size
  let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
  x.forEach((v, i) => { if (v > 0.1) { const r = Math.floor(i / 28), c = i % 28; x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, r); y1 = Math.max(y1, r); } });
  assert.ok(x0 >= 0 && x0 <= 2 && x1 >= 25 && x1 <= 27, `x span ${x0}-${x1}`);
  assert.ok(y0 >= 12 && y1 <= 15, `y span ${y0}-${y1}`);
  assert.ok(x.every(v => v >= 0 && v <= 1));
  assert.deepEqual(DN.rasterize([[{ x: 10, y: 50 }, { x: 500, y: 50 }]]), x, "points as objects or pairs");
});

test("model: three states, more drawings seen → better", () => {
  assert.deepEqual(MODEL.states.map(s => s.key), ["novice", "student", "master"]);
  const [n, s, m] = MODEL.states;
  assert.ok(n.seen < s.seen && s.seen < m.seen);
  assert.ok(n.acc < s.acc && s.acc < m.acc, "accuracy grows with data");
  assert.ok(m.acc >= 0.85, `master accuracy ${m.acc}`);
  assert.equal(MODEL.classes.length, nets.master.classes);
});

test("model: master recognises simple hand-made drawings (rasterize matches training data)", () => {
  const circle = (cx, cy, r) => Array.from({ length: 25 }, (_, i) => [cx + r * Math.cos(i / 12 * Math.PI), cy + r * Math.sin(i / 12 * Math.PI)]);
  const drawings = {
    house: [[[50, 150], [50, 300], [250, 300], [250, 150], [50, 150]], [[40, 160], [150, 50], [260, 160]], [[130, 300], [130, 230], [170, 230], [170, 300]]],
    sun: [circle(150, 150, 50), ...Array.from({ length: 8 }, (_, i) => { const a = i / 4 * Math.PI; return [[150 + 70 * Math.cos(a), 150 + 70 * Math.sin(a)], [150 + 110 * Math.cos(a), 150 + 110 * Math.sin(a)]]; })],
    star: [[[150, 20], [185, 120], [290, 120], [205, 180], [240, 280], [150, 215], [60, 280], [95, 180], [10, 120], [115, 120], [150, 20]]],
    clock: [circle(150, 150, 100), [[150, 150], [150, 80]], [[150, 150], [200, 150]]],
    eyeglasses: [circle(80, 150, 50), circle(220, 150, 50), [[130, 150], [170, 150]]]
  };
  for (const [id, strokes] of Object.entries(drawings)) assert.equal(guess("master", DN.rasterize(strokes)), id);
});

test("gallery: 4 drawings per class, the master net knows them", () => {
  for (const id of ids) {
    assert.equal(GALLERY[id].length, 4, id);
    for (const b64 of GALLERY[id]) {
      const q = Buffer.from(b64, "base64"), x = new Float32Array(784);
      for (let j = 0; j < 784; j++) x[j] = ((j % 2 ? q[j >> 1] & 15 : q[j >> 1] >> 4) * 17) / 255;
      assert.equal(guess("master", x), id);
    }
  }
});

const DATA = path.join(__dirname, "doodle", "data");
test("model: held-out drawings (needs tools/doodle/fetch.js data)", { skip: !fs.existsSync(path.join(DATA, "cat.bin")) }, () => {
  let ok = 0, n = 0;
  ids.forEach(id => {
    const b = fs.readFileSync(path.join(DATA, id + ".bin"));
    for (let i = 5000; i < 6000; i += 10) {
      const x = new Float32Array(784);
      for (let j = 0; j < 784; j++) x[j] = b[i * 784 + j] / 255;
      if (guess("master", x) === id) ok++; n++;
    }
  });
  assert.ok(ok / n >= 0.85, `held-out accuracy ${(ok / n).toFixed(3)}`);
});
