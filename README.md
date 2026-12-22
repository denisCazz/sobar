# Sobar Energia · Carichi biogas

Registro di cosa viene caricato nell'impianto biogas di Sobar Energia (Gruppo Franchina).

- **operatore**: una schermata, pensata per il telefono, in cui sceglie il materiale da un
  elenco (insilati, effluenti, sottoprodotti, additivi) oppure lo scrive a mano se non c'è,
  e indica quantità e unità (t, m³, kg). Vede i suoi carichi del giorno e può annullarne uno
  entro 15 minuti.
- **admin**: lo storico di tutti i carichi, con filtri per periodo, materiale e operatore,
  totali per materiale e download CSV. Può eliminare qualunque carico e registrarne di nuovi.
- **admin → magazzino**: giacenza di ogni materiale (arrivi + rettifiche − carichi), arrivi con
  data, fornitore e DDT, inventario (si scrive la quantità contata e la differenza diventa una
  rettifica), scorta minima per materiale con evidenza di quelli sotto scorta o in negativo.
- **admin → persone**: chi può entrare, con quale ruolo; sospensione immediata. Gli utenti fissi
  "admin" e "operatore" hanno la password nelle variabili d'ambiente.

I materiali scritti a mano compaiono nello storico come "fuori elenco" e vengono proposti
nell'elenco dell'operatore le volte successive. L'elenco base è in `src/lib/materiali.ts`.

## Avvio

Copia `.env.example` in `.env` e compila le variabili, poi:

```
npm install
npm run dev     # http://localhost:3017
```

In produzione: `Dockerfile` (Next.js standalone, porta 3000).
