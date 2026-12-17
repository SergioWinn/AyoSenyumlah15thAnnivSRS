import { chromium } from "playwright-core";

const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
const slots = [
  { id: "1", session_label: "Sesi 1", lane_label: "Jalur 3", member_name: "Freya", group_name: "JKT48", ticket_type: "Meet & Greet", schedules: [{ id: "a", participant_name: "Sergio" }, { id: "b", participant_name: "Raka" }] },
  { id: "2", session_label: "Sesi 1", lane_label: "Jalur 8", member_name: "Erii", group_name: "AKB48", ticket_type: "2-Shot", schedules: [{ id: "c", participant_name: "Nadia" }] },
  { id: "3", session_label: "Sesi 2", lane_label: "Jalur 5", member_name: "Fiony", group_name: "JKT48", ticket_type: "2-Shot", schedules: [] },
  { id: "4", session_label: "Sesi 1", lane_label: "Jalur 2", member_name: "Gracie", group_name: "JKT48", ticket_type: "2-Shot", schedules: [{ id: "d", participant_name: "Raka" }] },
  { id: "5", session_label: "Sesi 2", lane_label: "Jalur 7", member_name: "Jacqueline Immanuela", group_name: "JKT48", ticket_type: "2-Shot", schedules: [{ id: "e", participant_name: "Sergio" }] },
];
const consoleErrors = [];

