import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Imagem que aparece quando o link do site é compartilhado (WhatsApp, Facebook...).
export const alt = "OrçaSempre: orçamento profissional para eletricista, no celular";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Cores da marca.
const VERDE = "#0E3B35";
const AMARELO = "#FFB31A";

export default async function Image() {
  // Logo branca (o raio faz o papel da cedilha), lida do arquivo da marca.
  const marca = await readFile(join(process.cwd(), "src/assets/marca/orcasempre-branca.png"));
  const marcaSrc = `data:image/png;base64,${marca.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: VERDE,
          color: "white",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        {/* 855 x 152 é o tamanho original da logo */}
        {/* eslint-disable-next-line @next/next/no-img-element -- dentro do ImageResponse não existe next/image */}
        <img src={marcaSrc} width={450} height={80} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>Orçamento profissional na mão do cliente.</div>
          <div style={{ fontSize: 36, color: "#cfe3dd" }}>Monte no celular e mande em PDF pelo WhatsApp. Feito para eletricista.</div>
        </div>
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            background: AMARELO,
            color: VERDE,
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
