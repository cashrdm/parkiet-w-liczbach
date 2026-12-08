// W3 – wizualizacja danych (D3.js v7) · odpowiada: Artur
// Wykres 1 „Wyścig sezonu”: liczba zwycięstw drużyn narastająco, mecz po meczu.
// Etap 2: wybór drużyn (szybkie zestawy + lista), zakres dat (dwa suwaki), animowane przejścia osi i linii.
// Wykres 2 „Zawodnicy”: ranking 20 najlepszych strzelców w wybranej statystyce (słupki, .join() z kluczem).
// Dostępność obu wykresów: dymki (mysz i klawiatura), obsługa klawiaturą, tabele z danymi pod wykresami.
// D3 jest wczytane w <head> zwykłym skryptem (js/vendor/d3.v7.min.js), więc jest dostępne jako globalne `d3`.

import { wczytaj, bilanseDruzyn, formatDaty, formatProcent, odmiana } from './dane.js';
import { czasAnimacji } from './config.js';

// Kolory linii: 8 odcieni o kontraście ≥ 4,5:1 z białym tłem (czytelne też jako kolor tekstu etykiet).
// Tyle też drużyn można pokazać naraz – więcej linii byłoby nieczytelne.
const KOLORY = ['#1d4ed8', '#c2410c', '#15803d', '#7e22ce', '#be123c', '#0f766e', '#a16207', '#475569'];
const MAKS_DRUZYN = KOLORY.length;

// Marginesy wewnątrz SVG: miejsce na osie (lewo, dół) i etykiety drużyn (prawo)
const MARGINES = { gora: 12, prawo: 64, dol: 32, lewo: 40 };

// Ile drużyn pokazujemy na starcie (druzyny.json jest posortowany od największej liczby zwycięstw)
const LICZBA_NA_START = 6;
const LICZBA_Z_KONFERENCJI = 5;  // zestawy „Czołówka Wschodu / Zachodu”
const MIN_DNI_ZAKRESU = 7;       // suwaki nie mogą się zbliżyć bardziej niż na tydzień

