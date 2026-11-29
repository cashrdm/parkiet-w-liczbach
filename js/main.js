// Inicjalizacja strony: nawigacja, motyw i elementy wspólne.
// Moduły sekcji (wykresy, Canvas, odtwarzacz, galeria) ładują się osobno – patrz <head> w index.html.

import { wczytaj } from './dane.js';
import { mniejRuchu } from './config.js';

// Klasa "js" na <html> (ustawiana już w <head>, przed narysowaniem strony) pozwala w CSS odróżnić
// wersję z działającym JavaScriptem od wersji awaryjnej (progressive enhancement).

// ---------- Podświetlenie aktualnej sekcji w nawigacji ----------
// IntersectionObserver zgłasza, która sekcja przecina wąski pas na środku ekranu.
// Link do niej dostaje aria-current="location": czytnik ekranu ogłasza „bieżąca lokalizacja”,
// a CSS pogrubia go selektorem [aria-current]. Bez nasłuchiwania „scroll” – przeglądarka
// sama liczy przecięcia, więc nie obciążamy przewijania.
const linkiMenu = document.querySelectorAll('.nawigacja a');

const obserwator = new IntersectionObserver((wpisy) => {
  for (const wpis of wpisy) {
    if (!wpis.isIntersecting) continue;
    for (const link of linkiMenu) {
      if (link.hash === `#${wpis.target.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
}, { rootMargin: '-45% 0px -50% 0px' }); // pas od 45% do 50% wysokości okna

// Obserwujemy wszystkie sekcje, także #start (nie ma jej w menu – wtedy nic nie jest podświetlone)
document.querySelectorAll('main section[id]').forEach((sekcja) => obserwator.observe(sekcja));

// ======================================================================
// Sekcja START: karty liderów i ticker najlepszych strzelców
// Wszystkie liczby pochodzą z plików data/*.json (wspólny moduł dane.js Artura).
// ======================================================================

/** Liczba po polsku z jednym miejscem po przecinku, np. 33.5 → „33,5”. */
const liczba = (x) => x.toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Zawodnik z najwyższą wartością pola, np. najlepszy(zawodnicy, 'pkt'). */
const najlepszy = (zawodnicy, pole) => zawodnicy.reduce((a, b) => (b[pole] > a[pole] ? b : a));

/** Karty liderów: najlepszy bilans drużyny i najlepsi zawodnicy w trzech kategoriach. */
function kartyLiderow(druzyny, zawodnicy) {
  const lista = document.querySelector('.karty-liderow');
  if (!lista) return;

  const druzyna = druzyny[0]; // druzyny.json jest posortowany od największej liczby zwycięstw
  const strzelec = najlepszy(zawodnicy, 'pkt');
  const zbierajacy = najlepszy(zawodnicy, 'zb');
  const podajacy = najlepszy(zawodnicy, 'as');

  const karty = [
    { etykieta: 'Najlepszy bilans', wartosc: `${druzyna.wygrane}–${druzyna.porazki}`, opis: `${druzyna.miasto} ${druzyna.nazwa}`, cel: '#sezon' },
    { etykieta: 'Punkty na mecz', wartosc: liczba(strzelec.pkt), opis: `${strzelec.imie} ${strzelec.nazwisko} (${strzelec.druzyna})`, cel: '#zawodnicy' },
    { etykieta: 'Zbiórki na mecz*', wartosc: liczba(zbierajacy.zb), opis: `${zbierajacy.imie} ${zbierajacy.nazwisko} (${zbierajacy.druzyna})`, cel: '#zawodnicy' },
    { etykieta: 'Asysty na mecz*', wartosc: liczba(podajacy.as), opis: `${podajacy.imie} ${podajacy.nazwisko} (${podajacy.druzyna})`, cel: '#zawodnicy' },
  ];

  // Każda karta to link do sekcji z wykresem – dzięki temu efekt hover ma sens i działa też z klawiatury
  lista.innerHTML = karty.map((k) => `
    <li>
      <a class="karta" href="${k.cel}">
        <span class="karta-etykieta">${k.etykieta}</span>
        <span class="karta-wartosc">${k.wartosc}</span>
        <span class="karta-opis">${k.opis}</span>
      </a>
    </li>`).join('');
}

/**
 * Ticker: pasek z 20 najlepszymi strzelcami przesuwający się w pętli.
 * Taśma zawiera listę DWA razy; animacja przesuwa ją o połowę szerokości (-50%),
 * więc w chwili „przeskoku” na ekranie jest identyczny obraz – pętla jest płynna, bez szarpnięcia.
 */
function ticker(zawodnicy) {
  const pasek = document.querySelector('.ticker');
  if (!pasek) return;
  const tasma = pasek.querySelector('.ticker-tasma');
  const przycisk = pasek.querySelector('.ticker-pauza');

  const posortowani = [...zawodnicy].sort((a, b) => b.pkt - a.pkt);
  const elementy = posortowani
    .map((z, i) => `<li>${i + 1}. ${z.imie} ${z.nazwisko} <span>${z.druzyna}</span> <strong>${liczba(z.pkt)} pkt</strong></li>`)
    .join('');

  // Druga kopia jest tylko dla oka – czytnik ekranu przeczyta listę raz (aria-hidden)
  tasma.innerHTML = `<ul>${elementy}</ul><ul aria-hidden="true">${elementy}</ul>`;

  // Czas jednego okrążenia zależy od długości taśmy: stała prędkość ok. 50 px/s
  pasek.hidden = false;
  const sekundy = Math.round(tasma.scrollWidth / 2 / 50);
  tasma.style.setProperty('--czas-tickera', `${sekundy}s`);

  // Pauza (WCAG 2.2.2: ruch dłuższy niż 5 s musi dać się zatrzymać)
  przycisk.addEventListener('click', () => {
    const wstrzymany = pasek.classList.toggle('ticker--wstrzymany');
    przycisk.querySelector('.ticker-pauza-tekst').textContent = wstrzymany ? 'Wznów' : 'Wstrzymaj';
    przycisk.querySelector('use').setAttribute('href', `./svg/ikony.svg#ikona-${wstrzymany ? 'play' : 'pauza'}`);
  });
}

Promise.all([wczytaj('druzyny'), wczytaj('zawodnicy')])
  .then(([druzyny, zawodnicy]) => {
    kartyLiderow(druzyny, zawodnicy);
    ticker(zawodnicy);
  })
  .catch((blad) => {
    console.error(blad);
    // Bez danych chowamy zaślepki kart, przypis i pusty ticker – sekcja start pokazuje sam tytuł i opis
    document.querySelectorAll('.karty-liderow, .karty-liderow + .przypis, .ticker').forEach((el) => { el.hidden = true; });
  });

// ======================================================================
// Motyw jasny / ciemny
// Startowy motyw ustawia już skrypt w <head> (bez mignięcia). Tu obsługujemy przełącznik.
// ======================================================================
const html = document.documentElement;
const przelacznikMotywu = document.querySelector('.przelacznik-motywu');
const systemCiemny = matchMedia('(prefers-color-scheme: dark)');

/** Ustawia motyw na stronie i stan przycisku (aria-pressed + ikona: księżyc = włącz ciemny, słońce = włącz jasny). */
function pokazMotyw(motyw) {
  html.dataset.motyw = motyw;
  const ciemny = motyw === 'ciemny';
  przelacznikMotywu.setAttribute('aria-pressed', String(ciemny));
  przelacznikMotywu.querySelector('use').setAttribute('href', `./svg/ikony.svg#ikona-${ciemny ? 'slonce' : 'ksiezyc'}`);
}

/** Zapisany wybór użytkownika albo null (localStorage może być zablokowany – wtedy działamy bez zapamiętywania). */
function zapisanyMotyw() {
  try { return localStorage.getItem('motyw'); } catch { return null; }
}

if (przelacznikMotywu) {
  pokazMotyw(html.dataset.motyw || 'jasny');

  przelacznikMotywu.addEventListener('click', () => {
    const nowy = html.dataset.motyw === 'ciemny' ? 'jasny' : 'ciemny';
    pokazMotyw(nowy);
    try { localStorage.setItem('motyw', nowy); } catch { /* bez zapisu – motyw działa do odświeżenia */ }
  });

  // Użytkownik zmienił motyw systemu (np. automatycznie wieczorem) i nie wybrał ręcznie – idziemy za systemem
  systemCiemny.addEventListener('change', (e) => {
    if (!zapisanyMotyw()) pokazMotyw(e.matches ? 'ciemny' : 'jasny');
  });
}

// ======================================================================
// Przełącznik „Ogranicz animacje”
// Działa razem z ustawieniem systemu (prefers-reduced-motion): mniejRuchu() w config.js sprawdza oba.
// CSS (animacje.css) reaguje na atrybut data-ruch="ograniczony" na <html>.
// ======================================================================
const przelacznikRuchu = document.querySelector('.przelacznik-ruchu');
const systemBezRuchu = matchMedia('(prefers-reduced-motion: reduce)');

/** Stan przycisku: wciśnięty, gdy ruch jest ograniczony (przez nas albo przez system). */
function pokazStanRuchu() {
  const zSystemu = systemBezRuchu.matches;
  const ograniczony = zSystemu || html.dataset.ruch === 'ograniczony';
  przelacznikRuchu.setAttribute('aria-pressed', String(ograniczony));
  // Ustawienia systemu nie nadpisujemy – wtedy przycisk tylko informuje
  przelacznikRuchu.disabled = zSystemu;
  przelacznikRuchu.title = zSystemu ? 'Animacje są ograniczone w ustawieniach systemu' : '';
}

if (przelacznikRuchu) {
  pokazStanRuchu();

  przelacznikRuchu.addEventListener('click', () => {
    const wlacz = html.dataset.ruch !== 'ograniczony';
    if (wlacz) html.dataset.ruch = 'ograniczony';
    else delete html.dataset.ruch;
    try { localStorage.setItem('ruch', wlacz ? 'ograniczony' : 'pelny'); } catch { /* bez zapisu */ }
    pokazStanRuchu();
  });

  // Zmiana ustawienia w systemie w trakcie oglądania strony – przycisk od razu to pokazuje
  systemBezRuchu.addEventListener('change', pokazStanRuchu);
}

// Link do zwiniętego <details> (np. „lista pod galerią” w sekcji „O projekcie”) rozwija go,
// żeby po przewinięciu od razu było widać treść. Chrome robi to sam, Firefox nie.
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  const cel = link && link.hash.length > 1 ? document.getElementById(link.hash.slice(1)) : null;
  if (cel instanceof HTMLDetailsElement) cel.open = true;
});

