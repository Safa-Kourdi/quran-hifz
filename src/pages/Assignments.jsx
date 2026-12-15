import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  MenuItem,
  Chip,
  LinearProgress,
  IconButton,
  Tooltip,
  CircularProgress,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import { db } from "../firebase";
import { getSurahList, getReciters } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import AyahPlayer from "../components/AyahPlayer";
import { notifyMany } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const MAX_IN = 30;
const EMPTY = {
  halaqaId: "",
  surah: "",
  fromAyah: "1",
  toAyah: "",
  reciter: "ar.alafasy",
  dueDate: "",
  note: "",
};

function CreateAssignmentDialog({ open, onClose, halaqat }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const { data: surahs = [] } = useQuery({
    queryKey: ["surahList"],
    queryFn: getSurahList,
  });
  const { data: reciters = [], isError: recitersError } = useQuery({
    queryKey: ["reciters"],
    queryFn: getReciters,
  });
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const sortedReciters = useMemo(
    () => [...reciters].sort((a, b) => a.name.localeCompare(b.name, "ar")),
    [reciters],
  );

  useEffect(() => {
    if (
      sortedReciters.length &&
      !sortedReciters.some((r) => r.identifier === form.reciter)
    ) {
      setForm((f) => ({ ...f, reciter: sortedReciters[0].identifier }));
    }
  }, [sortedReciters, form.reciter]);

  const selected = surahs.find((s) => s.number === Number(form.surah));
  const reciter = sortedReciters.find((r) => r.identifier === form.reciter);
  const fromN = Number(form.fromAyah);
  const toN = Number(form.toAyah);
  const canPreview =
    selected &&
    reciter &&
    Number.isInteger(fromN) &&
    Number.isInteger(toN) &&
    fromN >= 1 &&
    toN >= fromN &&
    toN <= selected.numberOfAyahs;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  };

  const handleClose = () => {
    setForm(EMPTY);
    setErrors({});
    onClose();
  };

  const validate = () => {
    const e = {};
    if (!form.halaqaId) e.halaqaId = "يرجى اختيار الحلقة.";
    if (!selected) e.surah = "يرجى اختيار السورة.";
    if (!Number.isInteger(fromN) || fromN < 1)
      e.fromAyah = "أدخل رقم آية صحيحًا.";
    else if (selected && fromN > selected.numberOfAyahs)
      e.fromAyah = "عدد آيات السورة " + ar(selected.numberOfAyahs) + " فقط.";
    if (!Number.isInteger(toN) || toN < 1) e.toAyah = "أدخل رقم آية صحيحًا.";
    else if (Number.isInteger(fromN) && toN < fromN)
      e.toAyah = "يجب ألا تقل عن آية البداية.";
    else if (selected && toN > selected.numberOfAyahs)
      e.toAyah = "عدد آيات السورة " + ar(selected.numberOfAyahs) + " فقط.";
    if (!reciter) e.reciter = "يرجى اختيار القارئ.";
    if (!form.dueDate) e.dueDate = "موعد التسليم مطلوب.";
    else if (form.dueDate < dayjs().format("YYYY-MM-DD"))
      e.dueDate = "لا يمكن اختيار تاريخ سابق.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    const halaqa = halaqat.find((h) => h.id === form.halaqaId);
    setSaving(true);
    try {
      await addDoc(collection(db, "assignments"), {
        teacherId: user.uid,
        halaqaId: form.halaqaId,
        halaqaName: halaqa?.name || "",
        surah: selected.number,
        surahName: selected.name,
        fromAyah: fromN,
        toAyah: toN,
        reciter: reciter.identifier,
        reciterName: reciter.name,
        dueDate: form.dueDate,
        note: form.note.trim(),
        createdAt: serverTimestamp(),
      });
      notifyMany(halaqa?.studentIds, {
        title: "واجب جديد",
        body:
          "سورة " +
          selected.name +
          " - الآيات " +
          ar(fromN) +
          " إلى " +
          ar(toN) +
          " (حلقة " +
          (halaqa?.name || "") +
          ")",
        link: "/my-assignments",
      });
      showSnackbar("تم إنشاء الواجب بنجاح", "success");
      handleClose();
    } catch (err) {
      showSnackbar("تعذّر إنشاء الواجب، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700 }}>واجب جديد</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <FormField
            select
            label="الحلقة"
            name="halaqaId"
            value={form.halaqaId}
            onChange={handleChange}
            error={!!errors.halaqaId}
            helperText={errors.halaqaId}
          >
            {halaqat.map((h) => (
              <MenuItem key={h.id} value={h.id}>
                {h.name}
              </MenuItem>
            ))}
          </FormField>

          <FormField
            select
            label="السورة"
            name="surah"
            value={form.surah}
            onChange={handleChange}
            error={!!errors.surah}
            helperText={errors.surah}
          >
            {surahs.map((s) => (
              <MenuItem key={s.number} value={s.number}>
                {ar(s.number) + " - " + s.name}
              </MenuItem>
            ))}
          </FormField>

          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
            <FormField
              label="من الآية"
              name="fromAyah"
              type="number"
              value={form.fromAyah}
              onChange={handleChange}
              error={!!errors.fromAyah}
              helperText={errors.fromAyah}
            />
            <FormField
              label="إلى الآية"
              name="toAyah"
              type="number"
              value={form.toAyah}
              onChange={handleChange}
              error={!!errors.toAyah}
              helperText={errors.toAyah}
            />
          </Box>

          <FormField
            select
            label="القارئ (التلاوة التي سيسمعها الطلاب)"
            name="reciter"
            value={reciter ? form.reciter : ""}
            onChange={handleChange}
            error={!!errors.reciter || recitersError}
            helperText={
              errors.reciter ||
              (recitersError
                ? "تعذّر تحميل قائمة القرّاء، تحقق من اتصالك بالإنترنت."
                : "")
            }
          >
            {sortedReciters.map((r) => (
              <MenuItem key={r.identifier} value={r.identifier}>
                {r.name}
              </MenuItem>
            ))}
          </FormField>

          {canPreview && (
            <Box sx={{ mb: 3 }}>
              <Typography sx={{ mb: 0.75, fontWeight: 600, fontSize: 14 }}>
                معاينة التلاوة
              </Typography>
              <AyahPlayer
                surah={selected.number}
                from={fromN}
                to={toN}
                reciter={reciter.identifier}
                reciterName={reciter.name}
              />
            </Box>
          )}

          <FormField
            label="موعد التسليم"
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={handleChange}
            error={!!errors.dueDate}
            helperText={errors.dueDate}
          />
          <FormField
            label="ملاحظة للطلاب (اختياري)"
            name="note"
            value={form.note}
            onChange={handleChange}
            required={false}
            multiline
            minRows={2}
          />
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
            {saving ? "جارٍ الإنشاء..." : "إنشاء الواجب"}
          </Button>
          <Button color="inherit" variant="outlined" onClick={handleClose}>
            إلغاء
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function AssignmentCard({ a, halaqa, nameOf, doneIds, onDelete }) {
  const [open, setOpen] = useState(false);
  const students = halaqa?.studentIds || [];
  const total = students.length;
  const done = students.filter((id) => doneIds.has(id)).length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const expired = a.dueDate < dayjs().format("YYYY-MM-DD");

  return (
    <Paper sx={{ p: 3, mb: 2 }} elevation={2}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 2,
        }}
      >
        <Box>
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
        </Box>
        <Tooltip title="حذف الواجب">
          <IconButton color="error" onClick={() => onDelete(a)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      </Box>

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", my: 2 }}>
        <Chip size="small" color="primary" label={a.halaqaName} />
        <Chip
          size="small"
          color={expired ? "default" : "warning"}
          label={
            (expired ? "انتهى الموعد: " : "الموعد: ") +
            dayjs(a.dueDate).format("YYYY/MM/DD")
          }
        />
        {a.reciterName && (
          <Chip size="small" label={"القارئ: " + a.reciterName} />
        )}
      </Box>

      {a.note && (
        <Typography sx={{ color: "text.secondary", mb: 2 }}>
          {"ملاحظة: " + a.note}
        </Typography>
      )}

      {!a.reciter && a.audioUrl && (
        <audio
          controls
          src={a.audioUrl}
          style={{ width: "100%", marginBottom: 16 }}
        />
      )}

      <Typography sx={{ fontSize: 14, mb: 0.5 }}>
        {"أنجز " + ar(done) + " من " + ar(total) + " طلاب"}
      </Typography>
      <LinearProgress
        variant="determinate"
        value={percent}
        color={total > 0 && done === total ? "success" : "primary"}
        sx={{ height: 8, borderRadius: 4 }}
      />

      {total > 0 && (
        <>
          <Button size="small" onClick={() => setOpen(!open)} sx={{ mt: 1.5 }}>
            {open ? "إخفاء الطلاب" : "عرض الطلاب"}
          </Button>
          {open && (
            <Box sx={{ mt: 1 }}>
              {students.map((id) => {
                const ok = doneIds.has(id);
                return (
                  <Box
                    key={id}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      py: 0.5,
                    }}
                  >
                    {ok ? (
                      <CheckCircleIcon color="success" fontSize="small" />
                    ) : (
                      <RadioButtonUncheckedIcon
                        color="disabled"
                        fontSize="small"
                      />
                    )}
                    <Typography>{nameOf[id] || "—"}</Typography>
                    <Typography
                      sx={{
                        fontSize: 13,
                        color: ok ? "success.main" : "text.secondary",
                      }}
                    >
                      {ok ? "أنجز" : "لم ينجز"}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}
        </>
      )}
    </Paper>
  );
}

export default function Assignments() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [halaqat, setHalaqat] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [users, setUsers] = useState([]);
  const [ready, setReady] = useState({ halaqat: false, assignments: false });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    const onError = () => showSnackbar("تعذّر تحميل البيانات.", "error");
    const mark = (k) => setReady((r) => ({ ...r, [k]: true }));
    const u1 = onSnapshot(
      query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
      (s) => {
        setHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("halaqat");
      },
      () => {
        onError();
        mark("halaqat");
      },
    );
    const u2 = onSnapshot(
      query(collection(db, "assignments"), where("teacherId", "==", user.uid)),
      (s) => {
        setAssignments(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("assignments");
      },
      () => {
        onError();
        mark("assignments");
      },
    );
    const u3 = onSnapshot(
      query(
        collection(db, "assignmentSubmissions"),
        where("teacherId", "==", user.uid),
      ),
      (s) => setSubmissions(s.docs.map((d) => d.data())),
      onError,
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user.uid]);

  const allIds = useMemo(
    () =>
      [...new Set(halaqat.flatMap((h) => h.studentIds || []))].slice(0, MAX_IN),
    [halaqat],
  );
  const idsKey = allIds.join(",");

  useEffect(() => {
    if (allIds.length === 0) {
      setUsers([]);
      return;
    }
    return onSnapshot(
      query(collection(db, "users"), where("uid", "in", allIds)),
      (s) => setUsers(s.docs.map((d) => d.data())),
      () => {},
    );
  }, [idsKey]);

  const nameOf = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      map[u.uid] = u.name;
    });
    return map;
  }, [users]);

  const sorted = useMemo(
    () =>
      [...assignments].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      ),
    [assignments],
  );

  const confirmDelete = async () => {
    const target = toDelete;
    setToDelete(null);
    try {
      await deleteDoc(doc(db, "assignments", target.id));
      showSnackbar("تم حذف الواجب", "success");
    } catch (err) {
      showSnackbar("تعذّر حذف الواجب.", "error");
    }
  };

  if (!ready.halaqat || !ready.assignments) {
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

      {halaqat.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            أنشئ حلقة من صفحة طلابي أولًا لتتمكن من إعطاء واجبات.
          </Typography>
        </Paper>
      )}

      {halaqat.length > 0 && sorted.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد واجبات بعد، اضغط "واجب جديد" للبدء.
          </Typography>
        </Paper>
      )}

      {sorted.map((a) => (
        <AssignmentCard
          key={a.id}
          a={a}
          halaqa={halaqat.find((h) => h.id === a.halaqaId)}
          nameOf={nameOf}
          doneIds={
            new Set(
              submissions
                .filter((s) => s.assignmentId === a.id)
                .map((s) => s.studentId),
            )
          }
          onDelete={setToDelete}
        />
      ))}

      <CreateAssignmentDialog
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
            هل أنت متأكد من حذف هذا الواجب؟ سيختفي من عند الطلاب أيضًا.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 , display:"flex", justifyContent:"space-between"}}>
          <Button color="error" variant="contained" onClick={confirmDelete}>
            حذف
          </Button>
          <Button color="inherit" variant="outlined" onClick={() => setToDelete(null)}>
            إلغاء
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
