import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");
  if (!path || path.includes("..")) {
    return NextResponse.json({ error: "Path foto tidak valid." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("foto-serah-terima")
    .createSignedUrl(path, 300); // Berlaku 5 menit

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ url: data.signedUrl });
}
