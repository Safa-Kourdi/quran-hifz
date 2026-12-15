import { useEffect, useMemo, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  TextField,
  MenuItem,
  IconButton,
  Radio,
  RadioGroup,
  Tooltip,
  CircularProgress,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import { notifyMany } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const newQuestion = () => ({ text: "", options: ["", "", "", ""], correct: 0 });

function CreateQuizDialog({ open, onClose, halaqat }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [halaqaId, setHalaqaId] = useState("");
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([newQuestion()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setHalaqaId("");
    setTitle("");
    setQuestions([newQuestion()]);
    setError("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const setQ = (i, patch) =>
    setQuestions((qs) => qs.map((q, k) => (k === i ? { ...q, ...patch } : q)));

  const setOpt = (i, j, value) =>
    setQuestions((qs) =>
      qs.map((q, k) =>
        k === i
          ? { ...q, options: q.options.map((o, m) => (m === j ? value : o)) }
          : q,
      ),
    );

  const validate = () => {
    if (!halaqaId) return "يرجى اختيار الحلقة.";
    if (!title.trim()) return "عنوان الواجب مطلوب.";
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) return "نص السؤال " + ar(i + 1) + " مطلوب.";
      if (q.options.some((o) => !o.trim()))
        return "أكمل جميع خيارات السؤال " + ar(i + 1) + ".";
    }
    return "";
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    const halaqa = halaqat.find((h) => h.id === halaqaId);
    setSaving(true);
    try {
      await addDoc(collection(db, "quizzes"), {
        teacherId: user.uid,
        halaqaId,
        halaqaName: halaqa?.name || "",
        title: title.trim(),
        questions: questions.map((q) => ({
          text: q.text.trim(),
          options: q.options.map((o) => o.trim()),
          correct: q.correct,
        })),
        createdAt: serverTimestamp(),
      });
      notifyMany(halaqa?.studentIds, {
        title: "واجب جديد",
        body: title.trim() + " (حلقة " + (halaqa?.name || "") + ")",
        link: "/my-quizzes",
      });
      showSnackbar("تم إنشاء الواحب", "success");
      handleClose();
    } catch (e) {
      showSnackbar("تعذّر إنشاء الواجب.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700 }}>واجب جديد</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField
            select
            fullWidth
            size="small"
            label="الحلقة"
            value={halaqaId}
            onChange={(e) => setHalaqaId(e.target.value)}
            sx={{ mt: 1, mb: 2 }}
          >
            {halaqat.map((h) => (
              <MenuItem key={h.id} value={h.id}>
                {h.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            fullWidth
            size="small"
            label="عنوان الواجب"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            sx={{ mb: 3 }}
          />
          {questions.map((q, i) => (
            <Paper key={i} variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Box sx={{ display: "flex", gap: 1, mb: 1.5 }}>
                <TextField
                  fullWidth
                  size="small"
                  label={"السؤال " + ar(i + 1)}
                  value={q.text}
                  onChange={(e) => setQ(i, { text: e.target.value })}
                />
                {questions.length > 1 && (
                  <IconButton
                    color="error"
                    onClick={() =>
                      setQuestions((qs) => qs.filter((_, k) => k !== i))
                    }
                  >
                    <DeleteIcon />
                  </IconButton>
                )}
              </Box>
              <Typography
                sx={{ fontSize: 13, color: "text.secondary", mb: 0.5 }}
              >
                اختر الجواب الصحيح بالدائرة
              </Typography>
              <RadioGroup
                value={q.correct}
                onChange={(e) => setQ(i, { correct: Number(e.target.value) })}
              >
                {q.options.map((o, j) => (
                  <Box
                    key={j}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      mb: 1,
                    }}
                  >
                    <Radio value={j} />
                    <TextField
                      fullWidth
                      size="small"
                      placeholder={"الخيار " + ar(j + 1)}
                      value={o}
                      onChange={(e) => setOpt(i, j, e.target.value)}
                    />
                  </Box>
                ))}
              </RadioGroup>
            </Paper>
          ))}

          <Button
            startIcon={<AddIcon />}
            onClick={() => setQuestions((qs) => [...qs, newQuestion()])}
          >
            إضافة سؤال
          </Button>

          {error && (
            <Typography sx={{ color: "error.main", mt: 2 }}>{error}</Typography>
          )}
        </DialogContent>
        <DialogActions
          sx={{
            px: 3,
            pb: 2,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "جارٍ الحفظ..." : "إنشاء الواجب"}
          </Button>
          <Button color="inherit" variant="outlined" onClick={handleClose}>
            إلغاء
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function QuizCard({ quiz, results, onDelete }) {
  const [open, setOpen] = useState(false);
  const avg = results.length
    ? Math.round(
        (results.reduce((s, r) => s + r.score / r.total, 0) / results.length) *
          100,
      )
    : 0;

  return (
    <Paper sx={{ p: 3, mb: 2 }} elevation={2}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 18 }}>
            {quiz.title}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1 }}>
            <Chip size="small" color="primary" label={quiz.halaqaName} />
            <Chip size="small" label={ar(quiz.questions.length) + " أسئلة"} />
            <Chip size="small" label={"حلّه " + ar(results.length)} />
          </Box>
        </Box>
        <Tooltip title="حذف الواجب">
          <IconButton color="error" onClick={() => onDelete(quiz)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      </Box>

      {results.length > 0 && (
        <>
          <Typography sx={{ fontSize: 14, mt: 2, mb: 0.5 }}>
            {"متوسط الحلقة: " + ar(avg) + "%"}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={avg}
            sx={{ height: 8, borderRadius: 4 }}
          />
          <Button size="small" sx={{ mt: 1.5 }} onClick={() => setOpen(!open)}>
            {open ? "إخفاء النتائج" : "عرض النتائج"}
          </Button>
          {open &&
            results.map((r) => (
              <Box
                key={r.id}
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  py: 0.75,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Typography>{r.studentName || "—"}</Typography>
                <Typography sx={{ fontWeight: 600 }}>
                  {ar(r.score) + " / " + ar(r.total)}
                </Typography>
              </Box>
            ))}
        </>
      )}
    </Paper>
  );
}

export default function Quizzes() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [halaqat, setHalaqat] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [results, setResults] = useState([]);
  const [ready, setReady] = useState({ halaqat: false, quizzes: false });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    const mark = (k) => setReady((r) => ({ ...r, [k]: true }));
    const onError = (k) => () => {
      showSnackbar("تعذّر تحميل البيانات.", "error");
      mark(k);
    };
    const u1 = onSnapshot(
      query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
      (s) => {
        setHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("halaqat");
      },
      onError("halaqat"),
    );
    const u2 = onSnapshot(
      query(collection(db, "quizzes"), where("teacherId", "==", user.uid)),
      (s) => {
        setQuizzes(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("quizzes");
      },
      onError("quizzes"),
    );
    const u3 = onSnapshot(
      query(collection(db, "quizResults"), where("teacherId", "==", user.uid)),
      (s) => setResults(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {},
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user.uid]);

  const sorted = useMemo(
    () =>
      [...quizzes].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      ),
    [quizzes],
  );

  const confirmDelete = async () => {
    const t = toDelete;
    setToDelete(null);
    try {
      await deleteDoc(doc(db, "quizzes", t.id));
      showSnackbar("تم حذف الواجب", "success");
    } catch (e) {
      showSnackbar("تعذّر حذف الواجب.", "error");
    }
  };

  if (!ready.halaqat || !ready.quizzes) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="الواجبات"
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            disabled={halaqat.length === 0}
            onClick={() => setDialogOpen(true)}
          >
            واجب جديد
          </Button>
        }
      />

      {sorted.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            {halaqat.length === 0
              ? "أنشئ حلقة أولًا لتتمكن من إنشاء واجبات."
              : 'لا توجد واجب بعد، اضغط "واجب جديد" للبدء.'}
          </Typography>
        </Paper>
      )}

      {sorted.map((q) => (
        <QuizCard
          key={q.id}
          quiz={q}
          results={results.filter((r) => r.quizId === q.id)}
          onDelete={setToDelete}
        />
      ))}

      <CreateQuizDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        halaqat={halaqat}
      />

      <Dialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>حذف الواجب</DialogTitle>
        <DialogContent>
          <DialogContentText>
            هل أنت متأكد من حذف هذا الواجب؟ سيختفي من عند الطلاب.{" "}
          </DialogContentText>
        </DialogContent>
        <DialogActions
          sx={{
            px: 3,
            pb: 2,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Button color="error" variant="contained" onClick={confirmDelete}>
            حذف
          </Button>
          <Button
            color="inherit"
            variant="outlined"
            onClick={() => setToDelete(null)}
          >
            إلغاء
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
