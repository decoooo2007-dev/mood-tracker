import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import {
  Alexandria,
  Amiri_Quran,
  Plus_Jakarta_Sans,
  Readex_Pro,
} from "next/font/google";
import { Providers } from "@/lib/providers";
import CookieConsent from "@/components/ui/CookieConsent";
import InstallPrompt from "@/components/ui/InstallPrompt";
import ServiceWorkerRegistration from "@/components/ui/ServiceWorkerRegistration";
import ThemeScript from "@/components/ThemeScript";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const alexandria = Alexandria({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-alexandria",
  display: "swap",
  preload: false,
});

const readexPro = Readex_Pro({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-readex",
  display: "swap",
  preload: false,
});

const amiriQuran = Amiri_Quran({
  subsets: ["arabic"],
  weight: ["400"],
  variable: "--font-quran",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "MoodFlow - Your Daily Mood Journal",
  description: "Track your emotions, understand your patterns, and improve your well-being with MoodFlow",
  robots: {
    index: false,
    follow: false,
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MoodFlow",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    title: "MoodFlow - Daily Mood Journal",
    description: "Track your emotions, understand your patterns, and improve your well-being",
    siteName: "MoodFlow",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#e8decb",
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") || undefined;

  return (
    <html
      lang="en"
      className={`light ${plusJakarta.variable} ${alexandria.variable} ${readexPro.variable} ${amiriQuran.variable}`}
      data-scenic="mashrabiya-arcade"
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var t = localStorage.getItem('moodflow-theme');
                if (t === 'dark') {
                  document.documentElement.classList.remove('light');
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.classList.add('light');
                }
                var p = localStorage.getItem('moodflow-palette');
                if (!p || p === '10') {
                  document.documentElement.setAttribute('data-scenic', 'mashrabiya-arcade');
                } else if (p === '12') {
                  document.documentElement.setAttribute('data-scenic', 'nile-canal');
                } else if (p === '13') {
                  document.documentElement.setAttribute('data-scenic', 'olive-terrace');
                } else if (p === '14') {
                  document.documentElement.setAttribute('data-scenic', 'nile-canal-ambient');
                } else if (p === '15') {
                  document.documentElement.setAttribute('data-scenic', 'olive-terrace-ambient');
                } else if (p === '16') {
                  document.documentElement.setAttribute('data-scenic', 'cloud-arches');
                } else if (p === '9') {
                  document.documentElement.setAttribute('data-scenic', 'sunlit-terrace');
                } else if (p === '11') {
                  document.documentElement.setAttribute('data-scenic', 'triple-arches');
                } else {
                  document.documentElement.removeAttribute('data-scenic');
                }
                var l = localStorage.getItem('moodflow-locale');
                if (l === 'ar') {
                  document.documentElement.dir = 'rtl';
                  document.documentElement.lang = 'ar';
                } else {
                  document.documentElement.dir = 'ltr';
                  document.documentElement.lang = 'en';
                }
              } catch (e) {}
            `,
          }}
        />
        {/* PWA Icons (apple-icon.tsx automatically generates 180x180 PNG apple-touch-icon) */}
        <link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
        {/* PWA Meta Tags */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="MoodFlow" />
        <meta name="application-name" content="MoodFlow" />
        <meta name="msapplication-TileColor" content="#2563EB" />
        <meta name="msapplication-tap-highlight" content="no" />
      </head>
      <body className="font-sans antialiased min-h-screen">
        <ThemeScript />
        <Providers>
          <main className="min-h-screen">
            {children}
          </main>
          <CookieConsent />
          <InstallPrompt />
          <ServiceWorkerRegistration />
        </Providers>
      </body>
    </html>
  );
}
