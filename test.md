# JobMatch – Testbericht

**Stand:** 25.12.2026 · **Branch:** `prototype-v2` · **Umgebung:** Windows 11, .NET SDK 10.0.402, Node 24.21, Microsoft Edge

## Ergebnis auf einen Blick

| Ebene | Werkzeug | Tests | Ergebnis | Dauer |
|---|---|---:|---|---:|
| Backend – Unit | xUnit | 70 | ✅ alle bestanden | < 1 s |
| Backend – Integration (echte API, SQLite) | xUnit + `WebApplicationFactory` | 40 | ✅ alle bestanden | ≈ 3 s |
| Backend – Sicherheit (echte API, SQLite) | xUnit + `WebApplicationFactory` | 70 | ✅ alle bestanden | ≈ 2 s |
| Frontend – Komponenten | Vitest + React Testing Library (jsdom) | 85 | ✅ alle bestanden | ≈ 8 s |
| Frontend – API-Client (`api.js`) | Vitest, axios gemockt | 16 | ✅ alle bestanden | < 1 s |
| End-to-End (echter Browser) | Playwright + Microsoft Edge | 19 | ✅ alle bestanden | ≈ 40 s |
| Barrierefreiheit (WCAG 2.2 AA) | axe-core in Playwright | 3 | ✅ 0 Verstöße auf 25 Ansichten | ≈ 20 s |
| Ladezeit (Core Web Vitals) | Playwright, gedrosselt | 1 | ✅ LCP 2,26 s, CLS 0 | ≈ 15 s |
| **Gesamt** | | **304** | **✅ 304 / 304** | |
| Statische Prüfung | ESLint (`npm run lint`) | – | ✅ 0 Fehler, 0 Warnungen | ≈ 3 s |
| Secret-Scan | `scripts/secret-scan.mjs` | – | ✅ 0 Funde in Dateien, Git-Historie und Build | ≈ 4 s |
| Schwachstellen-Scan, ausgelieferte Pakete | `npm audit`, NuGet | – | ✅ keine bekannt | ≈ 20 s |
| Schwachstellen-Scan, Entwicklungswerkzeuge | `npm audit` | – | ✅ keine bekannt | ≈ 15 s |

Alle Tests laufen mit **eigenen, temporären Datenbanken**. Die lokale `backend/jobmatch.db` wird nicht verändert.

## Tests ausführen

Alles auf einmal, mit Dashboard (rund zwei Minuten):

```bash
cd frontend && npm run test:all
```

Danach liegt in `TestResults/` das Dashboard: `dashboard.html` mit Suche und Filtern, `dashboard.md` als Übersicht. Die Ampel zeigt:

| Status | Bedeutung |
|---|---|
| 🟢 Freigabe möglich | alle Quality Gates bestanden |
| 🟡 Prüfen | nur Hinweise, z. B. Schwachstellen in Entwicklungswerkzeugen |
| 🔴 Blockiert | ein Gate ist nicht bestanden oder nicht gelaufen; der Befehl endet mit Exit-Code 1 |

