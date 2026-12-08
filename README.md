# Parkiet w liczbach – sezon NBA 2025/26

**Autorzy:** Łukasz Gębski (21269), Artur Sadkowski (21054), Cezary Strzelczyk (21003)
**Adres wdrożenia:** https://cashrdm.github.io/parkiet-w-liczbach/
**Repozytorium:** https://github.com/cashrdm/parkiet-w-liczbach
**Przedmiot:** Interaktywna grafika i wizualizacja danych na stronach WWW, AHNS Radom

## Opis
Interaktywne podsumowanie sezonu zasadniczego NBA 2025/26 oparte na oficjalnych statystykach ligi.
Aplikacja pokazuje, jak zmieniał się bilans drużyn w trakcie sezonu, porównuje najlepszych strzelców
i rysuje mapę rzutów wybranego zawodnika na parkiecie. Uzupełnieniem jest fragment meczu koszykówki 3×3
(film na wolnej licencji) we własnym odtwarzaczu oraz galeria zdjęć hal i boisk. Odbiorcy: fani koszykówki, którzy chcą szybko porównać drużyny
i zawodników bez przekopywania się przez tabele statystyk.

## Realizacja wymagań
| Wymaganie | Gdzie w aplikacji | Pliki | Technologie |
|-----------|-------------------|-------|-------------|
| W1 Animacje CSS | karty liderów i ticker (Start), karty zawodników 3D, wejście sekcji przy przewijaniu, przejścia w galerii | `css/animacje.css`, `css/karty.css`, `js/karty.js`, `js/main.js` | transition, transform 2D i 3D (perspective, rotateY, backface-visibility), @keyframes, IntersectionObserver, prefers-reduced-motion + przełącznik „Ogranicz animacje” |
| W2 SVG | logo w nagłówku, ikony przycisków, infografika „pierścień bilansu” | `svg/logo.svg`, `svg/ikony.svg`, `js/infografika.js`, `css/grafika.css` | SVG inline, pathLength + stroke-dashoffset, `<symbol>`/`<use>`, łuki ze stroke-dasharray |
| W3 Wizualizacja danych | sekcje „Wyścig sezonu” i „Zawodnicy” | `js/wykresy.js`, `js/dane.js`, `data/` | D3.js v7: skale, osie, `d3.line`, `.join()` (enter/update/exit), `transition()`, dymki, obsługa klawiaturą, tabele alternatywne |
| W4 Canvas | sekcja „Mapa rzutów” | `js/scena.js`, `css/scena.css` | Canvas 2D, devicePixelRatio, setTransform, requestAnimationFrame, hit-test stref, heatmapa w skali niebieski–czerwony (czytelna przy zaburzeniach widzenia barw), leniwe wczytanie danych |
| W5 Multimedia | sekcja „Mecz 3×3” | `js/odtwarzacz.js`, `css/odtwarzacz.css`, `media/` | HTMLMediaElement z własnym sterowaniem, WebVTT (napisy, rozdziały, metadane), `cuechange`, Fullscreen API |
| W6 Galeria | sekcja „Galeria” | `js/galeria.js`, `css/galeria.css` | `<dialog>`, klawiatura, Pointer Events (gest przesunięcia), View Transitions API z zapasową animacją @keyframes, WebP + `loading="lazy"` |
| W7 Responsywność i dostępność | cała aplikacja | `css/style.css` i style modułów | mobile-first, `clamp()`, przyklejony nagłówek od 1024 px, link „Pomiń do treści”, `aria-current`, motyw jasny/ciemny, `:focus-visible`, `aria-live`, kontrast ≥ 4,5:1, ograniczenie ruchu, skróty klawiszowe bez przejmowania kombinacji przeglądarki (Ctrl, Alt, Cmd) |
| W8 Jakość kodu | repozytorium | `js/config.js`, `js/dane.js` | moduły ES (osobny plik na moduł), wspólna konfiguracja i dane, `CustomEvent` zamiast zależności między modułami, komentarze, Conventional Commits |
| W9 Wdrożenie | GitHub Pages | `.nojekyll` | ścieżki względne, wersja do oceny oznaczona tagiem `v1.1` (`v1.0` to stan z 29.11.2026, przed ostatnimi poprawkami) |

## Struktura plików
Struktura zgodna z zalecaną w instrukcji, z dwiema świadomymi zmianami:
- **osobny plik CSS dla każdego modułu** (`wykresy.css`, `grafika.css`, `scena.css`, `odtwarzacz.css`, `galeria.css`,
  `karty.css`) obok wspólnych `style.css` i `animacje.css` – każdy moduł rozwija inna osoba, więc nie ma konfliktów w Git;
