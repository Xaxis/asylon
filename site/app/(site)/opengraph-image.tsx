import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share card: the mark, the name and the tagline on the site's paper colour. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#f3f0e8",
        color: "#1c211e",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <svg
          role="img"
          aria-label="Asylon mark"
          width="72"
          height="72"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#3b5a42"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d="M5 19V11a7 7 0 0 1 14 0v8" />
          <path d="M9 19v-6a3 3 0 0 1 6 0v6" opacity="0.55" />
          <path d="M2.5 19.5h19" />
        </svg>
        <div style={{ fontSize: 44, letterSpacing: 1 }}>{SITE.name}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: 76, lineHeight: 1.08, maxWidth: 960 }}>{SITE.tagline}</div>
        <div style={{ fontSize: 30, color: "#4a524d", maxWidth: 980 }}>
          An open, sourced plan for a self-sustaining village of 10 to 100 people.
        </div>
      </div>
      <div
        style={{
          display: "flex",
          borderTop: "2px solid #c9c3b4",
          paddingTop: 20,
          fontSize: 26,
          color: "#4a524d",
        }}
      >
        {SITE.domain}
      </div>
    </div>,
    size,
  );
}
