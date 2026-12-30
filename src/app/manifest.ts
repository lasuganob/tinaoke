import type { MetadataRoute } from "next";
import { APP_NAME } from "@/config/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: "Tinaoke",
    description: "Host a karaoke session, join a room and reserve songs.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0D0D12",
    theme_color: "#0D0D12",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Join a room", url: "/join" },
      { name: "Host dashboard", url: "/dashboard" },
    ],
  };
}