for (const { name, width, height, reducedMotion = "no-preference" } of [
  { name: "desktop-data", width: 1440, height: 1000 },
  { name: "mobile-320-data", width: 320, height: 780 },
  { name: "mobile-375-data", width: 375, height: 900 },
  { name: "mobile-414-data", width: 414, height: 900 },
  { name: "tablet-768-data", width: 768, height: 1024 },
  { name: "reduced-motion", width: 375, height: 900, reducedMotion: "reduce" },
]) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion });
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(`${name}: ${message.text()}`); });
  await page.route("**/api/timetable", (route) => route.fulfill({ json: { configured: true, event: { name: "Festival Oktober", event_date: "2026-10-24", venue: "Jakarta" }, slots } }));
  await page.route("https://wsrv.nl/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#ead9d2"/><circle cx="90" cy="70" r="42" fill="#d6a68f"/><path d="M35 180c5-48 105-48 110 0" fill="#a52a22"/><path d="M48 62c8-51 79-55 88 2-28-5-54-22-88-2" fill="#251a17"/></svg>' }));
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  if (await page.getByRole("button", { name: "Isi jadwal", exact: true }).count() !== 1) throw new Error(`${name}: tombol Isi jadwal terduplikasi.`);
  if (!await page.getByRole("img", { name: "Logo Sumber Rezeki" }).isVisible()) throw new Error(`${name}: logo komunitas tidak terlihat.`);
  if (await page.getByRole("link", { name: "Jadwal", exact: true }).count() || await page.getByRole("link", { name: "Admin", exact: true }).count()) throw new Error(`${name}: tautan Jadwal/Admin masih terlihat.`);
  if (!await page.getByRole("link", { name: "@estrellawin19" }).isVisible() || !await page.getByRole("link", { name: "Support project ↗" }).isVisible()) throw new Error(`${name}: credit atau tautan Tako tidak terlihat.`);
  await page.getByRole("tab", { name: "2-Shot", exact: true }).click();
  const firstSessionLanes = await page.locator(".session-group").first().locator(".lane-label").allTextContents();
  if (firstSessionLanes.join(",") !== "Jalur 2,Jalur 8") throw new Error(`${name}: urutan jalur tidak natural (${firstSessionLanes.join(", ")})`);
  if (name === "reduced-motion") {
    await page.getByRole("button", { name: "Gunakan tema gelap" }).click();
    if (await page.locator("html").getAttribute("data-theme") !== "dark") throw new Error("Toggle tema tidak mengaktifkan mode gelap.");
    if (await page.locator("html").evaluate((element) => getComputedStyle(element).colorScheme) !== "dark") throw new Error("Kontrol native tidak mengikuti mode gelap.");
    if (await page.evaluate(() => localStorage.getItem("theme")) !== "dark") throw new Error("Pilihan tema tidak tersimpan.");
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) throw new Error(`${name}: overflow horizontal ${overflow}px`);
  for (const label of await page.locator(".schedule-tabs .tab-name:visible").all()) {
    const wrapped = await label.evaluate((element) => element.getClientRects().length > 1 || element.scrollWidth > element.clientWidth + 1);
    if (wrapped) throw new Error(`${name}: label tab pecah menjadi dua baris.`);
  }
  await page.screenshot({ path: `scrollcraft/builds/ayo-senyumlah/${name}.png`, fullPage: true });
  if (name === "desktop-data") {
    const memberOptions = await page.getByLabel("Member", { exact: true }).locator("option").allTextContents();
    const friendOptions = await page.getByLabel("Teman", { exact: true }).locator("option").allTextContents();
    if (memberOptions.join(",") !== "Semua member,Erii,Fiony,Gracie,Jacqueline Immanuela") throw new Error(`Dropdown member tidak urut: ${memberOptions.join(", ")}`);
    if (friendOptions.join(",") !== "Semua teman,Nadia,Raka,Sergio") throw new Error(`Dropdown teman tidak urut: ${friendOptions.join(", ")}`);
    if (await page.getByRole("button", { name: "Salin ringkasan" }).count()) throw new Error("Fitur salin ringkasan masih terlihat.");
    if ((await page.locator(".visible-count").textContent()) !== "3 teman terlihat") throw new Error("Jumlah teman tidak tampil di samping filter.");
    await page.getByLabel("Teman", { exact: true }).selectOption("Raka");
    if (!await page.locator("#session-cards").getByText("Gracie", { exact: true }).isVisible() || await page.locator("#session-cards").getByText("Erii", { exact: true }).isVisible()) throw new Error("Dropdown teman tidak memfilter jadwal.");
    if ((await page.locator(".visible-count").textContent()) !== "1 teman terlihat") throw new Error("Jumlah teman tidak mengikuti filter.");
    await page.getByLabel("Teman", { exact: true }).selectOption("Semua teman");
    const refreshed = page.waitForResponse((response) => response.url().includes("/api/timetable"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await refreshed;
    if (!await page.getByText(/Diperbarui \d{2}[.:]\d{2}[.:]\d{2}/).isVisible()) throw new Error("Status auto-refresh tidak terlihat.");
    await page.getByLabel("Hanya yang ada teman").check();
    const filteredCards = page.locator("#session-cards");
    if (await filteredCards.getByText("Fiony", { exact: true }).isVisible() || !await filteredCards.getByText("Jacqueline Immanuela", { exact: true }).isVisible()) throw new Error("Filter teman tidak menyembunyikan sesi kosong.");
    await page.getByRole("tab", { name: /Meet & Greet/ }).click();
    const cards = page.locator("#session-cards");
    if (!await cards.getByText("Freya", { exact: true }).isVisible() || await cards.getByText("Erii", { exact: true }).isVisible()) throw new Error("Tab Meet & Greet tidak memfilter jadwal.");
  }
  if (name === "mobile-375-data") {
    await page.getByRole("button", { name: "Isi jadwal", exact: true }).click();
    const nameInput = page.getByLabel("Nama kamu");
    await nameInput.pressSequentially("a".repeat(41));
    if ((await nameInput.inputValue()).length !== 40) throw new Error("Batas 40 karakter nama tidak diterapkan.");
    await nameInput.fill("Sergio");
    const picker = page.locator(".slot-picker");
    const ticketTabs = page.getByRole("tablist", { name: "Tipe tiket pilihan manual" });
    if (!await ticketTabs.getByRole("tab", { name: "2-Shot" }).isVisible() || !await ticketTabs.getByRole("tab", { name: "MnG" }).isVisible()) throw new Error("Pilihan manual belum dipisahkan berdasarkan tipe tiket.");
    await ticketTabs.getByRole("tab", { name: "MnG" }).click();
    if (!await picker.getByText("Freya", { exact: true }).isVisible() || await picker.getByText("Erii", { exact: true }).isVisible()) throw new Error("Tab Meet & Greet pada pilihan manual tidak bekerja.");
    await ticketTabs.getByRole("tab", { name: /2-Shot/ }).click();
    await page.screenshot({ path: "scrollcraft/builds/ayo-senyumlah/mobile-manual-dialog.png" });
    await page.getByLabel("Cari member", { exact: true }).fill("Ekin");
    if (!await picker.getByText("Jacqueline Immanuela", { exact: true }).isVisible()) throw new Error("Pencarian nickname tidak menemukan nama lengkap member.");
    await page.getByLabel("Cari member", { exact: true }).fill("Fiony");
    if (!await picker.getByText("Fiony", { exact: true }).isVisible() || await picker.getByText("Erii", { exact: true }).isVisible()) throw new Error("Pencarian member di dialog tidak memfilter jadwal.");
    await page.getByRole("tab", { name: "Impor CSV" }).click();
    const extensionLink = page.getByRole("link", { name: "JKT48 Schedule Recap" });
    if (!await extensionLink.isVisible() || !((await extensionLink.getAttribute("href")) ?? "").includes("amkifnihmncpgmnjaojdmcohmnpalbki")) throw new Error("Tautan ekstensi CSV tidak terlihat.");
    await page.screenshot({ path: "scrollcraft/builds/ayo-senyumlah/mobile-dialog.png" });
    await page.mouse.click(2, 400);
    if (await page.locator(".input-dialog").isVisible()) throw new Error("Klik backdrop tidak menutup dialog.");
  }
  await page.close();
}

const denseSlots = Array.from({ length: 120 }, (_, index) => ({
  id: `dense-${index + 1}`,
  session_label: `Sesi ${(index % 8) + 1}`,
  lane_label: `Jalur ${(index % 12) + 1}`,
  member_name: `Member Dengan Nama Panjang ${String(index + 1).padStart(3, "0")}`,
  group_name: index % 5 ? "JKT48" : "AKB48",
  ticket_type: "2-Shot",
  schedules: [],
}));

for (const { name, width, height, textScale = 1 } of [
  { name: "short-320", width: 320, height: 256 },
  { name: "landscape-667", width: 667, height: 375 },
  { name: "compact-320", width: 320, height: 568 },
  { name: "compact-375", width: 375, height: 667 },
  { name: "safari-390", width: 390, height: 844 },
  { name: "mobile-414", width: 414, height: 896 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "zoomed-desktop", width: 1280, height: 720 },
  { name: "short-browser", width: 1280, height: 540 },
  { name: "scaled-desktop", width: 1280, height: 550, textScale: 1.5 },
]) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: "dark", reducedMotion: "reduce" });
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(`${name}: ${message.text()}`); });
  await page.route("**/api/timetable", (route) => route.fulfill({ json: { configured: true, event: { name: "Festival Oktober" }, slots: denseSlots } }));
  await page.route("https://wsrv.nl/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#ead9d2"/></svg>' }));
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "2-Shot", exact: true }).click();
  await page.getByRole("button", { name: "Isi jadwal", exact: true }).click();
  if (textScale !== 1) await page.addStyleTag({ content: "html { font-size: " + textScale * 100 + "%; }" });
  await page.getByLabel("Nama kamu").fill("Sergio");

  const dialog = page.getByRole("dialog");
  const picker = dialog.locator(".slot-picker");
  const choices = picker.locator('input[type="checkbox"]');
  const submit = dialog.locator(".submit-button");
  const initialButton = await submit.boundingBox();
  if (!initialButton || initialButton.y < 0 || initialButton.y + initialButton.height > height + 1 || !await submit.isDisabled()) throw new Error(name + ": tombol Simpan tidak terlihat sebelum pilihan dibuat.");
  const layout = await picker.evaluate((element) => ({ clientHeight: element.clientHeight, scrollHeight: element.scrollHeight }));
  if (layout.scrollHeight > layout.clientHeight + 1) throw new Error(`${name}: form masih memiliki nested scroll (${layout.clientHeight}/${layout.scrollHeight}).`);

  const firstRow = picker.locator("label").first();
  await firstRow.scrollIntoViewIfNeeded();
  const [pickerBox, firstRowBox] = await Promise.all([dialog.locator(".dialog-content").boundingBox(), firstRow.boundingBox()]);
  if (!pickerBox || !firstRowBox || firstRowBox.y < pickerBox.y - 1 || firstRowBox.y + firstRowBox.height > pickerBox.y + pickerBox.height + 1) throw new Error(`${name}: satu baris checkbox tidak terlihat utuh (${JSON.stringify({ pickerBox, firstRowBox })}).`);
  if (["safari-390", "zoomed-desktop", "short-browser"].includes(name) && pickerBox.height < firstRowBox.height * 2) throw new Error(`${name}: area daftar terlalu pendek (${pickerBox.height}px).`);

  await choices.first().check();
  await choices.last().scrollIntoViewIfNeeded();
  await choices.last().check();
  const scrolledButton = await submit.boundingBox();
  if (!scrolledButton || Math.abs(initialButton.y - scrolledButton.y) > 1) throw new Error(name + ": tombol Simpan bergeser saat daftar digulir.");
  if (await page.getByRole("button", { name: "Simpan 2 jadwal" }).count() !== 1) throw new Error(`${name}: checkbox pertama/terakhir tidak dapat dipilih.`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) throw new Error(`${name}: dialog menyebabkan overflow horizontal ${overflow}px.`);
  await page.screenshot({ path: `scrollcraft/builds/ayo-senyumlah/${name}-dense-dialog.png` });
  await page.close();
}

