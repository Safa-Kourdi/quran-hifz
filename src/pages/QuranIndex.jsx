import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  Card,
  CardActionArea,
  CircularProgress,
  Alert,
  Paper,
  Chip,
  Button,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { getSurahList, getFullQuran } from "../api/quran";
import PageHeader from "../components/PageHeader";
import { normalizeArabic, toWesternDigits } from "../utils/arabic";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const revelation = { Meccan: "مكية", Medinan: "مدنية" };
const MAX_RESULTS = 50;

const stripName = (s) =>
  normalizeArabic(s)
    .replace(/^سوره\s*/, "")
    .replace(/^ال\s*/, "");

const matchSurah = (name, surahs) => {
  const target = stripName(name);
  if (target.length < 2) return null;
  return (
    surahs.find((s) => stripName(s.name) === target) ||
    surahs.find((s) => stripName(s.name).includes(target)) ||
    null
  );
};

const parseReference = (q, surahs) => {
  const raw = toWesternDigits(q).trim();

  let m = raw.match(/^(\d{1,3})\s*[:\-/\s]\s*(\d{1,3})$/);
  if (m) {
    const s = surahs.find((x) => x.number === Number(m[1]));
    const n = Number(m[2]);
    return s && n >= 1 && n <= s.numberOfAyahs ? { surah: s, ayah: n } : null;
  }

  m = raw.match(/^(.+?)\s*[:\-/\s]?\s*(\d{1,3})$/);
  if (m) {
    const s = matchSurah(m[1], surahs);
    const n = Number(m[2]);
    return s && n >= 1 && n <= s.numberOfAyahs ? { surah: s, ayah: n } : null;
  }
  return null;
};

function SectionTitle({ children }) {
  return (
    <Typography sx={{ fontWeight: 700, fontSize: 18, mb: 2, mt: 1 }}>
      {children}
    </Typography>
  );
}

