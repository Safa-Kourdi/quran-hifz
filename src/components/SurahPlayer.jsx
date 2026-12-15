import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Typography,
  Paper,
  Button,
  IconButton,
  MenuItem,
  FormControlLabel,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  CircularProgress,
  Alert,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import CloseIcon from "@mui/icons-material/Close";
import { getSurahAudio, getReciters } from "../api/quran";
import FormField from "./FormField";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const REPEATS = [1, 3, 5, 10];
const STORAGE_KEY = "preferredReciter";

const readSaved = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch (e) {
    return null;
  }
};

const saveChoice = (v) => {
  try {
    localStorage.setItem(STORAGE_KEY, v);
  } catch (e) {}
};

const urlOf = (a, reciter) =>
  a.audio ||
  "https://cdn.islamic.network/quran/audio/128/" +
    reciter +
    "/" +
    a.number +
    ".mp3";

export default function SurahPlayer({ surah, request, onAyahChange, onClose }) {
  const audioRef = useRef(null);
  const playingRef = useRef(false);
  const repeatLeft = useRef(1);
  const pending = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [repeat, setRepeat] = useState(1);
  const [single, setSingle] = useState(false);
  const [reciter, setReciter] = useState(() => readSaved() || "ar.alafasy");

  const { data: reciterList = [] } = useQuery({
    queryKey: ["reciters"],
    queryFn: getReciters,
  });

  const sortedReciters = useMemo(
    () => [...reciterList].sort((a, b) => a.name.localeCompare(b.name, "ar")),
    [reciterList],
  );

  useEffect(() => {
    if (
      sortedReciters.length &&
      !sortedReciters.some((r) => r.identifier === reciter)
    ) {
      const fallback =
        sortedReciters.find((r) => r.identifier === "ar.alafasy") ||
        sortedReciters[0];
      setReciter(fallback.identifier);
    }
  }, [sortedReciters]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["surahAudio", surah, reciter],
    queryFn: () => getSurahAudio(surah, reciter),
  });

  const ayahs = data?.ayahs ?? [];
  const current = ayahs[index];
  const src = current ? urlOf(current, reciter) : "";

  const setIntent = (v) => {
    playingRef.current = v;
    setPlaying(v);
  };

  const playNow = () => {
    const el = audioRef.current;
    if (el) el.play().catch(() => setIntent(false));
  };

  const apply = () => {
    if (!pending.current || ayahs.length === 0) return;
    const i = ayahs.findIndex((a) => a.numberInSurah === pending.current.ayah);
    pending.current = null;
    if (i === -1) return;
    repeatLeft.current = repeat;
    setStarted(true);
    setIntent(true);
    if (i === index) {
      const el = audioRef.current;
      if (el) el.currentTime = 0;
      playNow();
    } else {
      setIndex(i);
    }
  };

  useEffect(() => {
    if (request) {
      pending.current = request;
      apply();
    }
  }, [request?.nonce]);

  useEffect(() => {
    apply();
  }, [ayahs.length]);

  useEffect(() => {
    if (src && playingRef.current) playNow();
  }, [src]);

  useEffect(() => {
    onAyahChange(started && ayahs[index] ? ayahs[index].numberInSurah : null);
  }, [started, index, ayahs.length]);

  const toggle = () => {
    const el = audioRef.current;
    if (!el || !src) return;
    if (playingRef.current) {
      setIntent(false);
      el.pause();
    } else {
      setStarted(true);
      setIntent(true);
      playNow();
    }
  };

  const goTo = (i) => {
    repeatLeft.current = repeat;
    setStarted(true);
    setIntent(true);
    if (i === index) {
      const el = audioRef.current;
      if (el) el.currentTime = 0;
      playNow();
    } else {
      setIndex(i);
    }
  };

  const changeReciter = (v) => {
    setReciter(v);
    saveChoice(v);
  };

  const changeRepeat = (v) => {
    setRepeat(v);
    repeatLeft.current = v;
  };
  const handleEnded = () => {
    if (repeatLeft.current > 1) {
      repeatLeft.current -= 1;
      const el = audioRef.current;
      if (el) el.currentTime = 0;
      playNow();
      return;
    }
    repeatLeft.current = repeat;
    if (single) {
      setIntent(false);
      return;
    }
    if (index < ayahs.length - 1) {
      setIndex(index + 1);
    } else {
      setIntent(false);
      setStarted(false);
      setIndex(0);
    }
  };

  return (
    <Paper
      elevation={8}
      sx={{
        p: 2,
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onEnded={handleEnded}
        onError={() => setIntent(false)}
      />

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 1.5,
        }}
      >
        <Typography sx={{ fontWeight: 700 }}>المشغّل الصوتي</Typography>
        <IconButton size="small" onClick={onClose} aria-label="إغلاق">
          <CloseIcon />
        </IconButton>
      </Box>

      <FormField
        select
        label="القارئ"
        name="player-reciter"
        size="small"
        required={false}
        value={
          sortedReciters.some((r) => r.identifier === reciter) ? reciter : ""
        }
        onChange={(e) => changeReciter(e.target.value)}
      >
        {sortedReciters.map((r) => (
          <MenuItem key={r.identifier} value={r.identifier}>
            {r.name}
          </MenuItem>
        ))}
      </FormField>

      {isLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
          <CircularProgress size={26} />
        </Box>
      )}

      {isError && (
        <Alert severity="warning">
          تعذّر تحميل الصوت، تحقق من اتصالك بالإنترنت أو جرّب قارئًا آخر.
        </Alert>
      )}

      {current && (
        <>
          <Typography sx={{ color: "text.secondary", mb: 1.5 }}>
            {"الآية " + ar(current.numberInSurah) + " من " + ar(ayahs.length)}
          </Typography>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
              mb: 2,
            }}
          >
            <Button
              size="small"
              color="inherit"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
            >
              السابقة
            </Button>
            <Button
              variant="contained"
              startIcon={playing ? <PauseIcon /> : <PlayArrowIcon />}
              onClick={toggle}
            >
              {playing ? "إيقاف مؤقت" : "تشغيل"}
            </Button>
            <Button
              size="small"
              color="inherit"
              disabled={index >= ayahs.length - 1}
              onClick={() => goTo(index + 1)}
            >
              التالية
            </Button>
          </Box>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            <Typography sx={{ fontSize: 14 }}>تكرار كل آية:</Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              value={repeat}
              onChange={(_, v) => v && changeRepeat(v)}
            >
              {REPEATS.map((n) => (
                <ToggleButton key={n} value={n}>
                  {ar(n) + "×"}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>

          <FormControlLabel
            sx={{ mt: 1 }}
            control={
              <Switch
                checked={single}
                onChange={(e) => setSingle(e.target.checked)}
              />
            }
            label="آية واحدة فقط (لا تكمل للتالية)"
          />
        </>
      )}
    </Paper>
  );
}
