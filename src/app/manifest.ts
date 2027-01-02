import type { MetadataRoute } from "next";
import { IDENTITAS } from "@/lib/identitas";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${IDENTITAS.nama} | ${IDENTITAS.kelompok}`,
    short_name: IDENTITAS.kelompokRingkas,
    description: IDENTITAS.deskripsi,
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f1",
    theme_color: "#1f4d2e",
    lang: "id",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
