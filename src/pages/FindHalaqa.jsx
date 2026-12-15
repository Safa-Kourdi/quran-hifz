import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  writeBatch,
  increment,
  serverTimestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from "@mui/material";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import { timeLeft } from "../utils/helpers";
import {notify} from "../api/notify"

const ar = (n) => Number(n).toLocaleString("ar-EG");
const closesOf = (a) => a.closesAt?.toMillis?.() ?? 0;

function ApplyDialog({ announcement, onClose }) {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [name, setName] = useState(profile?.name || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const email = profile?.email || user.email || "";

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!name.trim()) {
      setError("الاسم مطلوب.");
      return;
    }
    const a = announcement;
    setSaving(true);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "applications", a.id + "_" + user.uid), {
        announcementId: a.id,
        halaqaId: a.halaqaId,
        halaqaName: a.halaqaName,
        teacherId: a.teacherId,
        studentId: user.uid,
        studentName: name.trim(),
        studentEmail: email,
        status: "pending",
        createdAt: serverTimestamp(),
        decidedAt: null,
      });
      batch.update(doc(db, "announcements", a.id), {
        applicantsCount: increment(1),
      });
      await batch.commit();
      notify(a.teacherId, {
        title: "طلب انضمام جديد",
        body: name.trim() + " قدّم طلبًا للانضمام إلى حلقة " + a.halaqaName,
        link: "/announcements",
      });
      showSnackbar(
        "تم إرسال طلبك، سيقرر المعلّم بعد انتهاء مدة العرض",
        "success",
      );
      onClose();
    } catch (err) {
      showSnackbar("تعذّر إرسال الطلب، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {"طلب انضمام إلى " + announcement.halaqaName}
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <FormField
            label="الاسم"
            name="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            error={!!error}
            helperText={error}
          />
          <Alert severity="info">
            {"في حال قبول طلبك سيصلك كود الحلقة على بريدك: " + email}
          </Alert>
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
            {saving ? "جارٍ الإرسال..." : "إرسال الطلب"}
          </Button>
          <Button color="inherit" variant="outlined" onClick={onClose}>
            إلغاء
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function FindHalaqa() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState([]);
  const [apps, setApps] = useState([]);
  const [myHalaqat, setMyHalaqat] = useState([]);
  const [ready, setReady] = useState({ a: false, apps: false, h: false });
  const [now, setNow] = useState(Date.now());
  const [target, setTarget] = useState(null);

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
      collection(db, "announcements"),
      (s) => {
        setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("a");
      },
      onError("a"),
    );
    const u2 = onSnapshot(
      query(collection(db, "applications"), where("studentId", "==", user.uid)),
      (s) => {
        setApps(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("apps");
      },
      onError("apps"),
    );
    const u3 = onSnapshot(
      query(
        collection(db, "halaqat"),
        where("studentIds", "array-contains", user.uid),
      ),
      (s) => {
        setMyHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        mark("h");
      },
      onError("h"),
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user.uid]);

  const openList = useMemo(
    () =>
      announcements
        .filter((a) => closesOf(a) > now)
        .sort((a, b) => closesOf(a) - closesOf(b)),
    [announcements, now],
  );

  const myApps = useMemo(
    () =>
      [...apps].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      ),
    [apps],
  );

  if (!ready.a || !ready.apps || !ready.h) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="الحلقات المتاحة"
        subtitle="قدّم طلب انضمام، وبعد انتهاء مدة العرض يقرر المعلّم، وعند القبول يصلك الكود على بريدك"
      />

      <Typography sx={{ fontWeight: 700, fontSize: 18, mb: 2 }}>
        إعلانات مفتوحة
      </Typography>

      {openList.length === 0 && (
        <Paper sx={{ p: 4, textAlign: "center", mb: 3 }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد إعلانات مفتوحة حاليًا، تابع الصفحة لاحقًا.
          </Typography>
        </Paper>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
          gap: 2,
          mb: 4,
        }}
      >
        {openList.map((a) => {
          const applied = apps.some((p) => p.announcementId === a.id);
          const joined = myHalaqat.some((h) => h.id === a.halaqaId);

          return (
            <Paper
              key={a.id}
              sx={{ p: 3, display: "flex", flexDirection: "column", gap: 1.5 }}
              elevation={2}
            >
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {a.halaqaName}
              </Typography>
              <Typography sx={{ color: "text.secondary" }}>
                {"المعلّم: " + a.teacherName}
              </Typography>
              {a.description && <Typography>{a.description}</Typography>}

              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Chip
                  size="small"
                  color="warning"
                  label={"ينتهي بعد " + timeLeft(closesOf(a) - now)}
                />
                {a.seats && (
                  <Chip size="small" label={"عدد المقاعد: " + ar(a.seats)} />
                )}
              </Box>

              <Box sx={{ mt: "auto", pt: 1 }}>
                {joined ? (
                  <Chip color="success" label="أنت منضم إلى هذه الحلقة" />
                ) : applied ? (
                  <Chip color="success" label="تم تقديم طلبك" />
                ) : (
                  <Button variant="contained" onClick={() => setTarget(a)}>
                    قدّم طلب انضمام
                  </Button>
                )}
              </Box>
            </Paper>
          );
        })}
      </Box>

      <Typography sx={{ fontWeight: 700, fontSize: 18, mb: 2 }}>
        طلباتي
      </Typography>

      {myApps.length === 0 && (
        <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لم تقدّم أي طلب بعد.
          </Typography>
        </Paper>
      )}
      {myApps.map((p) => {
        const ann = announcements.find((x) => x.id === p.announcementId);
        const closed = ann ? closesOf(ann) <= now : false;
        const joined = myHalaqat.some((h) => h.id === p.halaqaId);
        const status = p.status || "pending";

        return (
          <Paper key={p.id} sx={{ p: 3, mb: 2 }} elevation={2}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
              {p.halaqaName}
            </Typography>

            {joined && <Chip color="success" label="أنت منضم إلى هذه الحلقة" />}

            {!joined && status === "pending" && !closed && (
              <Chip
                color="warning"
                label={
                  "بانتظار انتهاء مدة العرض، ينتهي بعد " +
                  timeLeft((ann ? closesOf(ann) : now) - now)
                }
              />
            )}

            {!joined && status === "pending" && closed && (
              <Chip color="warning" label="بانتظار قرار المعلّم" />
            )}

            {!joined && status === "rejected" && (
              <Chip color="error" label="لم يُقبل طلبك هذه المرة" />
            )}

            {!joined && status === "accepted" && (
              <Box>
                <Alert severity="success" sx={{ mb: 2 }}>
                  {"تم قبول طلبك. سيصلك كود الحلقة على بريدك" +
                    (p.studentEmail ? " (" + p.studentEmail + ")" : "") +
                    "، وإن لم تجده فتفقّد البريد المزعج."}
                </Alert>
                <Button
                  variant="contained"
                  onClick={() => navigate("/my-halaqa")}
                >
                  لدي الكود، انضم الآن
                </Button>
              </Box>
            )}

            <Typography sx={{ color: "text.secondary", fontSize: 13, mt: 1.5 }}>
              {"قُدّم الطلب: " +
                (p.createdAt?.toDate
                  ? dayjs(p.createdAt.toDate()).format("YYYY/MM/DD")
                  : "")}
            </Typography>
          </Paper>
        );
      })}

      {target && (
        <ApplyDialog announcement={target} onClose={() => setTarget(null)} />
      )}
    </Box>
  );
}
