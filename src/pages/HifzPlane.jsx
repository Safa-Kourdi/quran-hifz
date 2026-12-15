import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
  collection,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  MenuItem,
  LinearProgress,
  CircularProgress,
  Alert,
  Divider,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { db } from "../firebase";
import { getSurahList, getSurah, cleanAyahs } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import EditIcon from "@mui/icons-material/Edit";
import PageHeader from "../components/PageHeader";

const ar = (n) => Number(n).toLocaleString("ar-EG");

function PlanForm({ onDone, onCancel, canCancel }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const { data: surahs = [], isLoading } = useQuery({
    queryKey: ["surahList"],
    queryFn: getSurahList,
  });
  const [form, setForm] = useState({
    surah: "",
    startAyah: "1",
    dailyAyahs: "5",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const selected = surahs.find((s) => s.number === Number(form.surah));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  };

  const validate = () => {
    const e = {};
    const start = Number(form.startAyah);
    const daily = Number(form.dailyAyahs);
    if (!selected) e.surah = "يرجى اختيار السورة.";
    if (!Number.isInteger(start) || start < 1)
      e.startAyah = "أدخل رقم آية صحيحًا.";
    else if (selected && start > selected.numberOfAyahs)
      e.startAyah = `عدد آيات السورة ${ar(selected.numberOfAyahs)} فقط.`;
    if (!Number.isInteger(daily) || daily < 1)
      e.dailyAyahs = "أدخل عددًا صحيحًا لا يقل عن ١.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await setDoc(doc(db, "hifzPlans", user.uid), {
        studentId: user.uid,
        surah: selected.number,
        surahName: selected.name,
        totalAyahs: selected.numberOfAyahs,
        startAyah: Number(form.startAyah),
        nextAyah: Number(form.startAyah),
        dailyAyahs: Number(form.dailyAyahs),
        lastCompletedDate: null,
        createdAt: serverTimestamp(),
      });
      showSnackbar("تم حفظ الخطة بنجاح", "success");
      onDone();
    } catch (err) {
      showSnackbar("تعذّر حفظ الخطة، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Paper sx={{ p: 4, width: "100%", maxWidth: 480 }} elevation={2}>
      <Typography variant="h6" sx={{ mb: 3 }}>
        إنشاء خطة حفظ جديدة
      </Typography>
      <form onSubmit={handleSubmit} noValidate>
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
              {ar(s.number)} - {s.name}
            </MenuItem>
          ))}
        </FormField>

        <FormField
          label="البدء من الآية"
          name="startAyah"
          type="number"
          value={form.startAyah}
          onChange={handleChange}
          error={!!errors.startAyah}
          helperText={errors.startAyah}
        />

        <FormField
          label="عدد الآيات في اليوم"
          name="dailyAyahs"
          type="number"
          value={form.dailyAyahs}
          onChange={handleChange}
          error={!!errors.dailyAyahs}
          helperText={errors.dailyAyahs}
        />
        <Box sx={{ display: "flex", justifyContent: "space-between" }}>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "جارٍ الحفظ..." : "حفظ الخطة"}
          </Button>
          {canCancel && (
            <Button color="inherit" variant="outlined" onClick={onCancel}>
              إلغاء
            </Button>
          )}
        </Box>
      </form>
    </Paper>
  );
}

