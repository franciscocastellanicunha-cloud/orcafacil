import { ImageResponse } from "next/og";

// Imagem que aparece quando o link do site é compartilhado (WhatsApp, Facebook...).
export const alt = "OrçaSempre: orçamento profissional para eletricista, no celular";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1e40af",
          color: "white",
          padding: "70px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 22,
              background: "#fbbf24",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="56" height="56" viewBox="0 0 24 24">
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" fill="#0f172a" />
            </svg>
          </div>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>
            Orça<span style={{ color: "#fbbf24" }}>Sempre</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>
            Orçamento profissional na mão do cliente.
          </div>
          <div style={{ fontSize: 36, color: "#dbeafe" }}>
            Monte no celular e mande em PDF pelo WhatsApp. Feito para eletricista.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            background: "#fbbf24",
            color: "#0f172a",
            fontSize: 34,
            fontWeight: 800,
            padding: "14px 30px",
            borderRadius: 16,
          }}
        >
          5 orçamentos grátis
        </div>
      </div>
    ),
    size,
  );
}
