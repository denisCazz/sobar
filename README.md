# Sobar Energia · Carichi biogas

Registro di cosa viene caricato nell'impianto biogas di Sobar Energia (Gruppo Franchina).

- **operatore**: una schermata, pensata per il telefono, con cosa (i materiali più usati a un
  tocco, gli altri in elenco o scritti a mano), quanto (con le ultime quantità già pronte) e
  quando (adesso, oppure un orario fino a 31 giorni indietro). Vede i suoi carichi del giorno e
  può annullarne uno entro 15 minuti. La tramoggia è una sola, quindi il digestore non si sceglie.
- **operatore → magazzino**: vede le giacenze e registra gli arrivi (annulla i suoi entro 15 minuti);
  non corregge, non imposta scorte minime e non elimina.
- **senza linea**: se la pagina è già aperta il carico resta sul telefono e parte da solo quando
  torna la connessione, con l'ora giusta e senza doppioni (`/api/carichi`, colonna `chiave`).
- **sul telefono**: dal browser, "Aggiungi a schermata Home" la apre come un'app.
- **admin**: lo storico di tutti i carichi, con filtri per periodo, materiale e operatore,
  totali per materiale e download CSV. Può eliminare qualunque carico e registrarne di nuovi.
- **admin → magazzino**: giacenza di ogni materiale (arrivi + rettifiche − carichi), arrivi con
  data, fornitore e DDT, "Correggi giacenza" (si scrive quanto ce n'è davvero e la differenza diventa
  una rettifica), scorta minima per materiale con evidenza di quelli sotto scorta o in negativo.
- **admin → elenchi**: materiali, categorie, unità di misura e fornitori proposti nei moduli.
  Rinominare una voce aggiorna anche i dati già registrati; quelle in uso si nascondono e non si
  eliminano; un materiale scritto a mano si mette in elenco con un tocco.
- **admin → persone**: chi può entrare, con quale ruolo; sospensione immediata. Gli utenti fissi
  "admin" e "operatore" hanno la password nelle variabili d'ambiente.
- **admin → assistente**: messaggi e vocali per chiedere giacenze, arrivi e storico, e per registrare
  carichi e arrivi dopo una conferma. Il pulsante compare con `ASSISTENTE_URL` e `ASSISTENTE_TOKEN`.

I materiali scritti a mano compaiono nello storico come "fuori elenco" e vengono proposti
nell'elenco dell'operatore le volte successive. Gli elenchi stanno nella tabella `voci`;
`src/lib/materiali.ts` contiene solo quelli di partenza, usati al primo avvio.

## Avvio

Copia `.env.example` in `.env` e compila le variabili, poi:

```
npm install
npm run dev     # http://localhost:3017
```

In produzione: `Dockerfile` (Next.js standalone, porta 3000).
