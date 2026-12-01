#!/usr/bin/env node
/* Downloads the first N drawings of each class from the open Quick, Draw! dataset
   (Google, CC BY 4.0, https://github.com/googlecreativelab/quickdraw-dataset).
   Files are 28×28 uint8 bitmaps in .npy format; rows follow the header back to back,
   so an HTTP Range request fetches only the first N rows.
   Output: tools/doodle/data/<class>.bin (raw N×784 bytes, not committed).
   Usage: node tools/doodle/fetch.js [N=6000] */
"use strict";
const fs = require("fs");
const path = require("path");
const { CLASSES } = require("./classes.js");

const N = Number(process.argv[2]) || 6000;
const BASE = "https://storage.googleapis.com/quickdraw_dataset/full/numpy_bitmap/";
const OUT = path.join(__dirname, "data");
const ROW = 784;

async function range(url, from, to) {
  const res = await fetch(url, { headers: { Range: `bytes=${from}-${to}` } });
  if (res.status !== 206 && res.status !== 200) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/* .npy: magic "\x93NUMPY", major, minor, header length (u16 LE in v1, u32 LE in v2+), header text. */
function headerSize(buf) {
  if (buf.toString("latin1", 1, 6) !== "NUMPY") throw new Error("not an .npy file");
  const major = buf[6];
  return major === 1 ? 10 + buf.readUInt16LE(8) : 12 + buf.readUInt32LE(8);
}

async function one(cls) {
  const file = path.join(OUT, cls.id + ".bin");
  if (fs.existsSync(file) && fs.statSync(file).size === N * ROW) return "cached";
  const url = BASE + encodeURIComponent(cls.id) + ".npy";
  const head = await range(url, 0, 255);
  const start = headerSize(head);
  const text = head.toString("latin1", 10, start);
  if (!/'descr':\s*'\|u1'/.test(text) || !/784/.test(text)) throw new Error(`${cls.id}: unexpected header ${text}`);
  const body = await range(url, start, start + N * ROW - 1);
  if (body.length < N * ROW) throw new Error(`${cls.id}: got ${body.length} bytes`);
  fs.writeFileSync(file, body.subarray(0, N * ROW));
  return "ok";
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const cls of CLASSES) {
    process.stdout.write(cls.id.padEnd(12));
    console.log(await one(cls));
  }
})().catch(e => { console.error(e); process.exit(1); });
