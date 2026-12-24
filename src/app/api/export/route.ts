import { NextResponse, type NextRequest } from "next/server";
import { currentUser, puo } from "@/lib/auth";
import { listCarichi, parseFiltri } from "@/lib/carichi";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

function cell(value: string) {
  // Semicolon-separated, as Excel expects with Italian settings.
  return /[";\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user || !puo(user, "storico")) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });

  const filtri = parseFiltri(Object.fromEntries(request.nextUrl.searchParams));
  const righe = await listCarichi(filtri, 100_000);
  const lines = [
    ["Data e ora", "Materiale", "Quantità", "Unità", "Operatore", "Fuori elenco"].join(";"),
    ...righe.map((row) =>
      [
        formatDateTime(row.created_at),
        row.materiale,
        String(row.quantita).replace(".", ","),
        row.unita,
        row.utente_nome,
        row.fuori_elenco ? "sì" : "no",
      ]
        .map(cell)
        .join(";")
    ),
  ];
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="carichi-sobar-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
