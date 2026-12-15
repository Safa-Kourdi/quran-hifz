import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Chip,
  CircularProgress,
  Alert,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
} from "@mui/material";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ReplayIcon from "@mui/icons-material/Replay";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import WirdCard from "../components/WirdCard"

const ar = (n) => Number(n).toLocaleString("ar-EG");
const MAX_LEVEL = 6;

const RATINGS = {
  good: { label: "أتقنها", color: "success" },
  hard: { label: "تحتاج تثبيت", color: "warning" },
  forgot: { label: "نسيها", color: "error" },
};

function StatCard({ icon, label, value, color }) {
  return (
    <Paper
      sx={{ p: 3, display: "flex", alignItems: "center", gap: 2 }}
      elevation={2}
    >
      <Box
        sx={{
          width: 52,
          height: 52,
          borderRadius: 2,
          flexShrink: 0,
          bgcolor: color,
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </Box>
      <Box>
        <Typography sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.2 }}>
          {value}
        </Typography>
        <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

export default function StudentDetail() {
  const { studentId } = useParams();
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [status, setStatus] = useState("loading");
  const [student, setStudent] = useState(null);
  const [progress, setProgress] = useState([]);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const unsubs = [];

    (async () => {
      try {
        const hs = await getDocs(
          query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
        );
        const allowed = hs.docs.some((d) =>
          (d.data().studentIds || []).includes(studentId),
        );
        if (cancelled) return;
        if (!allowed) {
          setStatus("denied");
          return;
        }

        const sSnap = await getDoc(doc(db, "users", studentId));
        if (cancelled) return;
        setStudent(sSnap.exists() ? sSnap.data() : null);

        const onError = () =>
          showSnackbar("تعذّر تحميل بيانات الطالب.", "error");
        unsubs.push(
          onSnapshot(
            query(
              collection(db, "progress"),
              where("studentId", "==", studentId),
            ),
            (s) => setProgress(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
            onError,
          ),
        );
        unsubs.push(
          onSnapshot(
            query(
              collection(db, "reviews"),
              where("studentId", "==", studentId),
            ),
            (s) => setReviews(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
            onError,
          ),
        );
        setStatus("ok");
      } catch (err) {
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [studentId, user.uid]);

  const { groups, totalAyahs, mastered, dueCount } = useMemo(() => {
    const now = Date.now();
    const map = new Map();
    progress.forEach((p) => {
      if (!map.has(p.surah))
        map.set(p.surah, { surah: p.surah, name: p.surahName, segments: [] });
      map.get(p.surah).segments.push(p);
    });
    const groups = [...map.values()].sort((a, b) => a.surah - b.surah);
    groups.forEach((g) => {
      g.segments.sort((a, b) => a.fromAyah - b.fromAyah);
      g.ayahs = g.segments.reduce((s, p) => s + p.toAyah - p.fromAyah + 1, 0);
    });
    return {
      groups,
      totalAyahs: groups.reduce((s, g) => s + g.ayahs, 0),
      mastered: progress.filter((p) => (p.level ?? 0) >= MAX_LEVEL).length,
      dueCount: progress.filter(
        (p) => p.nextReview && p.nextReview.toMillis() <= now,
      ).length,
    };
  }, [progress]);

  const recentReviews = useMemo(
    () =>
      [...reviews]
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
        )
        .slice(0, 10),
    [reviews],
  );

  if (status === "loading") {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (status === "denied" || status === "error") {
    return (
      <Box sx={{ width: "100%" }}>
        <PageHeader title="سجل الطالب" />
        <Alert severity={status === "denied" ? "warning" : "error"}>
          {status === "denied"
            ? "هذا الطالب ليس ضمن حلقاتك."
            : "تعذّر تحميل بيانات الطالب، يرجى المحاولة مرة أخرى."}
        </Alert>
      </Box>
    );
  }

  const now = Date.now();

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title={student?.name || "سجل الطالب"}
        subtitle="سجل الحفظ والمراجعة"
      />
      <WirdCard studentId={studentId} studentName={student?.name} />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            lg: "repeat(4, 1fr)",
          },
          gap: 2,
          mb: 3,
        }}
      >
        <StatCard
          icon={<MenuBookIcon />}
          label="آية محفوظة"
          value={ar(totalAyahs)}
          color="primary.main"
        />
        <StatCard
          icon={<EmojiEventsIcon />}
          label="مقطع متقن"
          value={ar(mastered)}
          color="success.main"
        />
        <StatCard
          icon={<ScheduleIcon />}
          label="مراجعة مستحقة"
          value={ar(dueCount)}
          color="#d9822b"
        />
        <StatCard
          icon={<ReplayIcon />}
          label="مراجعة منجزة"
          value={ar(reviews.length)}
          color="secondary.main"
        />
      </Box>

      <Typography sx={{ fontWeight: 700, fontSize: 18, mb: 2 }}>
        المحفوظات
      </Typography>

      {groups.length === 0 && (
        <Paper sx={{ p: 4, textAlign: "center", mb: 3 }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لم يسجّل الطالب أي حفظ بعد.
          </Typography>
        </Paper>
      )}

      {groups.map((g) => (
        <Paper key={g.surah} sx={{ p: 3, mb: 2 }} elevation={2}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
              mb: 2,
            }}
          >
            <Typography
              sx={{ fontFamily: '"Amiri Quran", serif', fontSize: 26 }}
            >
              {g.name}
            </Typography>
            <Chip color="primary" size="small" label={ar(g.ayahs) + " آية"} />
          </Box>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {g.segments.map((p) => {
              const level = p.level ?? 0;
              const due = p.nextReview && p.nextReview.toMillis() <= now;
              return (
                <Box
                  key={p.id}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1,
                    p: 1.5,
                    borderRadius: 2,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography sx={{ fontWeight: 600 }}>
                    {"الآيات " + ar(p.fromAyah) + " - " + ar(p.toAyah)}
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      gap: 1,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <Chip
                      size="small"
                      color={level >= MAX_LEVEL ? "success" : "default"}
                      label={
                        level >= MAX_LEVEL ? "متقن" : "المستوى " + ar(level)
                      }
                    />
                    {due ? (
                      <Chip
                        size="small"
                        color="warning"
                        label="المراجعة مستحقة"
                      />
                    ) : (
                      p.nextReview && (
                        <Typography
                          sx={{ fontSize: 13, color: "text.secondary" }}
                        >
                          {"المراجعة: " +
                            dayjs(p.nextReview.toDate()).format("YYYY/MM/DD")}
                        </Typography>
                      )
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Paper>
      ))}

      <Typography sx={{ fontWeight: 700, fontSize: 18, mt: 4, mb: 2 }}>
        آخر المراجعات
      </Typography>

      {recentReviews.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد مراجعات بعد.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} elevation={2}>
          <Table>
            <TableHead>
              <TableRow sx={{ "& th": { fontWeight: 700 } }}>
                <TableCell>التاريخ</TableCell>
                <TableCell>السورة</TableCell>
                <TableCell align="center">التقييم</TableCell>
                <TableCell align="center">المستوى</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentReviews.map((r) => {
                const rating = RATINGS[r.rating] || {
                  label: r.rating,
                  color: "default",
                };
                return (
                  <TableRow key={r.id} hover>
                    <TableCell>
                      {r.createdAt?.toDate
                        ? dayjs(r.createdAt.toDate()).format("YYYY/MM/DD")
                        : "—"}
                    </TableCell>
                    <TableCell>{r.surahName}</TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        color={rating.color}
                        label={rating.label}
                      />
                    </TableCell>
                    <TableCell align="center">
                      {ar(r.levelBefore) + " ← " + ar(r.levelAfter)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
