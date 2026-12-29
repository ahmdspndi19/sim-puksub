/**
 * Kompres foto di browser sebelum diunggah:
 * - Format output: JPEG
 * - Sisi terpanjang maksimal 1280px
 * - Kualitas 0.7
 * - Maksimal ukuran 2 MB
 */
export async function compressImageToJpeg(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Berkas harus berupa gambar.");
  }

  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Gagal memproses gambar.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.7)
  );
  if (!blob) throw new Error("Gagal mengonversi gambar ke JPEG.");
  if (blob.size > 2 * 1024 * 1024) {
    throw new Error("Ukuran foto setelah kompresi masih melebihi 2 MB.");
  }

  return new File([blob], `serah-terima-${Date.now()}.jpg`, { type: "image/jpeg" });
}
