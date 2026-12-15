import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { db } from "../firebase";
import { getSurahList } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "./FormField";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");

export default function WirdCard({ studentId, studentName }) {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const { data: surahs = [] } = useQuery({
    queryKey: ["surahList"],
    queryFn: getSurahList,
  });
  const [halaqat, setHalaqat] = useState([]);
  const [wirds, setWirds] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    surah: "",
    fromAyah: "1",
    toAyah: "",
    note: "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const u1 = onSnapshot(
      query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
      (s) => setHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {},
    );
    const u2 = onSnapshot(
      query(collection(db, "wirds"), where("studentId", "==", studentId)),
      (s) =>
        setWirds(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((w) => w.teacherId === user.uid),
        ),
      () => showSnackbar("تعذّر تحميل الورد.", "error"),
    );
    return () => {
      u1();
      u2();
    };
  }, [user.uid, studentId]);

  const halaqa = halaqat.find((h) => (h.studentIds || []).includes(studentId));
  const active = wirds.find((w) => w.status === "active");
  const completed = useMemo(
    () =>
      wirds
        .filter((w) => w.status === "completed")
        .sort(
          (a, b) =>
            (b.completedAt?.toMillis?.() ?? 0) -
            (a.completedAt?.toMillis?.() ?? 0),
        ),
    [wirds],
  );
  const selected = surahs.find((s) => s.number === Number(form.surah));

  const openDialog = () => {
    const last = completed[0];
    setForm({
      surah: last ? last.surah : "",
      fromAyah: last ? String(last.toAyah + 1) : "1",
      toAyah: "",
      note: "",
    });
    setErrors({});
    setOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  };

  const validate = () => {
    const e = {};
    const from = Number(form.fromAyah);
    const to = Number(form.toAyah);
    if (!selected) e.surah = "يرجى اختيار السورة.";
    if (!Number.isInteger(from) || from < 1)
      e.fromAyah = "أدخل رقم آية صحيحًا.";
    else if (selected && from > selected.numberOfAyahs)
      e.fromAyah = "عدد آيات السورة " + ar(selected.numberOfAyahs) + " فقط.";
    if (!Number.isInteger(to) || to < 1) e.toAyah = "أدخل رقم آية صحيحًا.";
    else if (Number.isInteger(from) && to < from)
      e.toAyah = "يجب ألا تقل عن آية البداية.";
    else if (selected && to > selected.numberOfAyahs)
      e.toAyah = "عدد آيات السورة " + ar(selected.numberOfAyahs) + " فقط.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await addDoc(collection(db, "wirds"), {
        studentId,
        studentName: studentName || "",
        teacherId: user.uid,
        teacherName: profile?.name || "",
        halaqaId: halaqa.id,
        halaqaName: halaqa.name,
        surah: selected.number,
        surahName: selected.name,
        fromAyah: Number(form.fromAyah),
        toAyah: Number(form.toAyah),
        note: form.note.trim(),
        status: "active",
        createdAt: serverTimestamp(),
        completedAt: null,
      });

      notify(studentId, {
        title: "ورد جديد من معلّمك",
        body:
          selected.name +
          " - الآيات " +
          ar(Number(form.fromAyah)) +
          " إلى " +
          ar(Number(form.toAyah)),
        link: "/plan",
      });
      showSnackbar("تم تحديد الورد للطالب", "success");
      setOpen(false);
    } catch (err) {
      showSnackbar("تعذّر تحديد الورد، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  const cancelWird = async () => {
    try {
      await updateDoc(doc(db, "wirds", active.id), { status: "cancelled" });
      showSnackbar("تم إلغاء الورد", "success");
    } catch (err) {
      showSnackbar("تعذّر إلغاء الورد.", "error");
    }
  };

  return (
    <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box>
          <Typography sx={{ color: "text.secondary", fontSize: 14, mb: 0.5 }}>
            الورد الحالي
          </Typography>

          {active ? (
            <>
              <Typography
                sx={{
                  fontFamily: '"Amiri Quran", serif',
                  fontSize: 28,
                  lineHeight: 1.6,
                }}
              >
                {active.surahName}
              </Typography>
              <Typography sx={{ color: "text.secondary" }}>
                {"الآيات " + ar(active.fromAyah) + " - " + ar(active.toAyah)}
                {active.createdAt?.toDate
                  ? " · حُدد في " +
                    dayjs(active.createdAt.toDate()).format("YYYY/MM/DD")
                  : ""}
              </Typography>
              {active.note && (
                <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
                  {"ملاحظتك: " + active.note}
                </Typography>
              )}
            </>
          ) : (
            <Typography sx={{ color: "text.secondary" }}>
              لا يوجد ورد حالي، حدّد ورد الطالب ليبدأ الحفظ.
            </Typography>
          )}
        </Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
          }}
        >
          <Chip size="small" label={"أوراد منجزة: " + ar(completed.length)} />
          {active ? (
            <Button color="error" variant="outlined" onClick={cancelWird}>
              إلغاء الورد
            </Button>
          ) : (
            <Button variant="contained" onClick={openDialog} disabled={!halaqa}>
              تحديد ورد جديد
            </Button>
          )}
        </Box>
      </Box>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleSubmit} noValidate>
          <DialogTitle sx={{ fontWeight: 700 }}>تحديد ورد جديد</DialogTitle>
          <DialogContent sx={{ pt: 2 }}>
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

            <Box
              sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}
            >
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
              label="ملاحظة للطالب (اختياري)"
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
              {saving ? "جارٍ الحفظ..." : "تحديد الورد"}
            </Button>
            <Button
              color="inherit"
              variant="outlined"
              onClick={() => setOpen(false)}
            >
              إلغاء
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Paper>
  );
}