// ======================================================================
// Wykres 1 – Wyścig sezonu
// ======================================================================
async function wykresSezonu() {
  const sekcja = document.querySelector('#sezon');
  const figura = document.querySelector('#wykres-sezon');
  if (!figura) return;
  const obszar = figura.querySelector('.wykres-obszar');
  const status = sekcja.querySelector('.wykres-status');

  // Trzy pliki naraz: Promise.all czeka, aż wszystkie się wczytają
  const [mecze, druzyny, meta] = await Promise.all([wczytaj('mecze'), wczytaj('druzyny'), wczytaj('meta')]);

  // Bilans narastająco liczymy od razu dla wszystkich 30 drużyn – wybór drużyn tylko je pokazuje/ukrywa
  const bilanse = bilanseDruzyn(mecze, druzyny.map((d) => d.skrot));

  // Wszystkie dni z meczami (posortowane) – po nich „chodzą” suwaki zakresu dat
  const dni = [...new Set(mecze.map((m) => m.data))].sort().map((d) => new Date(d));

  // ---------- Stan wykresu ----------
  const stan = {
    wybrane: [],              // skróty widocznych drużyn, w kolejności dodania
    kolory: new Map(),        // skrót → kolor (kolor zostaje przy drużynie, dopóki jej nie odznaczymy)
    od: 0,                    // indeks pierwszego dnia zakresu w tablicy dni
    do: dni.length - 1,       // indeks ostatniego dnia
  };

  // ---------- Skale ----------
  const x = d3.scaleTime();
  const y = d3.scaleLinear();

  // ---------- Szkielet SVG (tworzony raz) ----------
  const svg = d3.select(obszar).append('svg')
    .attr('role', 'img')
    .attr('aria-labelledby', 'sezon-svg-tytul sezon-svg-opis');
  svg.append('title').attr('id', 'sezon-svg-tytul').text('Wyścig sezonu: zwycięstwa drużyn narastająco');
  const opis = svg.append('desc').attr('id', 'sezon-svg-opis');

  // clipPath: linie rysujemy w całości, ale widać tylko część wewnątrz pola wykresu.
  // Dzięki temu przy zmianie zakresu dat linia ma zawsze tyle samo punktów i D3 może ją płynnie „przesunąć”.
  const przyciecie = svg.append('clipPath').attr('id', 'sezon-przyciecie').append('rect');

  const osX = svg.append('g').attr('class', 'os os-x');
  const osY = svg.append('g').attr('class', 'os os-y');
  const grupaLinii = svg.append('g').attr('class', 'linie').attr('clip-path', 'url(#sezon-przyciecie)');
  const grupaEtykiet = svg.append('g').attr('class', 'etykiety');

  // Kursor (pionowa linia) i przezroczysta nakładka łapiąca ruch myszy nad polem wykresu – na samym wierzchu
  const kursor = svg.append('line').attr('class', 'kursor').attr('visibility', 'hidden');
  const nakladka = svg.append('rect').attr('class', 'nakladka');
  const dymek = figura.querySelector('.wykres-dymek');
  const tabela = sekcja.querySelector('.wykres-tabela table');
  let dzienKursora = null; // indeks dnia pod kursorem (null = kursor schowany)

  let ostatniaSzerokosc = 0;

  /** Liczba zwycięstw drużyny w danym dniu = ostatni punkt z datą ≤ dzień (bisekcja w posortowanej tablicy). */
  const szukajDaty = d3.bisector((p) => p.data).right;
  function wygraneWDniu(skrot, dzien) {
    const punkty = bilanse.get(skrot);
    const i = szukajDaty(punkty, dzien) - 1;
    return i >= 0 ? punkty[i].wygrane : 0;
  }

  // ---------- Rysowanie / aktualizacja ----------
  // Ta sama funkcja rysuje wykres pierwszy raz i aktualizuje go po każdej zmianie (rozmiar, drużyny, daty).
  function rysuj({ animuj = true } = {}) {
    const szer = obszar.clientWidth;
    // Kontener bez szerokości (np. strona w ukrytej karcie albo sekcja jeszcze niewidoczna) – nie rysujemy,
    // bo wymiary wyszłyby ujemne (błąd SVG). ResizeObserver wywoła rysuj() ponownie, gdy szerokość się pojawi.
    if (szer < 200) return;
    const wys = Math.round(Math.min(440, Math.max(300, szer * 0.6)));
    ostatniaSzerokosc = szer;
    const czas = animuj ? czasAnimacji() : 0; // 0 ms przy prefers-reduced-motion
    const [dzienOd, dzienDo] = [dni[stan.od], dni[stan.do]];

    // SVG ma dokładnie szerokość kontenera: 1 jednostka = 1 piksel, więc tekst ma zawsze tę samą wielkość
    svg.attr('viewBox', `0 0 ${szer} ${wys}`).attr('width', szer).attr('height', wys);
    przyciecie
      .attr('x', MARGINES.lewo).attr('y', 0)
      .attr('width', szer - MARGINES.lewo - MARGINES.prawo + 3) // +3: grubość linii na prawej krawędzi
      .attr('height', wys - MARGINES.dol);

    // Skale: oś X = wybrany zakres dat; oś Y = od najmniejszej liczby zwycięstw na początku zakresu
    // do największej na końcu – wykres „przybliża” się do wybranego fragmentu wyścigu.
    const naPoczatku = stan.wybrane.map((s) => wygraneWDniu(s, dzienOd));
    const naKoncu = stan.wybrane.map((s) => wygraneWDniu(s, dzienDo));
    x.domain([dzienOd, dzienDo]).range([MARGINES.lewo, szer - MARGINES.prawo]);
    y.domain(stan.wybrane.length ? [d3.min(naPoczatku), d3.max(naKoncu)] : [0, 10]).nice()
      .range([wys - MARGINES.dol, MARGINES.gora]); // odwrotnie: mniej zwycięstw na dole

    // Osie – przy zmianie zakresu przesuwają się płynnie (transition na grupie osi)
    osX.attr('transform', `translate(0, ${wys - MARGINES.dol})`)
      .transition().duration(czas)
      .call(d3.axisBottom(x)
        .ticks(szer < 500 ? 4 : 7)
        .tickFormat((d) => d.toLocaleDateString('pl-PL', { month: 'short', day: stan.do - stan.od < 60 ? 'numeric' : undefined })));
    osY.attr('transform', `translate(${MARGINES.lewo}, 0)`)
      .transition().duration(czas)
      .call(d3.axisLeft(y)
        .ticks(6)
        .tickSize(-(szer - MARGINES.lewo - MARGINES.prawo))); // ujemna długość kresek = linie siatki

    // Dane do narysowania: jedna seria na wybraną drużynę
    const serie = stan.wybrane.map((skrot) => ({ skrot, punkty: bilanse.get(skrot) }));

    // Generator linii: tablica punktów → atrybut d ścieżki. curveStepAfter = „schodki” (bilans zmienia się skokowo).
    const linia = d3.line()
      .x((p) => x(p.data))
      .y((p) => y(p.wygrane))
      .curve(d3.curveStepAfter);

    // .join() łączy dane z elementami po kluczu (skrót drużyny):
    // enter = nowa drużyna → nowa linia, update = istniejąca → przesuwa się do nowych skal, exit = odznaczona → znika
    grupaLinii.selectAll('path')
      .data(serie, (s) => s.skrot)
      .join(
        (enter) => enter.append('path')
          .attr('stroke', (s) => stan.kolory.get(s.skrot))
          .attr('d', (s) => linia(s.punkty))
          .call(animujRysowanie, czas),
        (update) => update.transition().duration(czas).attr('d', (s) => linia(s.punkty)),
        (exit) => exit.transition().duration(czas).attr('opacity', 0).remove(),
      );

    // Etykiety: skrót i liczba zwycięstw na KOŃCU wybranego zakresu
    const etykiety = stan.wybrane.map((skrot) => {
      const wygrane = wygraneWDniu(skrot, dzienDo);
      return { skrot, wygrane, tekst: `${skrot} ${wygrane}`, x: x(dzienDo) + 6, y: y(wygrane) };
    });
    rozsunEtykiety(etykiety, 14);

    grupaEtykiet.selectAll('text')
      .data(etykiety, (e) => e.skrot)
      .join(
        (enter) => enter.append('text')
          .attr('fill', (e) => stan.kolory.get(e.skrot))
          .attr('x', (e) => e.x)
          .attr('y', (e) => e.y)
          .attr('opacity', 0)
          .text((e) => e.tekst)
          .call((t) => t.transition().delay(czas).duration(czas / 2).attr('opacity', 1)),
        (update) => update
          .text((e) => e.tekst)
          .transition().duration(czas).attr('x', (e) => e.x).attr('y', (e) => e.y),
        (exit) => exit.remove(),
      );

    // Nakładka na całe pole wykresu – tu działa kursor myszy
    nakladka
      .attr('x', MARGINES.lewo).attr('y', MARGINES.gora)
      .attr('width', szer - MARGINES.lewo - MARGINES.prawo)
      .attr('height', wys - MARGINES.gora - MARGINES.dol);
    if (dzienKursora !== null) pokazKursor(dzienKursora); // po zmianie skal kursor zostaje na swoim dniu

    // Opis dla czytników ekranu: w SVG (desc) i w regionie aria-live (ogłaszany po każdej zmianie)
    const zakres = `od ${formatDaty(dzienOd)} do ${formatDaty(dzienDo)}`;
    if (etykiety.length) {
      const lider = etykiety.reduce((a, b) => (a.wygrane >= b.wygrane ? a : b));
      const tekst = `Zwycięstwa narastająco ${zakres}. Drużyny: ${etykiety.map((e) => e.tekst).join(', ')}. Prowadzi ${lider.tekst}.`;
      opis.text(`Wykres liniowy. ${tekst}`);
      status.textContent = tekst;
    } else {
      opis.text('Wykres liniowy bez wybranych drużyn.');
      status.textContent = 'Nie wybrano żadnej drużyny. Zaznacz co najmniej jedną.';
    }

    // Tabela z danymi – te same liczby co na wykresie, czytelne dla czytnika ekranu i łatwe do sprawdzenia
    const wiersze = stan.wybrane
      .map((skrot) => {
        // „Przed zakresem” = stan po ostatnim dniu PRZED wybranym okresem (dla całego sezonu: 0)
        const przed = stan.od > 0 ? wygraneWDniu(skrot, dni[stan.od - 1]) : 0;
        const naKoniec = wygraneWDniu(skrot, dzienDo);
        return [skrot, przed, naKoniec, `+${naKoniec - przed}`];
      })
      .sort((a, b) => b[2] - a[2]);
    wypelnijTabele(tabela, wiersze, `Zwycięstwa narastająco ${zakres}`);
  }

  // ---------- Kursor i dymek ----------
  /** Pokazuje pionową linię i dymek z liczbą zwycięstw wybranych drużyn w danym dniu. */
  function pokazKursor(indeks, { zKlawiatury = false } = {}) {
    if (!stan.wybrane.length) return;
    dzienKursora = Math.max(stan.od, Math.min(stan.do, indeks)); // nie wychodzimy poza wybrany zakres dat
    const dzien = dni[dzienKursora];
    const px = x(dzien);
    kursor.attr('x1', px).attr('x2', px)
      .attr('y1', MARGINES.gora).attr('y2', y.range()[0])
      .attr('visibility', 'visible');

    const wiersze = stan.wybrane
      .map((skrot) => ({ skrot, wygrane: wygraneWDniu(skrot, dzien) }))
      .sort((a, b) => b.wygrane - a.wygrane);

    // Treść dymka budujemy z elementów (textContent), nie z HTML w tekście
    const tytul = document.createElement('strong');
    tytul.textContent = formatDaty(dzien);
    dymek.replaceChildren(tytul, ...wiersze.map((w) => {
      const linia = document.createElement('span');
      linia.className = 'dymek-wiersz';
      linia.style.setProperty('--kolor-druzyny', stan.kolory.get(w.skrot));
      linia.textContent = `${w.skrot}: ${w.wygrane}`;
      return linia;
    }));
    dymek.hidden = false;

    // Dymek po prawej stronie kursora, a w prawej połowie wykresu – po lewej (żeby nie wychodził poza wykres)
    const naLewo = px > obszar.clientWidth / 2;
    dymek.style.left = naLewo ? 'auto' : `${px + 12}px`;
    dymek.style.right = naLewo ? `${obszar.clientWidth - px + 12}px` : 'auto';
    dymek.style.top = `${MARGINES.gora}px`;

    // Z klawiatury nie ma „patrzenia” – dzień i wyniki ogłaszamy w regionie aria-live
    if (zKlawiatury) status.textContent = `${formatDaty(dzien)}: ${wiersze.map((w) => `${w.skrot} ${w.wygrane}`).join(', ')}.`;
  }

  function ukryjKursor() {
    dzienKursora = null;
    kursor.attr('visibility', 'hidden');
    dymek.hidden = true;
  }

  // Mysz / palec: najbliższy dzień meczowy pod kursorem (x.invert zamienia piksele z powrotem na datę)
  const najblizszyDzien = d3.bisector((d) => d).center;
  nakladka
    .on('pointermove', (e) => pokazKursor(najblizszyDzien(dni, x.invert(d3.pointer(e)[0]))))
    .on('pointerleave', ukryjKursor);

  // Klawiatura: wykres dostaje fokus (Tab), strzałki przesuwają kursor o dzień, Home/End – początek/koniec zakresu
  svg.attr('tabindex', 0)
    .attr('aria-describedby', 'sezon-klawisze')
    .on('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // skróty przeglądarki (np. Alt+← = wstecz) zostawiamy jej
      const krok = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (krok) pokazKursor((dzienKursora ?? stan.do + (krok > 0 ? -1 : 1)) + krok, { zKlawiatury: true });
      else if (e.key === 'Home') pokazKursor(stan.od, { zKlawiatury: true });
      else if (e.key === 'End') pokazKursor(stan.do, { zKlawiatury: true });
      else if (e.key === 'Escape') ukryjKursor();
      else return;
      e.preventDefault(); // strzałki nie przewijają strony
    })
    .on('blur', ukryjKursor);

  // ======================================================================
  // Sterowanie: wybór drużyn
  // ======================================================================
  const pola = new Map(); // skrót → <input type="checkbox">
  const licznik = sekcja.querySelector('.wykres-licznik');

  // Lista wszystkich drużyn w dwóch grupach (konferencje) – checkboxy generujemy z danych
  const kontenerListy = sekcja.querySelector('.wykres-konferencje');
  for (const konferencja of ['Wschód', 'Zachód']) {
    const grupa = document.createElement('fieldset');
    grupa.innerHTML = `<legend>${konferencja}</legend>`;
    for (const d of druzyny.filter((t) => t.konferencja === konferencja)) {
      const etykieta = document.createElement('label');
      etykieta.innerHTML = `<input type="checkbox" value="${d.skrot}"> <span class="probka" aria-hidden="true"></span>
        ${d.skrot} <span class="wykres-bilans">${d.wygrane}–${d.porazki}</span>`;
      const pole = etykieta.querySelector('input');
      pole.addEventListener('change', () => przelaczDruzyne(d.skrot, pole.checked));
      pola.set(d.skrot, pole);
      grupa.append(etykieta);
    }
    kontenerListy.append(grupa);
  }

  /** Dodaje lub usuwa drużynę z wykresu. Kolor bierzemy z pierwszego wolnego miejsca palety. */
  function przelaczDruzyne(skrot, zaznaczona, { odswiez = true } = {}) {
    if (zaznaczona && !stan.wybrane.includes(skrot) && stan.wybrane.length < MAKS_DRUZYN) {
      const zajete = new Set(stan.kolory.values());
      stan.kolory.set(skrot, KOLORY.find((k) => !zajete.has(k)));
      stan.wybrane.push(skrot);
    } else if (!zaznaczona) {
      stan.wybrane = stan.wybrane.filter((s) => s !== skrot);
      stan.kolory.delete(skrot);
    }
    if (odswiez) {
      odswiezPola();
      rysuj();
    }
  }

  /** Ustawia cały zestaw drużyn naraz (szybkie przyciski). */
  function ustawZestaw(skroty) {
    for (const s of [...stan.wybrane]) przelaczDruzyne(s, false, { odswiez: false });
    for (const s of skroty) przelaczDruzyne(s, true, { odswiez: false });
    odswiezPola();
    rysuj();
  }

  /** Checkboxy pokazują stan: zaznaczenie, kolor próbki; po wybraniu 8 drużyn pozostałe są zablokowane. */
  function odswiezPola() {
    const pelno = stan.wybrane.length >= MAKS_DRUZYN;
    for (const [skrot, pole] of pola) {
      pole.checked = stan.wybrane.includes(skrot);
      pole.disabled = pelno && !pole.checked;
      pole.parentElement.style.setProperty('--kolor-druzyny', stan.kolory.get(skrot) || 'transparent');
    }
    licznik.textContent = `(${stan.wybrane.length} z maks. ${MAKS_DRUZYN})`;
  }

  // Szybkie zestawy
  const czolowka = (konf) => druzyny.filter((d) => d.konferencja === konf).slice(0, LICZBA_Z_KONFERENCJI).map((d) => d.skrot);
  const ZESTAWY = {
    najlepsze: () => druzyny.slice(0, LICZBA_NA_START).map((d) => d.skrot),
    wschod: () => czolowka('Wschód'),
    zachod: () => czolowka('Zachód'),
    brak: () => [],
  };
  sekcja.querySelectorAll('[data-zestaw]').forEach((przycisk) => {
    przycisk.addEventListener('click', () => ustawZestaw(ZESTAWY[przycisk.dataset.zestaw]()));
  });

  // ======================================================================
  // Sterowanie: zakres dat (dwa suwaki <input type="range"> po indeksach dni)
  // ======================================================================
  const suwakOd = sekcja.querySelector('#sezon-od');
  const suwakDo = sekcja.querySelector('#sezon-do');
  for (const suwak of [suwakOd, suwakDo]) {
    suwak.min = 0;
    suwak.max = dni.length - 1;
    suwak.step = 1;
  }
  suwakOd.value = stan.od;
  suwakDo.value = stan.do;

  /** Pilnuje, żeby „od” było przed „do” (min. tydzień) i pokazuje daty obok suwaków. */
  function czytajSuwaki(ktory) {
    let od = Number(suwakOd.value);
    let doIdx = Number(suwakDo.value);
    if (doIdx - od < MIN_DNI_ZAKRESU) {
      if (ktory === suwakOd) od = Math.max(0, doIdx - MIN_DNI_ZAKRESU);
      else doIdx = Math.min(dni.length - 1, od + MIN_DNI_ZAKRESU);
    }
    suwakOd.value = od;
    suwakDo.value = doIdx;
    stan.od = od;
    stan.do = doIdx;
    // aria-valuetext: czytnik ekranu przeczyta datę zamiast numeru pozycji suwaka
    for (const [suwak, idx] of [[suwakOd, od], [suwakDo, doIdx]]) {
      const tekst = formatDaty(dni[idx]);
      suwak.setAttribute('aria-valuetext', tekst);
      sekcja.querySelector(`output[for="${suwak.id}"]`).textContent = tekst;
    }
  }

  // 'input' – w trakcie przesuwania tylko podpis daty (szybko); 'change' – po puszczeniu: animowany wykres
  for (const suwak of [suwakOd, suwakDo]) {
    suwak.addEventListener('input', () => czytajSuwaki(suwak));
    suwak.addEventListener('change', () => {
      czytajSuwaki(suwak);
      rysuj();
    });
  }

  // ---------- Start ----------
  czytajSuwaki();
  ustawZestaw(ZESTAWY.najlepsze());

  // Podpis ze źródłem danych – z meta.json, żeby data pobrania zawsze się zgadzała
  figura.querySelector('.wykres-zrodlo').textContent =
    `Liczba zwycięstw narastająco w wybranym okresie. `
    + `Źródło: ${meta.zrodlo}, ${meta.rodzaj} ${meta.sezon}, pobrano ${new Date(meta.pobrano).toLocaleDateString('pl-PL')}.`;

  // Zmiana szerokości okna / obrót telefonu → przerysowanie bez animacji
  new ResizeObserver(() => {
    if (obszar.clientWidth !== ostatniaSzerokosc) rysuj({ animuj: false });
  }).observe(obszar);
}

