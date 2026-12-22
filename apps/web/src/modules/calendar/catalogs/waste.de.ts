import type { NamespaceCatalog } from "@toon/shared";

/**
 * Müllabfuhr (`/calendar/waste`, design §5; plan m8 P15-P17, P20): the waste types (design §5.6), the settings,
 * the import dialog with the refusal of every code and check, and the list of imports.
 */
export const calendarWasteDe = {
  "calendar.waste.type.waste_rest": "Restmüll",
  "calendar.waste.type.waste_yellow": "Gelber Sack",
  "calendar.waste.type.waste_bio": "Biotonne",
  "calendar.waste.type.waste_paper": "Papiertonne",
  "calendar.waste.type.waste_tree": "Tannenbaum",
  "calendar.waste.withCleaning": "{label} + Reinigung",
  "calendar.waste.tonight": "Heute Abend rausstellen",

  "calendar.waste.title": "Müllabfuhr",
  "calendar.waste.description": "Die Abholtermine der Stadt Hattingen für euren Bezirk, direkt im Kalender.",

  "calendar.waste.settings.title": "Einstellungen",
  "calendar.waste.settings.provider": "Anbieter",
  "calendar.waste.settings.tour": "Bezirk",
  "calendar.waste.settings.tourOption": "Bezirk {tour}",
  "calendar.waste.settings.tourHint":
    "Den Bezirk deiner Straße findest du im Straßenverzeichnis auf Seite 1 des Abfallkalenders.",
  "calendar.waste.settings.who": "Wer stellt raus?",
  "calendar.waste.settings.whoHint": "Abwechselnd geht pro Abholtag reihum.",
  "calendar.waste.settings.save": "Speichern",
  "calendar.waste.settings.saved": "Gespeichert. Künftige Abholungen sind neu verteilt.",

  "calendar.waste.next.title": "Nächste Abholungen",
  "calendar.waste.next.empty": "Keine Abholungen in Sicht.",
  "calendar.waste.next.tour": "Bezirk {tour}",
  "calendar.waste.next.setup": "Einrichten",
  "calendar.waste.next.change": "Ändern",
  "calendar.waste.next.explainer":
    "Importiere den Abfallkalender der Stadt Hattingen: Bezirk wählen, fertig. Die Abholtermine stehen dann im Kalender.",

  "calendar.waste.import.open": "Abfallkalender importieren",
  "calendar.waste.import.action": "Importieren",
  "calendar.waste.import.title": "Abfallkalender importieren",
  "calendar.waste.import.source": "Quelle",
  "calendar.waste.import.sourceUrl": "Website der Stadt",
  "calendar.waste.import.sourceFile": "PDF hochladen",
  "calendar.waste.import.url": "Adresse des PDFs",
  "calendar.waste.import.urlHint":
    "Die Stadt stellt jedes Jahr einen neuen Kalender online. Gibt es schon das nächste Jahr, passe die Jahreszahl in der Adresse an.",
  "calendar.waste.import.file": "PDF-Datei",
  "calendar.waste.import.fileHint": "Höchstens 10 MB.",
  "calendar.waste.import.fileMissing": "Wähle zuerst eine PDF-Datei aus.",
  "calendar.waste.import.tourMissing": "Wähle zuerst den Bezirk deiner Straße.",
  "calendar.waste.import.preview": "Vorschau",
  "calendar.waste.import.previewTitle": "Abfallkalender {year}, Bezirk {tour}",
  "calendar.waste.import.count": { one: "1 Termin", other: "{count} Termine" },
  "calendar.waste.import.total": { one: "Zusammen 1 Abholung.", other: "Zusammen {count} Abholungen." },
  "calendar.waste.import.warnings": "Hinweise",
  "calendar.waste.import.warning": "{code}",
  "calendar.waste.import.warningDates": "Betrifft: {dates}",
  "calendar.waste.import.warningCode.hiddenCopyDiffers":
    "Im PDF liegt unter dem sichtbaren Kalender eine ältere Fassung, die an einzelnen Tagen abweicht. Übernommen wird, was im Flyer zu sehen ist.",
  "calendar.waste.import.replaceHint":
    "Ein Import desselben Jahres ersetzt den alten. Abgehakte Termine, Notizen und von Hand gewählte Zuständige bleiben erhalten.",
  "calendar.waste.import.run": "Importieren",
  "calendar.waste.import.done": { one: "Importiert: 1 Abholung.", other: "Importiert: {count} Abholungen." },

  "calendar.waste.error.title": "Der Import hat nicht geklappt",
  "calendar.waste.error.sourceRefused":
    "Diese Adresse ist nicht erlaubt. Es gehen nur PDFs von www.hattingen.de über https.",
  "calendar.waste.error.fetch.network": "Die Website der Stadt ist gerade nicht erreichbar.",
  "calendar.waste.error.fetch.status": "Die Website der Stadt hat das PDF nicht geliefert. Stimmt die Adresse?",
  "calendar.waste.error.fetch.redirects": "Die Website der Stadt leitet zu oft weiter.",
  "calendar.waste.error.fetch.timeout": "Die Website der Stadt hat zu lange gebraucht.",
  "calendar.waste.error.fetch.tooLarge": "Das PDF ist größer als 10 MB.",
  "calendar.waste.error.fetchHint": "Lade das PDF im Browser herunter und nimm „PDF hochladen“.",
  "calendar.waste.error.check.notPdf": "Das ist kein PDF.",
  "calendar.waste.error.check.encrypted": "Das PDF ist mit einem Passwort geschützt.",
  "calendar.waste.error.check.pages": "Das PDF hat zu viele Seiten für einen Abfallkalender.",
  "calendar.waste.error.check.timeout": "Das Lesen des PDFs hat zu lange gedauert.",
  "calendar.waste.error.check.year": "Die Jahreszahl des Kalenders ist nicht eindeutig.",
  "calendar.waste.error.check.months": "Im Kalender fehlen Monate.",
  "calendar.waste.error.check.consensus": "Die Kalenderblätter im PDF widersprechen sich.",
  "calendar.waste.error.check.values": "Im Kalender stehen unerwartete Bezirksnummern.",
  "calendar.waste.error.check.tourCount": "Nicht jeder Bezirk kommt oft genug vor.",
  "calendar.waste.error.check.sundays": "An Sonn- oder Feiertagen stehen Abholungen.",
  "calendar.waste.error.check.noTourDates": "Für diesen Bezirk stehen keine Termine im Kalender.",
  "calendar.waste.error.unparseable": "Dieses PDF sieht nicht wie der Abfallkalender der Stadt Hattingen aus.",
  "calendar.waste.error.tooLarge": "Die Datei ist größer als 10 MB.",
  "calendar.waste.error.notPdf": "Die Datei ist kein PDF.",

  "calendar.waste.imports.title": "Importe",
  "calendar.waste.imports.empty": "Noch kein Abfallkalender importiert.",
  "calendar.waste.imports.row": "{year}, Bezirk {tour}",
  "calendar.waste.imports.entries": { one: "1 Abholung", other: "{count} Abholungen" },
  "calendar.waste.imports.fromUrl": "von der Website",
  "calendar.waste.imports.fromUpload": "hochgeladen: {name}",
  "calendar.waste.imports.delete": "Import löschen",
  "calendar.waste.imports.deleteConfirm": "Import {year} löschen?",
  "calendar.waste.imports.deleteDescription": "Alle Abholtermine dieses Imports verschwinden aus dem Kalender.",
  "calendar.waste.imports.deleted": "Import gelöscht.",
} as const satisfies NamespaceCatalog<"calendar">;

export type CalendarWasteCatalog = typeof calendarWasteDe;
