# Sobar · Carichi biogas

## Accessi e ruoli (deciso dal proprietario, dicembre 2026)

- **admin** vede e fa tutto. Utente e password admin restano quelli attuali: non cambiarli senza richiesta.
- **operatore** vede solo la schermata dei carichi: registra e rivede i suoi del giorno.
- Le persone si gestiscono in `/persone` (solo admin). Gli utenti fissi `admin` e `operatore`
  prendono la password dalle variabili d'ambiente.
- I permessi si controllano sul server in ogni pagina, azione e API: nascondere un pulsante non basta.
- Ruolo e stato si leggono dal database a ogni richiesta: una sospensione vale subito.
- L'admin entra anche dalla dashboard del sito Franchina: token firmato con `INTEGRAZIONE_TOKEN`
  (stesso valore nel sito), valido un minuto e una sola volta, verificato in `src/lib/sso.ts`.

