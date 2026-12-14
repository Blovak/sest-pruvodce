# Šest

Česká PWA s pěti Andělskými úkoly a šestou závěrečnou nahrávkou „Poděkování a cesta za Ježíškem“ (`Andel_zaver_podekovani_a_cesta_za_Jeziskem.mp3`). Závěr si každý účastník vybírá a přehrává ručně stejně jako úkoly. Každý uživatel přehrává úkoly ručně tlačítkem Přehrát. Opětovné klepnutí zvuk zastaví, jiný úkol předchozí ukončí. Dokončené úkoly se označí; lze je opakovat v libovolném pořadí. Žádné časované spouštění, odpočty ani obnovení starého běhu se nepoužívají. Přepnutí do pozadí nebo přerušení audia zvuk zastaví.

## Zkouška telefonu a hlasitosti

Na každém telefonu je tlačítko Vyzkoušet hovor na tomto telefonu. Spustí místní vyzvánění, které čeká na Přijmout hovor; potom jednou přehraje aktuální andělovo sdělení. Pokud API není dostupné nebo chybí internet, použije přímo zabalenou nahrávku Andel_uvod_hledani_Jeziska.mp3 z offline cache. Test neodesílá povel ostatním telefonům, neoznačuje úkoly jako dokončené ani neaktivuje příjem skutečného hovoru. Lze jej kdykoli zastavit tlačítkem Zastavit zkoušku. Pro skutečný hovor je po testu nutné klepnout na Připravit příjem hovoru.

Posuvník Hlasitost aplikace řídí vyzvánění, sdělení i úkoly společně přes Web Audio GainNode. Nastavení se uchovává v localStorage tohoto prohlížeče, pokud je dostupné. Během zkoušky je vhodné nastavit také systémovou hlasitost médií bočními tlačítky telefonu. Test oznámí, zda se podařila ochrana displeje; pokud není dostupná, místní zvuková zkouška přesto funguje. Aplikace sama neumí ověřit, zda uživatel zvuk skutečně slyší.

## Hovor od anděla

Organizátor otevře `/admin` a přihlásí se účtem správce (server ověřuje platformou předaný e-mail `patrik.blovsky@gmail.com`). Výchozí úvodní slovo je Andel_uvod_hledani_Jeziska.mp3 a vyzvánění používá zvoneni_1.mp3. Oba soubory jsou přímo v dist/audio a offline cache. Vyzvánění se přehrává ve smyčce do přijetí. Není nutné nic nahrávat; správce může úvod později nahradit mluveným souborem do 20 MB, poslechnout si jej a vidí počet připojených a připravených telefonů. Verze výchozího úvodu je jeho SHA-256 v dist/config.js. Starší nahraná alternativa výchozí úvod tohoto vydání nepřepisuje, nová nahrání správce se vztahují k aktuální verzi výchozího úvodu.

Účastník klepne na Připravit příjem hovoru: tím povolí zvuk, načte aktuální sdělení a požádá o ochranu displeje. Aplikaci musí ponechat v popředí. Během čekání může přehrávat úkoly. Správce tlačítkem Zavolat všem připraveným odešle povel pouze telefonům připraveným v okamžiku odeslání a připojeným během posledních 15 sekund. Vyzvánění začíná s osmisekundovým předstihem pro doručení povelu; klient zohledňuje čas serveru a odhad přenosu.

Hovor má dvě části:

1. Telefon zobrazí celoobrazovkový dialog ve stylu příchozího hovoru se jménem Anděl, ilustrací, zeleným tlačítkem Přijmout a červeným Odmítnout. Opakuje vyzváněcí tón bez časového limitu. Stejnou podobu používá místní zkouška. Příchozí hovor zastaví rozhraný úkol. Sdělení se samo nespustí.
2. Po přijetí na daném telefonu vyzvánění okamžitě skončí a jednou se přehraje nahrané andělovo sdělení. Ostatní telefony dál vyzvánějí, dokud hovor samy nepřijmou. Po dohrání se nic dalšího automaticky nespouští; každý účastník si úkoly spouští ručně.

Sdělení je načtené předem, takže po doručení povelu nebrání přijetí hovoru ani výpadek internetu. Červeným tlačítkem lze hovor odmítnout nebo během sdělení ukončit. Escape provede stejnou akci a zastaví zvuk. Dialog zamkne ovládání stránky za hovorem; po skončení se vrátí běžné rozhraní a fokus. Rozložení respektuje výřez displeje, nízkou obrazovku a omezený pohyb. Jde o obrazovku v prohlížeči, systémové lišty telefonu aplikace nepřekrývá. Odchod do pozadí, přerušení audia či ztráta ochrany displeje hovor zastaví a vyžadují novou přípravu. Stejně tak pozdní povel nebo jiná verze nahrávky. Pro další společné zavolání je třeba telefon znovu připravit; dodatečně připojený telefon starý povel nepřehraje. Internet je pro doručení povelu nutný a prohlížeč bez předchozího klepnutí vzdálený zvuk nepovolí. Jde o hovor uvnitř aplikace, ne o systémový telefonní hovor.

## Hosting a data

Dosavadní statický Site je rozšířen o Cloudflare Worker. Zdroj serveru je `worker/index.js`, frontend a nahrávky úkolů jsou v `dist/`. `scripts/build.mjs` vytvoří samostatný Worker v `dist/server/index.js` s vloženými statickými soubory a přibalí manifest a migrace. Nepotřebuje npm závislosti. `.openai/hosting.json` zachovává identitu Site a deklaruje D1 `DB` a R2 `BUCKET`.

D1 obsahuje dočasné anonymní identifikátory otevřených aplikací a povely. R2 uchovává poslední úvodní nahrávku. Staré záznamy se při dalším spuštění promazávají po jednom dni. Migrace jsou v `drizzle/`; hosting je aplikuje při nasazení. Admin API ověřuje účet na serveru a u změn také stejný Origin. Přístup k aplikaci zůstává veřejný.

Service worker ukládá aplikaci, zvonění, úvodní slovo, pět úkolů a závěrečné poděkování pro offline použití. API a administraci nikdy neobsluhuje z cache. Po vydání zvyšte `CACHE` v `dist/sw.js`. Před použitím nové verze na již otevřených telefonech obnovte stránku.

## Ověření a vývoj

- `npm run check` — kontrola syntaxe.
- `npm test` — chování ručního přehrávače, příchozího hovoru a nezávislého přijetí na dvou telefonech a API včetně skutečných SQLite dotazů (Python 3).
- `npm run build` — sestavení Workeru a migrací.
- `npm run dev` — pouze místní náhled na `127.0.0.1:8080` s testovací identitou správce a dočasnými daty; tuto identitu produkční Worker nepoužívá.

Na skutečném iPhonu a Androidu ověřte hlasitost, přípravu zvuku, vyzvánění a nezávislé přijetí na několika telefonech, přepnutí aplikace, hovor a offline úkoly. Web nedokáže vzdáleně spustit zvuk na zamknutém telefonu ani obejít zákaz automatického přehrávání prohlížeče.
