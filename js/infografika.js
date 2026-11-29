// W2 – infografika SVG · odpowiada: Artur
// Pierścienie bilansu drużyny: cały sezon, mecze u siebie, mecze na wyjeździe.
// Łuki liczymy z data/mecze.json i rysujemy zwykłym SVG (bez D3): długość łuku = procent zwycięstw.

import { wczytaj, formatProcent } from './dane.js';

const figura = document.querySelector('.infografika');

/** Zwycięstwa i porażki z listy meczów. */
function bilans(mecze) {
  const wygrane = mecze.filter((m) => m.wygrana).length;
  return { wygrane, porazki: mecze.length - wygrane, procent: mecze.length ? wygrane / mecze.length : 0 };
}

/**
 * Ustawia długość łuku. Okrąg ma pathLength="100", więc jego obwód traktujemy jak 100 jednostek:
 * stroke-dasharray="78 100" = kreska długości 78 (łuk 78%), potem przerwa do końca okręgu.
 * Zmiana dasharray jest animowana przejściem CSS (transition w grafika.css).
 */
function ustawLuk(luk, procent) {
  luk.setAttribute('stroke-dasharray', `${(procent * 100).toFixed(1)} 100`);
}

async function infografika() {
  const [druzyny, mecze] = await Promise.all([wczytaj('druzyny'), wczytaj('mecze')]);

  const wybor = figura.querySelector('#infografika-druzyna');
  const luki = {
    sezon: figura.querySelector('.luk-sezon'),
    dom: figura.querySelector('.luk-dom'),
    wyjazd: figura.querySelector('.luk-wyjazd'),
  };
  const tekstBilans = figura.querySelector('.pierscien-bilans');
  const tekstProcent = figura.querySelector('.pierscien-procent');
  const opis = figura.querySelector('#pierscien-opis');
  const legenda = {
    sezon: figura.querySelector('.legenda-sezon'),
    dom: figura.querySelector('.legenda-dom'),
    wyjazd: figura.querySelector('.legenda-wyjazd'),
  };

  // Lista drużyn – w kolejności z druzyny.json (od najlepszego bilansu)
  for (const d of druzyny) {
    wybor.append(new Option(`${d.miasto} ${d.nazwa} (${d.wygrane}–${d.porazki})`, d.skrot));
  }

  function pokaz(skrot) {
    const druzyna = druzyny.find((d) => d.skrot === skrot);
    const jej = mecze.filter((m) => m.druzyna === skrot);
    const wyniki = {
      sezon: bilans(jej),
      dom: bilans(jej.filter((m) => m.dom)),
      wyjazd: bilans(jej.filter((m) => !m.dom)),
    };

    for (const [klucz, w] of Object.entries(wyniki)) {
      ustawLuk(luki[klucz], w.procent);
      legenda[klucz].textContent = `${w.wygrane}–${w.porazki} (${formatProcent(w.procent)})`;
    }
    tekstBilans.textContent = `${wyniki.sezon.wygrane}–${wyniki.sezon.porazki}`;
    tekstProcent.textContent = `${formatProcent(wyniki.sezon.procent)} zwycięstw`;

    // Opis dla czytnika ekranu (SVG ma role="img", więc czytnik czyta tytuł i ten opis)
    opis.textContent = `${druzyna.miasto} ${druzyna.nazwa}: bilans ${wyniki.sezon.wygrane}–${wyniki.sezon.porazki} `
      + `(${formatProcent(wyniki.sezon.procent)}), u siebie ${wyniki.dom.wygrane}–${wyniki.dom.porazki}, `
      + `na wyjeździe ${wyniki.wyjazd.wygrane}–${wyniki.wyjazd.porazki}.`;
  }

  wybor.addEventListener('change', () => pokaz(wybor.value));

  // Pierwsze rysowanie w kolejnej klatce: łuki startują od 0 (z HTML), więc przejście CSS „rozwija” je przy wczytaniu
  requestAnimationFrame(() => requestAnimationFrame(() => pokaz(druzyny[0].skrot)));
}

if (figura) {
  infografika().catch((blad) => {
    console.error(blad);
    figura.querySelector('#pierscien-opis').textContent = 'Nie udało się wczytać danych.';
  });
}
