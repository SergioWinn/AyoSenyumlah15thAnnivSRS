"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseScheduleCsv } from "../lib/csv";
import { memberNameMatches, memberPhotoUrl } from "../lib/member-photos";
import { PARTICIPANT_NAME_MAX, PARTICIPANT_NAME_MIN } from "../lib/schedule-limits";
import { readFileText, requestJson } from "../lib/client-api";
import { ANNIVERSARY_TITLE, CONCERT_DETAILS, CONCERT_TICKET } from "../lib/anniversary";

const ALL = "Semua";
const ALL_MEMBERS = "Semua member";
const ALL_FRIENDS = "Semua teman";
const TICKET_TABS = [CONCERT_TICKET, "2-Shot", "Meet & Greet"];
const naturalCollator = new Intl.Collator("id-ID", { numeric: true });
const CSV_MAX_BYTES = 2 * 1024 * 1024;
// Returning to the tab refreshes only when the data is older than this; manual reload and saves always refresh.
const TAB_RETURN_REFRESH_MS = 30_000;

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function navigateTabs(event) {
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
  const index = tabs.indexOf(event.target);
  if (index < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next].focus();
  tabs[next].click();
}

function MemberPhoto({ slot }) {
  const url = memberPhotoUrl(slot.member_name, slot.group_name);
  const initials = slot.member_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <div className="member-photo" aria-hidden="true">
    {url && <img src={url} alt="" width="180" height="180" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false; }} />}
    <span hidden={Boolean(url)}>{initials || "?"}</span>
  </div>;
}