- **folder `scripts/`** – skrypty Node.js pobierające dane z API NBA. Nie są częścią strony, uruchamiamy je lokalnie.

## Dane i materiały
- **Dane:** NBA.com/stats (oficjalne statystyki ligi), sezon zasadniczy 2025/26. Pobrane skryptem
  `scripts/pobierz-dane.mjs` i `scripts/pobierz-rzuty.mjs`, data pobrania w `data/meta.json`.
  Dane pobieramy raz, bo API NBA nie obsługuje CORS (przeglądarka nie może go zapytać bezpośrednio).
  Wykorzystujemy wyłącznie liczby i fakty, bez logotypów, zdjęć i filmów NBA.
- **Film (sekcja „Mecz 3×3”):** „ČBF 3x3 Tour 22.6. Ústí nad Labem”, autor Honza Nový,
  licencja [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/),
  źródło: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%C4%8CBF_3x3_Tour_22.6._%C3%9Ast%C3%AD_nad_Labem.webm).
  Używamy wersji 480p (WebM VP9) przygotowanej przez Wikimedia; obraz startowy to klatka z 15. sekundy filmu.
  Napisy, rozdziały i ścieżka akcji (`media/*.vtt`) są nasze: wersję roboczą przygotowaliśmy z pomocą AI
  na podstawie klatek filmu, a następnie sprawdziliśmy ją, oglądając film.
- **Zdjęcia (galeria):** 9 zdjęć z Wikimedia Commons na licencjach CC BY 2.0, CC BY-SA 2.0/3.0/4.0
  oraz w domenie publicznej. Autor, licencja i link do źródła są w podpisie każdego zdjęcia i w liście
  „Autorzy i licencje zdjęć” pod galerią. Zdjęcia przeskalowaliśmy (480 px i 1600 px) i zapisaliśmy jako WebP.
