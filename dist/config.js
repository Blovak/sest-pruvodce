// Nahraďte soubory a změňte placeholder na false po doplnění mluvených nahrávek.
export const tracks = [1,2,3,4,5].map((n) => ({
  title: `${['První','Druhé','Třetí','Čtvrté','Páté'][n-1]} zastavení`,
  seconds: n * 360,
  url: `audio/zastaveni-${n}.wav`,
  placeholder: true,
}));