export default function QuranIndex() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["surahList"],
    queryFn: getSurahList,
  });
  const surahs = data || [];

  const hasQuery = deferred.trim().length > 0;
  const westernSearch = toWesternDigits(deferred).trim();
  const onlyDigits = /^\d+$/.test(westernSearch);
  const textQuery = normalizeArabic(deferred);

  const reference = useMemo(
    () => (hasQuery ? parseReference(deferred, surahs) : null),
    [hasQuery, deferred, surahs],
  );

  const filteredSurahs = useMemo(
    () =>
      surahs.filter(
        (s) =>
          !hasQuery ||
          normalizeArabic(s.name).includes(textQuery) ||
          String(s.number) === westernSearch,
      ),
    [surahs, hasQuery, textQuery, westernSearch],
  );

  const wantText =
    hasQuery && !reference && !onlyDigits && textQuery.length >= 2;

  const {
    data: full,
    isLoading: fullLoading,
    isError: fullError,
  } = useQuery({
    queryKey: ["fullQuran"],
    queryFn: getFullQuran,
    enabled: wantText,
  });

  const index = useMemo(() => {
    if (!full) return [];
    return (full.surahs || []).flatMap((s) =>
      s.ayahs.map((a) => {
        const text =
          a.numberInSurah === 1 && s.number !== 1 && s.number !== 9
            ? a.text.split(" ").slice(4).join(" ")
            : a.text;
        return {
          surah: s.number,
          surahName: s.name,
          n: a.numberInSurah,
          text,
          norm: normalizeArabic(text),
        };
      }),
    );
  }, [full]);

  const results = useMemo(
    () => (wantText ? index.filter((o) => o.norm.includes(textQuery)) : []),
    [wantText, index, textQuery],
  );

  const goAyah = (surah, ayah) => navigate("/quran/" + surah + "?ayah=" + ayah);

  const showSurahs = !hasQuery || filteredSurahs.length > 0;
  const ayahsDone = wantText && !fullLoading && !fullError;
  const nothingFound =
    hasQuery &&
    !reference &&
    filteredSurahs.length === 0 &&
    (!wantText || (ayahsDone && results.length === 0));

  return (
    <>
      <PageHeader title="المصحف الشريف" />
      <TextField
        fullWidth
        placeholder="ابحث عن سورة أو آية: اسم سورة، كلمة من آية، أو مرجع مثل ٢:٢٥٥"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 3, maxWidth: 640, bgcolor: "background.paper" }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
      />

      {isLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 6 }}>
          <CircularProgress />
        </Box>
      )}
      {isError && (
        <Alert severity="error">
          تعذّر تحميل قائمة السور، تحقق من اتصالك بالإنترنت.
        </Alert>
      )}

      {reference && (
        <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
          <Typography sx={{ mb: 1.5 }}>
            {"سورة " +
              reference.surah.name.replace(/^سُورَةُ\s*/, "") +
              "، الآية " +
              ar(reference.ayah)}
          </Typography>
          <Button
            variant="contained"
            onClick={() => goAyah(reference.surah.number, reference.ayah)}
          >
            انتقل إلى الآية
          </Button>
        </Paper>
      )}

      {hasQuery && onlyDigits && !reference && filteredSurahs.length === 0 && (
        <Alert severity="info" sx={{ mb: 3 }}>
          للوصول لآية اكتب رقم السورة ثم الآية، مثل ٢:٢٥٥.
        </Alert>
      )}

      {!isLoading && !isError && showSurahs && (
        <>
          {hasQuery && (
            <SectionTitle>
              {"السور (" + ar(filteredSurahs.length) + ")"}
            </SectionTitle>
          )}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                lg: "repeat(3, 1fr)",
              },
              gap: 2,
              mb: 4,
            }}
          >
            {filteredSurahs.map((s) => (
              <Card key={s.number} variant="outlined">
                <CardActionArea
                  onClick={() => navigate("/quran/" + s.number)}
                  sx={{
                    p: 2,
                    display: "flex",
                    alignItems: "center",
                    gap: 2,
                    justifyContent: "flex-start",
                  }}
                >
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: "50%",
                      flexShrink: 0,
                      bgcolor: "primary.main",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                    }}
                  >
                    {ar(s.number)}
                  </Box>
                  <Box>
                    <Typography
                      sx={{ fontFamily: '"Amiri Quran", serif', fontSize: 22 }}
                    >
                      {s.name}
                    </Typography>
                    <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
                      {revelation[s.revelationType] +
                        " · " +
                        ar(s.numberOfAyahs) +
                        " آية"}
                    </Typography>
                  </Box>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </>
      )}

      {wantText && fullLoading && (
        <Box sx={{ textAlign: "center", mt: 2, mb: 4 }}>
          <CircularProgress size={28} />
          <Typography sx={{ color: "text.secondary", mt: 1.5 }}>
            جارٍ تحميل نص القرآن للبحث في الآيات (مرة واحدة فقط)...
          </Typography>
        </Box>
      )}

      {wantText && fullError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          تعذّر تحميل نص القرآن للبحث في الآيات، تحقق من اتصالك بالإنترنت.
        </Alert>
      )}

      {ayahsDone && results.length > 0 && (
        <>
          <SectionTitle>
            {results.length > MAX_RESULTS
              ? "الآيات (أول " +
                ar(MAX_RESULTS) +
                " من " +
                ar(results.length) +
                ")"
              : "الآيات (" + ar(results.length) + ")"}
          </SectionTitle>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {results.slice(0, MAX_RESULTS).map((o) => (
              <Card key={o.surah + ":" + o.n} variant="outlined">
                <CardActionArea
                  onClick={() => goAyah(o.surah, o.n)}
                  sx={{ p: 2 }}
                >
                  <Chip
                    size="small"
                    color="primary"
                    label={o.surahName + " · الآية " + ar(o.n)}
                    sx={{ mb: 1 }}
                  />
                  <Typography
                    sx={{
                      fontFamily: '"Amiri Quran", serif',
                      fontSize: 22,
                      lineHeight: 2,
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {o.text}
                  </Typography>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </>
      )}

      {nothingFound && (
        <Typography sx={{ color: "text.secondary", mt: 2 }}>
          لا توجد نتائج مطابقة.
        </Typography>
      )}
    </>
  );
}
