import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import "@/styles.css";

const siteOrigin =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "") ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: "SLAMS — Smart Lecture Attendance Management",
    template: "%s",
  },
  description:
    "Digital lecture attendance for universities: QR-code sign-in, live sessions, GPS verification, automatic attendance percentages, and instant PDF/Excel reports.",
  authors: [{ name: "SLAMS" }],
  openGraph: {
    siteName: "SLAMS",
    title: "SLAMS — Smart Lecture Attendance Management",
    description:
      "Replace paper attendance sheets with secure QR-code sign-in, live sessions, and instant reports.",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        alt: "SLAMS live attendance session with QR sign-in",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SLAMS — Smart Lecture Attendance Management",
    description:
      "Secure QR-code lecture sign-in, live sessions, GPS verification, and instant PDF/Excel reports.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f5c4b" },
    { media: "(prefers-color-scheme: dark)", color: "#0d2921" },
  ],
};

const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("slams-theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}if(t==="dark")document.documentElement.classList.add("dark");}catch(e){}`;

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "SLAMS — Smart Lecture Attendance Management",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  description:
    "Digital lecture attendance for universities: QR-code sign-in, live sessions, GPS verification, automatic attendance percentages, and instant PDF/Excel reports.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
