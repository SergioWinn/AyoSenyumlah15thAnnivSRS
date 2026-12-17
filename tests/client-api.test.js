import test from "node:test";
import assert from "node:assert/strict";
import { readFileText, requestJson } from "../lib/client-api.js";

test("requestJson menangani offline, status HTTP, dan respons bukan JSON", async (t) => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });

  global.fetch = async () => { throw new Error("socket rahasia"); };
  await assert.rejects(requestJson("/test"), /Tidak dapat terhubung ke server/);

  global.fetch = async () => new Response("", { status: 429 });
  await assert.rejects(requestJson("/test"), (error) => error.status === 429 && /Terlalu banyak permintaan/.test(error.message));

  global.fetch = async () => new Response("SQL internal", { status: 500 });
  await assert.rejects(requestJson("/test", {}, "Data belum bisa dimuat."), /Data belum bisa dimuat/);

  global.fetch = async () => Response.json({ error: "Nama harus 2 sampai 40 karakter." }, { status: 400 });
  await assert.rejects(requestJson("/test"), /Nama harus 2 sampai 40 karakter/);
});

test("requestJson berhenti menunggu saat server tidak merespons", async (t) => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });

  global.fetch = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener("abort", () => reject(options.signal.reason));
  });
  await assert.rejects(requestJson("/test", { signal: AbortSignal.timeout(10) }), /Server terlalu lama merespons/);
});

test("readFileText menolak file yang terlalu besar", async () => {
  await assert.rejects(readFileText({ size: 3 * 1024 * 1024, text: async () => "" }, 2 * 1024 * 1024, "File terlalu besar."), /File terlalu besar/);
  assert.equal(await readFileText({ size: 4, text: async () => "a,b" }, 2 * 1024 * 1024, "File terlalu besar."), "a,b");
});