// ======================================================================
// Wykres 2 – Zawodnicy: ranking 20 najlepszych strzelców (słupki poziome)
// ======================================================================

// Statystyki do wyboru: klucz w zawodnicy.json → podpis i sposób wyświetlania wartości
const METRYKI = {
  pkt: { nazwa: 'punkty na mecz', format: (v) => liczbaPL(v) },
  zb: { nazwa: 'zbiórki na mecz', format: (v) => liczbaPL(v) },
  as: { nazwa: 'asysty na mecz', format: (v) => liczbaPL(v) },
  prz: { nazwa: 'przechwyty na mecz', format: (v) => liczbaPL(v) },
  blk: { nazwa: 'bloki na mecz', format: (v) => liczbaPL(v) },
  fg: { nazwa: 'skuteczność z gry', format: (v) => formatProcent(v) },
  tp: { nazwa: 'skuteczność za 3 pkt', format: (v) => formatProcent(v) },
};
const NAZWY_POZYCJI = { wszystkie: 'wszystkie pozycje', G: 'obrońcy', F: 'skrzydłowi', C: 'środkowi' };
const POZYCJA_ZAWODNIKA = { G: 'obrońca', F: 'skrzydłowy', C: 'środkowy' };

const WYSOKOSC_SLUPKA = 26;  // px na jednego zawodnika (słupek + odstęp)
const KOLOR_SLUPKA = '#c2410c';
const KOLOR_WYBRANEGO = '#1d4ed8';

