# Storklift — zasady projektu

Właściciel: Paweł (nie programista, pisze po polsku). Odpowiadaj po polsku, prosto, bez żargonu.

Ten plik zawiera tylko obowiązujące zasady. Historia decyzji (kto, kiedy, dlaczego) i szczegóły zrobionych funkcji są w dokumencie `claude/storklift-historia-decyzji.md` w projekcie Claude „Aplikacja treningowa”. Czytaj go tylko wtedy, gdy zmieniasz istniejącą funkcję i potrzebujesz jej szczegółów albo gdy Paweł pyta, dlaczego coś działa tak, a nie inaczej. Nowe decyzje: tutaj krótko sama zasada (bez dat i „uwaga Pawła z…”), a data i kontekst w krótkim dokumencie `claude/storklift-historia-nowe.md` (dopisuj tylko tam; dużego dokumentu historii nie wczytuj, żeby coś dopisać). Inne dokumenty w projekcie: kolejka-pomyslow, analiza-konkurencji, materialy-krytyka-i-funkcje.

## Jak pracować
- Edytuj tylko `src/`, `assets/`, `tools/`, `test/`, `native/`, `server/` i `.github/`. Pliki w katalogu głównym generuje `python3 tools/build.py`.
- Po każdej zmianie: `node test/engine.test.js`, `python3 tools/build.py`, sprawdzenie w Playwright (ekran 390×844), commit, push na `main` (GitHub Pages publikuje sam).
- Po każdej zmianie aplikacji także wersja w Claude: przeczytaj artefakt https://claude.ai/artifact/JX6tnU8q1mSRGh362wBitC (akcja read), opublikuj `dist/dziennik-silowy.html` z tym `url` i pokaż go Pawłowi.
- Komentarze Pawła w tym artefakcie czytaj tylko, gdy napisze, że je zostawił. Zrobione poprawki: krótka odpowiedź w wątku i oznaczenie jako rozwiązane (tylko wątki wysłane do Claude); pozostałe opisz Pawłowi.
- Oszczędzaj tokeny: nie przeszukuj dokumentów projektu (PDF, transkrypcje) przy zadaniach z kodem, nie szukaj w internecie, jeśli rozwiązanie wynika z kodu albo historii, przed dużą przebudową zapytaj Pawła jednym zdaniem, odpowiadaj krótko.
- Repozytorium jest publiczne: nigdy nie commituj danych treningowych (kopie JSON trzymaj poza repo) ani kluczy.
- Aplikacja to jeden plik HTML, vanilla JS, bez bibliotek zewnętrznych, działa offline. Artefakt w Claude (dane w bazie artefaktu) i GitHub Pages (localStorage) to ten sam kod; `Store.mode` rozróżnia „cloud” i lokalny.
- Każda nowa funkcja: zdecyduj, czy jest w widoku prostym, zaawansowanym, czy w obu (settings.ui, funkcja adv()).
- Przez łącznik Supabase nie uruchamiaj usuwania danych ani zmian struktury bazy (potwierdzenie nie wyświetla się Pawłowi): daj Pawłowi gotowy SQL do wklejenia w Supabase → SQL Editor. Odczyt, wdrażanie funkcji i dodawanie danych są w porządku.
- Decyzji, których nie da się cofnąć (np. appId przed Sklepem Play), nie podejmuj sam: opisz je Pawłowi.

