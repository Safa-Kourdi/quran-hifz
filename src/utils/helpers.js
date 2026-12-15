const DEFAULT_CC = "963";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const toWhatsAppNumber = (raw) => {
  let d = String(raw || "")
    .replace(/[٠-٩]/g, (c) => AR_DIGITS.indexOf(c))
    .replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = DEFAULT_CC + d.slice(1);
  return d;
};

export const isValidPhone = (raw) => {
  const d = toWhatsAppNumber(raw);
  return d.length >= 10 && d.length <= 15;
};

const ar = (n) => Number(n).toLocaleString("ar-EG");

export const timeLeft = (ms) => {
  if (ms <= 0) return "انتهت المدة";
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (days > 0) return ar(days) + " يوم و" + ar(hours) + " ساعة";
  if (hours > 0) return ar(hours) + " ساعة و" + ar(m) + " دقيقة";
  return ar(Math.max(m, 1)) + " دقيقة";
};
