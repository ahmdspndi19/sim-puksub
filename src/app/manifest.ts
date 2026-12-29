import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PupukTani - Sistem Pupuk Subsidi",
    short_name: "PupukTani",
    description: "Sistem pengelolaan pupuk subsidi kelompok tani",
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
    ],
  };
}