const adminCalls = [];
const adminSlots = [...slots, ...Array.from({ length: 7 }, (_, i) => ({
  id: "cat-" + (i + 1), session_label: "Konser", member_name: "CAT " + (i + 1), group_name: "JKT48", ticket_type: "CAT",
  schedules: i === 3 ? [{ id: "cat-raka", participant_name: "Raka" }] : [],
}))];
const adminPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
adminPage.on("console", (message) => { if (message.type() === "error") consoleErrors.push(`admin: ${message.text()}`); });
await adminPage.route("**/api/admin/status", (route) => route.fulfill({ json: { authenticated: true, event: { id: "event-1", name: "Festival Oktober", event_date: "2026-10-24" }, sources: [], slots: adminSlots } }));
await adminPage.route("**/api/admin/schedules", async (route) => {
  adminCalls.push({ method: route.request().method(), body: route.request().postDataJSON() });
  await route.fulfill({ json: { ok: true } });
});
await adminPage.goto("http://localhost:3000/admin", { waitUntil: "networkidle" });
if (!await adminPage.getByRole("heading", { name: "Kelola data" }).isVisible()) throw new Error("Halaman CRUD admin tidak terlihat.");
await adminPage.getByLabel("Nama peserta", { exact: true }).fill("Dimas");
await adminPage.locator(".admin-schedule-form select").selectOption("2");
await adminPage.getByRole("button", { name: "Tambah jadwal" }).click();
const search = adminPage.getByRole("searchbox", { name: "Cari nama peserta" });
const ticketFilter = adminPage.getByRole("combobox", { name: "Tipe tiket", exact: true });
const adminRows = adminPage.locator(".admin-schedule-row");
await search.fill("  rAk  ");
for (const type of ["CAT", "2-Shot", "MnG"]) {
  await ticketFilter.selectOption({ label: type });
  if (await adminRows.count() !== 1 || !await adminRows.getByText("Raka", { exact: true }).isVisible()) throw new Error("Pencarian dan filter gagal untuk " + type);
}
const categoryFilter = adminPage.getByRole("combobox", { name: "Kategori CAT", exact: true });
const sessionFilter = adminPage.getByRole("combobox", { name: "Sesi", exact: true });
const memberFilter = adminPage.getByRole("combobox", { name: "Member", exact: true });
await ticketFilter.selectOption("CAT");
if ((await categoryFilter.locator("option").allTextContents()).join(",") !== "Semua kategori,CAT 1,CAT 2,CAT 3,CAT 4,CAT 5,CAT 6,CAT 7") throw new Error("Pilihan CAT tidak lengkap.");
await categoryFilter.selectOption("CAT 2");
if (await adminRows.count() !== 0) throw new Error("Filter CAT menampilkan kategori lain.");
await categoryFilter.selectOption("CAT 4");
if (await adminRows.count() !== 1 || !await adminRows.getByText("Raka", { exact: true }).isVisible()) throw new Error("Filter CAT tidak bekerja dengan pencarian nama.");
await ticketFilter.selectOption("Meet & Greet");
if (await categoryFilter.count() || await sessionFilter.inputValue() || await memberFilter.inputValue()) throw new Error("Filter CAT terbawa ke MnG.");
await sessionFilter.selectOption("Sesi 1");
await memberFilter.selectOption("Freya");
if (await adminRows.count() !== 1 || !await adminRows.getByText("Raka", { exact: true }).isVisible()) throw new Error("Filter MnG tidak bekerja dengan pencarian nama.");
await search.fill("nad");
if (await adminRows.count() !== 0 || !await adminPage.getByText(/Tidak ada peserta yang cocok/).isVisible()) throw new Error("Keadaan tanpa hasil tidak terlihat.");
await ticketFilter.selectOption("2-Shot");
if (await sessionFilter.inputValue() || await memberFilter.inputValue() || await search.inputValue() !== "nad") throw new Error("Filter rinci harus direset saat berganti tipe, dengan pencarian nama tetap aktif.");
await sessionFilter.selectOption("Sesi 2");
if (await adminRows.count() !== 0) throw new Error("Filter sesi 2-Shot menampilkan sesi lain.");
await sessionFilter.selectOption("Sesi 1");
await memberFilter.selectOption("Gracie");
if (await adminRows.count() !== 0) throw new Error("Filter member 2-Shot menampilkan member lain.");
await memberFilter.selectOption("Erii");
const nadia = adminRows.filter({ has: adminPage.getByText("Nadia", { exact: true }) });
await nadia.getByRole("button", { name: "Edit" }).click();
if (await adminPage.getByLabel("Nama peserta", { exact: true }).inputValue() !== "Nadia") throw new Error("Edit membuka peserta yang salah.");
await adminPage.getByLabel("Nama peserta", { exact: true }).fill("Sergio Baru");
await adminPage.getByRole("button", { name: "Simpan perubahan" }).click();
await nadia.getByRole("button", { name: "Hapus", exact: true }).click();
if (!await adminPage.getByRole("button", { name: "Yakin hapus?" }).isVisible()) throw new Error("Konfirmasi hapus inline tidak terlihat.");
await nadia.getByRole("button", { name: "Yakin hapus?" }).click();
if (adminCalls.map((call) => call.method).join(",") !== "POST,PATCH,DELETE") throw new Error(`CRUD admin tidak lengkap: ${adminCalls.map((call) => call.method).join(",")}`);
if (adminCalls[1].body.id !== "c" || adminCalls[2].body.id !== "c") throw new Error("CRUD memakai ID peserta yang salah.");
await adminPage.screenshot({ path: "scrollcraft/builds/ayo-senyumlah/admin-crud.png", fullPage: true });
await adminPage.close();