// ======================================================================
// Wejście sekcji przy przewijaniu
// Sekcja poniżej ekranu startuje lekko przezroczysta i przesunięta w dół (klasa sekcja-wejscie w animacje.css),
// a gdy wjedzie w widok, dostaje klasę widoczna i płynnie wraca na miejsce. Znów IntersectionObserver, bez „scroll”.
// Sekcji widocznych już przy wczytaniu nie ukrywamy – nie ma mignięcia treści, którą ktoś właśnie czyta.
// Przy ograniczonym ruchu nic nie dodajemy: treść jest od razu na miejscu.
// ======================================================================
if (!mniejRuchu()) {
  const obserwatorWejscia = new IntersectionObserver((wpisy) => {
    for (const wpis of wpisy) {
      if (!wpis.isIntersecting) continue;
      wpis.target.classList.add('widoczna');
      obserwatorWejscia.unobserve(wpis.target); // animacja tylko raz – przy powrocie w górę strona nie „miga”
    }
  }, { rootMargin: '0px 0px -10% 0px' }); // sekcja musi wejść na 10% wysokości okna, żeby było widać ruch

  for (const sekcja of document.querySelectorAll('main .sekcja')) {
    if (sekcja.getBoundingClientRect().top < window.innerHeight) continue; // już widać
    sekcja.classList.add('sekcja-wejscie');
    obserwatorWejscia.observe(sekcja);
  }
}
