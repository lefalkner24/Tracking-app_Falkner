# Essentracker - KI-Kalorien- & Makro-Tracker PWA

Eine vollständige Progressive Web App für das iPhone zur Erfassung von Kalorien und Makronährstoffen mit KI-gestützter Fotoerkennung (Google Gemini API).

## ✨ Features

- **Onboarding & Profil-Setup**: Geschlecht, Alter, Größe, Gewicht, Ziel (Abnehmen/Halten/Zunehmen), Aktivitätslevel
- **Automatische Berechnung**: Mifflin-St.-Jeor-Formel für BMR + TDEE + Ziel-Anpassung
- **Tages-Dashboard**: Progress-Ringe für Kalorien, Protein, Kohlenhydrate, Fett
- **Mahlzeiten-Tracking**: Mit Uhrzeit, Name, Nährwerten + Lösch-Funktion
- **KI-Fotoerkennung**: Kamera/Foto-Mediathek → Gemini 2.5 Flash → strukturierte Nährwerte
- **Manuelle Eingabe**: Alternative zum Foto
- **Lokaler Speicher**: Alles in localStorage (Datenschutz, offline-fähig)
- **Mitternachts-Reset**: Automatisch neuer Tag um 00:00
- **Historie**: Vergangene Tage einsehbar
- **PWA**: Installierbar, Offline-fähig, Vollbild auf iPhone
- **Dark Mode**: Modernes, augenfreundliches Design

## 🚀 Schnellstart

### 1. Icons generieren
Öffne `icons/generate-icons.html` im Browser und klicke "Alle generieren & herunterladen". Verschiebe die heruntergeladenen PNGs in den `icons/` Ordner.

**Oder** mit Node.js:
```bash
npm install sharp
node generate-icons.js
```

### 2. Lokal testen
```bash
# Mit Python
python -m http.server 8000

# Mit Node.js (npx serve)
npx serve .

# Mit PHP
php -S localhost:8000
```
Dann öffne `http://localhost:8000` im Browser.

### 3. Auf iPhone installieren
1. Öffne die App in Safari
2. Teile-Button → "Zum Home-Bildschirm"
3. App läuft jetzt wie eine native App (vollbild, offline)

### 4. GitHub Pages deployen
1. Repository erstellen & Code pushen
2. Settings → Pages → Deploy from branch (main)
3. HTTPS wird automatisch aktiviert (erforderlich für Kamera/PWA)

## 🔑 Gemini API Key einrichten

1. Gehe zu [Google AI Studio](https://aistudio.google.com/apikey)
2. Erstelle einen neuen API Key
3. In der App: Zahnrad-Symbol → "Google Gemini API Key" eingeben
4. Key wird **nur lokal** im Browser gespeichert (niemals im Code/Repo!)

## 📁 Projektstruktur

```
essentracker/
├── index.html          # Haupt-HTML
├── styles.css          # Dark Mode Styles + PWA Optimierungen
├── app.js              # Anwendungslogik (State, Storage, Gemini API)
├── manifest.json       # PWA Manifest
├── service-worker.js   # Offline-Caching
├── icons/              # App Icons (PNGs)
│   ├── icon.svg        # Vektor-Quelle
│   ├── generate-icons.js    # Node.js Generator (sharp)
│   └── generate-icons.html  # Browser Generator
└── README.md
```

## 🧮 Berechnungsformeln

### Grundumsatz (BMR) - Mifflin-St. Jeor
- **Männer**: `10 × Gewicht(kg) + 6.25 × Größe(cm) - 5 × Alter + 5`
- **Frauen**: `10 × Gewicht(kg) + 6.25 × Größe(cm) - 5 × Alter - 161`

### Gesamtumsatz (TDEE)
`BMR × Aktivitätsfaktor`
- Wenig Bewegung: 1.2
- Leicht aktiv: 1.375
- Mittel aktiv: 1.55
- Sehr aktiv: 1.725

### Ziel-Anpassung
- Abnehmen: -500 kcal
- Halten: 0 kcal
- Zunehmen: +300 kcal

### Makro-Verteilung
| Ziel | Protein | Kohlenhydrate | Fett |
|------|---------|---------------|------|
| Abnehmen | 35% | 30% | 35% |
| Halten | 30% | 40% | 30% |
| Zunehmen | 30% | 45% | 25% |

(Protein/KH: 4 kcal/g, Fett: 9 kcal/g)

## 🛠 Technische Details

### Browser-Support
- iOS Safari 15+ (PWA, Camera API)
- Chrome/Edge/Firefox (Desktop & Android)
- Benötigt HTTPS (außer localhost)

### APIs verwendet
- `navigator.serviceWorker` - Offline Support
- `localStorage` - Datenspeicherung
- `navigator.mediaDevices` / `<input type="file" capture="environment">` - Kamera
- `Canvas API` - Bildkompression
- `fetch` - Gemini API Calls
- `matchMedia('(prefers-color-scheme: dark)')` - Dark Mode Detection

### Datenschutz
- **Kein Tracking**, keine Analytics
- API Key & Profildaten **nur lokal** (localStorage)
- Fotos werden **nur komprimiert an Gemini gesendet**, nicht gespeichert
- Funktioniert vollständig **offline** (außer KI-Erkennung)

## 🎨 Anpassung

### Farben (CSS Custom Properties in styles.css)
```css
:root {
  --accent-primary: #00d4aa;   /* Hauptfarbe (grün) */
  --ring-calories: #00d4aa;
  --ring-protein: #ff6b6b;     /* Rot */
  --ring-carbs: #ffb84d;       /* Orange */
  --ring-fat: #74b9ff;         /* Blau */
}
```

### Icons ersetzen
Eigene `icon.svg` in `icons/` legen und neu generieren.

## 📝 Lizenz

MIT License - Frei für private und kommerzielle Nutzung.

## ⚠️ Hinweise

- Gemini API hat ein kostenloses Kontingent (Rate Limits beachten)
- Auf iPhone: "Zum Home-Bildschirm" für volle PWA-Erfahrung
- Service Worker cached statische Assets - bei Updates: Browser-Cache leeren oder SW-Update abwarten
- Kamera-Zugriff erfordert HTTPS (GitHub Pages, Netlify, Vercel, eigener Server)

---

**Viel Erfolg beim Tracken! 🥗📱**