const saveFailurePage = await browser.newPage({ viewport: { width: 375, height: 900 } });
await saveFailurePage.route("**/api/timetable", (route) => route.fulfill({ json: { configured: true, event: { name: "Festival Oktober" }, slots } }));
await saveFailurePage.route("**/api/schedules", (route) => route.fulfill({ status: 500, contentType: "text/plain", body: 'duplicate key value violates constraint "secret"' }));
await saveFailurePage.goto("http://localhost:3000", { waitUntil: "networkidle" });
await saveFailurePage.getByRole("tab", { name: "2-Shot", exact: true }).click();
await saveFailurePage.getByRole("button", { name: "Isi jadwal", exact: true }).click();
await saveFailurePage.getByLabel("Nama kamu").fill("Sergio");
await saveFailurePage.locator(".slot-picker input[type=checkbox]").first().check();
await saveFailurePage.getByRole("button", { name: /Simpan 1 jadwal/ }).click();
await saveFailurePage.getByText("Jadwal belum tersimpan. Coba lagi.", { exact: true }).waitFor();
const saveError = await saveFailurePage.locator(".form-feedback").textContent();
if (!saveError.includes("Jadwal belum tersimpan") || saveError.includes("constraint")) throw new Error(`Error simpan tidak aman: ${saveError}`);
await saveFailurePage.close();

