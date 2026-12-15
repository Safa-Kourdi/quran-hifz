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
  Radio,
  RadioGroup,
  FormControlLabel,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const MAX_IN = 30;

function TakeQuizDialog({ quiz, onClose }) {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [answers, setAnswers] = useState(() => quiz.questions.map(() => -1));
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (answers.some((a) => a < 0)) {
      showSnackbar("أجب عن جميع الأسئلة أولًا.", "warning");
      return;
    }
    const score = quiz.questions.filter(
      (q, i) => q.correct === answers[i],
    ).length;
    setSaving(true);
    try {
      await setDoc(doc(db, "quizResults", quiz.id + "_" + user.uid), {
        quizId: quiz.id,
        quizTitle: quiz.title,
        studentId: user.uid,
        studentName: profile?.name || "",
        teacherId: quiz.teacherId,
        halaqaId: quiz.halaqaId,
        answers,
        score,
        total: quiz.questions.length,
        createdAt: serverTimestamp(),
      });
      notify(quiz.teacherId, {
        title: "نتيجة واجب",
        body:
          (profile?.name || "طالب") +
          " حلّ «" +
          quiz.title +
          "»: " +
          ar(score) +
          " / " +
          ar(quiz.questions.length),
        link: "/quizzes",
      });
      showSnackbar(
        "تم إرسال إجاباتك: " + ar(score) + " / " + ar(quiz.questions.length),
        "success",
      );
      onClose();
    } catch (e) {
      showSnackbar("تعذّر إرسال الإجابات.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{quiz.title}</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          يمكنك حل الواجب مرة واحدة فقط.
        </Alert>
        {quiz.questions.map((q, i) => (
          <Box key={i} sx={{ mb: 3 }}>
            <Typography sx={{ fontWeight: 600, mb: 0.5 }}>
              {ar(i + 1) + ". " + q.text}
            </Typography>
            <RadioGroup
              value={answers[i]}
              onChange={(e) =>
                setAnswers((a) =>
                  a.map((x, k) => (k === i ? Number(e.target.value) : x)),
                )
              }
            >
              {q.options.map((o, j) => (
                <FormControlLabel
                  key={j}
                  value={j}
                  control={<Radio />}
                  label={o}
                />
              ))}
            </RadioGroup>
          </Box>
        ))}
      </DialogContent>
      <DialogActions
        sx={{ px: 3, pb: 2, display: "flex", justifyContent: "space-between" }}
      >
        <Button variant="contained" onClick={submit} disabled={saving}>
          {saving ? "جارٍ الإرسال..." : "إرسال الإجابات"}
        </Button>
        <Button
          color="inherit"
          variant="outlined"
          onClick={onClose}
          disabled={saving}
        >
          إلغاء
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function MyQuizzes() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [halaqat, setHalaqat] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [results, setResults] = useState([]);
  const [ready, setReady] = useState({
    halaqat: false,
    quizzes: false,
    results: false,
  });
  const [tab, setTab] = useState("pending");
  const [taking, setTaking] = useState(null);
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
      query(collection(db, "quizResults"), where("studentId", "==", user.uid)),
      (s) => {
        setResults(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("results");
      },
      onError("results"),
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
      setQuizzes([]);
      setReady((r) => ({ ...r, quizzes: true }));
      return;
    }
    return onSnapshot(
      query(
        collection(db, "quizzes"),
        where("halaqaId", "in", idsKey.split(",")),
      ),
      (s) => {
        setQuizzes(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady((r) => ({ ...r, quizzes: true }));
      },
      () => {
        showSnackbar("تعذّر تحميل الواجبات.", "error");
        setReady((r) => ({ ...r, quizzes: true }));
      },
    );
  }, [idsKey, ready.halaqat]);

  const resultOf = useMemo(() => {
    const m = {};
    results.forEach((r) => (m[r.quizId] = r));
    return m;
  }, [results]);

  const byDate = (a, b) =>
    (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
  const pending = quizzes.filter((q) => !resultOf[q.id]).sort(byDate);
  const finished = quizzes.filter((q) => resultOf[q.id]).sort(byDate);
  const list = tab === "pending" ? pending : finished;

  if (!ready.halaqat || !ready.quizzes || !ready.results) {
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
                label={"قيد الحل (" + ar(pending.length) + ")"}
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
                  : "لم تحل أي واجب بعد."}
              </Typography>
            </Paper>
          )}

          {list.map((q) => {
            const r = resultOf[q.id];
            return (
              <Paper key={q.id} sx={{ p: 3, mb: 2 }} elevation={2}>
                <Typography sx={{ fontWeight: 700, fontSize: 18 }}>
                  {q.title}
                </Typography>
                <Box
                  sx={{ display: "flex", gap: 1, flexWrap: "wrap", my: 1.5 }}
                >
                  <Chip size="small" color="primary" label={q.halaqaName} />
                  <Chip
                    size="small"
                    label={ar(q.questions.length) + " أسئلة"}
                  />
                  {r && (
                    <Chip
                      size="small"
                      color={r.score / r.total >= 0.5 ? "success" : "warning"}
                      label={"النتيجة: " + ar(r.score) + " / " + ar(r.total)}
                    />
                  )}
                  {r?.createdAt?.toDate && (
                    <Chip
                      size="small"
                      label={dayjs(r.createdAt.toDate()).format("YYYY/MM/DD")}
                    />
                  )}
                </Box>

                {!r && (
                  <Button variant="contained" onClick={() => setTaking(q)}>
                    ابدأ الواجب
                  </Button>
                )}

                {r &&
                  q.questions.map((qq, i) => {
                    const ok = r.answers[i] === qq.correct;
                    return (
                      <Box key={i} sx={{ mt: 1.5 }}>
                        <Typography sx={{ fontWeight: 600 }}>
                          {ar(i + 1) + ". " + qq.text}
                        </Typography>
                        <Typography
                          sx={{
                            color: ok ? "success.main" : "error.main",
                            fontSize: 14,
                          }}
                        >
                          {"إجابتك: " + (qq.options[r.answers[i]] ?? "—")}
                        </Typography>
                        {!ok && (
                          <Typography
                            sx={{ color: "text.secondary", fontSize: 14 }}
                          >
                            {"الصحيح: " + qq.options[qq.correct]}
                          </Typography>
                        )}
                      </Box>
                    );
                  })}
              </Paper>
            );
          })}
        </>
      )}

      {taking && (
        <TakeQuizDialog quiz={taking} onClose={() => setTaking(null)} />
      )}
    </Box>
  );
}
