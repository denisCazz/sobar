"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Button and chat come from the shared assistant service.
export function Assistente({ url }: { url: string }) {
  const router = useRouter();
  useEffect(() => {
    // Refresh in place: what is being typed in a form stays there.
    const onChange = (event: Event) => {
      event.preventDefault();
      router.refresh();
    };
    window.addEventListener("assistente:modifiche", onChange);
    return () => window.removeEventListener("assistente:modifiche", onChange);
  }, [router]);
  useEffect(() => {
    const id = "assistente-widget";
    if (document.getElementById(id)) return;
    const script = document.createElement("script");
    script.id = id;
    script.src = `${url.replace(/\/+$/, "")}/widget.js`;
    script.dataset.token = "/api/assistente/token";
    script.dataset.colore = "#134828";
    // Above the navigation bar of the phone.
    script.dataset.alto = "64";
    document.head.append(script);
  }, [url]);
  return null;
}
