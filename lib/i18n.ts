import { createContext, useContext } from "react";

// English text is the key. Italian is looked up here; anything missing falls back to English.
export type Lang = "en" | "it";
export const LANGS: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "it", label: "Italiano" },
];
export const LANG_KEY = "glx-lang";

const IT: Record<string, string> = {
  // Top bar and general
  "Pricing Calculator": "Calcolatore prezzi",
  "Saved quotes": "Preventivi salvati",
  "Quotes": "Preventivi",
  "Advanced Settings": "Impostazioni avanzate",
  "Settings": "Impostazioni",
  "Currency": "Valuta",
  "Language": "Lingua",
  "Loading…": "Caricamento…",
  "Can't load settings": "Impossibile caricare le impostazioni",
  "Check MONGODB_URI in .env.local and that this computer's IP is allowed in MongoDB Atlas Network Access.":
    "Controlla MONGODB_URI in .env.local e che l'IP di questo computer sia consentito in MongoDB Atlas Network Access.",
  "Retry": "Riprova",
  "Close": "Chiudi",
  "Saved": "Salvato",
  "Saved {n}": "Salvato {n}",

  // Advanced option
  "Advanced option": "Opzioni avanzate",
  "Producer": "Produttore",
  "Product": "Prodotto",
  "Select producer": "Seleziona produttore",
  "Select product": "Seleziona prodotto",
  "Select a producer first": "Seleziona prima un produttore",
  "Gross price": "Prezzo lordo",
  "Sandpaper cost": "Costo carta abrasiva",
  "discount": "sconto",
  "Producer discount": "Sconto produttore",
  "Discount for Abrasive Lombarda": "Sconto per Abrasive Lombarda",
  "amount": "importo",
  "No producers yet. Add them in Advanced Settings → Producers.":
    "Nessun produttore. Aggiungili in Impostazioni avanzate → Produttori.",

  // Material, size, manufacture
  "Material rates": "Costi materiali",
  "Tape cost": "Costo nastro",
  "Item size": "Dimensioni pezzo",
  "Unit": "Unità",
  "Height": "Altezza",
  "Length": "Lunghezza",
  "One item manufacture cost": "Costo di produzione per pezzo",
  "Enter the item count": "Inserisci il numero di pezzi",
  "Labour cost per day": "Costo manodopera al giorno",
  "Item count (per day)": "Numero pezzi (al giorno)",
  "Base cost": "Costo base",

  // Pricing
  "Pricing formula": "Formula di prezzo",
  "Cost per item": "Costo per pezzo",
  "Multiplier": "Moltiplicatore",
  "Percent": "Percentuale",
  "Pricing": "Prezzo",
  "Show breakdown ▼": "Mostra dettaglio ▼",
  "Hide breakdown ▲": "Nascondi dettaglio ▲",
  "Price": "Prezzo",
  "OFF": "SCONTO",
  "Final price per item": "Prezzo finale per pezzo",
  "You save {v}": "Risparmi {v}",
  "Profit per item": "Utile per pezzo",
  "Save quote": "Salva preventivo",
  "Give a discount": "Applica uno sconto",
  "Discount %": "Sconto %",
  "Discount amount": "Importo sconto",

  // Quotation
  "Save calculation": "Salva calcolo",
  "Download quotation": "Scarica preventivo",
  "WhatsApp": "WhatsApp",
  "Share": "Condividi",
  "Send quotation on WhatsApp": "Invia preventivo su WhatsApp",
  "Share quotation": "Condividi preventivo",
  "Send on WhatsApp": "Invia su WhatsApp",
  "Customer name": "Nome cliente",
  "Start typing to find a saved customer": "Inizia a scrivere per trovare un cliente salvato",
  "WhatsApp number": "Numero WhatsApp",
  "Phone number": "Numero di telefono",
  "Quantity": "Quantità",
  "Include the country code, e.g. +94 or +39. The PDF is downloaded so you can attach it in the WhatsApp chat.":
    "Includi il prefisso internazionale, es. +94 o +39. Il PDF viene scaricato così puoi allegarlo nella chat WhatsApp.",
  "Enter the customer name": "Inserisci il nome del cliente",
  "Enter the customer's WhatsApp number": "Inserisci il numero WhatsApp del cliente",
  "Please wait…": "Attendere…",
  "Quotation {n} ready": "Preventivo {n} pronto",
  "WA_MESSAGE": "Gentile {name},\ngrazie per la sua richiesta. Ecco il preventivo {no} di {company}:\n{item}, {size}\nQuantità: {qty}\nTotale: {total}\nIn allegato il preventivo in PDF.",
  "Abrasive item": "Articolo abrasivo",
  "Tel": "Tel",
  "Valid until": "Valido fino al",
  "QUOTATION FOR": "PREVENTIVO PER",
  "Subtotal": "Subtotale",
  "TOTAL": "TOTALE",
  "Terms & notes": "Condizioni e note",
  "Prices valid for 30 days from the quote date.": "Prezzi validi 30 giorni dalla data del preventivo.",
  "Prices are per item in {c}.": "Prezzi per pezzo in {c}.",
  "Authorised signature": "Firma autorizzata",
  "Thank you for your business!": "Grazie per averci scelto!",

  "Country": "Paese",
  "Choose the country, then type the number. The PDF is downloaded so you can attach it in the WhatsApp chat.":
    "Scegli il paese, poi scrivi il numero. Il PDF viene scaricato così puoi allegarlo nella chat WhatsApp.",
  "Quotations": "Preventivi",
  "Search quote no, customer or phone…": "Cerca n. preventivo, cliente o telefono…",
  "Only quotations sent to customers": "Solo preventivi inviati ai clienti",
  "No quotations yet.": "Nessun preventivo.",
  "No customer": "Nessun cliente",

  "Choose the country, then type the number.": "Scegli il paese, poi scrivi il numero.",
  "Quotation {n} is ready": "Il preventivo {n} è pronto",
  "Share PDF": "Condividi PDF",
  "Choose the number. You can edit it or add another one; the list is saved.": "Scegli il numero. Puoi modificarlo o aggiungerne un altro; l'elenco viene salvato.",
  "Owner": "Titolare",
  "Add number": "Aggiungi numero",
  "Send": "Invia",
  "Enter a valid phone number with country code": "Inserisci un numero valido con il prefisso internazionale",
  "Remove": "Rimuovi",
  "WA_MESSAGE_LINK": "Gentile {name},\ngrazie per la sua richiesta. Ecco il preventivo {no} di {company}:\n{item}, {size}\nQuantità: {qty}\nTotale: {total}\n\nVisualizza o scarica il preventivo (PDF):\n{link}",
  "Copy link": "Copia link",
  "Link copied": "Link copiato",
  "Customer link (view / download PDF)": "Link per il cliente (vedi / scarica PDF)",
  "Quotation not found": "Preventivo non trovato",
  "The link may be wrong or the quotation was removed.": "Il link potrebbe essere errato o il preventivo è stato rimosso.",
  "View PDF": "Vedi PDF",
  "Open WhatsApp chat sends the message with a link where the customer can view and download the PDF.":
    "Apri chat WhatsApp invia il messaggio con un link dove il cliente può vedere e scaricare il PDF.",
  "Use Share PDF and pick WhatsApp to send the PDF file itself. Open WhatsApp chat only sends the text message.":
    "Usa Condividi PDF e scegli WhatsApp per inviare il file PDF. Apri chat WhatsApp invia solo il messaggio di testo.",
  "WhatsApp only accepts files you attach yourself: download the PDF, open the WhatsApp chat, then drag the PDF into it (or use the paper-clip).":
    "WhatsApp accetta solo file allegati da te: scarica il PDF, apri la chat WhatsApp e trascina il PDF (o usa la graffetta).",
  "Open WhatsApp chat": "Apri chat WhatsApp",
  "Open PDF": "Apri PDF",
  "This phone could not share the file. Use Open PDF and share it from there.":
    "Questo telefono non ha potuto condividere il file. Usa Apri PDF e condividilo da lì.",
  "Share PDF sends the whole PDF to WhatsApp, email or any app. Open WhatsApp chat opens the customer's chat with the message.":
    "Condividi PDF invia l'intero PDF a WhatsApp, email o altre app. Apri chat WhatsApp apre la chat del cliente con il messaggio.",
  "This browser can't share files directly (the app needs an https address for that). Open the PDF and use the phone's share button to send it.":
    "Questo browser non può condividere file direttamente (serve un indirizzo https). Apri il PDF e usa il tasto condividi del telefono.",

  // Customers
  "Customers": "Clienti",
  "Edit customer": "Modifica cliente",
  "New customer": "Nuovo cliente",
  "Save customer": "Salva cliente",
  'Delete customer "{n}"?': 'Eliminare il cliente "{n}"?',
  "Search name or phone…": "Cerca nome o telefono…",
  "+ Add customer": "+ Aggiungi cliente",
  "Customers are saved automatically when you create a quotation.": "I clienti vengono salvati automaticamente quando crei un preventivo.",
  "No customers yet.": "Nessun cliente.",
  "{n} quotation(s)": "{n} preventivo/i",
  "last": "ultimo",

  // Producers import
  "Bulk import from Excel": "Importa da Excel",
  "Columns: Producer | Product | Price (gross price per m²). New rows are added, prices are updated.":
    "Colonne: Produttore | Prodotto | Prezzo (prezzo lordo al m²). Le nuove righe vengono aggiunte, i prezzi aggiornati.",
  "Download template": "Scarica modello",
  "Upload Excel": "Carica Excel",
  "Imported {rows} rows: {pa} new producer(s), {na} new product(s), {pu} price(s) updated.":
    "Importate {rows} righe: {pa} nuovi produttori, {na} nuovi prodotti, {pu} prezzi aggiornati.",
  "{p} producers, {n} products": "{p} produttori, {n} prodotti",
  "{n} products": "{n} prodotti",
  "{n} without price": "{n} senza prezzo",

  // Admin drawer
  "Admin panel": "Pannello amministratore",
  "Lock": "Blocca",
  "Enter the 4-digit admin PIN": "Inserisci il PIN amministratore di 4 cifre",
  "Unlock": "Sblocca",
  "Producers": "Produttori",
  "Company": "Azienda",
  "Base currency (all costs are stored in this)": "Valuta base (tutti i costi sono salvati in questa valuta)",
  "On save, all costs and rates are converted to {c} at the current rate, so prices stay the same.":
    "Al salvataggio, tutti i costi e i cambi vengono convertiti in {c} al cambio attuale, quindi i prezzi restano invariati.",
  "Code": "Codice",
  "Symbol": "Simbolo",
  "Show": "Mostra",
  "Locked rates are not changed by Fetch live rates": "I cambi bloccati non vengono modificati da Aggiorna cambi",
  "+ Add currency": "+ Aggiungi valuta",
  "Fetch live rates": "Aggiorna cambi",
  "Locked = your own custom/bank rate, kept as typed. Unlocked rates are replaced when you fetch live market rates.":
    "Bloccato = il tuo cambio personalizzato/bancario, mantenuto com'è. I cambi sbloccati vengono sostituiti quando aggiorni i cambi di mercato.",
  "market": "mercato",
  "Live rates fetched ({d}). {n} unlocked rate(s) updated.": "Cambi aggiornati ({d}). {n} cambi sbloccati aggiornati.",
  "Unsaved changes": "Modifiche non salvate",
  "Reset": "Ripristina",
  "Save changes": "Salva modifiche",

  // Company tab
  "Shown on the calculator and on customer PDF quotes.": "Mostrato nel calcolatore e nei preventivi PDF per il cliente.",
  "Company name": "Nome azienda",
  "Address": "Indirizzo",
  "Phone": "Telefono",
  "Email": "Email",
  "VAT / Tax registration no.": "Partita IVA / Codice fiscale",
  "Quote footer note": "Nota a piè di pagina del preventivo",
  "Logo (PNG or JPG, under 250 KB)": "Logo (PNG o JPG, meno di 250 KB)",
  "Logo must be under 250 KB": "Il logo deve essere inferiore a 250 KB",
  "Remove logo": "Rimuovi logo",
  "Change admin PIN": "Cambia PIN amministratore",
  "Current PIN": "PIN attuale",
  "New PIN": "Nuovo PIN",
  "Change PIN": "Cambia PIN",
  "PIN changed": "PIN cambiato",
  "Rate change history": "Cronologia modifiche cambi",
  "Show history": "Mostra cronologia",
  "No changes yet.": "Nessuna modifica.",

  // Producers tab
  "Enter a producer name": "Inserisci il nome del produttore",
  'Delete producer "{n}" and all its products?': 'Eliminare il produttore "{n}" e tutti i suoi prodotti?',
  "Edit producer": "Modifica produttore",
  "New producer": "Nuovo produttore",
  "Producer name": "Nome produttore",
  "e.g. Abrasive Lombarda": "es. Abrasive Lombarda",
  "Product name": "Nome prodotto",
  "Delete product": "Elimina prodotto",
  "+ Add product": "+ Aggiungi prodotto",
  "Cancel": "Annulla",
  "Save producer": "Salva produttore",
  "Producers and their products. The gross price is used as the sand paper cost.":
    "Produttori e relativi prodotti. Il prezzo lordo è usato come costo della carta abrasiva.",
  "+ Add producer": "+ Aggiungi produttore",
  "No producers yet. Click “+ Add producer”.": "Nessun produttore. Clicca “+ Aggiungi produttore”.",
  "Edit": "Modifica",
  "Delete": "Elimina",
  "No products": "Nessun prodotto",

  // Saved quotes
  "Search quote ID, customer or project…": "Cerca ID preventivo, cliente o progetto…",
  "All currencies": "Tutte le valute",
  "Quote ID": "ID preventivo",
  "Date": "Data",
  "Customer": "Cliente",
  "Size (cm)": "Misure (cm)",
  "Qty": "Q.tà",
  "Curr.": "Val.",
  "Disc.": "Sconto",
  "Discount": "Sconto",
  "Final total": "Totale finale",
  "Net profit": "Utile netto",
  "PDF": "PDF",
  "No quotes found.": "Nessun preventivo trovato.",
  "Delete {n}?": "Eliminare {n}?",
  "Project": "Progetto",
  "Size": "Misure",
  "edge(s)": "bordo/i",
  "per": "per",
  "saved rate": "cambio salvato",
  "Original / unit": "Originale / pezzo",
  "unit": "pezzo",
  "Final / unit": "Finale / pezzo",
  "Grand total": "Totale complessivo",
  "Unit cost": "Costo unitario",
  "Markup": "Ricarico",
  "Net profit / unit": "Utile netto / pezzo",
  "Rates used": "Costi usati",
  "tape": "nastro",
  "labour/day": "manodopera/giorno",
  "items/day": "pezzi/giorno",
  "base cost": "costo base",
  "in": "in",
  "Sand paper": "Carta abrasiva",
  "mfg": "produzione",
  "labor": "manodopera",
  "Download PDF": "Scarica PDF",

  // PDF
  "QUOTATION": "PREVENTIVO",
  "CALCULATION SHEET": "FOGLIO DI CALCOLO",
  "Calculation sheet logos": "Loghi del foglio di calcolo",
  "Changes apply straight away to every calculation sheet PDF. Both logos are shown at the same size.": "Le modifiche valgono subito per ogni PDF. I due loghi hanno la stessa dimensione.",
  "Lankan logo": "Logo Sri Lanka",
  "Italy logo": "Logo Italia",
  "Left side of the calculation sheet": "Lato sinistro del foglio di calcolo",
  "Right side of the calculation sheet": "Lato destro del foglio di calcolo",
  "Change": "Cambia",
  "Default": "Predefinito",
  "Logo updated": "Logo aggiornato",
  "Logo reset to default": "Logo ripristinato",
  "Use a PNG or JPG image": "Usa un'immagine PNG o JPG",
  "PREPARED FOR": "PREPARATO PER",
  "Quote No": "Preventivo n.",
  "VAT / Tax No": "P.IVA",
  "Prepared for": "Preparato per",
  "Description": "Descrizione",
  "Unit price": "Prezzo unitario",
  "Net unit": "Netto unitario",
  "Amount": "Importo",
  "Item": "Pezzo",
  "tape edge": "bordo nastro",
  "tape edges": "bordi nastro",
  "Original total": "Totale originale",
};

const EN: Record<string, string> = {
  WA_MESSAGE_LINK: "Dear {name},\nthank you for your enquiry. Here is quotation {no} from {company}:\n{item}, {size}\nQuantity: {qty}\nTotal: {total}\n\nView or download the quotation (PDF):\n{link}",
  WA_MESSAGE: "Dear {name},\nthank you for your enquiry. Here is quotation {no} from {company}:\n{item}, {size}\nQuantity: {qty}\nTotal: {total}\nPlease find the PDF quotation attached.",
};

const DICTS: Record<Lang, Record<string, string>> = { en: EN, it: IT };

export type T = (key: string, params?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const d = DICTS[lang] || {};
  return (key, params) => {
    let s = d[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

export const isLang = (v: unknown): v is Lang => v === "en" || v === "it";

export const LangContext = createContext<{ lang: Lang; t: T }>({ lang: "en", t: makeT("en") });
export const useT = () => useContext(LangContext);