const loadFailurePage = await browser.newPage({ viewport: { width: 375, height: 900 } });
await loadFailurePage.route("**/api/timetable", (route) => route.fulfill({ status: 500, contentType: "text/html", body: "<h1>database password leaked</h1>" }));
await loadFailurePage.goto("http://localhost:3000", { waitUntil: "networkidle" });
if (!await loadFailurePage.getByRole("button", { name: "Coba lagi" }).isVisible() || await loadFailurePage.getByText("database password leaked").count()) throw new Error("Error pemuatan jadwal tidak ditangani dengan aman.");
if (!await loadFailurePage.locator(".refresh-status.is-error").isVisible()) throw new Error("Status online masih hijau setelah refresh gagal.");
await loadFailurePage.close();

const adminFailurePage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await adminFailurePage.route("**/api/admin/status", (route) => route.fulfill({ status: 500, contentType: "text/plain", body: "SQL connection string" }));
await adminFailurePage.goto("http://localhost:3000/admin", { waitUntil: "networkidle" });
if (!await adminFailurePage.getByText("Data admin gagal dimuat.", { exact: true }).isVisible() || await adminFailurePage.getByText("SQL connection string").count()) throw new Error("Error pemuatan admin tidak ditangani dengan aman.");
await adminFailurePage.close();

