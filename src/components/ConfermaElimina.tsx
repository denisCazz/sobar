"use client";

// A delete button that asks first: there is no undo.
export function ConfermaElimina({ action, id, cosa }: { action: (formData: FormData) => Promise<void>; id: number; cosa: string }) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(`Eliminare ${cosa}?`)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="elimina" aria-label={`Elimina ${cosa}`}>Elimina</button>
    </form>
  );
}