## Technika
- Android: Capacitor 7 w `native/`; projekt Androida powstaje przy każdej budowie w GitHub Actions (`.github/workflows/android.yml`), wynik w Releases (https://github.com/zielinov/Storklift/releases/latest/download/storklift.apk). Podpis: sekrety ANDROID_KEYSTORE (base64) i ANDROID_KEYSTORE_PASSWORD, alias „storklift”; bez nich wersja debug. appId „app.storklift”. W aplikacji window.Capacitor (NATIVE), bez service workera; minutnik planuje powiadomienie LocalNotifications (id 7001). API GitHub Actions jest dla Claude zablokowane: wynik budowy sprawdzaj przez check-runs i releases.
- Konta (GitHub Pages i Android): Supabase, projekt hzeyvcnbxsrrxcvbsmlb, klucz publiczny w src/app.js. Tabela user_state (user_id, data jsonb, updated_at), RLS „tylko własne”. Logowanie kodem lub linkiem z maila, bez hasła (SMTP Brevo). Cały stan jako jeden JSON; zapis warunkowy po updated_at, przy rozbieżności pytanie „Które dane zostawić?”. Bez konta: localStorage. Service worker nie cache’uje supabase.co. Nowe tabele wymagają jawnych GRANT dla service_role.
- Łącznik Claude (MCP): funkcja Supabase „storklift-mcp” (`server/storklift-mcp/index.ts`; engine.js i library.js generuje tools/build.py). Adres: https://hzeyvcnbxsrrxcvbsmlb.supabase.co/functions/v1/storklift-mcp/mcp. Wdrożenie: deploy_edge_function z trzema plikami, verify_jwt = false. OAuth 2.1 + PKCE przez claude.html (src/pwa/claude.html). Narzędzia: podsumowanie, treningi, plan, cwiczenie, biblioteka (tylko odczyt) i utworz_plan (tylko za zgodą, zakres „read write”). utworz_plan tylko dopisuje nowy plan, nigdy nie zmienia ani nie usuwa danych. pg_net włączaj tylko na czas testu.
- Klucze localStorage zaczynają się od „trening-” (nie zmieniaj ich). Nagrania wideo tylko w urządzeniu (IndexedDB „storklift-video”), nie na koncie.
- Przycisk „wstecz” telefonu (GitHub Pages i Android): zamyka okno, z podstron wraca wyżej, z zakładek do Startu, na Starcie dwa naciśnięcia w 2 s zamykają aplikację. W trybie treningu nigdy nie wychodzi z treningu bez pytania.

## Model danych (skrót)
state = {settings (m.in. ui, perSet, restMain/restAcc, restAuto, name, goal, goalEx/goalKg/goalDate, glSex, body[{d,kg}]), exercises{id:{name,family,muscle,sec[],comp,max,bw,e1rmManual{value,date,after}}}, plans[{id,name,bases{exId:TM},mcp?,desc?}], blocks[{id,planId,name,start,src?,closed?,live?,cycle?,weeks[{days[{id,name,date,entries[],omit?,wk?{t0,t1,ms}}]}]}]}
entry = {id, exId, sets, reps, type: rpe|pct_e1rm|pct_max|pct_top|kg, value, rpe, refEx?, tier?, prog{m,step}, note, kgMode?, kgPlan?, skip?, omit?, log{kg,reps,rpe,note,at,sets?,rpeIgn?}, wip?{sets[]}, sug, basis}
Trwający trening: localStorage „trening-workout” {b, d, t0, view, rest}.

## Zasady aplikacji (nie zmieniaj bez pytania Pawła)

Obliczenia
- Rekord = najcięższy single (dowolne RPE). e1RM = średnia z 2 ostatnich wiarygodnych sesji (RPE ≥ 6, ≤ 10 powt.), z wykrywaniem skoków > 10%. TM = baza do % ustawiana w planie (zapasowo przy ćwiczeniu).
- Sugestie zaokrąglaj zawsze w dół do kroku. Widełki sugestii na RPE: ±1 RPE.
- RPE ostatniej serii wymagane tylko przy seriach na RPE i progresji RPE (needRpe); przy %/kg nieobowiązkowe. Seria bez RPE nie liczy się do e1RM, chyba że uzupełniona; „Ignoruj” (log.rpeIgn) zdejmuje ostrzeżenie, nie wlicza.
- „Nie licz do e1RM” (skip) dla słabych dni. Ręczny e1RM obowiązuje do pierwszego wyniku nowszego niż `after`.
- Pominięte ćwiczenia i dni (omit) oraz odhaczone serie bez zapisu (wip) nie liczą się do e1RM ani progresji.
- Seria „@ RPE x” z dowolnym ciężarem: bez sugestii z e1RM, w wierszu ostatni wynik. Przy progresji liniowej/double sugestia liczona na bieżąco z ostatniego wyniku; ciężar wpisany w planie ma pierwszeństwo.
- Bez podpowiedzi kg z % TM przy seriach na RPE. Bez podziału planów na płeć (płeć tylko do punktów IPF GL).

Zapis wyniku i trening
- Zapis każdej serii to opcja (settings.perSet, domyślnie wyłączona). Odhaczanie serii ✓ tylko w tym trybie: zapisuje do entry.wip, ✓ ostatniej = zapis wyniku.
- Pierwsza seria ćwiczenia w dniu: „Dojście do ciężaru” (pusty gryf, skoki ok. 20% celu, ostatnie ok. 93%, powt. 5 › 3 › 2 › 1).
- Pomiń ćwiczenie / Pomiń dzień / Zakończ blok: zawsze z nieobowiązkową notatką „dlaczego” i z możliwością cofnięcia.
- Pierwszy wynik w najbliższym treningu z datą ≠ dziś: pytanie „Trening był dziś?” (przesuń ten i kolejne / tylko ten / zostaw). Uzupełnianie starych dni nie pyta.
- Edycja wpisu: przy zmianie ćwiczenia, serii/powtórzeń, docelowego RPE, progresji lub typu intensywności pytanie „Zmienić też w kolejnych tygodniach?”. Sama wartość RPE/% nie jest przenoszona.
- Tryb treningu: jeden dzień, pasek „● Trening w toku”, dolny pasek Plan dnia / Minutnik / Kamera / czerwone „Zakończ”. Zakończenie przy niezapisanych ćwiczeniach pyta. Trwający trening wznawia się po ponownym otwarciu. Gest zmiany tygodnia w treningu wyłączony; dzień zawsze rozwinięty.
- Czas treningu zapisywany przy „Zakończ” (day.wk), tylko gdy dzień ma wynik i trwał ≥ 1 min; poprawka ręczna w menu dnia.
- Minutnik przerw: rusza sam po zapisaniu wyniku (chyba że wyłączone), domyślnie 3:00 boje główne, 1:30 pozostałe; koniec liczony z godziny.
- Kamera nie może zatrzymywać muzyki z innych aplikacji (jak Snapchat). Dźwięk zawsze. Aplikacja na Androida nagrywa natywnie: wtyczka StorkCam (`native/java`, CameraX, pełnoekranowy ekran kamery, bez audio focus i bez trybu rozmowy); podgląd w aplikacji sam obraz. Przeglądarka: podgląd bez mikrofonu, mikrofon (bez echoCancellation/noiseSuppression/autoGainControl) tylko na czas nagrywania.

Wygląd
- Styl „Storklift” (domyślny) i „Pomost” (zawsze ciemny); Storklift jasny/ciemny/jak telefon.
- Tylko te czerwienie, bez nowych odcieni: #E63946 (przyciski, nazwy ćwiczeń w planie), #C1121F (tekst/akcenty), #FF6B76 (ciemny motyw, „● Trening w toku”, „● nagrywanie”), tła ostrzeżeń #FDECEE / #3A1A1E. Jasny: tło #F4F5F7, karty białe z ramką #E3E5E9, tekst #121316. Ciemny: tło #0A0A0C, karty #121316, linie #23252B. Czcionka Inter, nagłówki bez wielkich liter.
- W Treningu bez zieleni (zrobione = czerwony ✓). Dni tygodnia domyślnie zwinięte, najbliższy z czerwonym „Zacznij”.
- Bocian (assets/stork-small.png) bez napisu w: podsumowaniu treningu z nogami, pustym Postępie, karcie „Don't be a stork.” (8+ dni bez nóg). Logo z napisem tylko na ekranie powitalnym. Na Starcie sam napis Storklift.
- Przytrzymanie palca nie zaznacza tekstu (user-select: none poza polami).

Nawigacja i ekrany
- Zakładki: Start, Trening, Postęp, Profil (ui.tab "more"). Aplikacja otwiera się na Starcie (najbliższy trening, „Ten tydzień”, Cel, zapowiedź Gniazda).
- Katalog ćwiczeń i Ustawienia to podstrony Profilu; „Treningi i plany” (Moje treningi / Statystyki / Gotowe plany) to podstrona Treningu.
- Gest w bok na zakładce Trening zmienia tydzień (nie na pasku tygodni, tabelach, polach, przy otwartym oknie).
- Baner kopii zapasowej: w Profilu i na Starcie, nie w Treningu. Stan zapisu w Treningu tylko przy kłopocie.
- Widok prosty chowa: typy % (zostaje RPE i kg), progresje, TM, ręczny e1RM, źródło ciężaru, Obliczenia i Eksport. Nowe osoby bez danych: prosty.
- Kolejne kroki w stronę makiety „Storklift — nawigacja”: karty Trener i „Z gniazda” razem z Gniazdem.

Ćwiczenia, plany, import
- Nazwy ćwiczeń po angielsku, pełnymi słowami. Każde ćwiczenie ma partię (muscle); mięśnie asystujące (sec, max 3) liczą się po 0,5 serii.
- Biblioteka w src/starter.js: zmiana listy = podbij Starter.VERSION; syncLibrary() tylko dopisuje i uzupełnia partie, nie zmienia istniejących nazw. Ćwiczenia od użytkowników trafiają do biblioteki tylko po akceptacji Pawła.
- Gotowe plany wierne oryginałom (źródła i autorzy w opisach). Ciężary startowe z „ciężaru na 5 powt. z 2 w zapasie” (szac. 1RM = w5/0,811).
- Filmy i opisy ćwiczeń nie w aplikacji (w przyszłości od trenera).
- Import arkuszy XLSX/CSV w przeglądarce, zawsze jako nowy trening; szablon bez makr (listy rozwijane zamiast przycisków). Dowolne inne arkusze: jeszcze nie.
- Plik dla czatu z AI: Markdown, bez gotowego promptu. XLSX: tygodnie poziomo, sugestia i wynik w jednym polu.
- Zgłoszenia: formularz Google Pawła (FEEDBACK_FIELDS w src/app.js), offline kolejka trening-feedback-queue.

Przed Sklepem Play: polityka prywatności (z łącznikiem Claude), formularz bezpieczeństwa danych, usuwanie konta w aplikacji i przez stronę, potwierdzenie appId z Pawłem.
