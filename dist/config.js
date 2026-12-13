export const tracks = [
  ['Vánoční koleda', 'Andel_ukol_01_vanocni_koleda_alternativa.mp3'],
  ['Básnička', 'Andel_ukol_02_basnicka_alternativa.mp3'],
  ['Deset vánočních věcí', 'Andel_ukol_03_deset_vanocnich_veci_alternativa.mp3'],
  ['Předvádění', 'Andel_ukol_04_predvadeni_alternativa.mp3'],
  ['Živý betlém', 'Andel_ukol_05_zivy_betlem_alternativa.mp3'],
].map(([title, filename], index) => ({
  title,
  seconds: (index + 1) * 360,
  url: `audio/${filename}`,
  placeholder: false,
}));
