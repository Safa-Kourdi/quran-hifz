import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  Alert,
  Divider,
  Chip,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { db } from "../firebase";
import { getSurah, cleanAyahs } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const INTERVALS = [1, 3, 7, 14, 30, 60, 90];
const MAX_LEVEL = INTERVALS.length - 1;

export default function Review() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, "progress"),
      where("studentId", "==", user.uid),
    );
    return onSnapshot(
      q,
      (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل المراجعات.", "error");
        setLoading(false);
      },
    );
  }, [user.uid]);

  const now = Date.now();
  const due = items
    .filter((i) => i.nextReview && i.nextReview.toMillis() <= now)
    .sort((a, b) => a.nextReview.toMillis() - b.nextReview.toMillis());
  const upcoming = items
    .filter((i) => i.nextReview && i.nextReview.toMillis() > now)
    .sort((a, b) => a.nextReview.toMillis() - b.nextReview.toMillis());
  const current = due[0];

  const {
    data,
    isLoading: ayahsLoading,
    isError,
  } = useQuery({
    queryKey: ["surah", current?.surah],
    queryFn: () => getSurah(current.surah),
    enabled: !!current && revealed,
  });

  const ayahs = data
    ? cleanAyahs(current.surah, data.ayahs).filter(
        (a) =>
          a.numberInSurah >= current.fromAyah &&
          a.numberInSurah <= current.toAyah,
      )
    : [];

  const rate = async (rating) => {
    const level = current.level ?? 0;
    const newLevel =
      rating === "good"
        ? Math.min(level + 1, MAX_LEVEL)
        : rating === "hard"
          ? level
          : 0;
    const days = INTERVALS[newLevel];

    setSaving(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "progress", current.id), {
        level: newLevel,
        status: newLevel >= MAX_LEVEL ? "mastered" : "reviewing",
        lastReviewed: serverTimestamp(),
        nextReview: Timestamp.fromDate(
          dayjs().add(days, "day").startOf("day").toDate(),
        ),
      });
      batch.set(doc(collection(db, "reviews")), {
        studentId: user.uid,
        progressId: current.id,
        surah: current.surah,
        surahName: current.surahName,
        rating,
        levelBefore: level,
        levelAfter: newLevel,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setRevealed(false);
    } catch (err) {
      showSnackbar("تعذّر حفظ التقييم، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="المراجعة"
        actions={
          due.length > 0 && (
            <Chip color="primary" label={"المتبقي اليوم: " + ar(due.length)} />
          )
        }
      />

      {!current && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <CheckCircleIcon color="success" sx={{ fontSize: 56, mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            لا توجد مراجعات مستحقة الآن{" "}
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            {items.length === 0
              ? "ابدأ بإضافة ورد من صفحة خطة الحفظ لتظهر هنا مراجعاتك."
              : `المراجعة القادمة: ${dayjs(upcoming[0].nextReview.toDate()).format("YYYY/MM/DD")}،  ${upcoming[0].surahName}.`}
          </Typography>
        </Paper>
      )}

      {current && (
        <Paper sx={{ p: 3 }} elevation={2}>
          <Typography
            sx={{
              fontFamily: '"Amiri Quran", serif',
              fontSize: 28,
              lineHeight: 1.6,
            }}
          >
            {current.surahName}
          </Typography>
          <Typography sx={{ color: "text.secondary", mb: 2 }}>
            الآيات {ar(current.fromAyah)} - {ar(current.toAyah)} · المستوى{" "}
            {ar(current.level ?? 0)}
          </Typography>
          <Divider sx={{ mb: 3 }} />

          {!revealed ? (
            <Box sx={{ textAlign: "center", py: 3 }}>
              <Typography sx={{ color: "text.secondary", mb: 3 }}>
                اقرأ المقطع من حفظك أولًا، ثم اضغط لإظهار الآيات والتحقق.
              </Typography>
              <Button
                variant="contained"
                size="large"
                startIcon={<VisibilityIcon />}
                onClick={() => setRevealed(true)}
              >
                إظهار الآيات
              </Button>
            </Box>
          ) : (
            <>
              {ayahsLoading && (
                <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                  <CircularProgress />
                </Box>
              )}
              {isError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  تعذّر تحميل الآيات، تحقق من اتصالك بالإنترنت.
                </Alert>
              )}
              {ayahs.length > 0 && (
                <Typography
                  sx={{
                    fontFamily: '"Amiri Quran", serif',
                    fontSize: { xs: 24, md: 30 },
                    lineHeight: 2.3,
                    mb: 3,
                  }}
                >
                  {ayahs
                    .map((a) => `${a.text} ﴿${ar(a.numberInSurah)}﴾`)
                    .join(" ")}
                </Typography>
              )}

              <Typography sx={{ fontWeight: 700, mb: 1.5 }}>
                كيف كان حفظك؟
              </Typography>
              <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
                <Button
                  variant="contained"
                  color="success"
                  disabled={saving}
                  onClick={() => rate("good")}
                >
                  أتقنتها
                </Button>
                <Button
                  variant="outlined"
                  disabled={saving}
                  onClick={() => rate("hard")}
                >
                  تحتاج تثبيت
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  disabled={saving}
                  onClick={() => rate("forgot")}
                >
                  نسيتها
                </Button>
              </Box>
            </>
          )}
        </Paper>
      )}
    </Box>
  );
}
