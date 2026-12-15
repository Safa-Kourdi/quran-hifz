const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const toWesternDigits = (s) =>
  String(s || "").replace(/[٠-٩]/g, (c) => AR_DIGITS.indexOf(c));

export const normalizeArabic = (s) =>
  String(s || "")
    .replace(
      /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0640]/g,
      "",
    )
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ء/g, "")
    .replace(/\s+/g, " ")
    .trim();
