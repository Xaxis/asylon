import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The touch icon: the mark in paper on the site's deep green. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#1d3b2a",
      }}
    >
      <svg
        role="img"
        aria-label="Asylon mark"
        width="120"
        height="120"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#f3f0e8"
        strokeWidth="1.6"
        strokeLinecap="round"
      >
        <path d="M5 19V11a7 7 0 0 1 14 0v8" />
        <path d="M9 19v-6a3 3 0 0 1 6 0v6" opacity="0.55" />
        <path d="M2.5 19.5h19" />
      </svg>
    </div>,
    size,
  );
}
