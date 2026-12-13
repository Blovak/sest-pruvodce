# Šest

Česká PWA s pěti Andělskými úkoly. Každý uživatel přehrává úkoly ručně tlačítkem Přehrát. Opětovné klepnutí zvuk zastaví, jiný úkol předchozí ukončí. Dokončené úkoly se označí; lze je opakovat v libovolném pořadí. Žádné časované spouštění, odpočty ani obnovení starého běhu se nepoužívají. Přepnutí do pozadí nebo přerušení audia zvuk zastaví.

## Hovor od anděla

Organizátor otevře `/admin` a přihlásí se účtem správce (server ověřuje platformou předaný e-mail `patrik.blovsky@gmail.com`). Nahraje mluvené andělovo sdělení do 20 MB, může si jej poslechnout a vidí počet aktuálně připojených a připravených telefonů. Vyzvánění se generuje přímo v aplikaci, není součástí nahrávaného souboru. Existující úvodní nahrávka se použije jako mluvená část hovoru.

Účastník klepne na Připravit příjem hovoru: tím povolí zvuk, načte aktuální sdělení a požádá o ochranu displeje. Aplikaci musí ponechat v popředí. Během čekání může přehrávat úkoly. Správce tlačítkem Zavolat všem připraveným odešle povel pouze telefonům připraveným v okamžiku odeslání a připojeným během posledních 15 sekund. Vyzvánění začíná s osmisekundovým předstihem pro doručení povelu; klient zohledňuje čas serveru a odhad přenosu.

Hovor má dvě části:

1. Telefon opakuje vyzváněcí tón bez časového limitu a zobrazí tlačítko Přijmout hovor. Příchozí hovor zastaví rozhraný úkol. Sdělení se samo nespustí.
2. Po přijetí na daném telefonu vyzvánění okamžitě skončí a jednou se přehraje nahrané andělovo sdělení. Ostatní telefony dál vyzvánějí, dokud hovor samy nepřijmou. Po dohrání se nic dalšího automaticky nespouští; každý účastník si úkoly spouští ručně.

Sdělení je načtené předem, takže po doručení povelu nebrání přijetí hovoru ani výpadek internetu. Hovor lze zrušit nebo ukončit tlačítkem v kartě hovoru. Odchod do pozadí, přerušení audia či ztráta ochrany displeje hovor zastaví a vyžadují novou přípravu. Stejně tak pozdní povel nebo jiná verze nahrávky. Pro další společné zavolání je třeba telefon znovu připravit; dodatečně připojený telefon starý povel nepřehraje. Internet je pro doručení povelu nutný a prohlížeč bez předchozího klepnutí vzdálený zvuk nepovolí. Jde o hovor uvnitř aplikace, ne o systémový telefonní hovor.

## Hosting a data

Dosavadní statický Site je rozšířen o Cloudflare Worker. Zdroj serveru je `worker/index.js`, frontend a nahrávky úkolů jsou v `dist/`. `scripts/build.mjs` vytvoří samostatný Worker v `dist/server/index.js` s vloženými statickými soubory a přibalí manifest a migrace. Nepotřebuje npm závislosti. `.openai/hosting.json` zachovává identitu Site a deklaruje D1 `DB` a R2 `BUCKET`.

D1 obsahuje dočasné anonymní identifikátory otevřených aplikací a povely. R2 uchovává poslední úvodní nahrávku. Staré záznamy se při dalším spuštění promazávají po jednom dni. Migrace jsou v `drizzle/`; hosting je aplikuje při nasazení. Admin API ověřuje účet na serveru a u změn také stejný Origin. Přístup k aplikaci zůstává veřejný.

Service worker ukládá aplikaci a pět úkolů pro offline použití. API a administraci nikdy neobsluhuje z cache. Po vydání zvyšte `CACHE` v `dist/sw.js`. Před použitím nové verze na již otevřených telefonech obnovte stránku.

## Ověření a vývoj

- `npm run check` — kontrola syntaxe.
- `npm test` — chování ručního přehrávače, příchozího hovoru a nezávislého přijetí na dvou telefonech a API včetně skutečných SQLite dotazů (Python 3).
- `npm run build` — sestavení Workeru a migrací.
- `npm run dev` — pouze místní náhled na `127.0.0.1:8080` s testovací identitou správce a dočasnými daty; tuto identitu produkční Worker nepoužívá.

Na skutečném iPhonu a Androidu ověřte hlasitost, přípravu zvuku, vyzvánění a nezávislé přijetí na několika telefonech, přepnutí aplikace, hovor a offline úkoly. Web nedokáže vzdáleně spustit zvuk na zamknutém telefonu ani obejít zákaz automatického přehrávání prohlížeče.
