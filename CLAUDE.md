# Sobar · Carichi biogas

## Accessi e ruoli (deciso dal proprietario, dicembre 2026)

- **admin** vede e fa tutto. Utente e password admin restano quelli attuali: non cambiarli senza richiesta.
- L'admin principale entra con password e codice a 6 cifre del telefono (`ADMIN_TOTP`, stesso valore in tutte le app, `src/lib/codice.ts`);
  la sua sessione dura 7 giorni. Tutti gli altri entrano come prima, senza codice. Dalla dashboard del sito il codice non si ripete.
- **operatore** ha due schermate: Carico (registra e rivede i suoi del giorno) e Magazzino (vede
  giacenze e movimenti, registra gli arrivi e annulla i suoi entro 15 minuti). Correzioni, scorte
  minime ed eliminazioni restano all'admin.
- L'admin può cambiare in Accessi le schermate di un operatore (`utenti.moduli`, `src/lib/moduli.ts`): toglierne una o
  aggiungere lo Storico in sola lettura. NULL = le due di sempre.
- Le persone si gestiscono in `/persone` (solo admin). Gli utenti fissi `admin` e `operatore`
  prendono la password dalle variabili d'ambiente.
- I permessi si controllano sul server in ogni pagina, azione e API: nascondere un pulsante non basta.
- Ruolo e stato si leggono dal database a ogni richiesta: una sospensione vale subito.
- L'admin entra anche dalla dashboard del sito Franchina: token firmato con `INTEGRAZIONE_TOKEN`
  (stesso valore nel sito), valido un minuto e una sola volta, verificato in `src/lib/sso.ts`.
  Il token può contenere la pagina da aprire (`vai`): solo un percorso di questa app.
- La dashboard del sito legge numeri e scorte basse e giacenze sotto zero da `/api/integrazioni/riepilogo`
  (sola lettura, stesso token). Il formato è uguale in tutte le app: se cambia, cambiarlo anche in `sito-franchina/riepilogo.js`.

## Assistente (messaggi e vocali)

- La chat sta nel repo `assistente-gestionale`, uguale per tutte le app. Qui ci sono solo gli strumenti
  su carichi e magazzino (`src/lib/assistente.ts`), chiamati dal servizio con `ASSISTENTE_TOKEN`.
- È riservato agli admin, ricontrollati a ogni richiesta. Gli admin di un'altra app non arrivano qui,
  tranne l'amministratore principale.
- Legge giacenze, movimenti e storico; registra carichi e arrivi, sempre con conferma. Rettifiche,
  scorte minime, elenchi ed eliminazioni si fanno solo nell'app.
- App e assistente usano le stesse funzioni (`src/lib/carichi.ts`, `src/lib/magazzino.ts`): le regole stanno lì.

## Accesso unico (repo `accessi-franchina`)

- Le persone collegate (colonna `accessi_id`) si gestiscono in Accessi: nome, ruolo e sospensione arrivano da lì
  (`src/lib/accessi.ts`, `/api/accessi`, protetto da `ACCESSI_TOKEN`). In `/persone` si possono scollegare.
- I permessi si controllano sempre qui, a ogni richiesta. Accessi non vede e non modifica l'admin principale.
- Gli account si collegano, non si ricreano. Il login locale resta finché tutti entrano da Accessi.
- `admin` e l'utente condiviso `operatore` restano fuori da Accessi.
