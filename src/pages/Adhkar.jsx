import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import {
  Box, Typography, Paper, Tabs, Tab, LinearProgress, Button, IconButton,
  Chip, Tooltip, Alert, CircularProgress,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WbSunnyIcon from "@mui/icons-material/WbSunny";
import NightsStayIcon from "@mui/icons-material/NightsStay";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import TouchAppIcon from "@mui/icons-material/TouchApp";
import UndoIcon from "@mui/icons-material/Undo";
import { db } from "../firebase";
import { getSurah, cleanAyahs } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import { ADHKAR } from "../data/adhkarData";
import PageHeader from "../components/PageHeader";

const ar = (n) => Number(n).toLocaleString("ar-EG");

const TYPES = {
  morning: { label: "أذكار الصباح", icon: <WbSunnyIcon fontSize="small" /> },
  evening: { label: "أذكار المساء", icon: <NightsStayIcon fontSize="small" /> },
};

function QuranRef({ surah, from, to }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["surah", surah],
    queryFn: () => getSurah(surah),
  });

  if (isLoading) return <CircularProgress size={24} />;
  if (isError || !data) {
    return <Typography color="error">تعذّر تحميل الآيات، تحقق من اتصالك بالإنترنت.</Typography>;
  }

  const ayahs = cleanAyahs(surah, data.ayahs).filter(
    (a) => a.numberInSurah >= from && a.numberInSurah <= to
  );

  return (
    <Typography
      sx={{
        fontFamily: '"Amiri Quran", serif',
        fontSize: { xs: 24, md: 28 },
        lineHeight: 2.3,
      }}
    >
      {ayahs.map((a) => a.text + " ﴿" + ar(a.numberInSurah) + "﴾").join(" ")}
    </Typography>
  );
}

export default function Adhkar() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const today = dayjs().format("YYYY-MM-DD");
  const [type, setType] = useState(dayjs().hour() < 14 ? "morning" : "evening");
  const [counts, setCounts] = useState({ morning: {}, evening: {} });
  const [completed, setCompleted] = useState({ morning: false, evening: false });

  useEffect(() => {
    const unsubs = Object.keys(TYPES).map((t) =>
      onSnapshot(
        doc(db, "adhkarLogs", user.uid + "_" + today + "_" + t),
        (snap) => setCompleted((c) => ({ ...c, [t]: snap.exists() })),
        () => {}
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [user.uid, today]);

  const items = ADHKAR[type];
  const current = counts[type];
  const doneItems = items.filter((it) => (current[it.id] || 0) >= it.count).length;
  const percent = Math.round((doneItems / items.length) * 100);
  const allDone = doneItems === items.length;

  const tap = async (it) => {
    const value = current[it.id] || 0;
    if (value >= it.count) return;

    const next = { ...current, [it.id]: value + 1 };
    setCounts({ ...counts, [type]: next });

    const finished = items.every((x) => (next[x.id] || 0) >= x.count);
    if (finished && !completed[type]) {
      try {
        await setDoc(doc(db, "adhkarLogs", user.uid + "_" + today + "_" + type), {
          userId: user.uid,
          date: today,
          type,
          completedAt: serverTimestamp(),
        });
        showSnackbar("تقبّل الله، أتممت " + TYPES[type].label, "success");
      } catch (err) {
        showSnackbar("تعذّر حفظ الإتمام.", "error");
      }
    }
  };

  const undo = (it) => {
    const value = current[it.id] || 0;
    if (value <= 0) return;
    setCounts({ ...counts, [type]: { ...current, [it.id]: value - 1 } });
  };

  const reset = () => setCounts({ ...counts, [type]: {} });

  return (
    <Box sx={{ width: "100%" }}>
      <Typography variant="h5" sx={{ fontWeight: 500, mb: 3 }}>
        <PageHeader title="الأذكار"/>
      </Typography>
 <Paper sx={{ mb: 3 }} elevation={2}>
        <Tabs value={type} onChange={(_, v) => setType(v)} variant="fullWidth">
          {Object.entries(TYPES).map(([k, t]) => (
            <Tab
              key={k}
              sx={{fontSize:17}}
              value={k}
              icon={completed[k] ? <CheckCircleIcon color="success" fontSize="small" /> : t.icon}
              iconPosition="start"
              label={t.label}
            />
          ))}
        </Tabs>
      </Paper>

      <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
          <Typography sx={{ color: "text.secondary" }}>
            {"أنجزت " + ar(doneItems) + " من " + ar(items.length) + " ذكرًا"}
          </Typography>
          <Button size="med" color="inherit" startIcon={<RestartAltIcon />} onClick={reset}>
            إعادة
          </Button>
        </Box>
        <LinearProgress
          variant="determinate"
          value={percent}
          color={allDone ? "success" : "primary"}
          sx={{ height: 10, borderRadius: 5 }}
        />
      </Paper>

      {allDone && (
        <Alert severity="success" sx={{ mb: 3 }}>
          {"أتممت " + TYPES[type].label + "، تقبّل الله منك."}
        </Alert>
      )}

      {items.map((it) => {
        const value = current[it.id] || 0;
        const done = value >= it.count;
        return (
          <Paper
            key={it.id}
            elevation={2}
            sx={{
              mb: 2,
              p: 3,
              border: "1px solid",
              borderColor: done ? "success.main" : "transparent",
              opacity: done ? 0.75 : 1,
              transition: "all .2s",
            }}
          >
            {it.title && (
              <Typography sx={{ color: "primary.main", fontWeight: 700, mb: 1 }}>
                {it.title}
              </Typography>
            )}

            {it.refs ? (
              it.refs.map((r) => <QuranRef key={r.surah} {...r} />)
            ) : (
              <Typography
                sx={{
                  fontFamily: '"Amiri", serif',
                  fontSize: { xs: 22, md: 26 },
                  lineHeight: 2.2,
                }}
              >
                {it.text}
              </Typography>
            )}

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1.5,
                mt: 2.5,
                pt: 2,
                borderTop: "1px dashed",
                borderColor: "divider",
              }}
            >
              <Chip
                variant="outlined"
                label={
                  it.count === 1
                    ? "تُقرأ مرة واحدة"
                    : "التكرار المطلوب: " + ar(it.count) + " مرة"
                }
              />

              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Tooltip title="تراجع عن آخر ضغطة">
                  <span>
                    <IconButton size="small" onClick={() => undo(it)} disabled={value === 0}>
                      <UndoIcon />
                    </IconButton>
                  </span>
                </Tooltip>

                <Typography sx={{ fontSize: 15, fontWeight: 400, minWidth: 70, textAlign: "center" }}>
                  {ar(value) + " من " + ar(it.count)}
                </Typography>

                <Button
                  variant={done ? "outlined" : "contained"}
                  color={done ? "success" : "primary"}
                  size="large"
                  startIcon={done ? <CheckCircleIcon /> : <TouchAppIcon />}
                  onClick={() => tap(it)}
                  disabled={done}
                >
                  {done ? "تم" : it.count === 1 ? "تمّت القراءة" : "اضغط للعدّ"}
                </Button>
              </Box>
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}