/**
 * German — namespace 7 (`apps/api` + `packages/shared`: errors, validation, mail).
 *
 * Seeded by the foundation with what it needed itself: the `ApiError` static
 * defaults, the Zod resolution table (`i18n/zod.ts`) and the `formatDuration`
 * rendering keys (`duration.ts`). `server.mail.*` is intentionally EMPTY here —
 * it is the namespace-7 port agent's job to add it to both this file and
 * `server.en.ts`; the type only requires the two files to agree with EACH
 * OTHER, so adding a new `server.mail.*` key to both later is a pure addition.
 *
 * Byte-identical to the German this codebase produced before the port, per
 * docs/i18n.md §11 — except where a comment below says NEW GERMAN, which is a
 * previously-English Zod default gaining a proper translation.
 */
import type { NamespaceCatalog } from "../types.ts";

export const serverDe = {
  /* -------------------------- ApiError defaults -------------------------- */
  "server.error.badRequest": "Ungültige Anfrage",
  "server.error.unauthorized": "Nicht angemeldet",
  "server.error.invalidCredentials": "E-Mail oder Passwort ist falsch",
  "server.error.forbidden": "Keine Berechtigung",
  "server.error.notFound": "Nicht gefunden",
  "server.error.conflict": "Konflikt",
  "server.error.payloadTooLarge": "Datei ist zu groß (max. 15 MB)",
  "server.error.unsupportedMediaType": "Dateityp wird nicht unterstützt",
  "server.error.validationFailed": "Eingabe ist ungültig",
  "server.error.internal": "Interner Serverfehler",
  /** `notFoundHandler` — {method} {path}. */
  "server.error.routeUnknown": "Route {method} {path} existiert nicht",
  /** `toApiError`'s `HTTPException` branch: the framework's own message is dropped (§4). */
  "server.error.requestFailed": "Anfrage fehlgeschlagen",
  "server.error.tooManyAttempts": "Zu viele Versuche. Bitte in {seconds} Sekunden erneut probieren.",

  /* ------------------------------ Zod: custom ----------------------------- */
  "server.validation.noChanges": "Keine Änderungen übergeben",
  "server.validation.httpUrlOnly": "Nur http(s)-Links sind erlaubt",

  /* ------------------------- Zod: field-specific -------------------------- */
  "server.zod.field.name.too_small.1": "Name fehlt",
  "server.zod.field.title.too_small.1": "Titel fehlt",
  "server.zod.field.password.too_small.8": "Passwort muss mindestens 8 Zeichen haben",
  "server.zod.field.password.too_big.200": "Passwort ist zu lang",
  "server.zod.field.email.invalid_format": "Bitte eine gültige E-Mail-Adresse angeben",
  "server.zod.field.url.invalid_format": "Bitte eine gültige URL angeben",
  "server.zod.field.color.invalid_format": "Farbe muss ein Hex-Wert wie #e11d48 sein",

  /* ------------------------- Zod: generic fallbacks ------------------------ */
  // NEW GERMAN below: Zod 4's built-in English defaults, replaced with a real
  // translation (§11) — not a parity break, a fix of an existing inconsistency.
  "server.zod.too_small.string": "Muss mindestens {bound} Zeichen lang sein",
  "server.zod.too_small.number": "Muss mindestens {bound} sein",
  "server.zod.too_small.array": "Es müssen mindestens {bound} Einträge angegeben werden",
  "server.zod.too_small": "Wert ist zu klein",
  "server.zod.too_big.string": "Darf höchstens {bound} Zeichen lang sein",
  "server.zod.too_big.number": "Darf höchstens {bound} sein",
  "server.zod.too_big.array": "Es dürfen höchstens {bound} Einträge angegeben werden",
  "server.zod.too_big": "Wert ist zu groß",
  "server.zod.invalid_format": "Ungültiges Format",
  "server.zod.invalid_type": "Ungültiger Wert",
  "server.zod.fallback": "Eingabe ist ungültig",

  /* ------------------------ duration rendering (§7) ------------------------ */
  "server.duration.zero": "0 Min.",
  "server.duration.days": { one: "{count} Tag", other: "{count} Tage" },
  "server.duration.hours": "{count} Std.",
  "server.duration.minutes": "{count} Min.",

  /* ---------------------------- groups + invites --------------------------- */
  "server.group.groupIdMissing": "Gruppen-ID fehlt in der Anfrage",
  "server.group.notFound": "Gruppe nicht gefunden",
  "server.group.noAccess": "Kein Zugriff auf diese Gruppe",
  "server.group.ownerOnly": "Nur die Besitzerin oder der Besitzer der Gruppe darf das",
  "server.group.adminOnly": "Dafür brauchst du Administratorrechte in dieser Gruppe",
  "server.group.alreadyMember": "Diese Person ist schon Mitglied der Gruppe",
  "server.group.memberNotFound": "Dieses Mitglied gehört nicht zur Gruppe",
  "server.group.nameTaken": "Du hast schon eine Gruppe mit diesem Namen",
  "server.group.lastOwner": "Die Gruppe braucht mindestens eine Besitzerin oder einen Besitzer",
  "server.group.transferOwnershipFirst": "Übertrage die Besitzerrolle, bevor du die Gruppe verlässt",
  "server.group.fieldNotAMember": "Keine Mitgliedschaft in dieser Gruppe",
  "server.group.notAMember": "Du bist kein Mitglied dieser Gruppe",

  "server.invite.notFound": "Einladung nicht gefunden",
  "server.invite.alreadyAccepted": "Diese Einladung wurde schon angenommen",
  "server.invite.invalid": "Diese Einladung ist ungültig",
  "server.invite.revoked": "Diese Einladung wurde zurückgezogen",
  "server.invite.expired": "Diese Einladung ist abgelaufen",
  "server.invite.alreadyUsed": "Diese Einladung wurde bereits verwendet",

  /* --------------------------------- auth ----------------------------------- */
  "server.auth.invalidJsonBody": "Der Anfrage-Body ist kein gültiges JSON",
  "server.auth.unknownOauthProvider": "Unbekannter OAuth-Anbieter",
  "server.auth.emailTaken": "Diese E-Mail-Adresse ist bereits registriert",
  "server.auth.noPasswordSet":
    "Für dieses Konto ist kein Passwort gesetzt. Bitte melde dich mit Google oder GitHub an.",
  "server.auth.currentPasswordRequired": "Bitte gib dein aktuelles Passwort ein",
  "server.auth.currentPasswordWrong": "Das aktuelle Passwort ist falsch",
  "server.auth.sessionNotFound": "Sitzung nicht gefunden",
  "server.auth.oauthProviderAborted": "Der Anbieter hat abgebrochen: {providerError}",
  "server.auth.oauthIncompleteResponse": "Unvollständige Antwort des Anbieters",
  "server.auth.oauthSessionExpired": "OAuth-Sitzung abgelaufen, bitte erneut anmelden",
  "server.auth.pleaseSignInAgain": "Bitte erneut anmelden und nochmal versuchen.",
  "server.auth.oauthEmailTaken":
    "Diese E-Mail-Adresse ist bereits registriert. Melde dich mit Passwort an und verknüpfe den Anbieter danach im Profil.",
  "server.auth.oauthLinkedElsewhere": "Dieses Anbieter-Konto ist bereits mit einem anderen Nutzer verknüpft.",
  "server.auth.oauthProviderAlreadyLinked": "Für diesen Anbieter ist schon ein Konto verknüpft. Trenne es zuerst.",
  "server.auth.oauthNothingLinked": "Für diesen Anbieter ist nichts verknüpft.",
  "server.auth.oauthLastLoginMethod": "Das ist deine einzige Anmeldemöglichkeit. Lege zuerst ein Passwort fest.",
  "server.auth.verificationLinkInvalid": "Dieser Bestätigungslink ist nicht mehr gültig. Bitte fordere einen neuen an.",
  "server.auth.emailAlreadyVerified": "Diese E-Mail-Adresse ist schon bestätigt",
  "server.auth.emailUnverified":
    "Bitte bestätige zuerst deine E-Mail-Adresse. Bis dahin kannst du nur mitlesen und Einladungen annehmen.",
  "server.auth.userNotFound": "Benutzer nicht gefunden",
  "server.auth.googleNotConfigured": "Google-Login ist auf diesem Server nicht konfiguriert",
  "server.auth.githubNotConfigured": "GitHub-Login ist auf diesem Server nicht konfiguriert",
  "server.auth.oauthLoginFailed": "Die Anmeldung beim Anbieter ist fehlgeschlagen",
  "server.auth.googleProfileUnavailable": "Google-Profil konnte nicht geladen werden",
  "server.auth.googleProfileIncomplete": "Google-Profil war unvollständig",
  "server.auth.githubProfileUnavailable": "GitHub-Profil konnte nicht geladen werden",
  "server.auth.githubProfileIncomplete": "GitHub-Profil war unvollständig",
  "server.auth.resetLinkInvalid": "Dieser Link ist nicht mehr gültig. Bitte fordere einen neuen an.",

  /* -------------------------------- import ----------------------------------- */
  "server.import.pastedTextEmpty": "Der eingefügte Text ist leer.",
  "server.import.invalidJsonBody": "Der Request-Body ist kein gültiges JSON.",
  "server.import.noSourceFile": "Zu diesem Entwurf gibt es keine Quelldatei.",
  "server.import.sourceFileDeleted": "Die Quelldatei wurde bereits gelöscht.",
  "server.import.draftAlreadyCommitted": "Dieser Entwurf wurde bereits als Rezept gespeichert.",
  "server.import.titleMissing": "Titel fehlt",
  "server.import.titleRequired": "Bitte einen Titel eingeben.",
  "server.import.noIngredientsOrSteps": "Weder Zutaten noch Zubereitung vorhanden",
  "server.import.recipeNeedsIngredientOrStep":
    "Das Rezept braucht mindestens eine Zutat oder einen Zubereitungsschritt.",
  "server.import.collectionNotInGroup": "Die gewählte Sammlung existiert nicht in dieser Gruppe.",
  "server.import.collectionsNotInGroup": "Mindestens eine der gewählten Sammlungen existiert nicht in dieser Gruppe.",
  "server.import.fileUnreadable": "Die Datei konnte nicht gelesen werden (multipart/form-data erwartet).",
  "server.import.noFileInField": 'Es wurde keine Datei im Feld "{fieldName}" gesendet.',
  "server.import.fileEmpty": "Die Datei ist leer.",
  "server.import.unsupportedFileType":
    "Dateityp wird nicht unterstützt. Bitte ein Foto (JPEG, PNG, WEBP, HEIC) oder ein PDF hochladen.",
  "server.import.expectedImageNotPdf": "Für diesen Endpunkt wird ein Bild erwartet, kein PDF.",
  "server.import.expectedPdfNotImage": "Für diesen Endpunkt wird ein PDF erwartet, kein Bild.",
  "server.import.unsupportedImageFormat": "Bildformat {mimeType} wird nicht unterstützt.",
  "server.import.invalidFilename": "Ungültiger Dateiname.",
  "server.import.draftNotFound": "Dieser Import-Entwurf existiert nicht (mehr).",
  "server.import.ocrDisabled":
    "Import per Foto oder PDF ist auf diesem Server nicht aktiviert. Rezepte lassen sich über eine Webadresse oder als eingefügter Text importieren.",
  "server.import.pdfDisabled":
    "PDF-Import ist auf diesem Server nicht aktiviert. Fotos, Webadressen und eingefügter Text funktionieren weiterhin.",
  "server.import.sessionMiddlewareUnavailable": "Die Authentifizierung ist nicht verfügbar (Session-Middleware fehlt).",
  "server.import.groupMiddlewareUnavailable": "Die Gruppenprüfung ist nicht verfügbar (Group-Middleware fehlt).",
  "server.import.urlInvalid": "Die URL ist ungültig.",
  "server.import.schemeNotAllowed": "Nur http- und https-Adressen können importiert werden ({protocol}).",
  "server.import.credentialsInUrl": "URLs mit Benutzername/Passwort werden nicht unterstützt.",
  "server.import.noHostname": "Die URL enthält keinen Hostnamen.",
  "server.import.blockedHost": "Adressen im lokalen Netzwerk können nicht importiert werden ({hostname}).",
  "server.import.privateIp": "Private IP-Adressen können nicht importiert werden ({hostname}).",
  "server.import.suspiciousHost": "Diese Adresse ist keine gültige öffentliche Domain ({hostname}).",
  "server.import.dnsFailed": "Der Hostname {hostname} konnte nicht aufgelöst werden.",
  "server.import.dnsPointsToPrivateIp":
    "{hostname} zeigt auf eine private IP-Adresse ({address}) und kann nicht importiert werden.",
  "server.import.noRecipeFound":
    "Auf dieser Seite wurde kein Rezept gefunden. Bitte den direkten Link zum Rezept verwenden oder ein Foto hochladen.",
  "server.import.pageTooLarge": "Die Seite ist zu groß zum Importieren (max. 5 MB).",
  "server.import.pageTimeout": "Die Seite hat nicht rechtzeitig geantwortet (Timeout 10 s).",
  "server.import.pageLoadFailed": "Die Seite konnte nicht geladen werden: {reason}",
  "server.import.redirectNoLocation": "Die Seite antwortete mit {status} ohne Zieladresse.",
  "server.import.tooManyRedirects": "Die Seite leitet zu oft weiter.",
  "server.import.pageHttpError": "Die Seite antwortete mit HTTP {status}. Bitte prüfe die Adresse.",
  "server.import.pageNotHtml":
    "Diese Adresse liefert kein HTML ({contentType}). Bitte den Link zur Rezeptseite verwenden.",

  /* ------------------------------- meal plan ------------------------------ */
  "server.plan.entryNotFound": "Eintrag im Wochenplan nicht gefunden",
  "server.plan.invalidDate": "Bitte ein Datum im Format JJJJ-MM-TT angeben",
  "server.plan.rangeInvalid": "Das Startdatum muss vor dem Enddatum liegen",
  // The number is inlined, not `{max}`: this fires from a bare `refineKey()`, which
  // has no `values` to substitute (see i18n/zod.ts). Keep it in sync with
  // `PLAN_LIMITS.rangeDays` in schemas/plan.ts if that ever changes.
  "server.plan.rangeTooLong": "Der Zeitraum darf höchstens 62 Tage umfassen",
  "server.plan.dayFull": "Für einen Tag sind nicht mehr als {max} Rezepte möglich",
  "server.plan.alreadyPlanned": "Dieses Rezept steht an diesem Tag schon auf dem Plan",

  /* -------------------------------- recipes ----------------------------------- */
  "server.recipes.collectionNotFound": "Sammlung nicht gefunden",
  "server.recipes.recipeNotFound": "Rezept nicht gefunden",
  "server.recipes.tagNotFound": "Tag nicht gefunden",
  "server.recipes.tagNameTaken": "Diesen Tag gibt es schon",
  "server.recipes.noFileInField": 'Es wurde keine Datei im Feld "{field}" gesendet',
  "server.recipes.unsupportedImageType": "Nur Bilder (JPEG, PNG, WebP, HEIC/HEIF, AVIF) werden unterstützt",
  "server.recipes.noServingsToScale": "Dieses Rezept hat keine Portionsangabe und kann nicht skaliert werden",
  "server.recipes.nothingToUndo": "Es gibt keinen Kochvorgang, der zurückgenommen werden kann",

  /* -------------------------------- shopping ----------------------------------- */
  "server.shopping.listFull": "Diese Einkaufsliste ist voll (max. {max} Positionen)",
  "server.shopping.itemNotFound": "Position nicht gefunden",
  "server.shopping.suggestionNotFound": "Vorschlag nicht gefunden",
  "server.shopping.listNotFound": "Einkaufsliste nicht gefunden",
  "server.shopping.listNameTaken": "Eine Einkaufsliste mit diesem Namen gibt es schon",
  "server.shopping.tooManyLists": "Mehr als {max} Einkaufslisten pro Gruppe sind nicht möglich",

  /* ------------------------------ saved cards ---------------------------- */
  "server.card.notFound": "Karte nicht gefunden",
  "server.card.tooManyCards": "Mehr als {max} Karten sind nicht möglich",
  "server.card.alreadySaved": "Diese Karte ist schon gespeichert",
  "server.card.valueEmpty": "Bitte die Nummer der Karte eingeben",
  "server.card.valueTooLong": "Die Nummer ist zu lang für diesen Codetyp",
  "server.card.valueDigitsOnly": "Dieser Codetyp besteht nur aus Ziffern",
  "server.card.valueWrongLength": "Dieser Codetyp braucht eine andere Anzahl Ziffern",
  "server.card.valueOddLength": "Dieser Codetyp braucht eine gerade Anzahl Ziffern",
  "server.card.valueCharset": "Die Nummer enthält Zeichen, die dieser Codetyp nicht kann",
  "server.card.valueCheckDigit": "Die Prüfziffer passt nicht — bitte die Nummer noch einmal vergleichen",
  "server.card.formatAndValue": "Codetyp und Nummer können nur zusammen geändert werden",

  /* ----------------------------------- ocr ------------------------------------ */
  "server.ocr.heicUnsupported":
    "HEIC-Bilder können auf diesem Server nicht gelesen werden. Bitte das Foto als JPEG oder PNG hochladen (iPhone: Einstellungen › Kamera › Formate › „Maximale Kompatibilität“).",
  "server.ocr.imageUnreadable": "Das Bild konnte nicht gelesen werden ({message}).",
  "server.ocr.noTextDetected":
    "Auf dem Bild wurde kein Text erkannt. Bitte näher heranzoomen, für gutes Licht sorgen und das Blatt gerade fotografieren.",
  "server.ocr.pdfProcessingTimedOut":
    "Die Verarbeitung des PDFs hat zu lange gedauert. Bitte nur die Seiten mit dem Rezept hochladen.",
  "server.ocr.pdfNoTextLayer": "Das PDF enthält keinen Text — bitte ein Foto der Seite hochladen.",
  "server.ocr.recognitionUnavailable":
    "Die Texterkennung ist auf dem Server nicht verfügbar. Bitte den Betreiber informieren.",
  "server.ocr.languageDataMissing":
    "Die Sprachdaten für die Texterkennung fehlen auf dem Server. Bitte den Betreiber informieren.",
  "server.ocr.recognitionFailed": "Die Texterkennung ist fehlgeschlagen.",
  "server.ocr.recognitionTimedOut":
    "Die Texterkennung hat zu lange gedauert. Bitte ein kleineres oder schärferes Bild hochladen.",
  "server.ocr.tooManyConcurrentRecognitions":
    "Es laufen gerade zu viele Texterkennungen. Bitte in einem Moment erneut versuchen.",

  /* ---- modules ---- */
  "server.module.disabled": "Dieses Modul ist für diesen Haushalt nicht aktiviert.",

  /* ----------------------------------- mail ------------------------------------ */
  "server.mail.buttonFallback": "Falls der Button nicht funktioniert, kopiere diese Adresse in deinen Browser:",
  "server.mail.invite.heading": "{invitedByName} lädt dich zu „{groupName}“ ein",
  "server.mail.invite.body1": "{invitedByName} möchte die Rezepte der Gruppe „{groupName}“ mit dir teilen.",
  "server.mail.invite.body2":
    "Öffne den Link, um beizutreten. Du kannst dich dabei neu registrieren oder ein vorhandenes Konto verwenden.",
  "server.mail.invite.footer":
    "Der Link ist {days} Tage gültig. Wenn du diese Einladung nicht erwartet hast, kannst du diese E-Mail einfach ignorieren.",
  "server.mail.invite.subject": "Einladung zur Gruppe „{groupName}“",
  "server.mail.invite.actionLabel": "Einladung annehmen",
  "server.mail.passwordReset.heading": "Passwort zurücksetzen",
  "server.mail.passwordReset.body1": "Hallo {name}, für dein Konto wurde ein neues Passwort angefordert.",
  "server.mail.passwordReset.body2":
    "Öffne den Link und wähle ein neues Passwort. Danach wirst du auf allen Geräten abgemeldet und musst dich einmal neu anmelden.",
  "server.mail.passwordReset.footer":
    "Der Link gilt {minutes} Minuten und kann nur einmal verwendet werden. Wenn du das nicht warst, musst du nichts tun — dein aktuelles Passwort bleibt gültig.",
  "server.mail.passwordReset.subject": "Neues Passwort für dein Rezepte-Konto",
  "server.mail.passwordReset.actionLabel": "Neues Passwort setzen",
  "server.mail.verifyEmail.heading": "E-Mail-Adresse bestätigen",
  "server.mail.verifyEmail.body1": "Hallo {name}, bitte bestätige, dass diese Adresse dir gehört.",
  "server.mail.verifyEmail.body2": "Danach können wir dich bei einem vergessenen Passwort sicher wiedererkennen.",
  "server.mail.verifyEmail.footer":
    "Der Link gilt {hours} Stunden. Wenn du kein Konto bei Rezepte angelegt hast, ignoriere diese E-Mail.",
  "server.mail.verifyEmail.subject": "Bitte bestätige deine E-Mail-Adresse",
  "server.mail.verifyEmail.actionLabel": "E-Mail bestätigen",

  /* ------------------------ finance module (M3) ------------------------ */
  "server.balance.stale": "Der Saldo hat sich geändert. Er steht jetzt bei {amount}.",
  "server.category.system": "Diese Kategorie gehört zum System und lässt sich nicht ändern.",
  "server.category.inUse": "An dieser Kategorie hängen noch {count} Buchungen.",
  "server.category.slugTaken": "Diese Kategorie gibt es bereits.",
  "server.category.name.tiere": "Tiere",
  "server.category.name.miete": "Miete",
  "server.category.name.nebenkosten": "Nebenkosten",
  "server.category.name.fixkosten": "Fixkosten",
  "server.category.name.versicherung": "Versicherungen",
  "server.category.name.steuern_abgaben": "Steuern & Abgaben",
  "server.category.name.baumarkt": "Baumarkt & Renovierung",
  "server.category.name.moebel_wohnen": "Möbel & Wohnen",
  "server.category.name.elektronik": "Elektronik",
  "server.category.name.lebensmittel": "Lebensmittel",
  "server.category.name.haushalt_kueche": "Haushalt & Küche",
  "server.category.name.drogerie": "Drogerie & Pflege",
  "server.category.name.kleidung": "Kleidung & Accessoires",
  "server.category.name.spiele_medien": "Spiele & Medien",
  "server.category.name.hobby_kreativ": "Hobby & Kreativ",
  "server.category.name.mobilitaet": "Mobilität",
  "server.category.name.reisen": "Reisen",
  "server.category.name.freizeit": "Freizeit & Ausgehen",
  "server.category.name.geschenke": "Geschenke & Spenden",
  "server.category.name.ausgleich": "Ausgleich & Rückzahlung",
  "server.category.name.sonstiges": "Sonstiges",
  "server.content.planBookingDescription": "Fixkostenanteil {period}",
  "server.content.planAdjustmentDescription": "Korrektur Fixkostenanteil {period}",
  "server.content.settlementDescription": "Ausgleichszahlung",
  "server.household.memberHasLedger": "Zu dieser Person gibt es noch Buchungen. Sie müssen zuerst entfernt werden.",
  "server.household.needsSecondMember": "Für diese Buchungsart braucht der Haushalt ein zweites Mitglied.",
  "server.plan.disabled": "Der Fixkostenplan ist nicht aktiv.",
  "server.plan.incomplete": "Für die Berechnung fehlen Fixkosten oder ein Einkommen.",
  "server.plan.periodLocked": "Für diesen Monat gibt es bereits eine Buchung.",
  "server.plan.periodOutOfRange": "Dieser Monat liegt außerhalb des Planzeitraums.",
  "server.plan.incomeOverlap": "Für diese Person gibt es schon ein Einkommen ab diesem Monat.",
  "server.settlement.amountInvalid": "Der Ausgleichsbetrag muss größer als 0 sein.",
  "server.tag.nameTaken": "Diesen Tag gibt es bereits.",
  "server.transaction.amountZero": "Der Betrag darf nicht 0 sein.",
  "server.transaction.generated": "Diese Buchung stammt aus dem Fixkostenplan und lässt sich nicht ändern.",
  "server.transaction.notFound": "Diese Buchung gibt es nicht.",
  "server.validation.amountNotZero": "Der Betrag darf nicht 0 sein.",
  "server.validation.amountPositive": "Der Betrag muss größer als 0 sein.",
  "server.validation.periodFormat": "Bitte gib einen Monat im Format JJJJ-MM an.",
  "server.validation.periodRange": "Das Ende darf nicht vor dem Beginn liegen.",
  "server.zod.field.amountCents.invalid_type": "Bitte gib einen Betrag ein.",
  "server.zod.field.description.too_small.1": "Bitte beschreib die Buchung kurz.",
  "server.zod.field.description.too_big.200": "Die Beschreibung ist zu lang (höchstens {bound} Zeichen).",
  /* finance (M3 decision 11): server-side participant rules, no F source */
  "server.finance.notParticipant": "Du nimmst an der Haushaltskasse dieses Haushalts nicht teil.",
  "server.finance.participantsRequired":
    "Für die Haushaltskasse müssen zwei verschiedene Mitglieder als Platz 1 und Platz 2 gewählt sein.",
  "server.finance.participantNotMember": "Diese Person ist kein Mitglied des Haushalts.",
  "server.finance.participantInUse":
    "Diese Person hat bereits Einträge in der Haushaltskasse und kann ihren Platz nicht abgeben.",
  "server.finance.personNotParticipant": "Diese Person nimmt an der Haushaltskasse dieses Haushalts nicht teil.",

  /* ------------- M3b finance-sync: toon-finance 1715207, byte-identical ------------- */
  "server.household.memberHasAccount": "Diese Person hat bereits ein eigenes Konto.",
  "server.invite.claimRequiresRegister":
    "Dieser Link legt das Konto für eine bereits eingetragene Person an. Melde dich ab und erstelle damit ein neues Konto.",
  "server.error.originMismatch": "Diese Anfrage kam nicht aus der App und wurde abgelehnt.",
  "server.validation.periodBounds": "Der Monat muss zwischen 2000-01 und 2100-12 liegen.",
  "server.validation.noControlChars": "Der Name darf keine Steuerzeichen oder Zeilenumbrüche enthalten.",
  /* M3b: placeholder rules (ADR 0006), new German (NEW_GERMAN in scripts/i18n-check.ts) */
  "server.household.placeholderRole": "Eine Person ohne Konto kann keine andere Rolle bekommen.",
  "server.finance.placeholderSlotOne": "Eine Person ohne Konto kann nur Platz 2 belegen.",
  /* ---------- calendar module (M8, ADR 0016): new German, NEW_GERMAN_NAMESPACES ---------- */
  /* calendar: errors */
  "server.calendar.carConflict": "Das Auto ist zu dieser Zeit schon gebucht.",
  "server.calendar.resourceInUse": "An diesem Auto hängen noch Buchungen. Archiviere es stattdessen.",
  "server.calendar.entryImported":
    "Dieser Eintrag stammt aus dem Müllkalender. Ändern lassen sich nur Notiz und Zuständige; entfernen kannst du den ganzen Import.",
  "server.calendar.notATask": "Nur Aufgaben lassen sich abhaken.",
  "server.calendar.rangeTooLarge": "Der Zeitraum darf höchstens 400 Tage umfassen.",
  "server.calendar.tooManyOccurrences":
    "Ein Eintrag wiederholt sich in diesem Zeitraum mehr als 2000-mal. Wähle einen kürzeren Zeitraum.",
  "server.calendar.wasteSourceRefused":
    "Der Abfallkalender kann nur per https von der Website der Stadt geladen werden.",
  "server.calendar.wasteFetchFailed":
    "Der Abfallkalender konnte nicht von der Website der Stadt geladen werden. Lade die PDF-Datei stattdessen hoch.",
  "server.calendar.wasteUnparseable": "Diese PDF-Datei können wir nicht als Abfallkalender lesen.",
  "server.calendar.wasteFileRequired": "Bitte wähle eine PDF-Datei oder gib einen Link an.",
  "server.calendar.wasteNotPdf": "Das ist keine PDF-Datei.",
  "server.calendar.wasteTooLarge": "Die Datei ist zu groß (höchstens 10 MB).",
  /* calendar: parser checks (the `details[].check` of `calendar_waste_unparseable`) */
  "server.calendar.wasteCheck.notPdf": "Die Datei ist keine PDF-Datei.",
  "server.calendar.wasteCheck.encrypted": "Die PDF-Datei ist mit einem Passwort geschützt.",
  "server.calendar.wasteCheck.pages": "Die PDF-Datei hat zu viele Seiten für einen Abfallkalender.",
  "server.calendar.wasteCheck.timeout": "Das Lesen der PDF-Datei hat zu lange gedauert.",
  "server.calendar.wasteCheck.year": "Das Jahr des Abfallkalenders ist nicht eindeutig zu erkennen.",
  "server.calendar.wasteCheck.months": "Im Abfallkalender fehlt mindestens ein Monat.",
  "server.calendar.wasteCheck.consensus": "Der Abfallkalender enthält widersprüchliche Angaben für einen Tag.",
  "server.calendar.wasteCheck.values": "Der Abfallkalender enthält eine Tour außerhalb von 1 bis 9.",
  "server.calendar.wasteCheck.tourCount": "Für mindestens eine Tour sind zu wenige Abfuhrtermine eingetragen.",
  "server.calendar.wasteCheck.sundays": "Der Abfallkalender enthält Abfuhrtermine an Sonn- oder Feiertagen.",
  "server.calendar.wasteCheck.noTourDates": "Für diese Tour enthält der Abfallkalender keine Termine.",
  /* calendar: validation (P6, P13, P15) */
  "server.calendar.invalidDate": "Bitte gib ein gültiges Datum im Format JJJJ-MM-TT an.",
  "server.calendar.invalidTime": "Bitte gib eine Uhrzeit im Format HH:MM an.",
  "server.calendar.rangeOrder": "Das Ende darf nicht vor dem Beginn liegen.",
  "server.calendar.endBeforeStart": "Das Ende muss nach dem Beginn liegen.",
  "server.calendar.timeRequired": "Bitte gib eine Uhrzeit an.",
  "server.calendar.allDayNoTime": "Ein ganztägiger Eintrag hat keine Uhrzeit.",
  "server.calendar.taskSingleDay": "Eine Aufgabe beginnt und endet am selben Tag.",
  "server.calendar.untilBeforeStart": "Das Ende der Wiederholung darf nicht vor dem ersten Termin liegen.",
  "server.calendar.weekdaysOnlyWeekly": "Wochentage gibt es nur bei einer wöchentlichen Wiederholung.",
  "server.calendar.duplicateIds": "Jede Person darf nur einmal vorkommen.",
  "server.calendar.memberNotInHousehold": "Diese Person ist kein Mitglied des Haushalts.",
  "server.calendar.attendeesNotOnTasks": "Eine Aufgabe hat Zuständige, keine Teilnehmenden.",
  "server.calendar.assigneesOnlyTasks": "Zuständige gibt es nur bei Aufgaben.",
  "server.calendar.fixedNeedsOne": "Wähle genau eine zuständige Person.",
  "server.calendar.rotateNeedsTwo": "Zum Abwechseln braucht es mindestens zwei Personen.",
  "server.calendar.wasteNoRotation":
    "Eine Abfuhr hat höchstens eine zuständige Person. Das Abwechseln stellst du bei der Müllabfuhr ein.",
  "server.calendar.assigneesForNone": "Ohne Zuständigkeit wählst du keine Personen aus.",
  "server.calendar.carNeedsResource": "Wähle ein Auto.",
  "server.calendar.carNeedsOnePerson": "Wähle die Person, die das Auto braucht.",
  "server.calendar.resourceOnlyCars": "Nur eine Autobuchung hat ein Auto.",
  "server.calendar.resourceArchived": "Dieses Auto ist archiviert.",

  /* calendar: api-core additions (M8) */

  /* ------------------------------------------------------------------------- */
  /* Lane boundary (plan m8 P21): api-core adds keys under its anchor above,   */
  /* api-waste under its anchor below; neither edits the other's region.       */
  /* ------------------------------------------------------------------------- */

  /* calendar: api-waste additions (M8) */

  /* calendar: subscription feed (M9, plan m9 P10-P12; content such as titles and names is never translated) */
  "server.calendar.feed.calendarName": "Haushalt · {household}",
  "server.calendar.feed.calendarNameMine": "Haushalt · {household} (meine Termine)",
  "server.calendar.feed.done": "✓ {summary}",
  "server.calendar.feed.withPeople": "{summary} · {names}",
  "server.calendar.feed.carSummary": "{car}: {title}",
  "server.calendar.feed.carDefaultTitle": "Autobuchung",
  "server.calendar.feed.unknownCar": "Auto",
  "server.calendar.feed.for": "Für: {names}",
  "server.calendar.feed.assignee": "Zuständig: {names}",
  "server.calendar.feed.car": "Auto: {car}",
  "server.calendar.feed.everybody": "Alle",
  "server.calendar.feed.formerMember": "Ehemaliges Mitglied",
  "server.calendar.feed.waste.waste_rest": "Restmüll",
  "server.calendar.feed.waste.waste_yellow": "Gelber Sack",
  "server.calendar.feed.waste.waste_bio": "Biotonne",
  "server.calendar.feed.waste.waste_paper": "Papiertonne",
  "server.calendar.feed.waste.waste_tree": "Tannenbaum",
  "server.calendar.feed.waste.withCleaning": "{label} + Reinigung",

  /* ---------- contracts, notes and pantry modules (M11, ADR 0022) ---------- */
  "server.contracts.invalidDate": "Bitte gib ein gültiges Datum an.",
  "server.contracts.photoLimit": "Mehr als 12 Fotos passen hier nicht. Lösche zuerst eins.",
  "server.notes.changed": "Jemand hat diese Notiz inzwischen geändert. Lade sie neu, bevor du speicherst.",
  "server.notes.listFull": "Mehr als 200 Einträge passen nicht auf eine Liste.",
  "server.notes.notAList": "Diese Notiz ist keine Liste.",
  "server.pantry.invalidDate": "Bitte gib ein gültiges Datum an.",
  "server.pantry.quantityRequired": "Gib eine Menge an oder wie viel immer da sein soll.",
} as const satisfies NamespaceCatalog<"server">;

export type ServerCatalog = typeof serverDe;
export type ServerKey = keyof ServerCatalog;
