import type { Metadata, Viewport } from "next";
import { Geist, Outfit } from "next/font/google";
import { APP_NAME } from "@/config/theme";
import { ServiceWorker } from "@/features/install/service-worker";
import { cn } from "@/lib/utils";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Host a private karaoke room or join your friends and reserve songs.",
  appleWebApp: { capable: true, title: "Tinaoke" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0D0D12",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("dark", geist.variable, outfit.variable)}
    >
      <body className="min-h-svh bg-background font-sans text-foreground antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
