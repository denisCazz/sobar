import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { countCarichi } from "@/lib/carichi";
import { listGiacenze, stato } from "@/lib/magazzino";

export const dynamic = "force-dynamic";

// Shared secret with the admin site (sito-franchina). Without it the endpoint stays closed.
function allowed(request: NextRequest) {
  const expected = process.env.INTEGRAZIONE_TOKEN;
  if (!expected) return false;
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const digest = (value: string) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(digest(given), digest(expected));
}

const number = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

// Numbers and things to do for the dashboard of sito-franchina (admin only there). Same shape in every app.
export async function GET(request: NextRequest) {
  if (!allowed(request)) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
    const weekAgo = new Date(Date.parse(today) - 6 * 86_400_000).toISOString().slice(0, 10);
    const none = { materiale: null, operatore: null };
    const [stock, loadsToday, loadsWeek] = await Promise.all([
      listGiacenze(),
      countCarichi({ dal: today, al: today, ...none }),
      countCarichi({ dal: weekAgo, al: today, ...none }),
    ]);
    const low = stock.filter((g) => stato(g) === "sotto");
    const negative = stock.filter((g) => stato(g) === "negativa");
    const alert = (id: string, titolo: string, dettaglio: string) => ({ id, titolo, dettaglio, data: null, vai: "/magazzino", giorni: null });
    return NextResponse.json(
      {
        numeri: [
          { etichetta: "carichi oggi", valore: loadsToday },
          { etichetta: "carichi negli ultimi 7 giorni", valore: loadsWeek },
        ],
        nota: null,
        avvisi: [
          ...low.map((g) => alert(`scorta-${g.materiale}-${g.unita}`, `Scorta bassa: ${g.materiale}`, `Restano ${number(g.giacenza)} ${g.unita}, il minimo è ${number(g.minimo ?? 0)}`)),
          ...(negative.length
            ? [alert("sotto-zero", negative.length === 1 ? "1 giacenza sotto zero" : `${negative.length} giacenze sotto zero`, `Manca qualche arrivo: ${negative.slice(0, 3).map((g) => g.materiale).join(", ")}`)]
            : []),
        ],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Riepilogo per il sito:", error);
    return NextResponse.json({ error: "Riepilogo non riuscito" }, { status: 500 });
  }
}
