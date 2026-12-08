// W5 – multimedia: własny odtwarzacz wideo · odpowiada: Czarek
// Etap 1: sterowanie – odtwórz/wstrzymaj, pasek postępu, czas, głośność, wyciszenie, prędkość, pełny ekran, skróty klawiszowe.
// Etap 2: napisy i rozdziały z plików WebVTT (TextTrack API).
// Etap 3: tablica akcji zsynchronizowana z czasem filmu (ścieżka metadanych + zdarzenie cuechange).
// Używamy wyłącznie API elementu <video> (HTMLMediaElement) – bez bibliotek.

const odtwarzacz = document.querySelector('.odtwarzacz');

if (odtwarzacz) {
  const wideo = odtwarzacz.querySelector('.odtwarzacz-wideo');
  const pasek = odtwarzacz.querySelector('.odtwarzacz-pasek');
  const przyciskPlay = odtwarzacz.querySelector('.odtwarzacz-play');
  const postep = odtwarzacz.querySelector('.odtwarzacz-postep');
  const biezacy = odtwarzacz.querySelector('.odtwarzacz-biezacy');
  const calosc = odtwarzacz.querySelector('.odtwarzacz-calosc');
  const przyciskWycisz = odtwarzacz.querySelector('.odtwarzacz-wycisz');
  const glosnosc = odtwarzacz.querySelector('.odtwarzacz-glosnosc');
  const predkosc = odtwarzacz.querySelector('.odtwarzacz-predkosc select');
  const przyciskPelny = odtwarzacz.querySelector('.odtwarzacz-pelny');
  const przyciskNapisy = odtwarzacz.querySelector('.odtwarzacz-napisy');
  const nawigacjaRozdzialow = odtwarzacz.querySelector('.odtwarzacz-rozdzialy');

  // Progressive enhancement: bez JS działają natywne kontrolki; z JS – nasze
  wideo.controls = false;
  pasek.hidden = false;

  /** Sekundy → „m:ss”, np. 83.4 → „1:23”. */
  const formatCzasu = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /** Zmienia ikonę ze sprite'a Artura w danym przycisku. */
  const ustawIkone = (przycisk, nazwa) => przycisk.querySelector('use').setAttribute('href', `./svg/ikony.svg#ikona-${nazwa}`);

  // ---------- Odtwórz / wstrzymaj ----------
  function przelaczOdtwarzanie() {
    if (!wideo.paused && !wideo.ended) {
      wideo.pause();
      return;
    }
    // play() zwraca obietnicę. Odrzuca ją m.in. szybkie „odtwórz + wstrzymaj” (AbortError) – to nie błąd,
    // więc go pomijamy; każdy inny powód zapisujemy w konsoli (brak pliku obsługuje też zdarzenie error niżej).
    wideo.play()?.catch((blad) => {
      if (blad.name !== 'AbortError') console.error('Nie udało się odtworzyć filmu', blad);
    });
  }

  // Wygląd przycisku zmieniamy w reakcji na zdarzenia wideo (play/pause), a nie na kliknięcie –
  // dzięki temu zgadza się też, gdy film zatrzyma się sam (koniec) albo z klawiatury systemowej.
  function pokazStanOdtwarzania() {
    const gra = !wideo.paused && !wideo.ended;
    ustawIkone(przyciskPlay, gra ? 'pauza' : 'play');
    przyciskPlay.setAttribute('aria-label', gra ? 'Wstrzymaj' : 'Odtwórz');
  }

  przyciskPlay.addEventListener('click', przelaczOdtwarzanie);
  // Kliknięcie w obraz też działa. Fokus przenosimy na przycisk Play – dzięki temu po kliknięciu
  // w film od razu działają skróty klawiszowe (bez tego fokus zostałby poza odtwarzaczem).
  wideo.addEventListener('click', () => {
    przelaczOdtwarzanie();
    przyciskPlay.focus({ preventScroll: true });
  });
  wideo.addEventListener('play', pokazStanOdtwarzania);
  wideo.addEventListener('pause', pokazStanOdtwarzania);
  wideo.addEventListener('ended', pokazStanOdtwarzania);

  // ---------- Postęp i czas ----------
  // loadedmetadata: znamy już długość filmu (dzięki preload="metadata" bez pobierania całości)
  wideo.addEventListener('loadedmetadata', () => {
    postep.max = wideo.duration;
    calosc.textContent = formatCzasu(wideo.duration);
    pokazPostep();
  });

  /** Pasek i licznik czasu odpowiadają aktualnej pozycji filmu. */
  function pokazPostep() {
    postep.value = wideo.currentTime;
    biezacy.textContent = formatCzasu(wideo.currentTime);
    // czytnik ekranu przeczyta „1:23 z 2:36” zamiast „83,4”
    postep.setAttribute('aria-valuetext', `${formatCzasu(wideo.currentTime)} z ${formatCzasu(wideo.duration || 0)}`);
  }

  // timeupdate przychodzi kilka razy na sekundę podczas odtwarzania
  wideo.addEventListener('timeupdate', pokazPostep);

  // Przesunięcie suwaka (mysz, palec, strzałki) = przewinięcie filmu
  postep.addEventListener('input', () => {
    wideo.currentTime = Number(postep.value);
    pokazPostep();
  });

  // ---------- Głośność i wyciszenie ----------
  function pokazGlosnosc() {
    const cicho = wideo.muted || wideo.volume === 0;
    ustawIkone(przyciskWycisz, cicho ? 'wycisz' : 'glosnosc');
    przyciskWycisz.setAttribute('aria-label', cicho ? 'Włącz dźwięk' : 'Wycisz');
    glosnosc.value = wideo.muted ? 0 : wideo.volume;
  }

  przyciskWycisz.addEventListener('click', () => {
    wideo.muted = !wideo.muted;
    if (!wideo.muted && wideo.volume === 0) wideo.volume = 0.5; // odciszenie przy zerowej głośności – dajemy połowę
  });

  glosnosc.addEventListener('input', () => {
    wideo.volume = Number(glosnosc.value);
    wideo.muted = wideo.volume === 0;
  });

  // volumechange: jedno miejsce aktualizacji wyglądu dla przycisku, suwaka i skrótu M
  wideo.addEventListener('volumechange', pokazGlosnosc);

  // ---------- Prędkość ----------
  predkosc.addEventListener('change', () => {
    wideo.playbackRate = Number(predkosc.value);
  });

  // ---------- Pełny ekran ----------
  // Na pełny ekran przechodzi cały <figure>, a nie samo <video> – inaczej zniknąłby nasz pasek
  function przelaczPelnyEkran() {
    if (document.fullscreenElement) document.exitFullscreen();
    else odtwarzacz.requestFullscreen?.();
  }
  przyciskPelny.addEventListener('click', przelaczPelnyEkran);
  document.addEventListener('fullscreenchange', () => {
    przyciskPelny.setAttribute('aria-label', document.fullscreenElement ? 'Zamknij pełny ekran' : 'Pełny ekran');
  });

  // ---------- Napisy (WebVTT) ----------
  // wideo.textTracks to lista ścieżek z elementów <track>. Tryb (mode) ścieżki:
  //   'showing' – przeglądarka wyświetla napisy na filmie, 'hidden' – wczytuje, ale nie pokazuje, 'disabled' – nie wczytuje
  const napisy = [...wideo.textTracks].find((t) => t.kind === 'subtitles');

  function ustawNapisy(wlaczone) {
    napisy.mode = wlaczone ? 'showing' : 'hidden';
    przyciskNapisy.setAttribute('aria-pressed', String(wlaczone));
  }

  function przelaczNapisy() {
    if (napisy) ustawNapisy(napisy.mode !== 'showing');
  }

  if (napisy) {
    ustawNapisy(false); // domyślnie wyłączone – włącza użytkownik
    przyciskNapisy.addEventListener('click', przelaczNapisy);
  } else {
    przyciskNapisy.hidden = true;
  }

  // ---------- Rozdziały (WebVTT, kind="chapters") ----------
  const rozdzialy = [...wideo.textTracks].find((t) => t.kind === 'chapters');
  const elementRozdzialow = odtwarzacz.querySelector('track[kind="chapters"]');

  /** Z cue ścieżki rozdziałów budujemy listę przycisków „0:30 Tytuł”; kliknięcie = skok do początku rozdziału. */
  function zbudujRozdzialy() {
    const lista = nawigacjaRozdzialow.querySelector('ol');
    lista.replaceChildren(...[...rozdzialy.cues].map((cue) => {
      const przycisk = document.createElement('button');
      przycisk.type = 'button';
      przycisk.dataset.start = cue.startTime;
      przycisk.textContent = `${formatCzasu(cue.startTime)} ${cue.text}`;
      przycisk.addEventListener('click', () => {
        wideo.currentTime = cue.startTime;
        pokazPostep();
      });
      const li = document.createElement('li');
      li.append(przycisk);
      return li;
    }));
    nawigacjaRozdzialow.hidden = false;
  }

  /** Podświetla rozdział, który właśnie trwa (aria-current = „bieżący”). */
  function pokazBiezacyRozdzial() {
    // Na styku dwóch rozdziałów aktywne mogą być przez chwilę oba – bierzemy ten, który zaczął się najpóźniej
    const aktywny = [...rozdzialy.activeCues].at(-1);
    nawigacjaRozdzialow.querySelectorAll('button').forEach((p) => {
      if (aktywny && Number(p.dataset.start) === aktywny.startTime) p.setAttribute('aria-current', 'true');
      else p.removeAttribute('aria-current');
    });
  }

  if (rozdzialy) {
    rozdzialy.mode = 'hidden'; // wczytaj cue, ale nie wyświetlaj ich na filmie
    // readyState === 2 (LOADED): plik już wczytany; inaczej czekamy na zdarzenie load elementu <track>
    if (elementRozdzialow.readyState === 2) zbudujRozdzialy();
    else elementRozdzialow.addEventListener('load', zbudujRozdzialy);
    // cuechange: zmieniły się aktywne cue (film wszedł w nowy rozdział)
    rozdzialy.addEventListener('cuechange', pokazBiezacyRozdzial);
  }

  // ---------- Tablica akcji (WebVTT, kind="metadata") ----------
  // Ścieżka metadanych nie wyświetla się na filmie. Każdy jej cue zawiera JSON, np. {"rzuty": 3, "ujecie": "z boku boiska"}.
  // Gdy film wchodzi w nowy cue (także po przewinięciu wstecz), przeglądarka wysyła cuechange – wtedy odświeżamy tablicę.
  const akcje = [...wideo.textTracks].find((t) => t.kind === 'metadata');
  const polaTablicy = odtwarzacz.querySelectorAll('.tablica [data-pole]');
  const ogloszenie = odtwarzacz.querySelector('.tylko-czytnik[aria-live]');

  function pokazTablice() {
    const cue = [...akcje.activeCues].at(-1); // na styku dwóch cue – ten późniejszy
    if (!cue) return; // przerwa między cue – zostawiamy ostatni stan
    let dane;
    try {
      dane = JSON.parse(cue.text);
    } catch {
      console.error('Błędny JSON w akcje.vtt:', cue.text);
      return;
    }
    polaTablicy.forEach((pole) => {
      const nowa = String(dane[pole.dataset.pole] ?? '');
      if (pole.textContent === nowa) return;
      const bylo = Number(pole.textContent);
      pole.textContent = nowa;
      // animacja zmienionego pola: zdejmujemy klasę, wymuszamy przeliczenie stylów (offsetWidth) i dodajemy ponownie
      pole.classList.remove('tablica-zmiana');
      void pole.offsetWidth;
      pole.classList.add('tablica-zmiana');
      // nowy rzut (licznik wzrósł podczas oglądania) – krótki komunikat dla czytnika ekranu
      if (pole.dataset.pole === 'rzuty' && Number(nowa) > bylo) ogloszenie.textContent = `Rzut numer ${nowa}`;
    });
  }

  if (akcje) {
    akcje.mode = 'hidden'; // wczytaj cue i wysyłaj cuechange, ale niczego nie wyświetlaj
    akcje.addEventListener('cuechange', pokazTablice);
  }

  // ---------- Skróty klawiszowe ----------
  // Działają, gdy odtwarzacz jest „aktywny”: fokus jest w nim ALBO ostatnie kliknięcie było w odtwarzaczu.
  // Drugi przypadek jest potrzebny, bo kliknięcie w miejsce bez kontrolki (np. podpis pod filmem) przenosi fokus
  // na <main> (ma tabindex="-1" dla linku „Pomiń do treści”) – wtedy zdarzenie klawisza w ogóle nie trafia do odtwarzacza.
  let aktywny = false;
  document.addEventListener('pointerdown', (e) => {
    aktywny = odtwarzacz.contains(e.target); // kliknięcie gdzie indziej na stronie = odtwarzacz przestaje być aktywny
  });
  document.addEventListener('focusin', (e) => {
    // przejście klawiszem Tab do kontrolki poza odtwarzaczem też go „wyłącza”
    if (!odtwarzacz.contains(e.target) && e.target.matches('a, button, input, select, textarea, [tabindex="0"]')) aktywny = false;
  });

  /** Przewija film o podaną liczbę sekund (ujemna = wstecz), bez wychodzenia poza początek i koniec. */
  function przewin(sekundy) {
    wideo.currentTime = Math.min(Math.max(wideo.currentTime + sekundy, 0), wideo.duration || 0);
    pokazPostep();
  }

  document.addEventListener('keydown', (e) => {
    if (!odtwarzacz.contains(e.target) && !aktywny) return; // odtwarzacz nieaktywny – klawisz nie dla nas
    // Skróty z Ctrl/Alt/Cmd należą do przeglądarki (Ctrl+C kopiuje, Ctrl+F szuka) – nie przejmujemy ich
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const naPrzycisku = e.target.tagName === 'BUTTON';
    // Suwak głośności i lista prędkości mają własne, potrzebne działanie strzałek – tam ich nie przejmujemy.
    // Na przyciskach i na pasku postępu strzałki przewijają film o 5 s
    // (sam suwak postępu przesunąłby się tylko o swój krok, czyli 0,1 s).
    const wlasneStrzalki = e.target === glosnosc || e.target === predkosc;
    const klawisz = e.key.toLowerCase();

    if (klawisz === 'k' || (e.key === ' ' && !naPrzycisku && e.target !== predkosc)) przelaczOdtwarzanie(); // Spacja na przycisku „kliknie” go sama
    else if (e.key === 'ArrowLeft' && !wlasneStrzalki) przewin(-5);
    else if (e.key === 'ArrowRight' && !wlasneStrzalki) przewin(5);
    else if (klawisz === 'm') wideo.muted = !wideo.muted;
    else if (klawisz === 'c') przelaczNapisy();
    else if (klawisz === 'f') przelaczPelnyEkran();
    else return; // inny klawisz – zostawiamy przeglądarce

    e.preventDefault(); // np. Spacja nie przewija strony
  });

  // ---------- Błąd wczytania ----------
  wideo.addEventListener('error', () => {
    pasek.hidden = true;
    wideo.controls = true; // zostawiamy natywne kontrolki z komunikatem przeglądarki
    console.error('Nie udało się wczytać filmu', wideo.error);
  }, true);

  // Stan początkowy (gdyby metadane wczytały się, zanim skrypt zdążył podpiąć zdarzenia)
  if (wideo.readyState >= 1) wideo.dispatchEvent(new Event('loadedmetadata'));
  pokazStanOdtwarzania();
  pokazGlosnosc();
}
