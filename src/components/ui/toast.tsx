"use client";

import * as React from "react";

// Selalu terlihat, juga di atas jendela (modal). Ketuk untuk menutup.
export function Toast({ msg, onClose }: { msg: { type: "ok" | "err"; text: string } | null; onClose: () => void }) {
  const tutup = React.useRef(onClose);
  React.useEffect(() => { tutup.current = onClose; }, [onClose]);
  // Notifikasi berhasil hilang sendiri; pesan gagal tetap tampil sampai ditutup.
  React.useEffect(() => {
    if (msg?.type !== "ok") return;
    const timer = setTimeout(() => tutup.current(), 2500);
    return () => clearTimeout(timer);
  }, [msg]);
  if (!msg) return null;
  return (
    <button type="button" role={msg.type === "err" ? "alert" : "status"} onClick={onClose}
      className={`no-print fixed inset-x-4 bottom-32 z-[60] mx-auto max-w-md rounded-xl border px-4 py-3 text-left text-sm font-medium shadow-lg md:bottom-6 ${
        msg.type === "ok" ? "border-[#166534] bg-[#dcfce7] text-[#166534]" : "border-[#991b1b] bg-[#fee2e2] text-[#991b1b]"
      }`}>
      {msg.type === "err" && <strong>Gagal: </strong>}
      {/failed to fetch|networkerror|load failed/i.test(msg.text)
        ? "Tidak tersambung ke server. Periksa internet Anda, lalu cek dulu apakah data sudah tersimpan sebelum mengulang."
        : msg.text} <span aria-hidden className="float-right pl-3">✕</span>
    </button>
  );
}
