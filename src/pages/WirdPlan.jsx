import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  Alert,
  Divider,
  CircularProgress,
} from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import { db } from "../firebase";
import { getSurah, cleanAyahs } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import AyahPlayer from "../components/AyahPlayer";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const byDate = (a, b) =>
  (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);

function WirdItem({ wird: active, attempts }) {
  const navigate = useNavigate();
  const latest = attempts[0];

  const {
    data,
    isLoading: ayahsLoading,
    isError,
  } = useQuery({
    queryKey: ["surah", active.surah],
    queryFn: () => getSurah(active.surah),
  });

  const ayahs = data
    ? cleanAyahs(active.surah, data.ayahs).filter(
        (a) =>
          a.numberInSurah >= active.fromAyah &&
          a.numberInSurah <= active.toAyah,
      )
    : [];

  return (
    <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 1,
          mb: 2,
        }}
      >
        <Box>
          <Typography
            sx={{
              fontFamily: '"Amiri Quran", serif',
              fontSize: 30,
              lineHeight: 1.6,
            }}
          >
            {active.surahName}
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            {"الآيات " + ar(active.fromAyah) + " - " + ar(active.toAyah)}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {active.teacherName && (
            <Chip
              size="small"
              variant="outlined"
              color="primary"
              label={"المعلّم: " + active.teacherName}
            />
          )}
          <Chip size="small" color="primary" label={active.halaqaName} />
          {attempts.length > 0 && (
            <Chip
              size="small"
              label={"عدد المحاولات: " + ar(attempts.length)}
            />
          )}
        </Box>
      </Box>

      {active.note && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {"ملاحظة المعلّم: " + active.note}
        </Alert>
      )}

      <Divider sx={{ mb: 2 }} />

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
            .map((a) => a.text + " ﴿" + ar(a.numberInSurah) + "﴾")
            .join(" ")}
        </Typography>
      )}

      <Box sx={{ mb: 3 }}>
        <Typography sx={{ fontWeight: 600, fontSize: 14, mb: 0.75 }}>
          استمع إلى التلاوة وأنت تحفظ
        </Typography>
        <AyahPlayer
          surah={active.surah}
          from={active.fromAyah}
          to={active.toAyah}
          reciter="ar.alafasy"
          reciterName="مشاري العفاسي"
          selectable
          remember
        />
      </Box>

      <Divider sx={{ mb: 3 }} />

      {latest?.status === "pending" && (
        <Alert severity="info" sx={{ mb: 2 }}>
          تسميعك بانتظار تقييم المعلّم.
        </Alert>
      )}
      {latest?.status === "rejected" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {"لم يُقبل تسميعك." +
            (latest.feedback ? " ملاحظة المعلّم: " + latest.feedback : "")}
        </Alert>
      )}

      <Button
        variant="contained"
        size="large"
        startIcon={<MicIcon />}
        onClick={() => navigate("/my-recitations?wird=" + active.id)}
      >
        {latest?.status === "pending"
          ? "عرض تسميعي"
          : latest?.status === "rejected"
            ? "إعادة التسميع"
            : "انتقل للتسميع"}
      </Button>
    </Paper>
  );
}

export default function WirdPlan() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [wirds, setWirds] = useState([]);
  const [recitations, setRecitations] = useState([]);
  const [ready, setReady] = useState({ wirds: false, recitations: false });

  useEffect(() => {
    const onError = (k) => () => {
      showSnackbar("تعذّر تحميل البيانات.", "error");
      setReady((r) => ({ ...r, [k]: true }));
    };
    const u1 = onSnapshot(
      query(collection(db, "wirds"), where("studentId", "==", user.uid)),
      (s) => {
        setWirds(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady((r) => ({ ...r, wirds: true }));
      },
      onError("wirds"),
    );
    const u2 = onSnapshot(
      query(collection(db, "recitations"), where("studentId", "==", user.uid)),
      (s) => {
        setRecitations(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady((r) => ({ ...r, recitations: true }));
      },
      onError("recitations"),
    );
    return () => {
      u1();
      u2();
    };
  }, [user.uid]);

  const activeWirds = useMemo(
    () => wirds.filter((w) => w.status === "active").sort(byDate),
    [wirds],
  );

  if (!ready.wirds || !ready.recitations) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader title="خطة الحفظ" />

      {activeWirds.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <HourglassEmptyIcon color="primary" sx={{ fontSize: 52, mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            بانتظار معلّمك
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            سيحدد لك معلّمك الورد التالي لتبدأ بحفظه.
          </Typography>
        </Paper>
      )}

      {activeWirds.map((w) => (
        <WirdItem
          key={w.id}
          wird={w}
          attempts={recitations.filter((r) => r.wirdId === w.id).sort(byDate)}
        />
      ))}
    </Box>
  );
}
