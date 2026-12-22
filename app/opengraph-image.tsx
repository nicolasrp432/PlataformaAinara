import symbol from "@/lib/mitra-symbol.json"
import { ImageResponse } from "next/og"

export const runtime = "edge"
export const alt = "Mitra | Desde la raíz"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F5F1E8",
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(246,210,92,0.25), transparent 55%), radial-gradient(circle at 80% 80%, rgba(184,144,46,0.18), transparent 55%)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 140,
            height: 140,
            borderRadius: 32,
            background: symbol.base,
            marginBottom: 48,
          }}
        >
          <svg width="140" height="140" viewBox="0 0 64 64">
            <path d={symbol.orb} fill={symbol.sun} />
            <path d={symbol.leaf} fill={symbol.left} />
            <path d={symbol.leaf} transform="translate(64 0) scale(-1 1)" fill={symbol.right} />
          </svg>
        </div>
        <div
          style={{
            fontSize: 120,
            fontFamily: "Georgia, serif",
            fontWeight: 600,
            letterSpacing: 6,
            color: symbol.base,
          }}
        >
          Mitra
        </div>
        <div
          style={{
            marginTop: 16,
            fontSize: 34,
            letterSpacing: 14,
            textTransform: "uppercase",
            color: "#236C58",
          }}
        >
          Desde la raíz
        </div>
      </div>
    ),
    { ...size }
  )
}