/** Liczba po polsku z jednym miejscem po przecinku, np. 33.5 → „33,5”. */
const liczbaPL = (v) => v.toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Wspólne zdarzenie „wybrano zawodnika”. Wysyła je wykres po kliknięciu słupka; nasłuchuje mapa rzutów (Czarek).
 * Mapa i karty 3D wysyłają to samo zdarzenie, gdy zawodnika wybrano u nich – wtedy wykres tylko podświetla słupek.
 * detail: { id: identyfikator zawodnika, zrodlo: 'wykres' | 'scena' | 'karta' }
 */
const ZDARZENIE_ZAWODNIK = 'zawodnik:wybrany';

async function wykresZawodnikow() {
  const sekcja = document.querySelector('#zawodnicy');
  const figura = document.querySelector('#wykres-zawodnicy');
  if (!figura) return;
  const obszar = figura.querySelector('.wykres-obszar');
  const status = sekcja.querySelector('.wykres-status');
  const wyborMetryki = sekcja.querySelector('#zawodnicy-metryka');

  const [zawodnicy, meta] = await Promise.all([wczytaj('zawodnicy'), wczytaj('meta')]);

  const stan = { metryka: 'pkt', pozycja: 'wszystkie', wybrany: null };

  // role="group", a nie "img": w środku są klikalne słupki, a elementy wewnątrz "img" byłyby dla czytnika niewidoczne
  const svg = d3.select(obszar).append('svg')
    .attr('role', 'group')
    .attr('aria-labelledby', 'zawodnicy-svg-tytul zawodnicy-svg-opis');
  svg.append('title').attr('id', 'zawodnicy-svg-tytul').text('Ranking zawodników');
  const opis = svg.append('desc').attr('id', 'zawodnicy-svg-opis');
  const osX = svg.append('g').attr('class', 'os os-x');
  const grupaSlupkow = svg.append('g').attr('class', 'slupki');

  const x = d3.scaleLinear();
  const y = d3.scaleBand().padding(0.2); // scaleBand: każdy zawodnik dostaje „pasek” równej wysokości
  const dymek = figura.querySelector('.wykres-dymek');
  const tabela = sekcja.querySelector('.wykres-tabela table');
  let kolejnosc = []; // id zawodników w kolejności rankingu – do poruszania się strzałkami

  let ostatniaSzerokosc = 0;

  function rysuj({ animuj = true } = {}) {
    const szer = obszar.clientWidth;
    if (szer < 200) return; // kontener bez szerokości – poczekaj na ResizeObserver (jak w wykresie 1)
    ostatniaSzerokosc = szer;
    const czas = animuj ? czasAnimacji() : 0;
    const metryka = METRYKI[stan.metryka];

    // Dane: filtr pozycji, potem sortowanie malejąco po wybranej statystyce
    const dane = zawodnicy
      .filter((z) => stan.pozycja === 'wszystkie' || z.pozycja === stan.pozycja)
      .sort((a, b) => b[stan.metryka] - a[stan.metryka]);

    // Margines na nazwiska po lewej: węższy na telefonie
    const M = { gora: 8, prawo: 56, dol: 28, lewo: szer < 500 ? 124 : 176 };
    const wys = M.gora + M.dol + dane.length * WYSOKOSC_SLUPKA;
    svg.attr('viewBox', `0 0 ${szer} ${wys}`).attr('width', szer).attr('height', wys);

    x.domain([0, d3.max(dane, (z) => z[stan.metryka]) || 1]).nice().range([M.lewo, szer - M.prawo]);
    y.domain(dane.map((z) => z.id)).range([M.gora, M.gora + dane.length * WYSOKOSC_SLUPKA]);

    osX.attr('transform', `translate(0, ${wys - M.dol})`)
      .transition().duration(czas)
      .call(d3.axisBottom(x).ticks(szer < 500 ? 4 : 6)
        .tickFormat((v) => (stan.metryka === 'fg' || stan.metryka === 'tp' ? `${Math.round(v * 100)}%` : v)));

    // .join() z kluczem id: przy zmianie statystyki ten sam zawodnik to ten sam słupek –
    // słupki zmieniają długość i PRZESUWAJĄ się na nowe miejsce w rankingu, zamiast rysować się od nowa
    grupaSlupkow.selectAll('g.slupek')
      .data(dane, (z) => z.id)
      .join(
        (enter) => {
          const g = enter.append('g')
            .attr('class', 'slupek')
            .attr('transform', (z) => `translate(0, ${y(z.id)})`)
            .attr('opacity', 0);
          g.append('rect').attr('x', M.lewo).attr('height', y.bandwidth()).attr('width', 0);
          g.append('text').attr('class', 'slupek-nazwa').attr('dy', '0.35em');
          g.append('text').attr('class', 'slupek-wartosc').attr('dy', '0.35em');
          // Słupek działa jak przycisk: klik, Enter/Spacja; strzałki ↑ ↓ przechodzą do sąsiedniego zawodnika
          g.attr('role', 'button')
            .on('click', (_, z) => wybierz(z.id, 'wykres'))
            .on('keydown', obsluzKlawisz)
            .on('pointerenter focus', (e, z) => pokazDymek(z))
            .on('pointerleave blur', () => { dymek.hidden = true; });
          return g;
        },
        (update) => update,
        (exit) => exit.transition().duration(czas).attr('opacity', 0).remove(),
      )
      // wspólna część dla nowych i istniejących słupków
      .call((g) => g.transition().duration(czas)
        .attr('opacity', 1)
        .attr('transform', (z) => `translate(0, ${y(z.id)})`))
      .call((g) => g.select('rect')
        .attr('fill', (z) => (z.id === stan.wybrany ? KOLOR_WYBRANEGO : KOLOR_SLUPKA))
        .transition().duration(czas)
        .attr('x', M.lewo)
        .attr('height', y.bandwidth())
        .attr('width', (z) => x(z[stan.metryka]) - M.lewo))
      .call((g) => g.select('.slupek-nazwa')
        .attr('x', M.lewo - 6)
        .attr('y', y.bandwidth() / 2)
        .text((z) => (szer < 500 ? z.nazwisko : `${z.imie[0]}. ${z.nazwisko} (${z.druzyna})`)))
      .call((g) => g.select('.slupek-wartosc')
        .attr('y', y.bandwidth() / 2)
        .text((z) => metryka.format(z[stan.metryka]))
        .transition().duration(czas)
        .attr('x', (z) => x(z[stan.metryka]) + 4));

    // Każdy słupek ma nazwę dla czytnika ekranu i stan „wciśnięty” (wybrany zawodnik)
    grupaSlupkow.selectAll('g.slupek')
      .attr('aria-label', (z) => `${z.imie} ${z.nazwisko}, ${z.druzyna}: ${metryka.format(z[stan.metryka])}`)
      .attr('aria-pressed', (z) => String(z.id === stan.wybrany));
    kolejnosc = dane.map((z) => z.id);
    ustawTabindex();

    // Tabela z danymi rankingu
    wypelnijTabele(tabela, dane.map((z, i) => [`${i + 1}.`, `${z.imie} ${z.nazwisko}`, z.druzyna, metryka.format(z[stan.metryka])]),
      `Ranking: ${metryka.nazwa}, ${NAZWY_POZYCJI[stan.pozycja]}`);
    tabela.querySelector('thead th:last-child').textContent = metryka.nazwa[0].toUpperCase() + metryka.nazwa.slice(1);

    // Opis dla czytnika ekranu + komunikat aria-live po zmianie
    const lider = dane[0];
    const tekst = `Ranking: ${metryka.nazwa}, ${NAZWY_POZYCJI[stan.pozycja]} (${dane.length}). `
      + `Prowadzi ${lider.imie} ${lider.nazwisko}: ${metryka.format(lider[stan.metryka])}.`;
    opis.text(`Wykres słupkowy. ${tekst}`);
    status.textContent = tekst;
  }

  /**
   * „Roving tabindex”: tylko jeden słupek jest w kolejności klawisza Tab (wybrany albo pierwszy),
   * po pozostałych chodzi się strzałkami. 20 osobnych przystanków Tab byłoby męczące.
   */
  function ustawTabindex() {
    const aktywny = kolejnosc.includes(stan.wybrany) ? stan.wybrany : kolejnosc[0];
    grupaSlupkow.selectAll('g.slupek').attr('tabindex', (z) => (z.id === aktywny ? 0 : -1));
  }

  function obsluzKlawisz(e, z) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // skróty przeglądarki (np. Ctrl+Home = góra strony) zostawiamy jej
    const i = kolejnosc.indexOf(z.id);
    const cel = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: kolejnosc.length - 1 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      wybierz(z.id, 'wykres');
    } else if (cel !== undefined) {
      const id = kolejnosc[Math.max(0, Math.min(cel, kolejnosc.length - 1))];
      grupaSlupkow.selectAll('g.slupek').attr('tabindex', (d) => (d.id === id ? 0 : -1))
        .filter((d) => d.id === id).node().focus();
    } else {
      return;
    }
    e.preventDefault();
  }

  /** Dymek ze szczegółami zawodnika – przy najechaniu myszą i przy fokusie z klawiatury. */
  function pokazDymek(z) {
    const naglowek = document.createElement('strong');
    naglowek.textContent = `${z.imie} ${z.nazwisko}`;
    const linie = [
      `${z.druzyna} · ${POZYCJA_ZAWODNIKA[z.pozycja] ?? z.pozycja} · ${z.mecze} ${odmiana(z.mecze, 'mecz', 'mecze', 'meczów')}`,
      `${liczbaPL(z.pkt)} pkt · ${liczbaPL(z.zb)} zb · ${liczbaPL(z.as)} as`,
      `z gry ${formatProcent(z.fg)} · za 3 ${formatProcent(z.tp)}`,
    ].map((t) => Object.assign(document.createElement('span'), { className: 'dymek-wiersz', textContent: t }));
    dymek.replaceChildren(naglowek, ...linie);
    dymek.hidden = false;
    dymek.style.left = 'auto';
    dymek.style.right = '0.5rem';
    dymek.style.top = `${y(z.id) + y.bandwidth() + 4}px`;
  }

  /** Zaznacza zawodnika (kolor słupka) i – jeśli kliknięto na wykresie – powiadamia resztę strony. */
  function wybierz(id, zrodlo) {
    stan.wybrany = id;
    grupaSlupkow.selectAll('g.slupek')
      .attr('aria-pressed', (z) => String(z.id === id))
      .select('rect')
      .attr('fill', (z) => (z.id === id ? KOLOR_WYBRANEGO : KOLOR_SLUPKA));
    ustawTabindex();
    if (zrodlo === 'wykres') {
      document.dispatchEvent(new CustomEvent(ZDARZENIE_ZAWODNIK, { detail: { id, zrodlo } }));
    }
  }

  // Inny moduł (mapa rzutów, karta 3D) wybrał zawodnika – tylko podświetlamy, bez ponownego wysyłania zdarzenia
  document.addEventListener(ZDARZENIE_ZAWODNIK, (e) => {
    if (e.detail.zrodlo !== 'wykres') wybierz(e.detail.id, e.detail.zrodlo);
  });

  // Sterowanie
  wyborMetryki.addEventListener('change', () => {
    stan.metryka = wyborMetryki.value;
    rysuj();
  });
  sekcja.querySelectorAll('input[name="zawodnicy-pozycja"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      stan.pozycja = radio.value;
      rysuj();
    });
  });

  rysuj();

  figura.querySelector('.wykres-zrodlo').textContent =
    `20 najlepszych strzelców sezonu (średnie na mecz). `
    + `Źródło: ${meta.zrodlo}, ${meta.rodzaj} ${meta.sezon}, pobrano ${new Date(meta.pobrano).toLocaleDateString('pl-PL')}.`;

  new ResizeObserver(() => {
    if (obszar.clientWidth !== ostatniaSzerokosc) rysuj({ animuj: false });
  }).observe(obszar);
}

