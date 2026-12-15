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
  serverTimestamp,
  Timestamp,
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
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import RecitationStatus from "../components/RecitationStatus";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;

function RecitationCard({ r }) {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  const pending = r.status === "pending";
  const recentlyAccepted =
    r.status === "accepted" &&
    r.wirdId &&
    r.reviewedAt?.toMillis &&
    Date.now() - r.reviewedAt.toMillis() < TWO_DAYS;

  const decide = async (decision) => {
    if (decision === "rejected" && !feedback.trim()) {
      setError("اكتب سبب عدم القبول ليعرف الطالب ما يصحّحه.");
      return;
    }
    setSaving(decision);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "recitations", r.id), {
        status: decision,
        feedback: feedback.trim(),
        reviewedAt: serverTimestamp(),
      });

      if (decision === "accepted" && r.wirdId) {
        batch.set(doc(collection(db, "progress")), {
          studentId: r.studentId,
          surah: r.surah,
          surahName: r.surahName,
          fromAyah: r.fromAyah,
          toAyah: r.toAyah,
          status: "memorized",
          level: 0,
          memorizedAt: serverTimestamp(),
          lastReviewed: null,
          nextReview: Timestamp.fromDate(
            dayjs().add(1, "day").startOf("day").toDate(),
          ),
        });
        batch.update(doc(db, "wirds", r.wirdId), {
          status: "completed",
          completedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      notify(r.studentId, {
        title: decision === "accepted" ? "تم قبول تسميعك" : "لم يُقبل تسميعك",
        body:
          "سورة " +
          r.surahName +
          (feedback.trim() ? " - ملاحظة المعلّم: " + feedback.trim() : ""),
        link: "/my-recitations",
      });
      showSnackbar(
        decision === "accepted"
          ? "تم القبول، لا تنسَ تحديد الورد التالي للطالب"
          : "تم تسجيل عدم القبول وإرسال ملاحظتك للطالب",
        "success",
      );
    } catch (err) {
      showSnackbar("تعذّر حفظ القرار، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving("");
    }
  };

  return (
    <Paper sx={{ p: 3, mb: 2 }} elevation={2}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography sx={{ fontWeight: 700 }}>{r.studentName}</Typography>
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
          {!pending && <RecitationStatus status={r.status} />}
        </Box>
      </Box>

      <audio
        controls
        src={r.audioUrl}
        style={{ width: "100%", marginTop: 16 }}
      />

      {pending ? (
        <Box sx={{ mt: 2 }}>
          <FormField
            label="ملاحظة للطالب (مطلوبة عند عدم القبول)"
            name={"feedback-" + r.id}
            value={feedback}
            onChange={(e) => {
              setFeedback(e.target.value);
              setError("");
            }}
            required={false}
            multiline
            minRows={2}
            error={!!error}
            helperText={error}
          />

          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              color="success"
              startIcon={<CheckIcon />}
              disabled={!!saving}
              onClick={() => decide("accepted")}
            >
              {saving === "accepted" ? "جارٍ الحفظ..." : "مقبول"}
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<CloseIcon />}
              disabled={!!saving}
              onClick={() => decide("rejected")}
            >
              {saving === "rejected" ? "جارٍ الحفظ..." : "غير مقبول"}
            </Button>
          </Box>
        </Box>
      ) : (
        <Box sx={{ mt: 2 }}>
          {r.feedback && (
            <Typography sx={{ color: "text.secondary", mb: 1 }}>
              {"ملاحظتك: " + r.feedback}
            </Typography>
          )}
          {recentlyAccepted && (
            <Button
              variant="outlined"
              onClick={() => navigate("/students/" + r.studentId)}
            >
              تحديد الورد التالي
            </Button>
          )}
        </Box>
      )}
    </Paper>
  );
}

export default function Recitations() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending");

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "recitations"), where("teacherId", "==", user.uid)),
      (s) => {
        setItems(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل التسميعات.", "error");
        setLoading(false);
      },
    );
  }, [user.uid]);

  const byDate = (a, b) =>
    (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);

  const pending = useMemo(
    () => items.filter((i) => i.status === "pending").sort(byDate),
    [items],
  );
  const decided = useMemo(
    () => items.filter((i) => i.status !== "pending").sort(byDate),
    [items],
  );
  const list = tab === "pending" ? pending : decided;

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader title="التسميع" />

      <Paper sx={{ mb: 3 }} elevation={2}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth">
          <Tab
            value="pending"
            label={"بانتظار التقييم (" + ar(pending.length) + ")"}
          />
          <Tab
            value="decided"
            label={"تم تقييمها (" + ar(decided.length) + ")"}
          />
        </Tabs>
      </Paper>

      {list.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            {tab === "pending"
              ? "لا توجد تسميعات بانتظار التقييم."
              : "لم تقيّم أي تسميع بعد."}
          </Typography>
        </Paper>
      )}

      {list.map((r) => (
        <RecitationCard key={r.id} r={r} />
      ))}
    </Box>
  );
}
