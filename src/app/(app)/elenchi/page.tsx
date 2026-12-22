import Link from "next/link";
import { ElenchiPanel } from "@/components/ElenchiPanel";
import { requirePage } from "@/lib/auth";
import { getCatalogo, listVoci, type TipoVoce } from "@/lib/catalogo";

export const dynamic = "force-dynamic";

const VISTE: { tipo: TipoVoce; label: string; spiega: string }[] = [
  { tipo: "materiale", label: "Materiali", spiega: "Quello che si può scegliere nei carichi e negli arrivi, con l'unità già proposta." },
  { tipo: "categoria", label: "Categorie", spiega: "I gruppi in cui sono divisi i materiali. Ognuna ha il suo colore nei grafici." },
  { tipo: "unita", label: "Unità", spiega: "Le unità di misura proposte accanto alla quantità." },
  { tipo: "fornitore", label: "Fornitori", spiega: "Suggeriti quando registri un arrivo. Quelli nuovi si aggiungono da soli." },
];

export default async function ElenchiPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage("admin");
  const params = await searchParams;
  const vista = VISTE.find((item) => item.tipo === params.vista) ?? VISTE[0];
  const [voci, catalogo] = await Promise.all([listVoci(), getCatalogo()]);

  return (
    <main className="mx-auto max-w-3xl">
      <h1 className="titolo mb-4">Elenchi</h1>
      <nav aria-label="Elenco da gestire" className="grid grid-cols-2 gap-1.5 sm:flex">
        {VISTE.map((item) => (
          <Link
            key={item.tipo}
            href={`/elenchi?vista=${item.tipo}`}
            aria-current={item === vista ? "true" : undefined}
            className={`rounded-lg px-4 py-2.5 text-center font-semibold ${item === vista ? "bg-notte text-white" : "bg-white hover:bg-[#dfe6f1]"}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <p className="my-4 text-tenue">{vista.spiega}</p>
      <ElenchiPanel key={vista.tipo} tipo={vista.tipo} voci={voci.filter((voce) => voce.tipo === vista.tipo)} catalogo={catalogo} />
    </main>
  );
}
