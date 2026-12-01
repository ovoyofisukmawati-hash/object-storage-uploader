"use client";

import { ChangeEvent, DragEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cloud, File, FileImage, FileText, HardDrive, LoaderCircle, LogOut, Search, ShieldCheck, Trash2, Upload, X } from "lucide-react";

type StoredFile = { key: string; size: number; lastModified: string | null };
type UploadItem = { id: string; file: File; progress: number; status: "ready" | "uploading" | "done" | "error"; error?: string };

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}
function displayName(key: string) { return key.split("/").at(-1) ?? key; }
function isImage(key: string) { return /\.(png|jpe?g|gif|webp|avif)$/i.test(key); }

export default function Home() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [queue, setQueue] = useState<UploadItem[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const refreshFiles = useCallback(async () => {
    const response = await fetch("/api/files", { cache: "no-store" });
    if (response.status === 401) { setAuthenticated(false); return; }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Gagal memuat berkas.");
    setFiles(data.files);
    setAuthenticated(true);
  }, []);

  useEffect(() => { refreshFiles().catch((error: Error) => setNotice(error.message)); }, [refreshFiles]);

  const filteredFiles = useMemo(() => files.filter((file) => displayName(file.key).toLowerCase().includes(query.toLowerCase())), [files, query]);
  const totalSize = files.reduce((total, file) => total + file.size, 0);

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;
    setQueue((current) => [...current, ...incoming.map((file) => ({ id: crypto.randomUUID(), file, progress: 0, status: "ready" as const }))]);
  }
  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  }
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false);
    if (event.dataTransfer.files) addFiles(event.dataTransfer.files);
  }

  async function uploadOne(item: UploadItem) {
    setQueue((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "uploading", progress: 15 } : entry));
    try {
      const response = await fetch("/api/upload-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: item.file.name, type: item.file.type || "application/octet-stream", size: item.file.size }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Gagal menyiapkan upload.");
      setQueue((current) => current.map((entry) => entry.id === item.id ? { ...entry, progress: 45 } : entry));
      const uploaded = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": item.file.type || "application/octet-stream" }, body: item.file });
      if (!uploaded.ok) throw new Error("Upload ke Object Storage gagal. Periksa konfigurasi CORS bucket.");
      setQueue((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "done", progress: 100 } : entry));
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload gagal.";
      setQueue((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "error", error: message } : entry));
      return false;
    }
  }

  async function uploadAll() {
    const pending = queue.filter((item) => item.status === "ready" || item.status === "error");
    if (!pending.length) return;
    setBusy(true); setNotice("");
    let failures = 0;
    for (const item of pending) if (!(await uploadOne(item))) failures++;
    await refreshFiles(); setBusy(false);
    setNotice(failures ? `${failures} berkas gagal diunggah.` : `${pending.length} berkas berhasil diunggah.`);
  }

  async function removeFile(key: string) {
    if (!window.confirm(`Hapus ${displayName(key)}?`)) return;
    const response = await fetch(`/api/files?key=${encodeURIComponent(key)}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setNotice(data.error ?? "Gagal menghapus berkas."); return; }
    setFiles((current) => current.filter((file) => file.key !== key));
    setNotice("Berkas berhasil dihapus.");
  }

  async function login(event: FormEvent) {
    event.preventDefault(); setLoginError("");
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    const data = await response.json();
    if (!response.ok) { setLoginError(data.error ?? "Gagal masuk."); return; }
    setPassword(""); await refreshFiles();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false); setFiles([]); setQueue([]);
  }

  if (authenticated === null) return <main className="min-h-screen grid place-items-center text-slate-400"><LoaderCircle className="animate-spin" /></main>;

  if (!authenticated) return (
    <main className="min-h-screen grid place-items-center px-5">
      <form onSubmit={login} className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-950/80 p-8 shadow-2xl">
        <div className="mb-6 grid h-12 w-12 place-items-center rounded-xl bg-blue-500/15 text-blue-400"><Cloud /></div>
        <p className="text-sm font-semibold text-blue-400">RUANG BERKAS</p>
        <h1 className="mt-2 text-2xl font-bold">Masuk ke dashboard</h1>
        <p className="mt-2 text-sm text-slate-400">Gunakan kata sandi admin yang tersimpan di server.</p>
        <label className="mt-6 block text-sm text-slate-300" htmlFor="password">Kata sandi</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-blue-500" required />
        {loginError && <p className="mt-3 text-sm text-rose-400">{loginError}</p>}
        <button className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-500">Masuk</button>
      </form>
    </main>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-800/90 bg-[#090d16]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500/15 text-blue-400"><Cloud size={22} /></span><span><span className="block font-bold">Ruang Berkas</span><span className="block text-xs text-slate-500">Object Storage</span></span></div>
          <button onClick={logout} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"><LogOut size={16} /><span className="hidden sm:inline">Keluar</span></button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pb-16 pt-9 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-blue-400">PENGELOLAAN FILE</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Semua file, satu tempat.</h1><p className="mt-2 text-slate-400">Unggah gambar dan dokumen langsung ke Object Storage.</p></div><button onClick={() => inputRef.current?.click()} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold hover:bg-blue-500"><Upload size={17} /> Pilih berkas</button></div>

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-5"><div className="flex justify-between text-slate-400"><span className="text-sm">Total berkas</span><File size={18} /></div><p className="mt-3 text-2xl font-bold">{files.length}</p></div>
          <div class="rounded-xl border border-slate-800 bg-slate-900/65 p-5"><div className="flex justify-between text-slate-400"><span className="text-sm">Total digunakan</span><HardDrive size={18} /></div><p className="mt-3 text-2xl font-bold">{formatBytes(totalSize)}</p></div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-5"><div className="flex justify-between text-slate-400"><span className="text-sm">Penyimpanan</span><ShieldCheck size={18} /></div><p className="mt-3 text-2xl font-bold">S3 Compatible</p></div>
        </section>

        <section onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop} className={`rounded-2xl border border-dashed p-6 transition sm:p-9 ${dragging ? "border-blue-400 bg-blue-500/10" : "border-slate-700 bg-slate-900/35"}`}>
          <input ref={inputRef} type="file" multiple className="hidden" onChange={onInputChange} />
          <button onClick={() => inputRef.current?.click()} className="mx-auto flex w-full flex-col items-center text-center"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-500/10 text-blue-400"><Upload size={25} /></span><span className="mt-4 font-semibold">Tarik file ke sini atau <span className="text-blue-400">pilih dari perangkat</span></span><span className="mt-2 text-sm text-slate-500">Gambar, PDF, dokumen, spreadsheet, CSV, dan ZIP</span></button>
          {queue.length > 0 && <div className="mx-auto mt-6 max-w-3xl border-t border-slate-800 pt-5"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold">Antrean upload ({queue.length})</span><button onClick={() => setQueue((current) => current.filter((item) => item.status === "uploading"))} className="text-xs text-slate-400">Hapus yang selesai</button></div>
            <div className="space-y-2">{queue.map((item) => <div key={item.id} className="flex items-center gap-3 rounded-lg bg-slate-950/70 px-3 py-2.5">{isImage(item.file.name) ? <FileImage size={20} /> : <File size={20} />}<div className="min-w-0 flex-1"><div className="truncate text-sm">{item.file.name}</div><div className="text-xs text-slate-500">{formatBytes(item.file.size)}{item.error ? ` · ${item.error}` : ""}</div>{item.status === "uploading" && <div className="mt-2 h-1 overflow-hidden rounded bg-slate-800"><div className="h-full animate-pulse rounded bg-blue-500" style={{ width: `${item.progress}%` }} /></div>}</div><span className={`text-xs ${item.status === "done" ? "text-emerald-400" : item.status === "error" ? "text-rose-400" : "text-slate-500"}`}>{item.status === "done" ? "Selesai" : item.status === "error" ? "Gagal" : item.status === "uploading" ? "Mengunggah" : "Siap"}</span><button onClick={() => setQueue((current) => current.filter((entry) => entry.id !== item.id))} aria-label="Hapus dari antrean"><X size={16} /></button></div>)}</div>
            <button disabled={busy || !queue.some((item) => item.status === "ready" || item.status === "error")} onClick={uploadAll} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold disabled:opacity-50">{busy && <LoaderCircle size={17} className="animate-spin" />}{busy ? "Mengunggah..." : "Mulai upload"}</button>
          </div>}
        </section>

        {notice && <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm">{notice}<button onClick={() => setNotice("")}><X size={16} /></button></div>}

        <section className="mt-10"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">File tersimpan</h2><p className="mt-1 text-sm text-slate-500">Daftar file pada bucket Object Storage Anda.</p></div><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari file..." className="w-full rounded-lg border border-slate-800 bg-slate-900 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64" /></div></div>
          {filteredFiles.length === 0 ? <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-5 py-12 text-center"><Cloud className="mx-auto text-slate-500" /><p className="mt-4 font-semibold">{query ? "Tidak ada file yang cocok" : "Belum ada file"}</p></div> : <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/55"><div className="hidden grid-cols-[minmax(0,1fr)_120px_180px_100px] gap-4 border-b border-slate-800 px-5 py-3 text-xs uppercase text-slate-500 sm:grid"><span>Nama file</span><span>Ukuran</span><span>Diunggah</span><span className="text-right">Aksi</span></div><div className="divide-y divide-slate-800">{filteredFiles.map((file) => <div key={file.key} className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_120px_180px_100px] sm:items-center sm:px-5"><div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-800 text-blue-300">{isImage(file.key) ? <img src={`/api/preview?key=${encodeURIComponent(file.key)}`} alt="" className="h-full w-full object-cover" /> : <File size={20} />}</div><div className="min-w-0"><p className="truncate text-sm font-medium">{displayName(file.key)}</p><p className="truncate text-xs text-slate-500">{file.key}</p></div></div><span className="text-xs text-slate-400">{formatBytes(file.size)}</span><span className="text-xs text-slate-400">{file.lastModified ? new Date(file.lastModified).toLocaleString("id-ID") : "—"}</span><div className="flex justify-end gap-2"><a href={`/api/download?key=${encodeURIComponent(file.key)}`} className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800">Unduh</a><button onClick={() => removeFile(file.key)} aria-label="Hapus file" className="rounded-md border border-slate-700 p-1.5 text-slate-400 hover:text-rose-400"><Trash2 size={15} /></button></div></div>)}</div></div>}
        </section>
      </main>
    </div>
  );
}
