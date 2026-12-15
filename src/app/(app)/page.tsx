import { redirect } from "next/navigation";
import { requirePage } from "@/lib/auth";

export default async function HomePage() {
  const user = await requirePage();
  redirect(user.ruolo === "admin" ? "/storico" : "/carico");
}
