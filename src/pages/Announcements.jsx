import { useEffect, useMemo, useState } from "react";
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
  Timestamp,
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
  CircularProgress,
  Divider,
  Alert,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import EmailIcon from "@mui/icons-material/Email";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import { timeLeft } from "../utils/helpers";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const statusOf = (p) => p.status || "pending";

const DURATIONS = [
  { minutes: "1", label: "دقيقة واحدة (للتجربة)" },
  { minutes: "360", label: "٦ ساعات" },
  { minutes: "720", label: "١٢ ساعة" },
  { minutes: "1440", label: "يوم واحد" },
  { minutes: "2880", label: "يومان" },
  { minutes: "4320", label: "٣ أيام" },
];

const EMPTY = { halaqaId: "", minutes: "1440", seats: "", description: "" };

function CreateAnnouncementDialog({ open, onClose, halaqat }) {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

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
    if (form.seats !== "") {
      const s = Number(form.seats);
      if (!Number.isInteger(s) || s < 1)
        e.seats = "أدخل عددًا صحيحًا لا يقل عن ١، أو اتركه فارغًا.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    const halaqa = halaqat.find((h) => h.id === form.halaqaId);
    setSaving(true);
    try {
      await addDoc(collection(db, "announcements"), {
        teacherId: user.uid,
        teacherName: profile?.name || "",
        halaqaId: halaqa.id,
        halaqaName: halaqa.name,
        description: form.description.trim(),
        seats: form.seats === "" ? null : Number(form.seats),
        applicantsCount: 0,
        closesAt: Timestamp.fromDate(
          dayjs().add(Number(form.minutes), "minute").toDate(),
        ),
        createdAt: serverTimestamp(),
      });
      showSnackbar("تم نشر الإعلان", "success");
      handleClose();
    } catch (err) {
      showSnackbar("تعذّر نشر الإعلان، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700 }}>إعلان حلقة جديد</DialogTitle>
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
            label="مدة عرض الإعلان"
            name="minutes"
            value={form.minutes}
            onChange={handleChange}
          >
            {DURATIONS.map((d) => (
              <MenuItem key={d.minutes} value={d.minutes}>
                {d.label}
              </MenuItem>
            ))}
          </FormField>
          <FormField
            label="عدد المقاعد (اختياري)"
            name="seats"
            type="number"
            value={form.seats}
            onChange={handleChange}
            required={false}
            error={!!errors.seats}
            helperText={errors.seats || "اتركه فارغًا لعدد غير محدود"}
          />

          <FormField
            label="وصف الحلقة (اختياري)"
            name="description"
            value={form.description}
            onChange={handleChange}
            required={false}
            multiline
            minRows={3}
            helperText="مثلًا: أوقات الحلقة، مستوى الطلاب المطلوب، طريقة المتابعة"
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
          <Button color="inherit" variant="outlined" onClick={handleClose}>
            إلغاء
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function ApplicantRow({ p, a, halaqa, closed, seatsFull }) {
  const { showSnackbar } = useSnackbar();
  const [busy, setBusy] = useState(false);
  const status = statusOf(p);
  const noEmail = !p.studentEmail;

  const composeUrl = () =>
    "https://mail.google.com/mail/?view=cm&fs=1&to=" +
    encodeURIComponent(p.studentEmail) +
    "&su=" +
    encodeURIComponent("قبول طلب انضمامك إلى حلقة " + a.halaqaName) +
    "&body=" +
    encodeURIComponent(
      "السلام عليكم ورحمة الله وبركاته " +
        p.studentName +
        "،\n\n" +
        "يسرّنا إبلاغك بقبول طلبك للانضمام إلى حلقة " +
        a.halaqaName +
        " مع المعلّم " +
        a.teacherName +
        ".\n\n" +
        "كود الحلقة: " +
        (halaqa?.code || "") +
        "\n\n" +
        "ادخل إلى المنصة، ثم صفحة «حلقتي»، وأدخل الكود.\n\n" +
        "بارك الله فيك.",
    );

  const openGmail = () => window.open(composeUrl(), "_blank", "noopener");

  const accept = async () => {
    openGmail();
    setBusy(true);
    try {
      await updateDoc(doc(db, "applications", p.id), {
        status: "accepted",
        codeSent: false,
        decidedAt: serverTimestamp(),
      });
      notify(p.studentId, {
        title: "تم قبول طلبك",
        body: "تم قبولك في حلقة " + a.halaqaName + "، سيصلك الكود على بريدك.",
        link: "/find-halaqa",
      });
      showSnackbar(
        "تم القبول، اضغط إرسال في نافذة Gmail ثم اضغط «تم الإرسال»",
        "success",
      );
    } catch (err) {
      showSnackbar("تعذّر حفظ القرار.", "error");
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    setBusy(true);
    try {
      await updateDoc(doc(db, "applications", p.id), {
        status: "rejected",
        decidedAt: serverTimestamp(),
      });
      notify(p.studentId, {
        title: "لم يُقبل طلبك",
        body: "لم يُقبل طلبك للانضمام إلى حلقة " + a.halaqaName + " هذه المرة.",
        link: "/find-halaqa",
      });
      showSnackbar("تم رفض الطلب", "success");
    } catch (err) {
      showSnackbar("تعذّر حفظ القرار.", "error");
    } finally {
      setBusy(false);
    }
  };

  const markSent = async () => {
    setBusy(true);
    try {
      await updateDoc(doc(db, "applications", p.id), {
        codeSent: true,
        sentAt: serverTimestamp(),
      });
      showSnackbar("تم تسجيل إرسال الكود", "success");
    } catch (err) {
      showSnackbar("تعذّر حفظ الحالة.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1.5,
        py: 1.5,
      }}
    >
      <Box>
        <Typography sx={{ fontWeight: 600 }}>{p.studentName}</Typography>
        <Typography
          sx={{
            fontSize: 13,
            color: "text.secondary",
            direction: "ltr",
            textAlign: "right",
          }}
        >
          {p.studentEmail || "لا يوجد بريد إلكتروني"}
        </Typography>
      </Box>

      <Box
        sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}
      >
        {status === "accepted" && (
          <>
            <Chip size="small" color="success" label="مقبول" />

            {p.codeSent ? (
              <Chip
                size="small"
                color="success"
                variant="outlined"
                icon={<EmailIcon />}
                label="تم إرسال الكود"
              />
            ) : (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<EmailIcon />}
                  disabled={noEmail || !halaqa}
                  onClick={openGmail}
                >
                  إرسال الكود بالإيميل
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  disabled={busy}
                  onClick={markSent}
                >
                  تم الإرسال
                </Button>
              </>
            )}
          </>
        )}

        {status === "rejected" && (
          <Chip size="small" color="error" label="مرفوض" />
        )}

        {status === "pending" && !closed && (
          <Chip size="small" color="warning" label="بانتظار انتهاء المدة" />
        )}
        {status === "pending" && closed && (
          <>
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<CheckIcon />}
              disabled={busy || noEmail || !halaqa || seatsFull}
              onClick={accept}
            >
              قبول
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<CloseIcon />}
              disabled={busy}
              onClick={reject}
            >
              رفض
            </Button>
          </>
        )}
      </Box>
    </Box>
  );
}

function AnnouncementCard({ a, halaqa, applicants, now }) {
  const { showSnackbar } = useSnackbar();
  const [open, setOpen] = useState(false);
  const closesMs = a.closesAt?.toMillis?.() ?? 0;
  const closed = closesMs <= now;
  const acceptedCount = applicants.filter(
    (p) => statusOf(p) === "accepted",
  ).length;
  const seatsFull = a.seats ? acceptedCount >= a.seats : false;

  const closeNow = async () => {
    try {
      await updateDoc(doc(db, "announcements", a.id), {
        closesAt: Timestamp.now(),
      });
      showSnackbar("تم إغلاق الإعلان", "success");
    } catch (err) {
      showSnackbar("تعذّر إغلاق الإعلان.", "error");
    }
  };

  return (
    <Paper sx={{ p: 3, mb: 2 }} elevation={2}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {a.halaqaName}
          </Typography>
          {a.description && (
            <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
              {a.description}
            </Typography>
          )}
        </Box>
        <Chip
          color={closed ? "default" : "success"}
          label={
            closed ? "مغلق" : "مفتوح · ينتهي بعد " + timeLeft(closesMs - now)
          }
          sx={{ alignSelf: "flex-start" }}
        />
      </Box>

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", my: 2 }}>
        <Chip size="small" label={"المتقدمون: " + ar(a.applicantsCount || 0)} />
        <Chip
          size="small"
          label={
            "المقبولون: " +
            ar(acceptedCount) +
            (a.seats ? " من " + ar(a.seats) : "")
          }
        />
        <Chip
          size="small"
          label={
            (closed ? "أُغلق: " : "ينتهي: ") +
            dayjs(closesMs).format("YYYY/MM/DD HH:mm")
          }
        />
      </Box>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
        <Button size="small" onClick={() => setOpen(!open)}>
          {open ? "إخفاء المتقدمين" : "عرض المتقدمين"}
        </Button>
        {!closed && (
          <Button
            size="small"
            color="error"
            variant="outlined"
            onClick={closeNow}
          >
            إغلاق الآن
          </Button>
        )}
      </Box>

      {open && (
        <Box sx={{ mt: 2 }}>
          <Divider sx={{ mb: 1 }} />

          {!closed && (
            <Alert severity="info" sx={{ mb: 1 }}>
              يمكنك قبول المتقدمين أو رفضهم بعد انتهاء مدة العرض.
            </Alert>
          )}
          {seatsFull && (
            <Alert severity="warning" sx={{ mb: 1 }}>
              اكتمل عدد المقاعد، لا يمكن قبول المزيد.
            </Alert>
          )}

          {applicants.length === 0 && (
            <Typography sx={{ color: "text.secondary", py: 1 }}>
              لا يوجد متقدمون بعد.
            </Typography>
          )}

          {applicants.map((p) => (
            <ApplicantRow
              key={p.id}
              p={p}
              a={a}
              halaqa={halaqa}
              closed={closed}
              seatsFull={seatsFull}
            />
          ))}
        </Box>
      )}
    </Paper>
  );
}

export default function Announcements() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [halaqat, setHalaqat] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [applications, setApplications] = useState([]);
  const [ready, setReady] = useState({ halaqat: false, announcements: false });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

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
      query(
        collection(db, "announcements"),
        where("teacherId", "==", user.uid),
      ),
      (s) => {
        setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("announcements");
      },
      onError("announcements"),
    );
    const u3 = onSnapshot(
      query(collection(db, "applications"), where("teacherId", "==", user.uid)),
      (s) => setApplications(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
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
      [...announcements].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      ),
    [announcements],
  );

  if (!ready.halaqat || !ready.announcements) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="إعلاناتي"
        subtitle="انشر إعلانًا لحلقتك، وبعد انتهاء المدة اقبل المتقدمين ليصلهم الكود بالإيميل"
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            disabled={halaqat.length === 0}
            onClick={() => setDialogOpen(true)}
          >
            إعلان جديد
          </Button>
        }
      />

      {halaqat.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            أنشئ حلقة من صفحة حلقاتي أولًا لتتمكن من نشر إعلان عنها.
          </Typography>
        </Paper>
      )}

      {halaqat.length > 0 && sorted.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد إعلانات بعد، اضغط "إعلان جديد" للبدء.
          </Typography>
        </Paper>
      )}

      {sorted.map((a) => (
        <AnnouncementCard
          key={a.id}
          a={a}
          halaqa={halaqat.find((h) => h.id === a.halaqaId)}
          applicants={applications
            .filter((p) => p.announcementId === a.id)
            .sort(
              (x, y) =>
                (x.createdAt?.toMillis?.() ?? 0) -
                (y.createdAt?.toMillis?.() ?? 0),
            )}
          now={now}
        />
      ))}

      <CreateAnnouncementDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        halaqat={halaqat}
      />
    </Box>
  );
}
