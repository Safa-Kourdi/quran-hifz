import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Typography,
  Button,
  Chip,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  CircularProgress,
  Alert,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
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

export default function AyahPlayer({
  surah,
  from,
  to,
  reciter,
  reciterName,
  selectable = false,
  remember = false,
}) {
  const audioRef = useRef(null);
  const playingRef = useRef(false);
  const repeatLeft = useRef(1);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [repeat, setRepeat] = useState(1);
  const [chosen, setChosen] = useState(
    () => (selectable && remember ? readSaved() : null) || reciter,
  );

  const activeReciter = selectable ? chosen : reciter;

  const { data: reciterList = [] } = useQuery({
    queryKey: ["reciters"],
    queryFn: getReciters,
    enabled: selectable,
  });

  const sortedReciters = useMemo(
    () => [...reciterList].sort((a, b) => a.name.localeCompare(b.name, "ar")),
    [reciterList],
  );

  useEffect(() => {
    if (
      selectable &&
      sortedReciters.length &&
      !sortedReciters.some((r) => r.identifier === chosen)
    ) {
      setChosen(reciter);
    }
  }, [sortedReciters]);

  const showSelect = selectable && sortedReciters.length > 0;
  const activeName =
    sortedReciters.find((r) => r.identifier === activeReciter)?.name ||
    (activeReciter === reciter ? reciterName : "") ||
    activeReciter;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["surahAudio", surah, activeReciter],
    queryFn: () => getSurahAudio(surah, activeReciter),
    enabled: !!activeReciter,
  });

  const ayahs = useMemo(
    () =>
      data
        ? data.ayahs.filter(
            (a) => a.numberInSurah >= from && a.numberInSurah <= to,
          )
        : [],
    [data, from, to],
  );
  const current = ayahs[index];
  const src = current ? urlOf(current, activeReciter) : "";

  const setIntent = (v) => {
    playingRef.current = v;
    setPlaying(v);
  };

  const playNow = () => {
    const el = audioRef.current;
    if (el) el.play().catch(() => setIntent(false));
  };

  useEffect(() => {
    setIndex(0);
    setIntent(false);
    repeatLeft.current = repeat;
    audioRef.current?.pause();
  }, [surah, from, to, activeReciter]);

  useEffect(() => {
    if (src && playingRef.current) playNow();
  }, [src]);

  const changeReciter = (value) => {
    setChosen(value);
    if (remember) saveChoice(value);
  };

  const goTo = (i, autoplay) => {
    repeatLeft.current = repeat;
    const shouldPlay = autoplay ?? playingRef.current;
    if (i === index) {
      const el = audioRef.current;
      if (el) el.currentTime = 0;
      if (shouldPlay) {
        setIntent(true);
        playNow();
      }
      return;
    }
    setIntent(shouldPlay);
    setIndex(i);
  };

  const toggle = () => {
    const el = audioRef.current;
    if (!el || !src) return;
    if (playingRef.current) {
      setIntent(false);
      el.pause();
    } else {
      setIntent(true);
      playNow();
    }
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
    if (index < ayahs.length - 1) {
      setIndex(index + 1);
    } else {
      setIntent(false);
      setIndex(0);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
        <CircularProgress size={26} />
      </Box>
    );
  }

  if (isError || ayahs.length === 0) {
    return (
      <Box>
        {showSelect && (
          <FormField
            select
            label="القارئ"
            name="reciter"
            size="small"
            required={false}
            value={activeReciter}
            onChange={(e) => changeReciter(e.target.value)}
          >
            {sortedReciters.map((r) => (
              <MenuItem key={r.identifier} value={r.identifier}>
                {r.name}
              </MenuItem>
            ))}
          </FormField>
        )}
        <Alert severity="warning">
          تعذّر تحميل الصوت، تحقق من اتصالك بالإنترنت أو جرّب قارئًا آخر.
        </Alert>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2,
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

      {showSelect && (
        <FormField
          select
          label="اختر القارئ"
          name="reciter"
          size="small"
          required={false}
          value={activeReciter}
          onChange={(e) => changeReciter(e.target.value)}
        >
          {sortedReciters.map((r) => (
            <MenuItem key={r.identifier} value={r.identifier}>
              {r.name}
            </MenuItem>
          ))}
        </FormField>
      )}

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
          mb: 1.5,
        }}
      >
        {!showSelect && (
          <Typography sx={{ fontWeight: 600 }}>
            {"القارئ: " + activeName}
          </Typography>
        )}
        <Typography sx={{ color: "text.secondary" }}>
          {"الآية " +
            ar(current.numberInSurah) +
            " (" +
            ar(index + 1) +
            " من " +
            ar(ayahs.length) +
            ")"}
        </Typography>
      </Box>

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
          الآية السابقة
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
          الآية التالية
        </Button>
      </Box>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap",
          mb: 2,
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


      <Box
        sx={{
          display: "flex",
          gap: 0.75,
          flexWrap: "wrap",
          maxHeight: 120,
          overflowY: "auto",
        }}
      >
        {ayahs.map((a, i) => (
          <Chip
            key={a.number}
            size="small"
            label={ar(a.numberInSurah)}
            color={i === index ? "primary" : "default"}
            onClick={() => goTo(i, true)}
          />
        ))}
      </Box>
    </Box>
  );
}
