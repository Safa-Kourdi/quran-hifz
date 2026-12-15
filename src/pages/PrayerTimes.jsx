import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Typography,
  Paper,
  MenuItem,
  TextField,
  CircularProgress,
  Alert,
  Chip,
} from "@mui/material";
import { SYRIA_CITIES } from "../config/syriaCities";
import PageHeader from "../components/PageHeader";

const METHOD = 3;  
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toAr = (s) => String(s).replace(/\d/g, (d) => AR_DIGITS[d]);

const PRAYERS = [
  { key: "Fajr", label: "الفجر" },
  { key: "Sunrise", label: "الشروق", info: true },
  { key: "Dhuhr", label: "الظهر" },
  { key: "Asr", label: "العصر" },
  { key: "Maghrib", label: "المغرب" },
  { key: "Isha", label: "العشاء" },
];

const readCity = () => {
  try {
    const saved = localStorage.getItem("prayerCity");
    return SYRIA_CITIES.some((c) => c.id === saved) ? saved : "damascus";
  } catch (e) {
    return "damascus";
  }
};

const fmt12 = (t) => {
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  const suffix = h >= 12 ? "م" : "ص";
  const h12 = h % 12 || 12;
  return toAr(h12 + ":" + String(m).padStart(2, "0")) + " " + suffix;
};

const atToday = (t, addDays = 0) => {
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  return dayjs().startOf("day").add(addDays, "day").hour(h).minute(m).second(0);
};

const fetchTimings = async (city) => {
  const date = dayjs().format("DD-MM-YYYY");
  const url =
    "https://api.aladhan.com/v1/timings/" +
    date +
    "?latitude=" +
    city.lat +
    "&longitude=" +
    city.lng +
    "&method=" +
    METHOD;
  const res = await fetch(url);
  if (!res.ok) throw new Error("fetch failed");
  const json = await res.json();
  return json.data.timings;
};

const countdown = (target, now) => {
  const s = Math.max(0, target.diff(now, "second"));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return toAr([h, m, sec].map((x) => String(x).padStart(2, "0")).join(":"));
};

export default function PrayerTimes() {
  const [cityId, setCityId] = useState(readCity);
  const [now, setNow] = useState(dayjs());
  const city = SYRIA_CITIES.find((c) => c.id === cityId);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["prayerTimes", cityId, dayjs().format("YYYY-MM-DD")],
    queryFn: () => fetchTimings(city),
    staleTime: 1000 * 60 * 60,
  });

  useEffect(() => {
    const t = setInterval(() => setNow(dayjs()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleCity = (e) => {
    setCityId(e.target.value);
    try {
      localStorage.setItem("prayerCity", e.target.value);
    } catch (err) {}
  };

  let next = null;
  if (data) {
    const five = PRAYERS.filter((p) => !p.info);
    const upcoming = five.find((p) => atToday(data[p.key]).isAfter(now));
    next = upcoming
      ? { ...upcoming, at: atToday(data[upcoming.key]) }
      : { ...five[0], at: atToday(data.Fajr, 1) };
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="مواقيت الصلاة"
        subtitle={dayjs().format("YYYY/MM/DD")}
      />

      <TextField
        select
        size="small"
        label="المحافظة"
        value={cityId}
        onChange={handleCity}
        sx={{ minWidth: 220, mb: 3 }}
      >
        {SYRIA_CITIES.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {c.name}
          </MenuItem>
        ))}
      </TextField>

      {isLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {isError && (
        <Alert severity="error">
          تعذّر تحميل المواقيت، تحقق من اتصالك بالإنترنت.
        </Alert>
      )}

      {data && next && (
        <>
          <Paper
            sx={{
              p: 3,
              mb: 3,
              textAlign: "center",
              bgcolor: "primary.main",
              color: "#fff",
            }}
            elevation={2}
          >
            <Typography sx={{ opacity: 0.85 }}>الصلاة القادمة</Typography>
            <Typography sx={{ fontSize: 32, fontWeight: 700 }}>
              {next.label}
            </Typography>
            <Typography sx={{ fontSize: 18 }}>
              {fmt12(data[next.key])}
            </Typography>
            <Typography
              sx={{ fontSize: 28, fontWeight: 700, mt: 1, direction: "ltr" }}
            >
              {countdown(next.at, now)}
            </Typography>
          </Paper>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr 1fr",
                md: "repeat(3, 1fr)",
                lg: "repeat(6, 1fr)",
              },
              gap: 2,
            }}
          >
            {PRAYERS.map((p) => {
              const isNext = !p.info && p.key === next.key;
              return (
                <Paper
                  key={p.key}
                  elevation={2}
                  sx={{
                    p: 2.5,
                    textAlign: "center",
                    border: "2px solid",
                    borderColor: isNext ? "primary.main" : "transparent",
                  }}
                >
                  <Typography sx={{ color: "text.secondary", mb: 0.5 }}>
                    {p.label}
                  </Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 700 }}>
                    {fmt12(data[p.key])}
                  </Typography>
                  {isNext && (
                    <Chip
                      size="small"
                      color="primary"
                      label="القادمة"
                      sx={{ mt: 1 }}
                    />
                  )}
                </Paper>
              );
            })}
          </Box>

          <Typography sx={{ color: "text.secondary", fontSize: 13, mt: 3 }}>
            الأوقات محسوبة لمركز المحافظة، وقد تختلف دقائق قليلة عن مدينتك أو عن
            تقويم مسجدك.
          </Typography>
        </>
      )}
    </Box>
  );
}