// ======================================================================
// Funkcje pomocnicze
// ======================================================================

/**
 * Animacja „rysowania” linii: kreska o długości całej ścieżki przesunięta o tę długość jest niewidoczna,
 * a przejście przesunięcia do 0 odsłania ją od początku do końca. (Ten sam trik co w logo SVG.)
 */
function animujRysowanie(sciezki, czas) {
  if (!czas) return;
  sciezki.each(function rysujJedna() {
    const dlugosc = this.getTotalLength();
    d3.select(this)
      .attr('stroke-dasharray', `${dlugosc} ${dlugosc}`)
      .attr('stroke-dashoffset', dlugosc)
      .transition().duration(czas * 2).ease(d3.easeCubicOut)
      .attr('stroke-dashoffset', 0)
      .on('end', function poKoncu() { d3.select(this).attr('stroke-dasharray', null); });
  });
}

/**
 * Wypełnia tabelę danymi: pierwsza kolumna to nagłówek wiersza (th scope="row"), reszta to zwykłe komórki.
 * Tabela jest alternatywą dla wykresu: czytnik ekranu czyta ją wiersz po wierszu, a każdy może sprawdzić liczby.
 */
function wypelnijTabele(tabela, wiersze, podpis) {
  tabela.querySelector('caption').textContent = podpis;
  tabela.querySelector('tbody').replaceChildren(...wiersze.map((komorki) => {
    const tr = document.createElement('tr');
    komorki.forEach((tekst, i) => {
      const komorka = document.createElement(i === 0 ? 'th' : 'td');
      if (i === 0) komorka.scope = 'row';
      if (/^[+-]?\d/.test(tekst)) komorka.className = 'liczba'; // liczby wyrównujemy do prawej
      komorka.textContent = tekst;
      tr.append(komorka);
    });
    return tr;
  }));
}

/**
 * Rozsuwa etykiety w pionie, żeby się nie nakładały (drużyny z podobnym bilansem kończą blisko siebie).
 * Sortujemy od góry i każdą kolejną przesuwamy w dół, jeśli jest bliżej niż `odstep` pikseli od poprzedniej.
 */
function rozsunEtykiety(etykiety, odstep) {
  const posortowane = [...etykiety].sort((a, b) => a.y - b.y);
  for (let i = 1; i < posortowane.length; i += 1) {
    const minY = posortowane[i - 1].y + odstep;
    if (posortowane[i].y < minY) posortowane[i].y = minY;
  }
}

// Start. Błąd jednego wykresu nie może zatrzymać reszty strony – łapiemy go i pokazujemy komunikat.
for (const [rysujWykres, selektor] of [[wykresSezonu, '#wykres-sezon'], [wykresZawodnikow, '#wykres-zawodnicy']]) {
  rysujWykres().catch((blad) => {
    console.error(blad);
    const obszar = document.querySelector(`${selektor} .wykres-obszar`);
    if (obszar) obszar.textContent = 'Nie udało się wczytać danych wykresu.';
  });
}