const hardenedPage = await browser.newPage({ viewport: { width: 375, height: 900 }, reducedMotion: "reduce" });
let refreshFails = false;
await hardenedPage.route("**/api/timetable", (route) => route.fulfill(refreshFails ? { status: 500, json: { error: "Pembaruan belum berhasil." } } : { json: { configured: true, event: { name: "Festival Oktober" }, slots } }));
await hardenedPage.route("https://wsrv.nl/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"/>' }));
await hardenedPage.goto("http://localhost:3000", { waitUntil: "networkidle" });
for (const tablistName of ["Tipe tiket", "Cara input", "Tipe tiket pilihan manual"]) {
  if (tablistName === "Cara input") await hardenedPage.getByRole("button", { name: "Isi jadwal", exact: true }).click();
  const tabs = hardenedPage.getByRole("tablist", { name: tablistName, exact: true }).getByRole("tab");
  await tabs.first().focus();
  const last = await tabs.count() - 1;
  for (const [key, index] of [["ArrowRight", 1], ["Home", 0], ["ArrowLeft", last], ["ArrowRight", 0], ["End", last], ["Home", 0]]) {
    await hardenedPage.keyboard.press(key);
    if (!await tabs.nth(index).evaluate((element) => document.activeElement === element && element.getAttribute("aria-selected") === "true" && element.tabIndex === 0)) throw new Error(`${tablistName}: navigasi ${key} gagal.`);
    const panelLinked = await tabs.nth(index).evaluate((element) => document.getElementById(element.getAttribute("aria-controls"))?.getAttribute("aria-labelledby") === element.id);
    if (!panelLinked) throw new Error(`${tablistName}: relasi tab/panel tidak valid.`);
    if (await tabs.evaluateAll((elements) => elements.filter((element) => element.tabIndex === 0).length) !== 1) throw new Error(`${tablistName}: lebih dari satu tab stop.`);
  }
}
if (!await hardenedPage.getByRole("dialog", { name: "Absen CAT konser", exact: true }).isVisible()) throw new Error("Dialog belum memiliki nama aksesibel.");
await hardenedPage.keyboard.press("Escape");
await hardenedPage.getByRole("tab", { name: "2-Shot", exact: true }).click();
refreshFails = true;
await hardenedPage.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await hardenedPage.getByText(/Jadwal terakhir masih ditampilkan/).waitFor();
if (await hardenedPage.locator(".member-card").count() !== 4) throw new Error("Refresh gagal menyembunyikan kartu cache.");
await hardenedPage.screenshot({ path: "scrollcraft/builds/ayo-senyumlah/harden-refresh-mobile.png", fullPage: true });
refreshFails = false;
await hardenedPage.getByRole("button", { name: "Coba lagi", exact: true }).click();
await hardenedPage.locator(".refresh-status.is-online").waitFor();
if (await hardenedPage.getByText(/Jadwal terakhir masih ditampilkan/).count()) throw new Error("Peringatan cache tidak hilang setelah pemulihan.");
await hardenedPage.close();

const guardedAdmin = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
await guardedAdmin.addInitScript(() => {
  const scrollIntoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (options) { window.lastEditScroll = options; return scrollIntoView.call(this, options); };
});
const guardedCalls = [];
let actionStatus = 500;
await guardedAdmin.route("**/api/admin/status", (route) => route.fulfill({ json: { authenticated: true, event: { name: "Festival Oktober" }, slots, sources: [{ id: "s", group_name: "JKT48", ticket_type: "2-Shot", exclusive_code: "test" }] } }));
for (const endpoint of ["schedules", "sync", "import"]) await guardedAdmin.route(`**/api/admin/${endpoint}`, async (route) => {
  guardedCalls.push(`${endpoint}:${route.request().method()}`);
  await new Promise((resolve) => setTimeout(resolve, 200));
  await route.fulfill({ status: actionStatus, json: actionStatus === 200 ? { ok: true, count: 1, results: [{ ok: true }] } : { error: "Permintaan gagal untuk pengujian." } });
});
await guardedAdmin.goto("http://localhost:3000/admin", { waitUntil: "networkidle" });
await guardedAdmin.getByRole("button", { name: "Edit", exact: true }).first().click();
if (!await guardedAdmin.getByLabel("Nama peserta", { exact: true }).evaluate((element) => document.activeElement === element && window.lastEditScroll?.behavior === "instant")) throw new Error("Edit tidak memindahkan fokus atau mengabaikan reduced motion.");
await guardedAdmin.getByRole("button", { name: "Batal", exact: true }).click();
await guardedAdmin.getByLabel("Nama peserta", { exact: true }).fill("Raka");
await guardedAdmin.locator(".admin-schedule-form select").selectOption("2");
await guardedAdmin.locator(".admin-schedule-form").evaluate((form) => { for (let i = 0; i < 10; i++) form.requestSubmit(); });
await guardedAdmin.getByText("Permintaan gagal untuk pengujian.", { exact: true }).waitFor();
if (guardedCalls.join(",") !== "schedules:POST" || await guardedAdmin.getByLabel("Nama peserta", { exact: true }).inputValue() !== "Raka") throw new Error("Simpan admin terduplikasi atau input hilang saat gagal.");
for (const [label, call] of [["Sinkronkan", "sync:POST"], ["Yakin hapus?", "schedules:DELETE"]]) {
  if (label === "Yakin hapus?") await guardedAdmin.getByRole("button", { name: "Hapus", exact: true }).first().click();
  const button = guardedAdmin.getByRole("button", { name: label, exact: true });
  const before = guardedCalls.length;
  await button.evaluate((element) => { for (let i = 0; i < 10; i++) element.click(); });
  await guardedAdmin.waitForFunction(() => [...document.querySelectorAll("button")].every((element) => !element.disabled));
  if (guardedCalls.length !== before + 1 || guardedCalls.at(-1) !== call) throw new Error(`${label}: permintaan terduplikasi.`);
}
await guardedAdmin.locator('.source-actions input[type="file"]').setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("invalid") });
await guardedAdmin.getByText("File bukan JSON yang valid. Pilih file hasil salinan API.", { exact: true }).waitFor();
await guardedAdmin.locator('.source-actions input[type="file"]').setInputFiles({ name: "snapshot.json", mimeType: "application/json", buffer: Buffer.from("{}") });
await guardedAdmin.getByText("Permintaan gagal untuk pengujian.", { exact: true }).waitFor();
if (guardedCalls.at(-1) !== "import:POST") throw new Error("Impor admin tidak dijalankan.");
actionStatus = 200;
await guardedAdmin.getByRole("button", { name: "Tambah jadwal", exact: true }).click();
await guardedAdmin.getByText("Jadwal ditambahkan.", { exact: true }).waitFor();
await guardedAdmin.getByLabel("Nama peserta", { exact: true }).fill("Raka");
await guardedAdmin.locator(".admin-schedule-form select").selectOption("2");
actionStatus = 401;
await guardedAdmin.getByRole("button", { name: "Tambah jadwal", exact: true }).click();
await guardedAdmin.getByRole("heading", { name: "Masuk admin" }).waitFor();
if (await guardedAdmin.getByRole("button", { name: "Masuk", exact: true }).isDisabled()) throw new Error("Login tetap terkunci setelah sesi berakhir.");
await guardedAdmin.close();

