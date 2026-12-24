import { redirect } from "next/navigation";
import { requirePage } from "@/lib/auth";

export default async function HomePage() {
  const user = await requirePage();
  if (user.ruolo === "admin") redirect("/storico");
  if (user.moduli.length) redirect(`/${user.moduli[0]}`);
  return <p className="pannello p-5 text-tenue">Non hai ancora nessuna schermata. Chiedi all&apos;amministratore.</p>;
}