- **Biblioteki:** [D3.js](https://d3js.org) v7.9.0 (licencja ISC), kopia lokalna w `js/vendor/d3.v7.min.js`,
  dzięki czemu strona nie zależy od zewnętrznego CDN. Poza D3 nie używamy żadnych bibliotek ani frameworków.
- **Grafika własna:** logo (`svg/logo.svg` + wersja inline w nagłówku), ikony (`svg/ikony.svg`),
  infografika i wszystkie wykresy są narysowane przez nas.
- **Czego nie używamy:** logotypów NBA i drużyn, zdjęć zawodników z NBA.com ani nagrań meczów NBA
  (prawa autorskie i znaki towarowe). Z NBA bierzemy wyłącznie liczby i skróty nazw drużyn.

## Zmiany względem karty zgłoszenia
- **Film (W5):** w zgłoszeniu planowaliśmy nagranie własnego meczu 3×3. Własnego nagrania nie zrobiliśmy, więc używamy
  filmu z turnieju 3×3 na wolnej licencji (Wikimedia Commons, CC BY 3.0, szczegóły wyżej). Odtwarzacz, napisy i rozdziały
  WebVTT są zrobione tak, jak planowaliśmy.
- **Tablica nad filmem:** zamiast tablicy wyników jest „tablica akcji” (liczba rzutów w kadrze i aktualne ujęcie kamery).
  Film to montaż kilku meczów, więc wynik jednego meczu byłby zmyślony. Synchronizacja z czasem filmu działa tak samo:
  ścieżka metadanych WebVTT i zdarzenie `cuechange`.

## Uruchomienie lokalne
Strona nie wymaga instalacji ani budowania. Potrzebny jest dowolny serwer HTTP
(moduły ES i `fetch` nie działają po otwarciu pliku przez `file://`):
```
npx --yes http-server -c-1 -p 5500
```
i otwarcie http://localhost:5500.

Ponowne pobranie danych (Node.js 18+):
```
node scripts/pobierz-dane.mjs
node scripts/pobierz-rzuty.mjs
```

## Podział pracy
- **Łukasz Gębski** – struktura HTML, animacje CSS i karty 3D, galeria, responsywność i dostępność (W1, W6, W7)
- **Artur Sadkowski** – dane NBA, wykresy D3, grafika SVG (W2, W3)
- **Cezary Strzelczyk** – Canvas (mapa rzutów), film i odtwarzacz, wdrożenie (W4, W5, W9)

Każdy commitował swoją część ze swojego konta; historię widać w `git log` i na GitHubie.

## Wykorzystanie narzędzi AI
W projekcie korzystaliśmy z asystenta AI **Claude** (Anthropic, przez Claude Code):
- **Plan i organizacja:** podział wymagań W1–W9 między nas, harmonogram i kolejność commitów.
- **Kod:** kod kolejnych kroków powstawał z pomocą AI, razem z opisem działania, pytaniami kontrolnymi
  i propozycjami „zmian na żywo”. Łukasz pracował z Claude Code bezpośrednio w repozytorium: AI wprowadzało zmiany,
  a Łukasz je sprawdzał i zatwierdzał. Artur i Cezary dostawali instrukcje krok po kroku, wprowadzali zmiany
  w swoich plikach sami, sprawdzali je w przeglądarce i commitowali ze swojego konta.
- **Testy i poprawki:** AI pomagało sprawdzać stronę w przeglądarce (konsola, szerokości od 360 do 1920 px,
  kontrast, obsługa klawiaturą) i wskazywało błędy, które potem poprawialiśmy.
- **Treści do filmu:** wersje robocze napisów, rozdziałów i ścieżki akcji (`media/*.vtt`) powstały z pomocą AI
  na podstawie klatek filmu; sprawdziliśmy je, oglądając film.
- **Dokumentacja:** README powstało z pomocą AI; przeczytaliśmy je i poprawiliśmy.

Bez AI: **dane** pochodzą z NBA.com/stats (pobrane naszymi skryptami, liczby nie są generowane),
a **zdjęcia i film** to prawdziwe materiały z Wikimedia Commons na wolnych licencjach (nie są generowane przez AI).
Za cały kod odpowiadamy sami: każdy umie wyjaśnić i zmienić swoją część.

## Wyniki Lighthouse
Pomiar 08.12.2026 na wersji wdrożonej (https://cashrdm.github.io/parkiet-w-liczbach/), po ostatnich poprawkach,
Lighthouse 12.8.2, Chrome bez rozszerzeń.

| Tryb | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| Telefon (emulacja, wolniejsza sieć i CPU) | 98 | 100 | 100 | 100 |
| Komputer | 100 | 100 | 100 | 100 |

Najważniejsze wskaźniki (telefon / komputer): First Contentful Paint 1,2 s / 0,3 s, Largest Contentful Paint 2,2 s / 0,5 s,
Total Blocking Time 0 ms / 0 ms, Cumulative Layout Shift 0 / 0. Pełne raporty: [`docs/lighthouse/telefon.html`](docs/lighthouse/telefon.html)
i [`docs/lighthouse/komputer.html`](docs/lighthouse/komputer.html) (pobierz i otwórz w przeglądarce).

Co pomaga: brak frameworków, moduły ES ładowane bez blokowania, dane mapy rzutów wczytywane dopiero przy zbliżeniu
do mapy, zdjęcia i obraz startowy filmu w WebP z `width`/`height` i `loading="lazy"`, miejsce na karty liderów
zarezerwowane przed wczytaniem danych (brak przesunięć układu), animacje tylko na `transform` i `opacity`.

Pierwszy pomiar (29.11.2026) dał 97 (telefon) i 98 (komputer) w Performance. Audyt wskazał dwie rzeczy, które
poprawiliśmy: obraz startowy filmu był w JPG (zamiana na WebP: 76 KB zamiast 123 KB), a wczytanie danych przesuwało
infografikę w sekcji Start (CLS 0,106 → 0). Po tych zmianach wyniki były takie jak w tabeli.
Pomiar powtórzyliśmy 08.12.2026 po poprawkach z przeglądu kodu (skróty klawiszowe, obsługa błędów, skala kolorów heatmapy):
oceny w czterech kategoriach się nie zmieniły.

Czego świadomie nie poprawiamy (sugestie Lighthouse): czas przechowywania plików w pamięci podręcznej ustawia
GitHub Pages, a plików CSS/JS nie minifikujemy, żeby kod był czytelny na obronie.

## Znane ograniczenia i dalszy rozwój
**Ograniczenia**
- Dane to stan na 24.11.2026 (`data/meta.json`). Strona nie pobiera ich na żywo, bo API NBA nie pozwala na to
  przeglądarce (CORS); aktualizacja = ponowne uruchomienie skryptów z `scripts/`.
- Ranking, karty i mapa rzutów obejmują 20 najlepszych strzelców sezonu, a nie wszystkich zawodników.
- Film to montaż turnieju 3×3 z kilku meczów, dlatego tablica nad filmem pokazuje liczbę rzutów i ujęcie kamery,
  a nie wynik jednego meczu. Napisy są tylko po polsku.
- W przeglądarkach bez View Transitions API galeria używa zwykłej animacji @keyframes (efekt podobny, prostszy).

**Dalszy rozwój**
- Automatyczna aktualizacja danych (GitHub Actions uruchamiające skrypty raz dziennie).
- Porównanie dwóch zawodników na jednym wykresie i mapa rzutów dla dowolnego zawodnika.
- Napisy w języku angielskim i tryb offline (Service Worker).
