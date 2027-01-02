<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Aturan proyek PupukTani

- Baca `README.md` dulu. `PROMPT_ANTIGRAVITY.md` adalah prompt awal dan sebagian sudah lama.
- Kasbon diizinkan: jangan mensyaratkan `status_bayar = 'Sudah'` untuk serah terima. Kas hanya menghitung transaksi yang sudah dibayar; stok menghitung yang sudah diserahkan.
- Jangan mengubah migrasi lama atau menjalankannya ulang; buat file migrasi baru.
- Mutasi transaksi lewat RPC Postgres. Data tiap kelompok tani harus tetap terpisah (`kelompok_id`, RLS).
- UI berbahasa Indonesia, mengutamakan HP, dan ramah pengguna lanjut usia (huruf besar, target sentuh minimal 48px).
- Identitas: "Layanan Pupuk Subsidi"; nama kelompok selalu dari database. Pakai `src/lib/identitas.ts` dan `components/logo.tsx`; jangan menulis nama langsung di komponen. Jangan ganti domain `@pupuktani.local`.
