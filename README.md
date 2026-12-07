# Šest

Statická PWA v češtině. Pět zvuků v 6., 12., 18., 24. a 30. minutě od stisku Spustit. Web Audio plánuje nahrávky dopředu; Wake Lock chrání displej. Ztráta viditelnosti, ochrany displeje nebo běžícího audio kontextu přeruší relaci. Nové spuštění začíná od nuly.

Během relace padají na neutrálním šedém pozadí sněhové vločky. Jejich pohyb řídí čas audia ve stejné aktualizační smyčce jako odpočet. Při dokončení či přerušení zmizí. Systémové nastavení omezeného pohybu sněžení skryje; text „Aplikace běží“ zůstává.

## Nahrávky

V `dist/config.js` jsou pevné cesty, názvy a časy. Současné WAV soubory jsou odlišné testovací signály. Nahraďte je finálními nahrávkami (případně změňte cesty na MP3) a nastavte `placeholder: false`. Text upozornění v index.html následně upravte. Při každém vydání zvyšte CACHE ve sw.js; aktualizujte také FILES při změně názvů souborů. Nahrávky před poslední musí mít nejvýše šest minut, aby se nepřekrývaly.

## Spuštění a kontrola

Servírujte `dist` přes HTTPS (localhost je vývojová výjimka). Pro rychlou funkční kontrolu zapněte Rychlá zkouška: časy 6, 12, 18, 24 a 30 sekund. Ověřte dokončení všech pěti zvuků, ukončení a opětovné spuštění, přepnutí na pozadí a uvolnění Wake Lock. Na skutečném iPhonu a Androidu ověřte také 30minutový běh, telefonní hovor, úsporný režim a provoz offline. Absolutní spolehlivost webu při zásahu operačního systému nelze garantovat.
