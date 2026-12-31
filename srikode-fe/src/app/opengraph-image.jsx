import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_HOST } from "@/lib/site";

// The picture shown when a SriKode page (other than a post with its own cover) is shared
// on WhatsApp, Facebook, X, LinkedIn... Made once when the site is built.
export const alt = "SriKode: learn web development with practical tutorials";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TOPICS = ["HTML & CSS", "JavaScript", "React", "Next.js", "Node.js", "MongoDB"];

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public", "favicon.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #0b1220 0%, #172554 50%, #1d4ed8 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- rendered to a picture, not a web page */}
          <img src={logoSrc} width={74} height={76} />
          <div style={{ display: "flex", fontSize: 46, fontWeight: 800, letterSpacing: -1 }}>SriKode</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 1.1, letterSpacing: -2, maxWidth: 980 }}>
            Learn web development with practical tutorials
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            {TOPICS.map((t) => (
              <div
                key={t}
                style={{
                  display: "flex",
                  padding: "10px 22px",
                  borderRadius: 999,
                  fontSize: 26,
                  fontWeight: 600,
                  background: "rgba(255,255,255,0.12)",
                  border: "1px solid rgba(255,255,255,0.25)",
                }}
              >
                {t}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28, color: "#bfdbfe" }}>
          <div style={{ display: "flex" }}>Step-by-step guides · Real projects · Free</div>
          <div style={{ display: "flex", fontWeight: 700, color: "#ffffff" }}>{SITE_HOST}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
