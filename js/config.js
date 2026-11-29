// Wspólne ustawienia aplikacji – jedno miejsce do zmian
// (np. na obronie: „zmień czas animacji” = zmiana jednej liczby tutaj).

// Czas animowanych przejść (wykresy D3, elementy interfejsu) w milisekundach.
export const CZAS_ANIMACJI = 600;

// Ścieżki do danych – względne, bo GitHub Pages serwuje stronę pod adresem /nazwa-repo/.
export const SCIEZKI = {
  meta: './data/meta.json',
  druzyny: './data/druzyny.json',
  mecze: './data/mecze.json',
  zawodnicy: './data/zawodnicy.json',
  rzuty: './data/rzuty.json',
};

// true, gdy użytkownik prosi o ograniczenie ruchu:
//  - w systemie (prefers-reduced-motion: reduce) – sprawdzamy przy każdym wywołaniu, więc zmiana działa od razu,
//  - albo przełącznikiem „Ogranicz animacje” na stronie (atrybut data-ruch na <html>, ustawia main.js).
// Z tej jednej funkcji korzystają wszystkie moduły: wykresy D3, mapa rzutów (Canvas), galeria, odtwarzacz.
export function mniejRuchu() {
  return document.documentElement.dataset.ruch === 'ograniczony'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Czas animacji z uwzględnieniem preferencji użytkownika: 0 = zmiana bez animacji.
export function czasAnimacji() {
  return mniejRuchu() ? 0 : CZAS_ANIMACJI;
}
