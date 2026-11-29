// W1 – karty zawodników z obrotem 3D · odpowiada: Łukasz
// Sześć kart najlepszych strzelców. Przód: numer, nazwisko, punkty. Tył: pełne statystyki i przycisk do mapy rzutów.
// Sam obrót robi CSS (css/karty.css: perspective, rotateY, backface-visibility), a JS tylko przełącza klasę.
// Dodatkowo karta lekko „nachyla się” za kursorem myszy – też transform 3D, liczony z pozycji wskaźnika.

import { wczytaj } from './dane.js';
import { mniejRuchu } from './config.js';

const ILE_KART = 6;
const MAKS_NACHYLENIE = 8; // stopnie – większe nachylenie utrudnia czytanie tekstu

// To samo zdarzenie, którym wykres 2 (Artur) i mapa rzutów (Czarek) informują się o wyborze zawodnika
const ZDARZENIE_ZAWODNIK = 'zawodnik:wybrany';

const POZYCJE = { G: 'obrońca', F: 'skrzydłowy', C: 'środkowy' };

/** Liczba po polsku, np. 33.5 → „33,5”. */
const liczba = (x) => x.toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Skuteczność, np. 0.476 → „47,6%”. */
const procent = (x) => `${liczba(x * 100)}%`;

/** HTML jednej karty. Tekst pochodzi z naszego pliku zawodnicy.json, więc wstawienie przez innerHTML jest bezpieczne. */
function htmlKarty(z, miejsce) {
  const nazwa = `${z.imie} ${z.nazwisko}`;
  const staty = [
    ['Mecze', z.mecze],
    ['Minuty', liczba(z.minuty)],
    ['Zbiórki', liczba(z.zb)],
    ['Asysty', liczba(z.as)],
    ['Przechwyty', liczba(z.prz)],
    ['Bloki', liczba(z.blk)],
    ['Z gry', procent(z.fg)],
    ['Za 3 pkt', procent(z.tp)],
    ['Wolne', procent(z.ft)],
  ];
  return `
    <li class="karta-3d" data-id="${z.id}">
      <div class="karta-3d-nachylenie">
        <div class="karta-3d-obrot">
          <div class="karta-3d-strona karta-3d-przod">
            <span class="karta-3d-miejsce">${miejsce}.</span>
            <span class="karta-3d-numer" aria-hidden="true">${z.numer}</span>
            <h4 class="karta-3d-nazwa">${nazwa}</h4>
            <p class="karta-3d-druzyna">${z.druzyna} · ${POZYCJE[z.pozycja] ?? z.pozycja} · nr ${z.numer}</p>
            <p class="karta-3d-punkty"><strong>${liczba(z.pkt)}</strong> pkt na mecz</p>
          </div>
          <div class="karta-3d-strona karta-3d-tyl" inert>
            <p class="karta-3d-naglowek-tylu">${nazwa}</p>
            <dl class="karta-3d-staty">
              ${staty.map(([nazwaPola, wartosc]) => `<div><dt>${nazwaPola}</dt><dd>${wartosc}</dd></div>`).join('')}
            </dl>
            <button type="button" class="karta-3d-mapa">Mapa rzutów<span class="tylko-czytnik">: ${nazwa}</span></button>
          </div>
        </div>
      </div>
      <button type="button" class="karta-3d-odwroc" aria-pressed="false">
        Odwróć kartę<span class="tylko-czytnik">: ${nazwa}</span>
      </button>
    </li>`;
}

/**
 * Odwraca kartę. Strona, której nie widać, dostaje atrybut inert:
 * przeglądarka nie daje na nią fokusu (Tab) i czytnik ekranu jej nie czyta – tak jak oko jej nie widzi.
 */
function odwroc(karta) {
  const odwrocona = karta.classList.toggle('karta-3d--odwrocona');
  karta.querySelector('.karta-3d-odwroc').setAttribute('aria-pressed', String(odwrocona));
  karta.querySelector('.karta-3d-przod').inert = odwrocona;
  karta.querySelector('.karta-3d-tyl').inert = !odwrocona;
}

/**
 * Nachylenie za kursorem: pozycja wskaźnika w karcie (0…1) → kąt od -MAKS do +MAKS.
 * Wartości trafiają do zmiennych CSS, a transform liczy już CSS. Tylko mysz/rysik (na dotyku nie ma „najechania”).
 */
function nachyl(karta, e) {
  if (e.pointerType === 'touch' || mniejRuchu()) return;
  const r = karta.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;  // -0,5 (lewa krawędź) … 0,5 (prawa)
  const y = (e.clientY - r.top) / r.height - 0.5;
  karta.style.setProperty('--nachyl-y', `${(x * 2 * MAKS_NACHYLENIE).toFixed(1)}deg`);
  karta.style.setProperty('--nachyl-x', `${(-y * 2 * MAKS_NACHYLENIE).toFixed(1)}deg`); // kursor u góry → górna krawędź odchyla się do tyłu
}

function wyprostuj(karta) {
  karta.style.removeProperty('--nachyl-x');
  karta.style.removeProperty('--nachyl-y');
}

async function kartyZawodnikow() {
  const lista = document.querySelector('.karty-3d');
  if (!lista) return;

  const zawodnicy = await wczytaj('zawodnicy');
  const najlepsi = [...zawodnicy].sort((a, b) => b.pkt - a.pkt).slice(0, ILE_KART);
  lista.innerHTML = najlepsi.map((z, i) => htmlKarty(z, i + 1)).join('');

  // Jeden nasłuch na całą listę (delegacja zdarzeń) zamiast osobnego na każdej karcie
  lista.addEventListener('click', (e) => {
    const karta = e.target.closest('.karta-3d');
    if (!karta) return;

    if (e.target.closest('.karta-3d-mapa')) {
      // zrodlo 'karta': mapa rzutów pokaże zawodnika, a wykres 2 podświetli jego słupek
      document.dispatchEvent(new CustomEvent(ZDARZENIE_ZAWODNIK, { detail: { id: Number(karta.dataset.id), zrodlo: 'karta' } }));
      return;
    }
    // Przycisk „Odwróć kartę” albo kliknięcie w samą kartę myszą
    if (e.target.closest('.karta-3d-odwroc, .karta-3d-nachylenie')) odwroc(karta);
  });

  lista.addEventListener('pointermove', (e) => {
    const karta = e.target.closest('.karta-3d');
    if (karta) nachyl(karta, e);
  });
  // pointerout „bąbelkuje” (pointerleave nie), więc działa z delegacją; relatedTarget = gdzie przeszedł kursor
  lista.addEventListener('pointerout', (e) => {
    const karta = e.target.closest('.karta-3d');
    if (karta && !karta.contains(e.relatedTarget)) wyprostuj(karta);
  });
}

kartyZawodnikow().catch((blad) => console.error(blad)); // bez danych lista zostaje pusta, reszta strony działa
