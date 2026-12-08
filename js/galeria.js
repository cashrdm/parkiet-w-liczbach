// W6 – galeria · odpowiada: Łukasz
// Etap 1: siatka miniatur i podgląd dużego zdjęcia w natywnym <dialog>.
// Etap 2: przechodzenie między zdjęciami – przyciski, klawiatura (← → Home End) i gest przesunięcia (Pointer Events).
// Etap 3: animowana zmiana zdjęcia – View Transitions API, a gdy przeglądarka go nie ma – zwykła animacja CSS.
// Bez JavaScriptu miniatury są zwykłymi linkami do dużych zdjęć; skrypt tylko „przechwytuje” kliknięcie.

import { mniejRuchu } from './config.js';

const siatka = document.querySelector('.galeria-siatka');
const okno = document.querySelector('.galeria-podglad');

// Minimalna długość przesunięcia (px), żeby uznać je za gest „następne/poprzednie”, a nie przypadkowe drgnięcie
const PROG_GESTU = 50;

if (siatka && okno) {
  const miniatury = [...siatka.querySelectorAll('.galeria-miniatura')];
  const scena = okno.querySelector('.galeria-scena');
  const duze = okno.querySelector('.galeria-duze');
  const podpis = okno.querySelector('figcaption');
  const licznik = okno.querySelector('.galeria-licznik');
  let indeks = 0; // które zdjęcie jest w podglądzie

  /** Podpis: tytuł + autor i licencja (wymóg licencji CC: uznanie autorstwa i link do licencji). */
  function wypelnijPodpis(link) {
    const { tytul, autor, licencja, licencjaUrl, zrodlo } = link.dataset;
    podpis.replaceChildren(); // czyścimy poprzedni podpis

    const naglowek = document.createElement('strong');
    naglowek.textContent = tytul;

    const licencjaEl = licencjaUrl ? Object.assign(document.createElement('a'), { href: licencjaUrl }) : document.createElement('span');
    licencjaEl.textContent = licencja;

    const zrodloEl = Object.assign(document.createElement('a'), { href: zrodlo, textContent: 'Wikimedia Commons' });

    // textContent zamiast innerHTML: dane z atrybutów nigdy nie są interpretowane jako HTML
    podpis.append(naglowek, document.createElement('br'), `Fot. ${autor}, `, licencjaEl, ', ', zrodloEl);
  }

  /**
   * Wstawia do okna zdjęcie nr i (podpis, licznik, srcset). Sam nie zmienia zmiennej `indeks` –
   * ustawia ją ten, kto zmienia zdjęcie (otwarcie, zmienZdjecie), żeby spóźnione wywołania z przerwanych
   * przejść View Transitions nie nadpisały aktualnego numeru.
   */
  function pokaz(i) {
    const link = miniatury[i];
    const miniatura = link.querySelector('img');

    // srcset: przeglądarka sama wybierze plik – na wąskim ekranie wystarczy 480 px, na dużym bierze 1600 px
    duze.srcset = `${miniatura.getAttribute('src')} 480w, ${link.getAttribute('href')} 1600w`;
    duze.src = link.getAttribute('href');
    duze.alt = miniatura.alt;
    wypelnijPodpis(link);
    licznik.textContent = `Zdjęcie ${i + 1} z ${miniatury.length}`;
  }

  let biezacePrzejscie = null; // ostatnio rozpoczęte przejście View Transitions

  /**
   * Zmiana zdjęcia z animacją. kierunek: 'nastepne' albo 'poprzednie' – od niego zależy,
   * z której strony wjeżdża nowe zdjęcie (CSS czyta go z atrybutu data-kierunek-galerii na <html>).
   *
   * View Transitions API: przeglądarka robi „zdjęcie” starego stanu, my zmieniamy DOM (pokaz),
   * przeglądarka robi „zdjęcie” nowego stanu i animuje przejście między nimi (pseudo-elementy ::view-transition-*).
   * Czekamy na decode() nowego obrazka – inaczej „nowy stan” mógłby się złapać, zanim obrazek się wczyta.
   */
  function zmienZdjecie(i, kierunek) {
    // Numer docelowego zdjęcia ustalamy OD RAZU: przy szybkim klikaniu kolejne kliknięcie
    // przyjdzie, zanim przejście zdąży wywołać pokaz(), i musi liczyć od już wybranego zdjęcia.
    // Indeks „zawija się”: za ostatnim jest pierwsze, przed pierwszym ostatnie (+ długość: bez ujemnych wartości).
    const cel = (i + miniatury.length) % miniatury.length;
    indeks = cel;

    const zmien = async () => {
      pokaz(cel);
      await duze.decode().catch(() => {}); // błąd wczytania nie może zablokować przejścia
    };

    if (mniejRuchu()) {
      pokaz(cel); // użytkownik prosi o ograniczenie ruchu – zmiana bez animacji
      return;
    }

    if (document.startViewTransition) {
      document.documentElement.dataset.kierunekGalerii = kierunek;
      const przejscie = document.startViewTransition(zmien);
      biezacePrzejscie = przejscie;
      // Szybkie klikanie / przytrzymana strzałka: nowe przejście przerywa poprzednie i jego obietnica `ready`
      // kończy się błędem AbortError. To zamierzone zachowanie, więc łapiemy je, żeby nie było błędu w konsoli.
      przejscie.ready.catch(() => {});
      // Kierunek sprzątamy tylko po OSTATNIM przejściu – przerwane nie może skasować kierunku nowego
      przejscie.finished.finally(() => {
        if (biezacePrzejscie === przejscie) delete document.documentElement.dataset.kierunekGalerii;
      });
    } else {
      // Zapasowa animacja (fallback): klasa z @keyframes w galeria.css.
      // Zdejmujemy klasę, wymuszamy przeliczenie stylów (offsetWidth) i dodajemy – animacja rusza od nowa.
      zmien().then(() => {
        duze.classList.remove('galeria-wejscie-nastepne', 'galeria-wejscie-poprzednie');
        void duze.offsetWidth;
        duze.classList.add(`galeria-wejscie-${kierunek}`);
      });
    }
  }

  // ---------- Otwieranie i zamykanie ----------

  // Jeden nasłuchiwacz na całej siatce zamiast osobnego na każdej miniaturze (delegowanie zdarzeń)
  siatka.addEventListener('click', (e) => {
    const link = e.target.closest('.galeria-miniatura');
    if (!link) return;
    e.preventDefault(); // nie przechodzimy pod adres zdjęcia – pokazujemy je w oknie
    indeks = miniatury.indexOf(link);
    pokaz(indeks);
    okno.showModal(); // modalne okno: Esc zamyka, Tab nie wychodzi poza okno, reszta strony jest nieaktywna
  });

  okno.querySelector('.galeria-zamknij').addEventListener('click', () => okno.close());

  // Kliknięcie w przyciemnione tło (poza zawartością okna) zamyka podgląd
  okno.addEventListener('click', (e) => {
    if (e.target === okno) okno.close();
  });

  // Po zamknięciu (przycisk, Esc albo tło) fokus wraca na miniaturę zdjęcia oglądanego jako ostatnie
  okno.addEventListener('close', () => miniatury[indeks].focus());

  // ---------- Przyciski ----------
  okno.querySelector('.galeria-poprzednie').addEventListener('click', () => zmienZdjecie(indeks - 1, 'poprzednie'));
  okno.querySelector('.galeria-nastepne').addEventListener('click', () => zmienZdjecie(indeks + 1, 'nastepne'));

  // ---------- Klawiatura ----------
  // Esc obsługuje sam <dialog>. Tu dokładamy strzałki oraz Home/End (pierwsze/ostatnie zdjęcie).
  okno.addEventListener('keydown', (e) => {
    const akcje = {
      ArrowLeft: () => zmienZdjecie(indeks - 1, 'poprzednie'),
      ArrowRight: () => zmienZdjecie(indeks + 1, 'nastepne'),
      Home: () => zmienZdjecie(0, 'poprzednie'),
      End: () => zmienZdjecie(miniatury.length - 1, 'nastepne'),
    };
    // Skróty z Ctrl/Alt/Cmd należą do przeglądarki (np. Alt+← = wstecz) – nie przejmujemy ich
    if (!akcje[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // np. Home nie przewija strony
    akcje[e.key]();
  });

  // ---------- Gest przesunięcia (Pointer Events: palec, mysz i rysik jednym kodem) ----------
  let startX = null;

  scena.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return; // naciśnięcie strzałki to nie gest
    startX = e.clientX;
    scena.setPointerCapture(e.pointerId); // dalsze zdarzenia tego palca trafiają do sceny, nawet poza nią
  });

  scena.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const przesuniecie = e.clientX - startX;
    startX = null;
    if (przesuniecie <= -PROG_GESTU) zmienZdjecie(indeks + 1, 'nastepne');          // przesunięcie w lewo → następne
    else if (przesuniecie >= PROG_GESTU) zmienZdjecie(indeks - 1, 'poprzednie');    // w prawo → poprzednie
  });

  // Przeglądarka przejęła gest (np. przewijanie w pionie) – zapominamy punkt startu
  scena.addEventListener('pointercancel', () => { startX = null; });
}