const longNameSlots = [{ ...slots[1], schedules: [{ id: "long-name", participant_name: "N".repeat(40) }] }];
for (const { width, height } of [
  { width: 320, height: 780 }, { width: 375, height: 900 },
  { width: 600, height: 900 }, { width: 667, height: 375 },
  { width: 768, height: 1024 }, { width: 1024, height: 900 }, { width: 1440, height: 1000 },
]) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  await page.route("**/api/timetable", (route) => route.fulfill({ json: { configured: true, event: { name: "Festival Oktober" }, slots: longNameSlots } }));
  await page.route("https://wsrv.nl/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"/>' }));
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "2-Shot", exact: true }).click();
  const nameFits = await page.locator(".slot-people span").evaluate((element) => {
    const name = element.getBoundingClientRect();
    const card = element.closest("article").getBoundingClientRect();
    return name.left >= card.left && name.right <= card.right && element.scrollWidth <= element.clientWidth + 1;
  });
  if (!nameFits) throw new Error(`${width}: nama panjang keluar dari kartu peserta.`);
  await page.route("**/api/admin/status", (route) => route.fulfill({ json: { authenticated: true, event: { name: "Festival Oktober" }, slots: longNameSlots, sources: [{ id: "source-1", group_name: "JKT48", ticket_type: "2-Shot", exclusive_code: "test", sync_error: "E".repeat(100) }] } }));
  await page.route("**/api/admin/sync", (route) => route.fulfill({ json: { results: [{ ok: true }] } }));
  await page.goto("http://localhost:3000/admin", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Hapus", exact: true }).tap();
  const clipped = await page.locator(".admin-schedule-row, .source-row").evaluateAll((rows) => rows.flatMap((row) => {
    const bounds = row.getBoundingClientRect();
    return [...row.querySelectorAll("strong, small, button, a, .file-button")].filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || element.scrollWidth > element.clientWidth + 1;
    }).map((element) => element.textContent);
  }));
  if (clipped.length) throw new Error(`${width}: konten admin terpotong: ${clipped.join(", ")}`);
  const syncResponse = page.waitForResponse((response) => response.url().includes("/api/admin/sync"));
  await page.getByRole("button", { name: "Sinkronkan", exact: true }).tap();
  await syncResponse;
  await page.getByText("Selesai. 1 sumber diperbarui.", { exact: true }).waitFor();
  if (width === 375 || width === 1440) await page.screenshot({ path: `scrollcraft/builds/ayo-senyumlah/adapt-admin-${width}.png`, fullPage: true });
  await page.close();
}


