import type { MetadataRoute } from "next";

// Lets the phone add Sobar to the home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sobar Energia",
    short_name: "Sobar",
    description: "Registro dei carichi dell'impianto biogas.",
    lang: "it",
    start_url: "/",
    display: "standalone",
    background_color: "#0b1c45",
    theme_color: "#0b1c45",
    icons: [
      { src: "/icona-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icona-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
