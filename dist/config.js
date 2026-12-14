export const ringtoneUrl = 'audio/zvoneni_1.mp3';
export const introRecording = {
  name: 'Andel_uvod_hledani_Jeziska.mp3',
  url: 'audio/Andel_uvod_hledani_Jeziska.mp3',
  revision: '3df3e817e769b9e03ae061dd03a2fcee6886271a0ba54ba8cf754692847d7e2b',
  size: 1184330,
};
export const tracks = [
  ['Vánoční koleda', 'Andel_ukol_01_vanocni_koleda_alternativa.mp3'],
  ['Básnička', 'Andel_ukol_02_basnicka_alternativa.mp3'],
  ['Deset vánočních věcí', 'Andel_ukol_03_deset_vanocnich_veci_alternativa.mp3'],
  ['Předvádění', 'Andel_ukol_04_predvadeni_alternativa.mp3'],
  ['Živý betlém', 'Andel_ukol_05_zivy_betlem_alternativa.mp3'],
  ['Poděkování a cesta za Ježíškem', 'Andel_zaver_podekovani_a_cesta_za_Jeziskem.mp3'],
].map(([title, filename]) => ({
  title,
  url: `audio/${filename}`,
  placeholder: false,
}));