export default function ScheduleApp() {
  const dialogRef = useRef(null);
  const refreshInFlight = useRef(null);
  const lastLoadedAt = useRef(0);
  const saveInFlight = useRef(false);
  const [data, setData] = useState({ loading: true, configured: true, event: null, slots: [] });
  const [ticket, setTicket] = useState(TICKET_TABS[0]);
  const [session, setSession] = useState(ALL);
  const [memberFilter, setMemberFilter] = useState(ALL_MEMBERS);
  const [friendFilter, setFriendFilter] = useState(ALL_FRIENDS);
  const [withFriendsOnly, setWithFriendsOnly] = useState(false);
  const [selected, setSelected] = useState([]);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerTicket, setPickerTicket] = useState(TICKET_TABS[0]);
  const [mode, setMode] = useState("manual");
  const [name, setName] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState("light");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshState, setRefreshState] = useState("loading");

  const load = useCallback(() => {
    if (refreshInFlight.current) return refreshInFlight.current;
    setRefreshState((current) => current === "loading" ? current : "refreshing");
    refreshInFlight.current = requestJson("/api/timetable", { cache: "no-store" }, "Jadwal belum bisa dimuat. Coba lagi.")
      .then((payload) => {
        setData({ loading: false, configured: payload.configured !== false, event: payload.event, slots: payload.slots ?? [], error: payload.error });
        lastLoadedAt.current = Date.now();
        setLastUpdated(new Date());
        setRefreshState("online");
      })
      .catch((error) => {
        setData((current) => ({ ...current, loading: false, error: error.message }));
        setRefreshState("error");
      })
      .finally(() => { refreshInFlight.current = null; });
    return refreshInFlight.current;
  }, []);
  useEffect(() => {
    load();
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      // Failed loads retry immediately; fresh data is not refetched on every tab switch.
      if (Date.now() - lastLoadedAt.current >= TAB_RETURN_REFRESH_MS) load();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [load]);
  useEffect(() => { setTheme(document.documentElement.dataset.theme || "light"); }, []);

  const isConcert = ticket === CONCERT_TICKET;
  const isConcertPicker = pickerTicket === CONCERT_TICKET;
  const sessions = useMemo(() => unique(data.slots.filter((slot) => slot.ticket_type === ticket).map((slot) => slot.session_label)).sort(naturalCollator.compare), [data.slots, ticket]);
  const members = useMemo(() => unique(data.slots.filter((slot) => slot.ticket_type === ticket).map((slot) => slot.member_name)).sort(naturalCollator.compare), [data.slots, ticket]);
  const friends = useMemo(() => unique(data.slots.filter((slot) => slot.ticket_type === ticket).flatMap((slot) => (slot.schedules ?? []).map((item) => item.participant_name))).sort(naturalCollator.compare), [data.slots, ticket]);
  const visible = useMemo(() => data.slots.filter((slot) =>
    slot.ticket_type === ticket
    && (session === ALL || slot.session_label === session)
    && (memberFilter === ALL_MEMBERS || slot.member_name === memberFilter)
    && (friendFilter === ALL_FRIENDS || slot.schedules?.some((item) => item.participant_name === friendFilter))
    && (!withFriendsOnly || slot.schedules?.length)
  ).sort((a, b) => (!isConcert && naturalCollator.compare(a.lane_label ?? "", b.lane_label ?? "")) || naturalCollator.compare(a.member_name, b.member_name)), [data.slots, friendFilter, isConcert, memberFilter, session, ticket, withFriendsOnly]);
  const grouped = useMemo(() => Object.entries(Object.groupBy(visible, (slot) => slot.session_label)).sort(([a], [b]) => naturalCollator.compare(a, b)), [visible]);
  const people = useMemo(() => unique(visible.flatMap((slot) => (slot.schedules ?? []).map((item) => item.participant_name))), [visible]);
  const pickerSlots = useMemo(() => data.slots.filter((slot) => memberNameMatches(slot.member_name, pickerQuery)), [data.slots, pickerQuery]);
  const pickerVisible = useMemo(() => {
    const options = pickerSlots.filter((slot) => slot.ticket_type === pickerTicket);
    if (isConcertPicker) options.sort((a, b) => naturalCollator.compare(a.member_name, b.member_name));
    return options;
  }, [pickerSlots, pickerTicket, isConcertPicker]);

  function openInput(slotId) {
    if (saveInFlight.current) return;
    setSaveNotice("");
    const slot = data.slots.find((item) => item.id === slotId);
    setSelected(slotId ? [slotId] : []); setPickerQuery(""); setFeedback("");
    const nextTicket = slot?.ticket_type ?? ticket;
    setPickerTicket(nextTicket);
    if (nextTicket === CONCERT_TICKET) setMode("manual");
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // Start on the first required field rather than the scroll container the browser picks.
    dialog.querySelector("#participant-name")?.focus({ preventScroll: true });
    dialog.querySelector(".dialog-content").scrollTop = 0;
  }

  function toggleSlot(slotId) {
    setSelected((current) => current.includes(slotId) ? current.filter((id) => id !== slotId) : [...current, slotId]);
  }

  function closeOnBackdrop(event) {
    if (event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) event.currentTarget.close();
  }

  async function importCsv(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Clear the input so choosing the same file again, after fixing it, still fires a change.
    input.value = "";
    if (!file) return;
    try {
      const result = parseScheduleCsv(await readFileText(file, CSV_MAX_BYTES, "File terlalu besar untuk CSV jadwal. Pilih file hasil ekspor JKT48 Schedule Recap."), data.slots, data.event?.event_date);
      const concertIds = data.slots.filter((slot) => slot.ticket_type === CONCERT_TICKET).map((slot) => slot.id);
      setSelected((current) => [...new Set([...current.filter((id) => concertIds.includes(id)), ...result.slotIds])]);
      setFeedback(result.unmatched.length ? `${result.slotIds.length} jadwal cocok. Tidak ditemukan: ${result.unmatched.join(", ")}.` : `${result.slotIds.length} jadwal siap disimpan.`);
    } catch (error) { setFeedback(error instanceof Error ? error.message : "CSV belum bisa dibaca. Periksa file lalu coba lagi."); }
  }

  async function refreshAfterSave() {
    // A request already in progress may contain the timetable from before the save.
    await refreshInFlight.current;
    await load();
  }

  async function save(event) {
    event.preventDefault();
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);
    setFeedback("Menyimpan…");
    try {
      const result = await requestJson("/api/schedules", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ participantName: name, slotIds: selected }) }, "Jadwal belum tersimpan. Coba lagi.");
      dialogRef.current?.close();
      setSaveNotice(result.count + " jadwal tersimpan.");
      void refreshAfterSave();
    } catch (error) {
      if (dialogRef.current?.open) setFeedback(error.message);
      else setSaveNotice(error.message);
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* Tema tetap berubah untuk sesi ini. */ }
    setTheme(next);
  }

  return <>
    <header className="site-header">
      <a className="wordmark" href="#jadwal"><Image src="/srs-logo.webp" alt="Logo Sumber Rezeki" width={64} height={64} priority /><span className="brand-name">Ayo Senyumlah</span></a>
      <nav aria-label="Aksi utama"><button className="theme-toggle" type="button" aria-label={`Gunakan tema ${theme === "dark" ? "terang" : "gelap"}`} title={`Gunakan tema ${theme === "dark" ? "terang" : "gelap"}`} onClick={toggleTheme}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{theme === "dark" ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></> : <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4a8.5 8.5 0 1 0 11.5 11.5Z" />}</svg></button><button className="primary-button" onClick={() => openInput()}>Isi jadwal</button></nav>
      <p className="save-notice" role="status">{saveNotice}</p>
    </header>

    <main>
      <section className="workspace" id="jadwal" aria-labelledby="schedule-title">
        <div className="workspace-heading"><div><h1 id="schedule-title">{data.event?.name ?? ANNIVERSARY_TITLE}</h1><p>{isConcert ? CONCERT_DETAILS : data.event ? [data.event.event_date && new Date(`${data.event.event_date}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }), data.event.venue].filter(Boolean).join(" · ") : "Personal Meet & Greet dan 2-Shot"}</p></div><div className="refresh-controls"><span className={`refresh-status is-${refreshState}`}><i aria-hidden="true" />{refreshState === "error" ? "Pembaruan gagal" : lastUpdated ? `Diperbarui ${lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Memuat pembaruan"}</span><button type="button" className="refresh-button" onClick={load} aria-disabled={refreshState === "refreshing" || refreshState === "loading"}>Muat ulang</button></div></div>

        <div className="schedule-tabs" role="tablist" aria-label="Tipe tiket" onKeyDown={navigateTabs}>
          {TICKET_TABS.map((value, index) => <button key={value} id={`ticket-tab-${index}`} role="tab" tabIndex={ticket === value ? 0 : -1} aria-selected={ticket === value} aria-controls="session-cards" onClick={() => { setTicket(value); setSession(ALL); setMemberFilter(ALL_MEMBERS); setFriendFilter(ALL_FRIENDS); }}><span className="tab-name tab-name-full">{value === CONCERT_TICKET ? "Konser / CAT" : value}</span><span className="tab-name tab-name-short">{value === "Meet & Greet" ? "MnG" : value}</span></button>)}
        </div>

        <div className={isConcert ? "filters schedule-filters concert-filters" : "filters schedule-filters"} role="group" aria-label="Filter jadwal">
          {!isConcert && <label><span>Sesi</span><select value={session} onChange={(event) => setSession(event.target.value)}><option>{ALL}</option>{sessions.map((value) => <option key={value}>{value}</option>)}</select></label>}
          <label><span>{isConcert ? "Kategori CAT" : "Member"}</span><select aria-label={isConcert ? "Kategori CAT" : "Member"} value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)}><option value={ALL_MEMBERS}>{isConcert ? "Semua kategori" : ALL_MEMBERS}</option>{members.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label><span>Teman</span><select aria-label="Teman" value={friendFilter} onChange={(event) => setFriendFilter(event.target.value)}><option>{ALL_FRIENDS}</option>{friends.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="presence-filter"><input type="checkbox" checked={withFriendsOnly} onChange={(event) => setWithFriendsOnly(event.target.checked)} /><span>Hanya yang ada teman</span></label>
          <output className="visible-count" aria-live="polite">{people.length ? `${people.length} teman terlihat` : "Belum ada teman"}</output>
        </div>

        {data.error && data.event && <div className="notice error-text" role="status"><p>Pembaruan gagal. Jadwal terakhir masih ditampilkan. {data.error}</p><button className="secondary-button" onClick={load}>Coba lagi</button></div>}
        <div id="session-cards" role="tabpanel" tabIndex={0} aria-labelledby={`ticket-tab-${TICKET_TABS.indexOf(ticket)}`}>
        {data.loading ? <div className="state-panel" role="status">Memuat jadwal…</div>
          : !data.configured ? <div className="state-panel"><strong>Sambungkan Supabase untuk menampilkan jadwal.</strong><p>Salin <code>.env.example</code> menjadi <code>.env.local</code>, lalu isi kredensial proyek.</p></div>
          : data.error && !data.event ? <div className="state-panel error-text"><strong>Jadwal gagal dimuat.</strong><p>{data.error}</p><button className="secondary-button" onClick={load}>Coba lagi</button></div>
          : !data.event ? <div className="state-panel"><strong>Belum ada event aktif.</strong><p>Aktifkan satu event dari Supabase, lalu sinkronkan sumbernya.</p></div>
          : !grouped.length ? <div className="state-panel"><strong>Tidak ada jadwal yang cocok.</strong><p>Ubah pilihan filter untuk melihat jadwal lain.</p></div>
          : <div className="session-list">{grouped.map(([sessionName, slots]) => <section className="session-group" key={sessionName}><header className="session-label"><div><h2>{sessionName}</h2>{!isConcert && <span>{ticket}</span>}</div><span>{slots.length} {isConcert ? "kategori" : "member"}</span></header><div className="member-grid">{slots.map((slot) => <article className={isConcert ? "member-card concert-card" : "member-card"} key={slot.id}>
              {!isConcert && <><span className="lane-label">{slot.lane_label || "Jalur menyusul"}</span><MemberPhoto slot={slot} /></>}
              <div className="slot-member"><h3>{slot.member_name}</h3>{isConcert ? slot.lane_label && <span>{slot.lane_label}</span> : <span>{slot.group_name}</span>}</div><div className="slot-people"><small>{slot.schedules?.length ? `${slot.schedules.length} teman di ${isConcert ? "kategori" : "sesi"} ini` : "Belum ada teman"}</small>{slot.schedules?.map((item) => <span key={item.id}>{item.participant_name}</span>)}</div><button className="add-slot" aria-label={isConcert ? "Absen " + slot.member_name : `Ikut sesi · ${slot.member_name}, ${sessionName}`} onClick={() => openInput(slot.id)}>{isConcert ? "+ Absen CAT" : "+ Ikut sesi"}</button></article>)}</div></section>)}</div>}
        </div>
      </section>
    </main>

    <footer className="site-footer"><div className="footer-inner"><span>Developed by <a href="https://x.com/estrellawin19" target="_blank" rel="noopener noreferrer">@estrellawin19</a></span><a className="tako-link" href="https://tako.id/Sportagame19Win" target="_blank" rel="noopener noreferrer">Support project ↗</a></div></footer>

    <dialog className="input-dialog" aria-labelledby="input-title" ref={dialogRef} onClick={closeOnBackdrop} onClose={() => setFeedback("")}>
      <div className="dialog-content">
        <form method="dialog" className="dialog-top"><h2 id="input-title">{mode === "manual" && isConcertPicker ? "Absen CAT konser" : "Pilih sesi"}</h2><button className="dialog-close" aria-label="Tutup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg></button></form>
        <div className="mode-tabs" role="tablist" aria-label="Cara input" onKeyDown={navigateTabs}><button type="button" id="mode-manual" role="tab" tabIndex={mode === "manual" ? 0 : -1} aria-controls="input-panel" aria-selected={mode === "manual"} onClick={() => setMode("manual")}>Pilih manual</button><button type="button" id="mode-csv" role="tab" tabIndex={mode === "csv" ? 0 : -1} aria-controls="input-panel" aria-selected={mode === "csv"} onClick={() => setMode("csv")}>Impor CSV</button></div>
        <div className="input-panel" id="input-panel" role="tabpanel" aria-labelledby={`mode-${mode}`}><form id="schedule-input" className="input-form" onSubmit={save}>
          <div className="participant-field">
            <div className="participant-caption"><label htmlFor="participant-name">Nama kamu</label><small id="participant-length">{name.length}/{PARTICIPANT_NAME_MAX} karakter</small></div>
            <input id="participant-name" value={name} onChange={(event) => setName(event.target.value)} minLength={PARTICIPANT_NAME_MIN} maxLength={PARTICIPANT_NAME_MAX} autoComplete="nickname" aria-describedby="participant-length" placeholder="Nama panggilan" required />
          </div>
          {mode === "csv" ? <div className="csv-box"><div className="csv-guide"><strong>Gunakan JKT48 Schedule Recap</strong><ol><li>Pasang dan jalankan ekstensi <a href="https://chromewebstore.google.com/detail/jkt48-schedule-recap/amkifnihmncpgmnjaojdmcohmnpalbki" target="_blank" rel="noopener noreferrer">JKT48 Schedule Recap</a>.</li><li>Ekspor CSV dari ekstensi, lalu unggah file lengkapnya di sini.</li><li>Tiket untuk {data.event?.event_date ?? "tanggal event"} akan dipilih otomatis; jalur mengikuti jadwal aplikasi.</li></ol></div><div className="csv-actions"><label className="file-button"><input type="file" accept=".csv,text/csv" onChange={importCsv} />Pilih CSV hasil ekspor</label></div><small>Tambahkan absen CAT lewat pilihan manual.</small></div>
            : <div className="manual-picker"><label className="picker-search"><span>{isConcertPicker ? "Cari kategori CAT" : "Cari member"}</span><input type="search" value={pickerQuery} onChange={(event) => setPickerQuery(event.target.value)} placeholder={isConcertPicker ? "Contoh CAT 4" : "Nama lengkap atau nickname…"} /></label><div className="picker-ticket-tabs" role="tablist" aria-label="Tipe tiket pilihan manual" onKeyDown={navigateTabs}>{TICKET_TABS.map((type, index) => <button type="button" id={`picker-tab-${index}`} role="tab" tabIndex={pickerTicket === type ? 0 : -1} aria-controls="picker-panel" aria-selected={pickerTicket === type} key={type} onClick={() => { setPickerTicket(type); setPickerQuery(""); }}><span className="picker-name-full">{type}</span><span className="picker-name-short">{type === "Meet & Greet" ? "MnG" : type}</span></button>)}</div><div className="slot-picker" id="picker-panel" role="tabpanel" tabIndex={0} aria-labelledby={`picker-tab-${TICKET_TABS.indexOf(pickerTicket)}`}><p className="slot-picker-title">Pilih jadwal <span>{selected.length} dipilih · {pickerVisible.length} hasil</span></p>{pickerVisible.map((slot) => <label key={slot.id}><input type="checkbox" checked={selected.includes(slot.id)} onChange={() => toggleSlot(slot.id)} /><span><strong>{slot.member_name}</strong><small>{slot.ticket_type === CONCERT_TICKET ? slot.lane_label || slot.session_label : [slot.session_label, slot.lane_label || "Jalur menyusul", slot.group_name].join(" · ")}</small></span></label>)}{!pickerVisible.length && <p className="slot-picker-empty">{isConcertPicker ? "Tidak ada kategori yang cocok." : "Tidak ada member yang cocok."}</p>}</div></div>}
        </form></div>
      </div>
      <div className="dialog-actions"><p className="form-feedback" role="status">{feedback}</p><button type="submit" form="schedule-input" className="primary-button submit-button" disabled={saving || selected.length === 0 || name.trim().length < PARTICIPANT_NAME_MIN || name.trim().length > PARTICIPANT_NAME_MAX}>{saving ? "Menyimpan…" : (selected.length ? "Simpan " + selected.length + " jadwal" : "Simpan jadwal")}</button></div>
    </dialog>
  </>;
}
