# Šest

Česká PWA s pěti Andělskými úkoly. Každý uživatel přehrává úkoly ručně tlačítkem Přehrát. Opětovné klepnutí zvuk zastaví, jiný úkol předchozí ukončí. Dokončené úkoly se označí; lze je opakovat v libovolném pořadí. Žádné časované spouštění, odpočty ani obnovení starého běhu se nepoužívají. Přepnutí do pozadí nebo přerušení audia zvuk zastaví.

## Společné úvodní slovo

Organizátor otevře `/admin` a přihlásí se účtem správce (server ověřuje platformou předaný e-mail `patrik.blovsky@gmail.com`). Nahraje zvuk do 20 MB, může si jej poslechnout a vidí počet aktuálně připojených a připravených telefonů. Vlastní úvodní nahrávka zatím není součástí projektu; nahrává se přes administraci.

Účastník klepne na Připravit společné spuštění: tím povolí zvuk, načte aktuální úvod a požádá o ochranu displeje. Aplikaci musí ponechat v popředí. Během čekání může přehrávat úkoly. Správce tlačítkem Spustit úvodní slovo všem odešle povel pouze telefonům připraveným v okamžiku odeslání a připojeným během posledních 15 sekund. Úvod začíná s osmisekundovým předstihem pro doručení povelu; klient při plánování zohledňuje čas serveru a odhad přenosu. Nejde o garantovanou přesnou synchronizaci telefonů.

Úvod má přednost a rozhraný úkol zastaví. Po jeho dohrání se nic dalšího nespouští; úkoly si vybírají účastníci sami. Pro další společné spuštění je třeba telefon znovu připravit. Pozdní povel, jiná verze nahrávky, odchod do pozadí nebo ztráta ochrany displeje vyžadují novou přípravu. Dodatečně připojený telefon starý povel nepřehraje. Internet je pro společné ovládání nutný; prohlížeč bez předchozího klepnutí vzdálený zvuk nepovolí.

## Hosting a data

Dosavadní statický Site je rozšířen o Cloudflare Worker. Zdroj serveru je `worker/index.js`, frontend a nahrávky úkolů jsou v `dist/`. `scripts/build.mjs` vytvoří samostatný Worker v `dist/server/index.js` s vloženými statickými soubory a přibalí manifest a migrace. Nepotřebuje npm závislosti. `.openai/hosting.json` zachovává identitu Site a deklaruje D1 `DB` a R2 `BUCKET`.

D1 obsahuje dočasné anonymní identifikátory otevřených aplikací a povely. R2 uchovává poslední úvodní nahrávku. Staré záznamy se při dalším spuštění promazávají po jednom dni. Migrace jsou v `drizzle/`; hosting je aplikuje při nasazení. Admin API ověřuje účet na serveru a u změn také stejný Origin. Přístup k aplikaci zůstává veřejný.

Service worker ukládá aplikaci a pět úkolů pro offline použití. API a administraci nikdy neobsluhuje z cache. Po vydání zvyšte `CACHE` v `dist/sw.js`. Před použitím nové verze na již otevřených telefonech obnovte stránku.

## Ověření a vývoj

- `npm run check` — kontrola syntaxe.
- `npm test` — chování ručního přehrávače, vzdáleného úvodu a API včetně skutečných SQLite dotazů (Python 3).
- `npm run build` — sestavení Workeru a migrací.
- `npm run dev` — pouze místní náhled na `127.0.0.1:8080` s testovací identitou správce a dočasnými daty; tuto identitu produkční Worker nepoužívá.

Na skutečném iPhonu a Androidu ověřte hlasitost, přípravu zvuku, společné spuštění na několika telefonech, přepnutí aplikace, hovor a offline úkoly. Web nedokáže vzdáleně spustit zvuk na zamknutém telefonu ani obejít zákaz automatického přehrávání prohlížeče.