for (const { width, colorScheme } of [{ width: 320, colorScheme: "light" }, { width: 1440, colorScheme: "dark" }]) {
  const page = await browser.newPage({ viewport: { width, height: 870 }, colorScheme });
  const categories = Array.from({ length: 7 }, (_, i) => ({
    id: "cat-" + (i + 1), session_label: "Konser", member_name: "CAT " + (i + 1),
    lane_label: [4, 6, 7].includes(i + 1) ? "Tribun" : null,
    group_name: "JKT48", ticket_type: "CAT", schedules: [],
  }));
  const checks = [];
  await page.route("https://wsrv.nl/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"/>' }));
  await page.route("**/api/timetable", (route) => route.fulfill({ json: {
    configured: true, event: { event_date: "2026-12-20", venue: "Tunjungan Plaza 3" }, slots: [...slots, ...categories.toReversed()],
  } }));
  await page.route("**/api/schedules", (route) => {
    const body = route.request().postDataJSON();
    checks.push(body);
    categories[3].schedules = [{ id: "cat-attendance", participant_name: body.participantName }];
    return route.fulfill({ json: { ok: true, count: body.slotIds.length } });
  });
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  const scheduleTabs = page.getByRole("tablist", { name: "Tipe tiket", exact: true }).getByRole("tab");
  const scheduleOrder = await scheduleTabs.allInnerTexts();
  if (scheduleOrder.join(",") !== (width === 320 ? "CAT,2-Shot,MnG" : "Konser / CAT,2-Shot,Meet & Greet")) throw new Error("Urutan tab jadwal salah.");
  if (await scheduleTabs.first().getAttribute("aria-selected") !== "true") throw new Error("Tab CAT harus terbuka saat halaman dimuat.");
  if (!await page.getByText("19 Desember 2026, 18.30 WIB", { exact: false }).isVisible()) throw new Error("Tanggal konser tidak tampil.");
  const displayedCategories = await page.locator(".concert-card h3").allTextContents();
  if (displayedCategories.join(",") !== categories.map((category) => category.member_name).join(",")) throw new Error("CAT 1–7 harus tampil sesuai urutan.");
  if (await page.locator(".concert-card .member-photo, .concert-card .lane-label").count()) throw new Error("Slot CAT menampilkan elemen sesi member.");
  await page.screenshot({ path: "scrollcraft/builds/ayo-senyumlah/cat-" + colorScheme + ".png", fullPage: true });
  await page.getByLabel("Kategori CAT", { exact: true }).selectOption("CAT 4");
  if (await page.locator(".concert-card").count() !== 1 || !await page.locator(".concert-card").getByText("Tribun", { exact: true }).isVisible()) throw new Error("Filter kategori atau keterangan tribun tidak tampil.");
  await page.getByRole("button", { name: "Absen CAT 4" }).click();
  const dialog = page.getByRole("dialog", { name: "Absen CAT konser" });
  const pickerTabs = dialog.getByRole("tablist", { name: "Tipe tiket pilihan manual" }).getByRole("tab");
  const pickerOrder = await pickerTabs.allInnerTexts();
  if (pickerOrder.join(",") !== (width === 320 ? "CAT,2-Shot,MnG" : "CAT,2-Shot,Meet & Greet")) throw new Error("Urutan tab pilihan manual salah.");
  const pickerCategories = await dialog.locator(".slot-picker label strong").allTextContents();
  if (pickerCategories.join(",") !== categories.map((category) => category.member_name).join(",")) throw new Error("Urutan CAT pada pemilih salah.");
  if (!await dialog.getByRole("checkbox", { name: "CAT 4 Tribun" }).isChecked()) throw new Error("Kategori dari kartu tidak terpilih.");
  await dialog.getByRole("searchbox", { name: "Cari kategori CAT" }).fill("CAT 4");
  if (await dialog.getByRole("checkbox").count() !== 1) throw new Error("Pencarian CAT tidak mempersempit hasil.");
  await dialog.getByRole("textbox", { name: "Nama kamu", exact: false }).fill("Teman Konser");
  await page.screenshot({ path: "scrollcraft/builds/ayo-senyumlah/cat-dialog-" + colorScheme + ".png", animations: "disabled" });
  await dialog.getByRole("button", { name: "Simpan 1 jadwal" }).click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator(".save-notice").getByText("1 jadwal tersimpan.", { exact: true }).waitFor();
  await page.locator(".concert-card").getByText("Teman Konser", { exact: true }).waitFor();
  if (JSON.stringify(checks) !== JSON.stringify([{ participantName: "Teman Konser", slotIds: ["cat-4"] }])) throw new Error("Absen mengirim slot yang salah.");
  if (!await page.locator(".concert-card").getByText("Teman Konser", { exact: true }).isVisible()) throw new Error("Absen CAT belum tampil setelah simpan.");
  await page.close();
}


await browser.close();
if (consoleErrors.length) throw new Error(consoleErrors.join("\n"));
console.log("Visual check passed: responsive pages/dialogs, admin CRUD, safe errors, keyboard tabs/dialog, refresh recovery, guarded admin actions, and synthesized touch.");
