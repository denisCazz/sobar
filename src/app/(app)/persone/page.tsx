import { PersonePanel } from "@/components/PersonePanel";
import { requirePage } from "@/lib/auth";
import { listPersone } from "@/lib/persone";

export const dynamic = "force-dynamic";

export default async function PersonePage() {
  const user = await requirePage("admin");
  const persone = await listPersone();
  return (
    <main className="mx-auto max-w-3xl">
      <h1 className="titolo">Persone</h1>
      <p className="mb-5 mt-1.5 text-tenue">Chi può entrare e cosa può fare.</p>
      <PersonePanel persone={persone} mioId={user.id} />
    </main>
  );
}
