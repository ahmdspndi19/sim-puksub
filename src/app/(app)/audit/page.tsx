import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge, Card } from "@/components/ui/primitives";
import type { AuditLogItem } from "@/lib/types";

export default async function AuditPage() {
  const { profile } = await requireUser(["admin"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_log")
    .select("*")
    .eq("kelompok_id", profile.kelompok_id)
    .order("waktu", { ascending: false })
    .limit(200);

  const logs = (data ?? []) as AuditLogItem[];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Audit Log</h1>
        <p className="text-sm text-[#5b6b56]">
          Catatan aktivitas sistem bersifat permanen (hanya tambah, tidak dapat diubah/dihapus).
          NIK selalu disamarkan.
        </p>
      </div>

      <Card>
        {logs.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5b6b56]">Belum ada catatan audit.</p>
        ) : (
          <>
            <div className="divide-y divide-[#e8ede5] md:hidden">
              {logs.map((log) => (
                <div key={log.id} className="space-y-1.5 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#1d2a1a]">{log.tabel}</span>
                    <Badge
                      variant={
                        log.aksi === "DELETE"
                          ? "danger"
                          : log.aksi === "INSERT"
                          ? "success"
                          : "warning"
                      }
                    >
                      {log.aksi}
                    </Badge>
                  </div>
                  <div className="text-[#5b6b56]">
                    {new Date(log.waktu).toLocaleString("id-ID", {
                      timeZone: "Asia/Makassar",
                    })}
                    {log.record_id ? ` · ID: ${log.record_id}` : ""}
                  </div>
                  <pre className="max-h-24 overflow-auto whitespace-pre-wrap break-all rounded-md bg-[#f4f6f1] p-2 font-mono text-xs text-[#374632]">
                    {JSON.stringify(log.data_baru || log.data_lama || {})}
                  </pre>
                </div>
              ))}
            </div>
            <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto md:block">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                    <th className="py-2 pr-3">Waktu</th>
                    <th className="py-2 pr-3">Aksi</th>
                    <th className="py-2 pr-3">Tabel</th>
                    <th className="py-2 pr-3">ID Data</th>
                    <th className="py-2">Perubahan</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-[#eef2ea] align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {new Date(log.waktu).toLocaleString("id-ID", {
                          timeZone: "Asia/Makassar",
                        })}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge
                          variant={
                            log.aksi === "DELETE"
                              ? "danger"
                              : log.aksi === "INSERT"
                              ? "success"
                              : "warning"
                          }
                        >
                          {log.aksi}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 font-mono">{log.tabel}</td>
                      <td className="py-2 pr-3 font-mono">{log.record_id || "-"}</td>
                      <td className="py-2 max-w-md truncate font-mono text-xs text-[#5b6b56]">
                        {JSON.stringify(log.data_baru || log.data_lama || {})}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
