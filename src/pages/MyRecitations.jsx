import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  Alert,
  CircularProgress,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import { db } from "../firebase";
import { uploadAudio } from "../api/cloudinary";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import Recorder from "../components/Recorder";
import RecitationStatus from "../components/RecitationStatus";
import { notify } from "../api/notify";
import { useSearchParams } from "react-router-dom";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const byDate = (a, b) =>
  (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);

const InfoRow = ({ label, value, quran }) => (
  <Box
    sx={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      py: 1,
      borderBottom: "1px solid",
      borderColor: "divider",
    }}
  >
    <Typography sx={{ color: "text.secondary" }}>{label}</Typography>
    <Typography
      sx={{
        fontWeight: 600,
        ...(quran ? { fontFamily: '"Amiri Quran", serif', fontSize: 20 } : {}),
      }}
    >
      {value}
    </Typography>
  </Box>
);

export default function MyRecitations() {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [wirds, setWirds] = useState([]);
  const [recitations, setRecitations] = useState([]);
  const [ready, setReady] = useState({ wirds: false, recitations: false });
  const [blob, setBlob] = useState(null);
  const [audioError, setAudioError] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchParams] = useSearchParams();
  const wirdParam = searchParams.get("wird");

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

const active = useMemo(() => {
  const activeWirds = wirds.filter((w) => w.status === "active").sort(byDate);
  return activeWirds.find((w) => w.id === wirdParam) || activeWirds[0];
}, [wirds, wirdParam]);

  const attempts = useMemo(
    () =>
      active
        ? recitations.filter((r) => r.wirdId === active.id).sort(byDate)
        : [],
    [recitations, active],
  );
  const latest = attempts[0];
  const history = useMemo(() => [...recitations].sort(byDate), [recitations]);

  const submit = async () => {
    if (!blob) {
      setAudioError("يرجى تسجيل التسميع أولًا.");
      return;
    }
    setSaving(true);
    try {
      const audioUrl = await uploadAudio(blob);
      await addDoc(collection(db, "recitations"), {
        studentId: user.uid,
        studentName: profile?.name || "",
        teacherId: active.teacherId,
        halaqaId: active.halaqaId,
        halaqaName: active.halaqaName,
        wirdId: active.id,
        surah: active.surah,
        surahName: active.surahName,
        fromAyah: active.fromAyah,
        toAyah: active.toAyah,
        audioUrl,
        status: "pending",
        feedback: "",
        createdAt: serverTimestamp(),
        reviewedAt: null,
      });
      notify(active.teacherId, {
        title: "تسميع جديد",
        body:
          (profile?.name || "طالب") + " أرسل تسميع سورة " + active.surahName,
        link: "/recitations",
      });
      showSnackbar("تم إرسال التسميع إلى معلّمك", "success");
      setBlob(null);
      setAudioError("");
    } catch (err) {
      showSnackbar(
        "تعذّر رفع التسميع، تحقق من اتصالك وإعدادات Cloudinary.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };
  if (!ready.wirds || !ready.recitations) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="تسميعي"
        subtitle="سجّل تسميع ورد اليوم وتابع قرارات معلّمك وملاحظاته"
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Paper sx={{ p: 3 }} elevation={2}>
          <Typography sx={{ fontWeight: 700, mb: 2 }}>
            تسميع الورد الحالي
          </Typography>

          {!active ? (
            <Box sx={{ textAlign: "center", py: 3 }}>
              <HourglassEmptyIcon
                color="primary"
                sx={{ fontSize: 48, mb: 1 }}
              />
              <Typography sx={{ fontWeight: 700, mb: 0.5 }}>
                لا يوجد ورد حالي
              </Typography>
              <Typography sx={{ color: "text.secondary", mb: 2 }}>
                سيحدد لك معلّمك الورد التالي لتتمكن من التسميع.
              </Typography>
              <Button variant="outlined" onClick={() => navigate("/plan")}>
                الذهاب إلى خطة الحفظ
              </Button>
            </Box>
          ) : (
            <>
              <Box sx={{ mb: 2 }}>
                <InfoRow label="الحلقة" value={active.halaqaName} />
                <InfoRow label="السورة" value={active.surahName} quran />
                <InfoRow
                  label="الآيات"
                  value={ar(active.fromAyah) + " - " + ar(active.toAyah)}
                />
              </Box>

              {active.note && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  {"ملاحظة المعلّم: " + active.note}
                </Alert>
              )}

              {latest?.status === "pending" && (
                <Alert severity="info">تسميعك بانتظار تقييم المعلّم.</Alert>
              )}

              {latest?.status !== "pending" && (
                <>
                  {latest?.status === "rejected" && (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                      {"لم يُقبل تسميعك." +
                        (latest.feedback
                          ? " ملاحظة المعلّم: " + latest.feedback
                          : "") +
                        " راجع الورد وأعد التسجيل."}
                    </Alert>
                  )}

                  <Recorder
                    blob={blob}
                    onChange={(b) => {
                      setBlob(b);
                      if (b) setAudioError("");
                    }}
                    error={audioError}
                  />

                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<SendIcon />}
                    onClick={submit}
                    disabled={saving}
                  >
                    {saving
                      ? "جارٍ الرفع..."
                      : latest
                        ? "إعادة إرسال التسميع"
                        : "إرسال التسميع"}
                  </Button>
                </>
              )}
            </>
          )}
        </Paper>

        <Box>
          <Typography sx={{ fontWeight: 700, mb: 2 }}>
            تسميعاتي السابقة
          </Typography>

          {history.length === 0 && (
            <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
              <Typography sx={{ color: "text.secondary" }}>
                لم ترسل أي تسميع بعد.
              </Typography>
            </Paper>
          )}

          {history.map((r) => (
            <Paper key={r.id} sx={{ p: 3, mb: 2 }} elevation={2}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 1,
                  flexWrap: "wrap",
                }}
              >
                <Box>
                  <Typography
                    sx={{
                      fontFamily: '"Amiri Quran", serif',
                      fontSize: 24,
                      lineHeight: 1.6,
                    }}
                  >
                    {r.surahName}
                  </Typography>
                  <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
                    {"الآيات " +
                      ar(r.fromAyah) +
                      " - " +
                      ar(r.toAyah) +
                      " · " +
                      (r.createdAt?.toDate
                        ? dayjs(r.createdAt.toDate()).format("YYYY/MM/DD")
                        : "")}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", gap: 1, alignSelf: "flex-start" }}>
                  <Chip size="small" color="primary" label={r.halaqaName} />
                  <RecitationStatus status={r.status} />
                </Box>
              </Box>

              <audio
                controls
                src={r.audioUrl}
                style={{ width: "100%", marginTop: 16 }}
              />

              {r.status !== "pending" && r.feedback && (
                <Alert
                  severity={r.status === "rejected" ? "warning" : "success"}
                  sx={{ mt: 2 }}
                >
                  {"ملاحظة المعلّم: " + r.feedback}
                </Alert>
              )}
            </Paper>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