Dieselben Prüfungen laufen in GitHub Actions (`.github/workflows/tests.yml`) bei Pushes auf `main` und `prototype-v2` sowie bei Pull Requests. Das Dashboard erscheint dort als Zusammenfassung des Laufs. Den letzten Stand des Standard-Branches zeigt [trancemeli.github.io/JobMatch](https://trancemeli.github.io/JobMatch/), auch wenn er rot ist. Die Anwendung selbst wird nicht deployt.

Einzeln:

```bash
# Backend (Unit + Integration)
dotnet test backend.Tests

# Frontend-Komponenten
cd frontend && npm test

# Lint (ESLint mit React-Hooks-Regeln)
cd frontend && npm run lint

# End-to-End (startet Backend auf Port 5299 und Frontend auf Port 5199 selbst)
cd frontend && npm run test:e2e
```

Die End-to-End-Tests nutzen das installierte Microsoft Edge (`channel: 'msedge'`). Ein Browser-Download ist nicht nötig. Screenshots werden bei jedem Lauf nach `docs/test-screenshots/` geschrieben.

---

## 1. Backend – Unit-Tests (70)

Projekt: `backend.Tests/Unit`

### Matching (`MatchingServiceTests`, 23)

| Test | Prüft | Ergebnis |
|---|---|---|
| Gut passende Pflichtantworten ergeben hohen Score | Score ≥ 80 und Begründung „Tech-Stack“ | ✅ |
| Leere Antworten ergeben 0 und einen Hinweis | kein Absturz, verständlicher Hinweis | ✅ |
| Unbeantwortete optionale Fragen senken den Score nicht | Kriterien ohne Antwort werden übersprungen | ✅ |
| Gut passende optionale Antworten halten den Score hoch | Score ≥ 85 | ✅ |
| Mehr Bürotage als gewünscht senken den Score | „höchstens“-Vergleich | ✅ |
| Zu niedriges Deutschniveau senkt den Score, höheres nicht | „mindestens“-Vergleich | ✅ |
| KI-Tools bevorzugen passende Haltung (2 Fälle) | Vergleichstabelle Wunsch ↔ Regel | ✅ ✅ |
| Gemeinsame Themen in Freitexten erscheinen als Begründung | „Ihr legt beide Wert auf …“, höchstens 3 Gründe | ✅ |
| Freitexte ohne gemeinsame Themen senken den Score | 15-%-Anteil wirkt | ✅ |
| Score bleibt zwischen 0 und 100 | Grenzwerte | ✅ |
| Breite Interessen und zusätzliche Angebote senken den Score nicht | gezählt wird, was gebraucht bzw. gewünscht ist | ✅ |
| Benachbarte Antworten bekommen Teilpunkte | „Mischung aus beidem“, Hybrid zwischen Remote und Vor Ort | ✅ |
| Neue Fragen wirken auf den Score (7 Fälle) | Startniveau, Arbeitszeiten, Reisen, Fehlerkultur, Aufgaben, Gehaltsstufen, Kundenkontakt | ✅ × 7 |
| Vertragsart passt, wenn sie unter den angebotenen ist | Einzelwahl gegen Mehrfachwahl | ✅ |
| Datenbasis zählt nur Kriterien mit Angaben beider Seiten | „x von y Kriterien verglichen“ | ✅ |
| Muss wird nur bei echter Abweichung gemeldet | offene Antworten lösen nichts aus | ✅ |

### Eckdaten aus Profil und Stelle (`MatchFactsTests`, 17)

| Test | Prüft | Ergebnis |
|---|---|---|
| Gehalt zählt gegen das Ende der Spanne (4 Fälle) | in der Spanne, darunter, 20 % und weit darüber | ✅ × 4 |
| Gehalt knapp über der Spanne passt nur teilweise | Teilpunkte und Abstand in Euro | ✅ |
| Gehalt ohne vergleichbare Angabe zählt nicht (5 Fälle) | leer, Text, unplausibel, keine oder offene Spanne | ✅ × 5 |
| Ort zählt nur, wenn man vor Ort sein muss (5 Fälle) | Schreibweise, Postleitzahl, Remote | ✅ × 5 |
| Skills und Erfahrung kennen Teilpunkte | Anteil der gesuchten Skills, Abstand der Level | ✅ |
| Eckdaten stehen im Abgleich und senken bei Abweichung den Score | eigener Abschnitt am Anfang | ✅ |

### Abgleich und Spiegelfragen (`MatchingComparisonTests`, 4)

| Test | Prüft | Ergebnis |
|---|---|---|
| Einstufung passt / teilweise / weicht ab / offen | Technologien, Werkzeuge, Deutschniveau, Meetings im Vergleich | ✅ |
| Zählung und beide Antworten | Summe der Stufen = Anzahl der Kriterien, Antworten beider Seiten lesbar | ✅ |
| Score im Vergleich = Match-Score | beide Wege liefern dieselbe Zahl | ✅ |
| Spiegelfragen positionsgleich | 45 Paare, gleiche Kategorie, Freitext nur gegen Freitext | ✅ |

### Themenerkennung in Freitexten (`TextThemesTests`, 5)

| Test | Ergebnis |
|---|---|
| Erkennt Themen über Wortstämme (Feedback, Mentoring, Weiterentwicklung) | ✅ |
| „selbst erschaffen“ zählt **nicht** als eigenständiges Problemlösen (früherer Fehltreffer) | ✅ |
| „selbst zu verstehen“ zählt als eigenständiges Problemlösen | ✅ |
| Groß- und Kleinschreibung ist egal | ✅ |
| Leerer Text ergibt keine Themen | ✅ |

### Fragenkatalog (`QuestionnaireCatalogTests`, 21)

| Test | Ergebnis |
|---|---|
| Beide Seiten haben 45 Fragen | ✅ |
| Schlüssel sind pro Seite eindeutig | ✅ |
| Jede Auswahlfrage hat eine Gegenfrage auf der anderen Seite | ✅ |
| Kategorien sind auf beiden Seiten gleich und gleich sortiert | ✅ |
| Skalenfragen haben Beschriftungen, Auswahlfragen haben Optionen | ✅ |
| Freitexte liegen in der Kategorie „Persönlich“ | ✅ |
| Keine sensiblen Fragen nach Art. 9 DSGVO (Alter, Religion, Gesundheit …) | ✅ |
| Es gibt vier Jobkategorien mit Beschreibung | ✅ |
| Weitere Kategorien behalten Schlüssel, Typ und Pflicht des Grundkatalogs (3 Fälle) | ✅ × 3 |
| Weitere Kategorien haben eigene Fachfragen mit gleichen Optionen auf beiden Seiten (3 Fälle) | ✅ × 3 |
| Weitere Kategorien enthalten keine Reste aus der Softwareentwicklung (3 Fälle) | ✅ × 3 |
| Schreibweise der Kategorie wird auf den Katalognamen gebracht (3 Fälle) | ✅ × 3 |
| Unbekannte Jobkategorie wird abgelehnt | ✅ |

## 2. Backend – Integrationstests (40)

Projekt: `backend.Tests/Integration`. Die echte API läuft im Speicher mit eigener SQLite-Datei und Test-Schlüssel.

| Test | Prüft | Ergebnis |
|---|---|---|
| Login mit Demo-Konto | Token, Rolle, Refresh-Cookie ist `HttpOnly` | ✅ |
| Falsches Passwort | 401 | ✅ |
| `/me` ohne und mit Token | 401, danach E-Mail und Rolle | ✅ |
| Refresh rotiert das Token und erkennt Wiederverwendung | neues Token; ein altes Token wird abgelehnt **und** widerruft alle aktiven Tokens | ✅ |
| Registrierung mit vorhandener E-Mail | 400 | ✅ |
| CORS | nur konfigurierte Origins erhalten `Access-Control-Allow-Origin` | ✅ |
| **Production:** keine Demo-Konten | Seeder läuft nur in Development | ✅ |
| Fragebogen liefert 45 Fragen mit Kategorie und Skalenbeschriftung | API-Vertrag | ✅ |
| Fehlende Pflichtantwort | 400 mit Fragetext in der Meldung | ✅ |
| Ungültige optionale Antworten (3 Fälle: 7 Bürotage, Skala 9, Text statt Liste) | 400 | ✅ ✅ ✅ |
| Ungültige Muss-Kriterien (4 Fälle) | mehr als drei, Freitext, unbekannte oder unbeantwortete Frage → 400 | ✅ × 4 |
| Gültige Antworten speichern und laden | Werte kommen unverändert zurück | ✅ |
| Swipe, Rückgängig und Match | Score und Gründe; Passen → Rückgängig (204) → Karte wieder da; beide Interesse → Match mit freigeschalteter E-Mail; Rückgängig nach Match → 409 | ✅ |
| Interesse am eigenen Profil | 400 | ✅ |
| Spiegelfragen liefern 45 Paare in 7 Kategorien | beide Formulierungen unterschiedlich, gleiche Kategorie | ✅ |
| Spiegelfragen ohne Anmeldung / unbekannte Jobkategorie | 401 / 404 | ✅ ✅ |
| Vergleich Frage für Frage nur nach gegenseitigem Match | ohne Match und bei einseitigem Interesse 404, danach lesbar aus eigener Sicht (eigene und fremde Antwort vertauscht), gleicher Score auf beiden Seiten | ✅ |
| Vergleich ohne Anmeldung | 401 | ✅ |
| **Production:** Registrierung klappt, Test-Postfach ist nicht erreichbar | Rollen werden überall angelegt, das Postfach nur in Development | ✅ |
| Stelle anlegen, bearbeiten und pausieren | Eckdaten und Status kommen vollständig zurück | ✅ |
| Ungültige Stellenangaben (8 Fälle) | 400 mit Hinweis zu Titel, Kategorie, Standort, Arbeitsmodell, Gehalt, Aufgaben, Erfahrungslevel | ✅ × 8 |
| Bewerber dürfen keine Stellen anlegen | Rolle „Company“ nötig | ✅ |
| Fremde Stellen | lassen sich weder ändern noch für Bewertungen nutzen | ✅ |
| Matching läuft pro Stelle | auch in einer Kategorie mit Schrägstrich (UX/UI Designer) | ✅ |
| Karte zeigt Datenbasis und Eckdaten, ohne den Gehaltswunsch zu verraten | das Unternehmen sieht vor dem Match keinen Betrag, danach schon | ✅ |
| Nicht erfülltes Muss | Karte steht am Ende, beide Seiten sehen das Thema, aber nicht die Antwort der Gegenseite | ✅ |
| Pausierte Stellen | unsichtbar und nicht bewertbar | ✅ |

## 3. Backend – Sicherheitstests (70)

Dateien: `backend.Tests/Integration/SecurityTests.cs` , `RateLimitTests.cs`, `AccountTests.cs` und `JobsAndSafetyTests.cs`. Jede Testklasse bekommt eine eigene Datenbank.

### Zugriffsschutz und Token (`SecurityTests`, 32)

| Test | Prüft | Ergebnis |
|---|---|---|
| Geschützte Endpunkte verlangen Anmeldung (25 Fälle) | Jeder Endpunkt unter `/api/auth/me`, `/api/profile`, `/api/questionnaires`, `/api/matching`, die Konto-, Stellen-, Melde- und Blockier-Endpunkte und `/api/secured` antwortet ohne Token mit 401 | ✅ × 25 |
| Token mit fremdem Schlüssel | Selbst signiertes Token wird abgelehnt (401) | ✅ |
| Abgelaufenes Token | Korrekt signiert, aber abgelaufen → 401 | ✅ |
| Manipuliertes Token | Rolle im Payload auf „Admin“ geändert → Signatur ungültig → 401 | ✅ |
| Registrierung kann sich keine Admin-Rolle geben | Zusätzliches Feld `roles: ["Admin"]` wird ignoriert, Konto ist „User“ | ✅ |
| Zu schwaches Passwort | Registrierung mit 4 Zeichen → 400 | ✅ |
| Profil immer unter eigener ID | Untergeschobene `userId` im Body überschreibt **nicht** das Unternehmensprofil | ✅ |
| Fragebogen-Antworten pro Konto getrennt | Unternehmen sieht die Antworten der Bewerberin nicht | ✅ |

### Profil (`ProfileTests`, 4)

| Test | Ergebnis |
|---|---|
| Demo-Konto hat ein vorbereitetes Profil | ✅ |
| Profil ohne Namen (auch nur Leerzeichen) → 400 „name ist erforderlich“ | ✅ |
| Profil wird gespeichert, Name getrimmt, alle Felder vollständig geladen | ✅ |
| Neues Konto hat noch kein Profil (204 ohne Inhalt) | ✅ |

### Sitzungen (`SessionTests`, 3)

| Test | Ergebnis |
|---|---|
| Refresh ohne Cookie → 401 | ✅ |
| Nach dem Abmelden ist das Refresh-Token ungültig, auch wenn jemand das alte Cookie aufbewahrt hat | ✅ |
| Abgelaufenes Refresh-Token → 401 | ✅ |

### Matching-Randfälle (`MatchingEdgeCaseTests`, 5) und Start (`StartupTests`, 1)

| Test | Ergebnis |
|---|---|
| Ohne Fragebogen gibt es einen verständlichen Hinweis statt Kandidaten | ✅ |
| Bewerber können nicht mit Bewerbern matchen | ✅ |
| Dreimal bewerten legt nur **einen** Eintrag an, die letzte Bewertung gilt | ✅ |
| Unbekannte Jobkategorie → 404 (Lesen und Speichern) | ✅ |
| Rückgängig für ein nie bewertetes Profil → 404 | ✅ |
| Ohne JWT-Schlüssel mit mindestens 32 Byte startet die API nicht und nennt den Grund | ✅ |

### Rate-Limit bei Anmeldung und Registrierung (`RateLimitTests`, 6)

| Test | Ergebnis |
|---|---|
| Nach zu vielen Fehlversuchen ist auch das richtige Passwort gesperrt: 429 mit `Retry-After` und deutscher Meldung | ✅ |
| Nach Ablauf des Zeitfensters ist die Anmeldung wieder möglich | ✅ |
| Ein gefälschter `X-Forwarded-For`-Header umgeht das Limit nicht | ✅ |
| Die Registrierung hat ein eigenes Limit | ✅ |
| Das Frontend darf die 429-Antwort lesen (CORS) | ✅ |
| Die ausgelieferte Einstellung sperrt nach 10 Versuchen pro Minute | ✅ |

### Konto und E-Mail-Links (`AccountAccessTests`, 11)

| Test | Ergebnis |
|---|---|
| Unternehmen registrieren sich mit eigener Rolle und vorbereitetem Profil | ✅ |
| Ungültige Kontoart, versuchte Admin-Rolle oder fehlender Firmenname wird abgelehnt (3 Fälle) | ✅ × 3 |
| Anmeldung ist erst nach der Bestätigung der E-Mail möglich | ✅ |
| Falscher Bestätigungslink wird abgelehnt | ✅ |
| Antwort verrät nicht, ob eine Adresse registriert ist (Passwort vergessen, Bestätigung erneut senden) | ✅ × 2 |
| Bestätigung lässt sich erneut anfordern | ✅ |
| Link für ein neues Passwort gilt einmalig und beendet alte Sitzungen | ✅ |
| Links in E-Mails zeigen nie auf eine fremde Herkunft | ✅ |

### Datenexport und Löschen (`AccountDataTests`, 3)

| Test | Ergebnis |
|---|---|
| Export enthält alle eigenen Daten, aber keine Zugangsdaten | ✅ |
| Löschen verlangt das Passwort | ✅ |
| Löschen entfernt alle Daten und beendet die Sitzung | ✅ |

### Melden, Blockieren und Benachrichtigen (`SafetyTests`, 5)

| Test | Ergebnis |
|---|---|
| Neues Match wird per E-Mail gemeldet und bleibt „neu“, bis es gesehen wurde | ✅ |
| Abgeschaltete Benachrichtigung schickt keine E-Mail | ✅ |
| Melden mit Blockieren speichert die Meldung und löst das Match auf | ✅ |
| Aufgehobene Blockierung zeigt die Stelle wieder, aber nicht das Match | ✅ |
| Ungültige Meldungen werden abgelehnt | ✅ |

## 4. Frontend – API-Client (16)

Datei: `frontend/src/api.test.js`. axios ist gemockt, damit sich jede einzelne Anfrage prüfen lässt.

| Test | Ergebnis |
|---|---|
| Nach dem Login wird das Access-Token mitgeschickt | ✅ |
| Bei 401 wird das Token **einmal** erneuert und die Anfrage wiederholt | ✅ |
| Dauerhaftes 401 führt nicht zur Endlosschleife (genau 1 Refresh, 2 Anfragen) | ✅ |
| Scheitert die Erneuerung, kommt 401 zurück, und das alte Token wird verworfen | ✅ |
| Andere Fehler (z. B. 403) lösen keinen Refresh aus | ✅ |
| Sitzung wird nur mit gültigem Refresh-Cookie wiederhergestellt | ✅ |
| Abmelden verwirft das Token auch, wenn der Server nicht antwortet | ✅ |
| Fehlermeldungen aus `{ error }`, Text und ProblemDetails, sonst „Anfrage fehlgeschlagen“ (4 Fälle) | ✅ × 4 |
| Nicht erreichbarer Server wird mit `status: null` gekennzeichnet | ✅ |
| Jobkategorien (auch mit Schrägstrich) sowie Ziel und Stelle beim Abgleich werden in der URL kodiert (3 Tests) | ✅ × 3 |

## 5. Frontend – Komponententests (85)

Die API ist gemockt, die Komponenten laufen echt in jsdom. Bedienung wie ein Mensch über `user-event`, Abfragen bevorzugt über Rollen und Labels, also so, wie Screenreader die Seite sehen.

| Datei | Tests | Schwerpunkte | Ergebnis |
|---|---:|---|---|
| `App.test.jsx` | 7 | Unternehmen ohne Stelle landen bei „Eure Stellen“; Bestätigungslink wird genau einmal eingelöst; Einstieg nach der Anmeldung: neue Konten zuerst zum Profil, dann Jobkategorie, dann Karten; „Mein Profil“ ohne Profil zeigt das Formular | ✅ 7/7 |
| `AuthForm.test.jsx` | 11 | Registrierung als Unternehmen; unbestätigte Adresse führt zur Bestätigung; Passwortregeln der API; „Passwort vergessen?“ übernimmt die Adresse; Labels mit Feldern verknüpft; Fehler am Feld mit `aria-invalid` und Fokus; 401 → „E-Mail oder Passwort stimmt nicht“; Server nicht erreichbar; Enter sendet ab; Registrierung prüft Name und Passwortlänge; 429 nennt die Wartezeit | ✅ 11/11 |
| `Navigation.test.jsx` | 9 | Unternehmen sehen zusätzlich „Stellen“; „Daten und Konto“ im Kontomenü; Navbar: 3 Bereiche, `aria-current`, Zähler; Kontomenü öffnet, fokussiert, schließt mit Escape, meldet ab; Handy: 4 Tabs; Footer-Links; Swipe-Buttons mit Text, Tastenkürzeln und ohne „Super Like“ | ✅ 9/9 |
| `Questionnaire.test.jsx` | 11 | Schnellstart nur mit Pflichtfragen oder alle Fragen; höchstens drei Muss und nur für beantwortete Fragen; Schritte pro Kategorie mit Fortschritt; Pflichtfrage blockiert „Weiter“; Fokus auf neuer Schrittüberschrift; Skalenbeschriftung; Speichern sendet alle Antworten; Hinweis zu sensiblen Daten; Übersicht gruppiert, „x offen“, Filter „Offen“, API-Hinweis | ✅ 11/11 |
| `SwipeScreen.test.jsx` | 9 | Datenbasis, Hinweise und nicht erfüllte Muss; Zwei Stellen desselben Unternehmens sind zwei Karten; Bewerber pro Stelle; Melden und Blockieren von der Karte aus; Karte mit Score und Position; ohne Profile keine Aktionen; Ladefehler als Hinweis; Pfeil links → Passen → Rückgängig; Match im Kartenbereich mit Fokus, ohne Rückgängig | ✅ 9/9 |
| `LegalPage.test.jsx` | 3 | Datenschutz nennt Cookie, Matching und Rechte; Impressum nach § 5 DDG; „Zurück“ | ✅ 3/3 |
| `ProfileForm.test.jsx` | 9 | Bewerber- und Unternehmensvariante: alle Labels mit Feldern verknüpft, Auswahlgruppen über ihr Label benannt, Gehaltsspanne mit eigenen Feldnamen; leerer Name (auch nur Leerzeichen) → Fehler am Feld mit `aria-invalid`, Beschreibung und Fokus; Speichern übergibt Text-, Auswahl-, Mehrfachauswahl- und Tag-Felder; vorhandene Werte vorbelegt, Tag per „… entfernen“ löschbar | ✅ 9/9 |
| `MirrorAndComparison.test.jsx` | 8 | Spiegelfragen: eigene Frage neben Gegenfrage, Pflichtfrage markiert, Perspektive und Kategorie wechseln, Ladefehler; Abgleich: Score, beide Antworten, Status mit Text statt nur Farbe, Filter „Nur Abweichungen“, Fehlermeldung ohne Match, Eckdaten zuerst und Muss gekennzeichnet; „Zurück“ | ✅ 8/8 |
| `JobTypeSelect.test.jsx` | 6 | Alle Kategorien mit Beschreibung; beantwortete gekennzeichnet; Ladefehler; Überschrift je Rolle; Auswahl als `aria-pressed`; „Fragen beantworten“ übergibt die Kategorie; komplett per Tastatur bedienbar | ✅ 6/6 |
| `AccountAndJobs.test.jsx` | 12 | Bestätigungslink und neues Passwort; Test-Postfach; Benachrichtigung; Konto löschen erst mit Passwort; Blockierung aufheben; Stellen anlegen, prüfen und pausieren; neue Matches hervorheben; Blockieren erst nach Rückfrage | ✅ 12/12 |

## 6. End-to-End-Tests (19) mit Screenshots

Playwright startet Backend und Frontend selbst, legt eine frische Datenbank an und füllt die Fragebögen beider Demo-Konten über die API. Danach laufen die Abläufe in Edge.

| # | Test | Ergebnis |
|---|---|---|
| 0 | Setup: Fragebögen beider Demo-Konten über die API füllen | ✅ |
| 1 | Login: falsches Passwort zeigt verständlichen Fehler am Feld | ✅ |
| 2 | Tastatur: sichtbarer Fokusring | ✅ |
| 3 | Datenschutz und Impressum ohne Login erreichbar | ✅ |
| 4 | Keine Anfragen an Google oder andere Drittanbieter | ✅ |
| 5 | Bewerberin: Karte, Passen per Pfeiltaste, Rückgängig, Interesse zeigen | ✅ |
| 6 | Unternehmen: Match im Kartenbereich, Navigation einzeilig bei 640, 1024 und 1440 px, Kontakt freigeschaltet | ✅ |
| 7 | Fragebogen: Übersicht nach Kategorien, Schritte, Pflichtprüfung | ✅ |
| 8 | Abgleich: Antworten Frage für Frage, nur Abweichungen filtern | ✅ |
| 9 | Spiegelfragen: beide Perspektiven pro Kategorie | ✅ |
| 10 | Handy: Tab-Leiste, kein waagerechtes Scrollen, Fußleiste frei | ✅ |
| 11 | Registrierung: Konto, E-Mail-Bestätigung, Profil, Jobkategorie, Schnellstart mit 11 Pflichtfragen und einem Muss, erste Karte; nach dem Neuladen weiter angemeldet | ✅ |
| 12 | Nur Tastatur: Login, Interesse zeigen, Match und Abgleich; sichtbarer Fokusring auf jedem Ziel | ✅ |
| 13 | Nur Tastatur: Fragebogen ändern, Muss setzen und speichern | ✅ |
| 14 | Reduzierte Bewegung: Karten springen, statt zu fliegen | ✅ |
| 15 | Normale Bewegung: Karten fliegen sichtbar weg (Gegenprobe) | ✅ |
| 16 | Passwort vergessen: neues Passwort über den Link aus dem Test-Postfach | ✅ |
| 17 | Unternehmen: Registrierung, erste Stelle, Fragebogen, Karte mit Gehaltshinweis und nicht erfülltem Muss, Match, Link aus der E-Mail, Melden und Blockieren | ✅ |
| 18 | Daten und Konto: Benachrichtigung, Export und Löschen | ✅ |

### Login mit falschem Passwort
Die Fehlermeldung steht am Passwortfeld, nennt eine Lösung, und der Fokus springt dorthin.

![Login-Fehler](docs/test-screenshots/01-login-fehler.png)

### Fokusring bei Tastaturbedienung
Per Tab erreicht der Test das E-Mail-Feld und prüft per `getComputedStyle`, dass ein durchgezogener Rahmen zu sehen ist.

![Fokusring](docs/test-screenshots/02-fokusring.png)

### Datenschutzerklärung ohne Login

![Datenschutz](docs/test-screenshots/03-datenschutz.png)

### Swipe-Karte der Bewerberin
Score, drei Gründe (davon einer aus den Freitexten), beschriftete Aktionen und ein Hinweis zur Tastatur.

![Swipe-Karte](docs/test-screenshots/04-swipe-karte.png)

### Nach dem Passen: „Alles gesehen“ mit Rückgängig
Ohne weitere Profile werden die Aktionen ausgeblendet. „Rückgängig“ holt die Karte im Test erfolgreich zurück.

![Alles gesehen](docs/test-screenshots/05-alles-gesehen-rueckgaengig.png)

### Match beim Unternehmen

![Match](docs/test-screenshots/06-match.png)

### Matches mit freigeschaltetem Kontakt

![Matches](docs/test-screenshots/07-matches-kontakt.png)

### Antwortenübersicht nach Kategorien

![Antwortenübersicht](docs/test-screenshots/08-antworten-uebersicht.png)

### Fragebogen in Schritten

![Fragebogen-Schritt](docs/test-screenshots/09-fragebogen-schritt.png)

### Pflichtfrage blockiert „Weiter“

![Pflichtfrage](docs/test-screenshots/10-pflichtfrage.png)

### Abgleich Frage für Frage
Nach einem gegenseitigen Match zeigt JobMatch jedes Fragenpaar mit beiden Antworten und dem Ergebnis (Text und Symbol, nicht nur Farbe). Vorher sind die Antworten der Gegenseite nicht abrufbar.

![Abgleich](docs/test-screenshots/11-abgleich.png)

### Spiegelfragen
Jede Frage steht mit ihrer Gegenfrage nebeneinander, wählbar aus Sicht von Bewerber:in oder Unternehmen.

![Spiegelfragen](docs/test-screenshots/13-spiegelfragen.png)

### Handyansicht mit Tab-Leiste

<img src="docs/test-screenshots/11-mobil-tab-leiste.png" alt="Handyansicht" width="300" />

### Einstieg in den Fragebogen

![Schnellstart](docs/test-screenshots/21-schnellstart.png)

### Registrierung als Unternehmen

![Registrierung](docs/test-screenshots/14-registrierung-unternehmen.png)

### Stelle anlegen und verwalten

![Stelle anlegen](docs/test-screenshots/15-stelle-anlegen.png)

![Eure Stellen](docs/test-screenshots/16-eure-stellen.png)

### Karte mit Gehaltshinweis und nicht erfülltem Muss

![Karte mit Stelle](docs/test-screenshots/17-karte-mit-stelle.png)

### Neues Match und Melden

![Neues Match](docs/test-screenshots/18-neues-match.png)

![Melden](docs/test-screenshots/19-melden.png)

### Daten und Konto

![Daten und Konto](docs/test-screenshots/20-daten-und-konto.png)

---

## 7. Barrierefreiheit und Ladezeit (4)

Datei: `frontend/e2e/quality.spec.js`. Geprüft wird der Produktions-Build.

| Test | Prüft | Ergebnis |
|---|---|---|
| Seiten ohne Anmeldung | axe auf Anmeldung, Registrierung, Datenschutz | ✅ |
| Profil, Matches und Abgleich | axe auf allen drei Ansichten | ✅ |
| Fragebogen, Antworten und Spiegelfragen | axe auf allen drei Ansichten | ✅ |
| Ladezeit der Startseite | LCP < 2,5 s und CLS < 0,1; Median aus drei Messungen mit vierfach gedrosselter CPU und langsamem 4G | ✅ |

Die übrigen 16 Ansichten (z. B. Swipe-Karte, Stelle anlegen, Melden, Daten und Konto) prüft axe direkt in den End-to-End-Abläufen. axe findet nur einen Teil aller Barrieren und ersetzt keinen Test mit Screenreader.

## Was (noch) nicht abgedeckt ist

- **Screenreader und Lasttest:** Beides ist nicht geprüft.
- **Echter E-Mail-Versand:** Geprüft wird das Test-Postfach. Ein Mail-Dienst ist noch nicht angebunden.
- **Wischgeste mit Maus oder Finger:** In den Komponententests ist `react-tinder-card` durch eine Attrappe ersetzt. End-to-End wird per Pfeiltaste und Button geswiped, nicht per Drag.
- **Secret-Scan:** Er erkennt bekannte Schlüsselformate und auffällige Zuweisungen, aber kein beliebiges Passwort im Fließtext.
- **Andere Browser:** End-to-End läuft lokal in Edge und in der CI in Chromium. Firefox und Safari bräuchten einen Playwright-Browser-Download.
