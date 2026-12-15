const BASE = "https://api.alquran.cloud/v1";

const request = async (path) => {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error("فشل الاتصال بالخادم");
  return (await res.json()).data;
};

export const getSurahList = () => request("/surah");

export const getSurah = (number) =>
  request("/surah/" + number + "/quran-uthmani");

export const getFullQuran = () => request("/quran/quran-uthmani");

export const getReciters = () =>
  request("/edition?format=audio&language=ar&type=versebyverse");

export const getSurahAudio = (number, reciter) =>
  request("/surah/" + number + "/" + reciter);

export const cleanAyahs = (surahNumber, ayahs) =>
  ayahs.map((a, i) =>
    i === 0 && surahNumber !== 1 && surahNumber !== 9
      ? { ...a, text: a.text.split(" ").slice(4).join(" ") }
      : a,
  );
