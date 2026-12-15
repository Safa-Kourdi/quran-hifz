import { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  updateDoc,
  doc,
  arrayUnion,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import GroupsIcon from "@mui/icons-material/Groups";
import LogoutIcon from "@mui/icons-material/Logout";
import { db } from "../firebase";
import { removeStudentFromHalaqa } from "../api/halaqa";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");

export default function MyHalaqa() {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [halaqat, setHalaqat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);
  const [toLeave, setToLeave] = useState(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, "halaqat"),
      where("studentIds", "array-contains", user.uid),
    );
    return onSnapshot(
      q,
      (snap) => {
        setHalaqat(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل حلقاتك.", "error");
        setLoading(false);
      },
    );
  }, [user.uid]);

  const handleJoin = async (e) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setError("رمز الحلقة مطلوب.");
      return;
    }
    setJoining(true);
    try {
      const snap = await getDocs(
        query(collection(db, "halaqat"), where("code", "==", clean)),
      );
      if (snap.empty) {
        setError("رمز الحلقة غير صحيح.");
        return;
      }
      const found = snap.docs[0];
      if ((found.data().studentIds || []).includes(user.uid)) {
        setError("أنت منضم إلى هذه الحلقة بالفعل.");
        return;
      }
      await updateDoc(doc(db, "halaqat", found.id), {
        studentIds: arrayUnion(user.uid),
      });
      showSnackbar("تم الانضمام إلى حلقة " + found.data().name, "success");
      setCode("");
    } catch (err) {
      showSnackbar(
        "تعذّر الانضمام إلى الحلقة، يرجى المحاولة مرة أخرى.",
        "error",
      );
    } finally {
      setJoining(false);
    }
  };

  const confirmLeave = async () => {
    setLeaving(true);
    try {
      await removeStudentFromHalaqa(toLeave.id, user.uid);
      notify(toLeave.teacherId, {
        title: "طالب غادر الحلقة",
        body: (profile?.name || "طالب") + " غادر حلقة " + toLeave.name + ".",
        link: "/students",
      });
      showSnackbar("غادرت الحلقة", "success");
      setToLeave(null);
    } catch (err) {
      showSnackbar("تعذّرت مغادرة الحلقة، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setLeaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader title="حلقتي" />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Paper sx={{ p: 3 }} elevation={2}>
          <Typography sx={{ fontWeight: 700, mb: 2 }}>
            الانضمام إلى حلقة
          </Typography>
          <form onSubmit={handleJoin} noValidate>
            <FormField
              label="رمز الحلقة"
              name="code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError("");
              }}
              error={!!error}
              helperText={error || "اطلب الرمز من معلّمك"}
              slotProps={{
                htmlInput: {
                  maxLength: 6,
                  style: { letterSpacing: 4, direction: "ltr" },
                },
              }}
            />
            <Button type="submit" variant="contained" disabled={joining}>
              {joining ? "جارٍ الانضمام..." : "انضمام"}
            </Button>
          </form>
        </Paper>

        <Box>
          {halaqat.length === 0 ? (
            <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
              <GroupsIcon color="primary" sx={{ fontSize: 48, mb: 1 }} />
              <Typography sx={{ color: "text.secondary" }}>
                لم تنضم إلى أي حلقة بعد.
              </Typography>
            </Paper>
          ) : (
            halaqat.map((h) => (
              <Paper key={h.id} sx={{ p: 3, mb: 2 }} elevation={2}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {h.name}
                </Typography>
                <Typography sx={{ color: "text.secondary", mb: 1.5 }}>
                  {"المعلّم: " + h.teacherName}
                </Typography>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1,
                  }}
                >
                  <Chip
                    size="small"
                    color="primary"
                    label={"عدد الطلاب: " + ar((h.studentIds || []).length)}
                  />
                  <Button
                    size="small"
                    color="error"
                    variant="outlined"
                    startIcon={<LogoutIcon />}
                    onClick={() => setToLeave(h)}
                  >
                    مغادرة الحلقة
                  </Button>
                </Box>
              </Paper>
            ))
          )}
        </Box>
      </Box>

      <Dialog
        open={!!toLeave}
        onClose={() => !leaving && setToLeave(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>مغادرة الحلقة</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1.5 }}>
            {"هل تريد مغادرة حلقة «" + (toLeave?.name || "") + "»؟"}
          </DialogContentText>
          <Box
            component="ul"
            sx={{ m: 0, pl: 3, color: "text.secondary", fontSize: 14 }}
          >
            <li>يُلغى ورديك الحالي.</li>
            <li>تُحذف تسميعاتك التي لم تُقيَّم بعد.</li>
            <li>محفوظاتك ومراجعاتك تبقى محفوظة.</li>
            <li>يمكنك العودة لاحقًا بإدخال رمز الحلقة.</li>
          </Box>
        </DialogContent>
        <DialogActions
          sx={{
            px: 3,
            pb: 2,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Button
            color="error"
            variant="contained"
            disabled={leaving}
            onClick={confirmLeave}
          >
            {leaving ? "جارٍ المغادرة..." : "مغادرة الحلقة"}
          </Button>
          <Button
            color="inherit"
            disabled={leaving}
            variant="outlined"
            onClick={() => setToLeave(null)}
          >
            إلغاء
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
