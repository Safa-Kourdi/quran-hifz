import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  CircularProgress,
  LinearProgress,
  useTheme,
} from "@mui/material";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import ReplayIcon from "@mui/icons-material/Replay";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import { COLORS, LEVEL_COLORS } from "../config/colors";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const DAYS = 14;
const MAX_LEVEL = 6;

const dayKey = (d) => dayjs(d).format("YYYY-MM-DD");
const toDate = (ts) => (ts?.toDate ? ts.toDate() : null);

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

export default function Stats() {
  const theme = useTheme();
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [progress, setProgress] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [ready, setReady] = useState({ progress: false, reviews: false });
  const [quizResults, setQuizResults] = useState([]);

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "quizResults"), where("studentId", "==", user.uid)),
      (s) => setQuizResults(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {},
    );
  }, [user.uid]);

  const quizAvg = quizResults.length
    ? Math.round(
        (quizResults.reduce((s, r) => s + r.score / r.total, 0) /
          quizResults.length) *
          100,
      )
    : 0;
  useEffect(() => {
    const onError = () => showSnackbar("تعذّر تحميل الإحصائيات.", "error");
    const unsub1 = onSnapshot(
      query(collection(db, "progress"), where("studentId", "==", user.uid)),
      (snap) => {
        setProgress(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady((r) => ({ ...r, progress: true }));
      },
      onError,
    );
    const unsub2 = onSnapshot(
      query(collection(db, "reviews"), where("studentId", "==", user.uid)),
      (snap) => {
        setReviews(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady((r) => ({ ...r, reviews: true }));
      },
      onError,
    );
    return () => {
      unsub1();
      unsub2();
    };
  }, [user.uid]);

  const stats = useMemo(() => {
    const ayahsOf = (p) => p.toAyah - p.fromAyah + 1;
    const totalAyahs = progress.reduce((sum, p) => sum + ayahsOf(p), 0);
    const mastered = progress.filter(
      (p) => p.status === "mastered" || (p.level ?? 0) >= MAX_LEVEL,
    ).length;

    const memorizedByDay = {};
    const reviewsByDay = {};
    const active = new Set();

    progress.forEach((p) => {
      const d = toDate(p.memorizedAt);
      if (!d) return;
      const k = dayKey(d);
      memorizedByDay[k] = (memorizedByDay[k] || 0) + ayahsOf(p);
      active.add(k);
    });
    reviews.forEach((r) => {
      const d = toDate(r.createdAt);
      if (!d) return;
      const k = dayKey(d);
      reviewsByDay[k] = (reviewsByDay[k] || 0) + 1;
      active.add(k);
    });

    let streak = 0;
    let cursor = active.has(dayKey(dayjs()))
      ? dayjs()
      : dayjs().subtract(1, "day");
    while (active.has(dayKey(cursor))) {
      streak += 1;
      cursor = cursor.subtract(1, "day");
    }

    const chart = Array.from({ length: DAYS }, (_, i) => {
      const d = dayjs().subtract(DAYS - 1 - i, "day");
      const k = dayKey(d);
      return {
        label: d.format("MM/DD"),
        حفظ: memorizedByDay[k] || 0,
        مراجعة: reviewsByDay[k] || 0,
      };
    });

    const levels = Array.from({ length: MAX_LEVEL + 1 }, (_, lvl) => ({
      level: lvl,
      count: progress.filter((p) => (p.level ?? 0) === lvl).length,
    }));
    return { totalAyahs, mastered, streak, chart, levels };
  }, [progress, reviews]);

  if (!ready.progress || !ready.reviews) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <Typography variant="h5" sx={{ mb: 3, fontWeight: 500 }}>
        <PageHeader title="إحصائياتي" />
      </Typography>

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
          value={ar(stats.totalAyahs)}
          color={COLORS.memorized}
        />
        <StatCard
          icon={<ReplayIcon />}
          label="مراجعة منجزة"
          value={ar(reviews.length)}
          color={COLORS.reviews}
        />
        <StatCard
          icon={<LocalFireDepartmentIcon />}
          label="أيام متتالية"
          value={ar(stats.streak)}
          color={COLORS.streak}
        />
        <StatCard
          icon={<EmojiEventsIcon />}
          label="مقطع متقن"
          value={ar(stats.mastered)}
          color={COLORS.mastered}
        />
      </Box>

      <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
        <Typography sx={{ mb: 2 }}>النشاط خلال آخر {ar(DAYS)} يومًا</Typography>
        <Box sx={{ width: "100%", height: 320, direction: "ltr" }}>
          <ResponsiveContainer>
            <BarChart data={stats.chart}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend
                formatter={(value) => (
                  <span style={{ padding: "0 8px" }}>{value}</span>
                )}
              />
              <Bar
                dataKey="حفظ"
                fill={COLORS.memorized}
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="مراجعة"
                fill={COLORS.reviews}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      </Paper>
      <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
        <Typography sx={{ mb: 2 }}>
          {"نتائج الواجبات" +
            (quizResults.length ? " (المتوسط " + ar(quizAvg) + "%)" : "")}
        </Typography>
        {quizResults.length === 0 ? (
          <Typography sx={{ color: "text.secondary" }}>
            لم تحل أي واجب بعد.
          </Typography>
        ) : (
          quizResults.map((r) => (
            <Box
              key={r.id}
              sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1.5 }}
            >
              <Typography sx={{ width: 140, fontSize: 14 }}>
                {r.quizTitle}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={(r.score / r.total) * 100}
                sx={{ flexGrow: 1, height: 10, borderRadius: 5 }}
              />
              <Typography sx={{ width: 50, fontSize: 14, textAlign: "left" }}>
                {ar(r.score) + "/" + ar(r.total)}
              </Typography>
            </Box>
          ))
        )}
      </Paper>
      <Paper sx={{ p: 3 }} elevation={2}>
        <Typography sx={{ mb: 2 }}>توزيع المقاطع حسب المستوى</Typography>
        {progress.length === 0 ? (
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد مقاطع بعد، ابدأ بخطة الحفظ لتظهر إحصائياتك هنا.
          </Typography>
        ) : (
          stats.levels.map((l) => (
            <Box
              key={l.level}
              sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1.5 }}
            >
              <Typography sx={{ width: 90, fontSize: 14 }}>
                {l.level === MAX_LEVEL ? "متقن" : `المستوى ${ar(l.level)}`}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={(l.count / progress.length) * 100}
                sx={{
                  flexGrow: 1,
                  height: 10,
                  borderRadius: 5,
                  bgcolor: "#efe6dc",
                  "& .MuiLinearProgress-bar": {
                    borderRadius: 5,
                    bgcolor: LEVEL_COLORS[l.level],
                  },
                }}
              />

              <Typography sx={{ width: 30, fontSize: 14, textAlign: "left" }}>
                {ar(l.count)}
              </Typography>
            </Box>
          ))
        )}
      </Paper>
    </Box>
  );
}