function PlanView({ plan, onNewPlan }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [saving, setSaving] = useState(false);

  const today = dayjs().format("YYYY-MM-DD");
  const finished = plan.nextAyah > plan.totalAyahs;
  const doneToday = plan.lastCompletedDate === today;
  const from = plan.nextAyah;
  const to = Math.min(plan.nextAyah + plan.dailyAyahs - 1, plan.totalAyahs);

  const memorized = plan.nextAyah - plan.startAyah;
  const total = plan.totalAyahs - plan.startAyah + 1;
  const percent = Math.round((memorized / total) * 100);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["surah", plan.surah],
    queryFn: () => getSurah(plan.surah),
    enabled: !finished && !doneToday,
  });

  const todayAyahs = data
    ? cleanAyahs(plan.surah, data.ayahs).filter(
        (a) => a.numberInSurah >= from && a.numberInSurah <= to,
      )
    : [];

  const markDone = async () => {
    setSaving(true);
    try {
      const batch = writeBatch(db);
      batch.set(doc(collection(db, "progress")), {
        studentId: user.uid,
        surah: plan.surah,
        surahName: plan.surahName,
        fromAyah: from,
        toAyah: to,
        status: "memorized",
        level: 0,
        memorizedAt: serverTimestamp(),
        lastReviewed: null,
        nextReview: Timestamp.fromDate(
          dayjs().add(1, "day").startOf("day").toDate(),
        ),
      });
      batch.update(doc(db, "hifzPlans", user.uid), {
        nextAyah: to + 1,
        lastCompletedDate: today,
      });
      await batch.commit();
      showSnackbar("بارك الله فيك، تم تسجيل ورد اليوم.", "success");
    } catch (err) {
      showSnackbar("تعذّر حفظ التقدم، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ width: "100%" }}>
      <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
            mb: 3,
          }}
        >
          <Box>
            <Typography
              sx={{
                fontFamily: '"Amiri Quran", serif',
                fontSize: 30,
                lineHeight: 2.5,
              }}
            >
              {plan.surahName}
            </Typography>
            <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
              الورد اليومي: {ar(plan.dailyAyahs)} آيات
            </Typography>
          </Box>

          <Button
            variant="outlined"
            size="large"
            startIcon={<EditIcon />}
            onClick={onNewPlan}
            sx={{ borderWidth: 2, px: 3, "&:hover": { borderWidth: 2 } }}
          >
            تغيير الخطة
          </Button>
        </Box>

        <LinearProgress
          variant="determinate"
          value={percent}
          sx={{ height: 12, borderRadius: 6 }}
        />
        <Typography sx={{ mt: 1.5, fontSize: 14, color: "text.secondary" }}>
          تم حفظ {ar(memorized)} من {ar(total)} آية ({ar(percent)}٪)
        </Typography>
      </Paper>

      {finished && (
        <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
          <CheckCircleIcon color="success" sx={{ fontSize: 56, mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            ما شاء الله، أتممت حفظ السورة
          </Typography>
          <Typography sx={{ color: "text.secondary", mb: 3 }}>
            تقبّل الله منك، يمكنك البدء بسورة جديدة.
          </Typography>
          <Button variant="contained" onClick={onNewPlan}>
            خطة جديدة
          </Button>
        </Paper>
      )}

      {!finished && doneToday && (
        <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
          <CheckCircleIcon color="success" sx={{ fontSize: 56, mb: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            أتممت ورد اليوم
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            نلتقي غدًا إن شاء الله لمتابعة الحفظ من الآية {ar(plan.nextAyah)}.
          </Typography>
        </Paper>
      )}
      {!finished && !doneToday && (
        <Paper sx={{ p: 3 }} elevation={2}>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>
            ورد اليوم: الآيات {ar(from)} - {ar(to)}
          </Typography>
          <Divider sx={{ mb: 2 }} />

          {isLoading && (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          )}
          {isError && (
            <Alert severity="error">
              تعذّر تحميل الآيات، تحقق من اتصالك بالإنترنت.
            </Alert>
          )}

          {todayAyahs.length > 0 && (
            <Typography
              sx={{
                fontFamily: '"Amiri Quran", serif',
                fontSize: { xs: 24, md: 30 },
                lineHeight: 2.3,
                mb: 3,
              }}
            >
              {todayAyahs
                .map((a) => `${a.text} ﴿${ar(a.numberInSurah)}﴾`)
                .join(" ")}
            </Typography>
          )}

          <Button
            variant="contained"
            size="large"
            onClick={markDone}
            disabled={saving || !data}
          >
            {saving ? "جارٍ الحفظ..." : "أتممت حفظ ورد اليوم"}
          </Button>
        </Paper>
      )}
    </Box>
  );
}

export default function HifzPlan() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    return onSnapshot(
      doc(db, "hifzPlans", user.uid),
      (snap) => {
        setPlan(snap.exists() ? snap.data() : null);
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل الخطة.", "error");
        setLoading(false);
      },
    );
  }, [user.uid]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const showForm = !plan || editing;

  if (showForm) {
    return (
      <>
        <PageHeader title="خطة الحفظ" />
        <Box
          sx={{
            minHeight: { xs: "calc(100vh - 144px)", md: "calc(100vh - 124px)" },
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <PlanForm
            canCancel={!!plan}
            onCancel={() => setEditing(false)}
            onDone={() => setEditing(false)}
          />
        </Box>
      </>
    );
  }

  return (
    <>
      <PageHeader title="خطة الحفظ" />
      <PlanView plan={plan} onNewPlan={() => setEditing(true)} />
    </>
  );
}
