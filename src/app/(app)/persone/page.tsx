import { PersonePanel } from "@/components/PersonePanel";
import { requirePage } from "@/lib/auth";
import { listPersone } from "@/lib/persone";

export const dynamic = "force-dynamic";

export default async function PersonePage() {
  const user = await requirePage("admin");
  const persone = await listPersone();
  return (
    <main className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Persone</h1>
      <p className="mb-5 text-sm text-[#5c564c]">Chi può entrare e con quale ruolo.</p>
      <PersonePanel persone={persone} mioId={user.id} />
    </main>
  );
}
