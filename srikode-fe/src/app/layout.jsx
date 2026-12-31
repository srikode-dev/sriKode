import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { ThemeProvider } from "@/context/ThemeContext";
import SmoothScrollProvider from "@/components/shared/SmoothScrollProvider";
import GlobalLoader from "@/components/shared/GlobalLoader";
import TrafficTracker from "@/components/shared/TrafficTracker";
import { getCmsConfig, adsenseFrom } from "@/lib/api";
import { SITE_URL } from "@/lib/site";
import FestiveBar from "@/components/shared/FestiveBar";
import { activeEvent } from "@/lib/festivals";
import { adSpot } from "@/lib/ads";
import FooterAd from "@/components/layout/FooterAd";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SriKode — Web Development Tutorials & Guides",
    template: "%s | SriKode",
  },
  description: "Learn HTML, CSS, JavaScript, React, Next.js, and modern full-stack web development through step-by-step practical guides.",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.png", type: "image/png" },
    ],
    shortcut: "/favicon.png",
    apple: "/favicon.png",
  },
  keywords: ["web development", "tutorials", "coding", "HTML", "CSS", "JavaScript", "React", "Next.js", "Node.js", "MongoDB", "learn programming"],
  authors: [{ name: "SriKode" }],
  creator: "SriKode",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "SriKode",
    title: "SriKode — Web Development Tutorials & Guides",
    description: "Learn HTML, CSS, JavaScript, React, Next.js, and modern full-stack web development through step-by-step practical guides.",
    // The share picture comes from app/opengraph-image.jsx (posts use their own cover)
  },
  twitter: {
    card: "summary_large_image",
    title: "SriKode — Web Development Tutorials & Guides",
    description: "Learn HTML, CSS, JavaScript, React, Next.js, and modern full-stack web development through step-by-step practical guides.",
    creator: "@srikode",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default async function RootLayout({ children }) {
  let theme = null;
  let adsense = adsenseFrom(null);
  let festiveOn = true;
  let festiveEvents = [];
  let footerSpot = null;
  try {
    const cms = await getCmsConfig();
    adsense = adsenseFrom(cms);
    footerSpot = adSpot(cms, "aboveFooter");
    festiveOn = cms?.festive?.enabled !== false;
    festiveEvents = cms?.festive?.events || [];
    if (cms?.theme) {
      theme = cms.theme;
    }
  } catch (err) {
    // Graceful fallback to default CSS theme
  }

  // Festival greeting bar: festivals and their dates are set in the admin (Site Settings → Festivals)
  const festival = festiveOn ? activeEvent(festiveEvents) : null;

  // Colours are written into the page's CSS: anything that isn't a plain colour code uses the default
  const hex = (v, fallback) => (typeof v === "string" && /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v.trim()) ? v.trim() : fallback);
  const primaryColor = hex(theme?.primaryColor, "#2563eb");
  const primaryHover = hex(theme?.primaryHover, "#1d4ed8");
  const primaryLight = hex(theme?.primaryLight, "#eff6ff");
  const primaryText = hex(theme?.primaryText, "#1d4ed8");

  return (
    <html
      lang="en"
      // The theme script below may add class="dark" before React loads
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        {/* Apply the saved light/dark theme before the first paint (no flash) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";if(t==="dark")document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
        {/* AdSense: the account tag lets Google verify the site; the script loads only once ads are switched on in the admin */}
        {adsense.client && <meta name="google-adsense-account" content={adsense.client} />}
        {adsense.enabled && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsense.client}`}
            crossOrigin="anonymous"
          />
        )}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --sk-primary: ${primaryColor} !important;
                --sk-primary-hover: ${primaryHover} !important;
                --sk-primary-light: ${primaryLight} !important;
                --sk-primary-text: ${primaryText} !important;
                --primary: var(--sk-primary) !important;
                --primary-hover: var(--sk-primary-hover) !important;
              }
              .dark {
                --sk-primary: ${primaryColor} !important;
                --sk-primary-hover: ${primaryHover} !important;
                --sk-primary-light: ${primaryLight.startsWith('#') ? `${primaryLight}25` : primaryLight} !important;
                --sk-primary-text: color-mix(in srgb, ${primaryText} 40%, white) !important;
                --primary: var(--sk-primary) !important;
                --primary-hover: var(--sk-primary-hover) !important;
              }
            `,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <SmoothScrollProvider>
            <Suspense fallback={null}>
              <GlobalLoader />
            </Suspense>
            <TrafficTracker />
            <FestiveBar festival={festival} />
            <Header />
            <main className="min-h-screen">{children}</main>
            <FooterAd spot={footerSpot} />
            <Footer />
          </SmoothScrollProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
