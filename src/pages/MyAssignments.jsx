import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  Tabs,
  Tab,
  CircularProgress,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import AyahPlayer from "../components/AyahPlayer";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const MAX_IN = 30;

function DueChip({ dueDate, done }) {
  const today = dayjs().format("YYYY-MM-DD");
  const text = dayjs(dueDate).format("YYYY/MM/DD");
  if (done) return <Chip size="small" label={"الموعد: " + text} />;
  if (dueDate < today)
    return <Chip size="small" color="error" label={"متأخر: " + text} />;
  if (dueDate === today)
    return <Chip size="small" color="warning" label="الموعد اليوم" />;
  return <Chip size="small" label={"الموعد: " + text} />;
}

export default function MyAssignments() {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [halaqat, setHalaqat] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [ready, setReady] = useState({
    halaqat: false,
    assignments: false,
    submissions: false,
  });
  const [tab, setTab] = useState("pending");
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    const mark = (k) => setReady((r) => ({ ...r, [k]: true }));
    const onError = (k) => () => {
      showSnackbar("تعذّر تحميل البيانات.", "error");
      mark(k);
    };
    const u1 = onSnapshot(
      query(
        collection(db, "halaqat"),
        where("studentIds", "array-contains", user.uid),
      ),
      (s) => {
        setHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("halaqat");
      },
      onError("halaqat"),
    );
    const u2 = onSnapshot(
      query(
        collection(db, "assignmentSubmissions"),
        where("studentId", "==", user.uid),
      ),
      (s) => {
        setSubmissions(s.docs.map((d) => d.data()));
        mark("submissions");
      },
      onError("submissions"),
    );
    return () => {
      u1();
      u2();
    };
  }, [user.uid]);

  const idsKey = halaqat
    .map((h) => h.id)
    .slice(0, MAX_IN)
    .join(",");

  useEffect(() => {
    if (!ready.halaqat) return;
    if (!idsKey) {
      setAssignments([]);
      setReady((r) => ({ ...r, assignments: true }));
      return;
    }
    return onSnapshot(
      query(
        collection(db, "assignments"),
        where("halaqaId", "in", idsKey.split(",")),
      ),
      (s) => {
        setAssignments(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady((r) => ({ ...r, assignments: true }));
      },
      () => {
        showSnackbar("تعذّر تحميل الواجبات.", "error");
        setReady((r) => ({ ...r, assignments: true }));
      },
    );
  }, [idsKey, ready.halaqat]);

  const doneMap = useMemo(() => {
    const map = {};
    submissions.forEach((s) => {
      map[s.assignmentId] = s;
    });
    return map;
  }, [submissions]);

  const pending = assignments
    .filter((a) => !doneMap[a.id])
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const finished = assignments
    .filter((a) => doneMap[a.id])
    .sort(
      (a, b) =>
        (doneMap[b.id].completedAt?.toMillis?.() ?? 0) -
        (doneMap[a.id].completedAt?.toMillis?.() ?? 0),
    );
  const list = tab === "pending" ? pending : finished;

  const complete = async (a) => {
    setSavingId(a.id);
    try {
      await setDoc(doc(db, "assignmentSubmissions", a.id + "_" + user.uid), {
        assignmentId: a.id,
        studentId: user.uid,
        teacherId: a.teacherId,
        halaqaId: a.halaqaId,
        completedAt: serverTimestamp(),
      });
      notify(a.teacherId, {
        title: "تسليم واجب",
        body:
          (profile?.name || "طالب") +
          " أنجز واجب سورة " +
          a.surahName +
          " (حلقة " +
          (a.halaqaName || "") +
          ")",
        link: "/assignments",
      });
      showSnackbar("بارك الله فيك، تم تسجيل إنجاز الواجب.", "success");
    } catch (err) {
      showSnackbar("تعذّر تسجيل الإنجاز، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSavingId(null);
    }
  };

  if (!ready.halaqat || !ready.assignments || !ready.submissions) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader title="واجباتي" />

      {halaqat.length === 0 ? (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary", mb: 2 }}>
            انضم إلى حلقة أولًا لتظهر لك واجبات معلّمك هنا.
          </Typography>
          <Button variant="contained" onClick={() => navigate("/find-halaqa")}>
            تصفّح الحلقات المتاحة
          </Button>
        </Paper>
      ) : (
        <>
          <Paper sx={{ mb: 3 }} elevation={2}>
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="fullWidth"
            >
              <Tab
                value="pending"
                label={"قيد الإنجاز (" + ar(pending.length) + ")"}
              />
              <Tab
                value="done"
                label={"المنجزة (" + ar(finished.length) + ")"}
              />
            </Tabs>
          </Paper>

          {list.length === 0 && (
            <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
              <Typography sx={{ color: "text.secondary" }}>
                {tab === "pending"
                  ? "لا توجد واجبات مطلوبة الآن."
                  : "لم تنجز أي واجب بعد."}
              </Typography>
            </Paper>
          )}

          {list.map((a) => {
            const sub = doneMap[a.id];
            return (
              <Paper key={a.id} sx={{ p: 3, mb: 2 }} elevation={2}>
                <Typography
                  sx={{
                    fontFamily: '"Amiri Quran", serif',
                    fontSize: 26,
                    lineHeight: 1.6,
                  }}
                >
                  {a.surahName}
                </Typography>
                <Typography sx={{ color: "text.secondary" }}>
                  {"الآيات " + ar(a.fromAyah) + " - " + ar(a.toAyah)}
                </Typography>

                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", my: 2 }}>
                  <Chip size="small" color="primary" label={a.halaqaName} />
                  <DueChip dueDate={a.dueDate} done={!!sub} />
                  {sub && (
                    <Chip
                      size="small"
                      color="success"
                      icon={<CheckCircleIcon />}
                      label={
                        sub.completedAt?.toDate
                          ? "أنجزته: " +
                            dayjs(sub.completedAt.toDate()).format("YYYY/MM/DD")
                          : "تم الإنجاز"
                      }
                    />
                  )}
                </Box>

                {a.note && (
                  <Typography sx={{ color: "text.secondary", mb: 2 }}>
                    {"ملاحظة المعلّم: " + a.note}
                  </Typography>
                )}

                {a.reciter ? (
                  <Box sx={{ mb: 2 }}>
                    <Typography
                      sx={{ fontWeight: 600, fontSize: 14, mb: 0.75 }}
                    >
                      استمع إلى التلاوة قبل أن تبدأ
                    </Typography>
                    <AyahPlayer
                      surah={a.surah}
                      from={a.fromAyah}
                      to={a.toAyah}
                      reciter={a.reciter}
                      reciterName={a.reciterName}
                      selectable
                    />
                  </Box>
                ) : (
                  a.audioUrl && (
                    <Box sx={{ mb: 2 }}>
                      <Typography
                        sx={{ fontWeight: 600, fontSize: 14, mb: 0.75 }}
                      >
                        استمع إلى قراءة المعلّم قبل أن تبدأ
                      </Typography>
                      <audio
                        controls
                        src={a.audioUrl}
                        style={{ width: "100%" }}
                      />
                    </Box>
                  )
                )}

                <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
                  <Button
                    variant="outlined"
                    startIcon={<MenuBookIcon />}
                    onClick={() =>
                      navigate("/quran/" + a.surah + "?ayah=" + a.fromAyah)
                    }
                  >
                    افتح المقطع
                  </Button>
                  {!sub && (
                    <Button
                      variant="contained"
                      startIcon={<CheckCircleIcon />}
                      disabled={savingId === a.id}
                      onClick={() => complete(a)}
                    >
                      {savingId === a.id ? "جارٍ الحفظ..." : "تم إنجاز الواجب"}
                    </Button>
                  )}
                </Box>
              </Paper>
            );
          })}
        </>
      )}
    </Box>
  );
}
