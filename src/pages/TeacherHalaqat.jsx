import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  serverTimestamp,
  getDocs,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  CircularProgress,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import PeopleIcon from "@mui/icons-material/People";
import { db } from "../firebase";
import { deleteHalaqaCascade } from "../api/halaqa";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const makeCode = () =>
  Array.from(
    { length: 6 },
    () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
  ).join("");

function CreateHalaqaDialog({ open, onClose }) {
  const { user, profile } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const notifyAdmins = async (halaqaName) => {
    try {
      const snap = await getDocs(
        query(collection(db, "users"), where("role", "==", "admin")),
      );
      snap.forEach((a) => {
        if (a.id === user.uid) return;
        notify(a.id, {
          title: "حلقة جديدة",
          body: (profile?.name || "معلّم") + " أنشأ حلقة «" + halaqaName + "»",
          link: "/halaqat",
        });
      });
    } catch (err) {}
  };

  const handleClose = () => {
    setName("");
    setError("");
    onClose();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("اسم الحلقة مطلوب.");
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "halaqat"), {
        name: name.trim(),
        teacherId: user.uid,
        teacherName: profile?.name || "",
        code: makeCode(),
        studentIds: [],
        createdAt: serverTimestamp(),
      });
      notifyAdmins(name.trim());
      showSnackbar("تم إنشاء الحلقة بنجاح", "success");
      handleClose();
    } catch (err) {
      showSnackbar("تعذّر إنشاء الحلقة، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <form onSubmit={handleCreate} noValidate>
        <DialogTitle sx={{ fontWeight: 700 }}>إنشاء حلقة جديدة</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <FormField
            label="اسم الحلقة"
            name="halaqaName"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            error={!!error}
            helperText={error}
            autoFocus
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 , display:"flex", justifyContent:"space-between"}}>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "جارٍ الإنشاء..." : "إنشاء"}
          </Button>
          <Button color="inherit" variant="outlined" onClick={handleClose}>
            إلغاء
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function TeacherHalaqat() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [halaqat, setHalaqat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
      (s) => {
        setHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل الحلقات.", "error");
        setLoading(false);
      },
    );
  }, [user.uid]);

  const sorted = useMemo(
    () =>
      [...halaqat].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      ),
    [halaqat],
  );
  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showSnackbar("تم نسخ رمز الحلقة", "success");
    } catch (err) {
      showSnackbar("تعذّر نسخ الرمز.", "error");
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteHalaqaCascade(toDelete.id);
      showSnackbar("تم حذف الحلقة", "success");
      setToDelete(null);
    } catch (err) {
      showSnackbar("تعذّر حذف الحلقة، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setDeleting(false);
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
      <PageHeader
        title="حلقاتي"
        subtitle="أنشئ حلقاتك وشارك رموزها وأدرها من هنا"
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setDialogOpen(true)}
          >
            حلقة جديدة
          </Button>
        }
      />

      {sorted.length === 0 && (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            لا توجد حلقات بعد
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            أنشئ حلقتك الأولى، ثم انشر إعلانًا عنها ليتقدم الطلاب للانضمام.
          </Typography>
        </Paper>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(2, 1fr)",
            lg: "repeat(3, 1fr)",
          },
          gap: 2,
        }}
      >
        {sorted.map((h) => (
          <Paper
            key={h.id}
            sx={{ p: 3, display: "flex", flexDirection: "column", gap: 2 }}
            elevation={2}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 1,
              }}
            >
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {h.name}
                </Typography>
                <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
                  {h.createdAt?.toDate
                    ? "أُنشئت في " +
                      dayjs(h.createdAt.toDate()).format("YYYY/MM/DD")
                    : ""}
                </Typography>
              </Box>
              <Tooltip title="حذف الحلقة">
                <IconButton color="error" onClick={() => setToDelete(h)}>
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            </Box>

            <Chip
              size="small"
              color="primary"
              sx={{ alignSelf: "flex-start" }}
              label={"عدد الطلاب: " + ar((h.studentIds || []).length)}
            />

            <Box>
              <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
                رمز الانضمام
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography
                  sx={{
                    fontSize: 24,
                    fontWeight: 700,
                    letterSpacing: 4,
                    direction: "ltr",
                  }}
                >
                  {h.code}
                </Typography>
                <Tooltip title="نسخ الرمز">
                  <IconButton color="primary" onClick={() => copyCode(h.code)}>
                    <ContentCopyIcon />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>

            <Button
              variant="outlined"
              startIcon={<PeopleIcon />}
              sx={{ mt: "auto", alignSelf: "flex-start" }}
              onClick={() => navigate("/students?halaqa=" + h.id)}
            >
              عرض الطلاب
            </Button>
          </Paper>
        ))}
      </Box>

      <CreateHalaqaDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />

      <Dialog
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>حذف الحلقة</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1.5 }}>
            {"هل أنت متأكد من حذف حلقة «" + (toDelete?.name || "") + "»؟"}
          </DialogContentText>
          <Box
            component="ul"
            sx={{ m: 0, pl: 3, color: "text.secondary", fontSize: 14 }}
          >
            <li>
              {"سيخرج جميع الطلاب (" +
                ar((toDelete?.studentIds || []).length) +
                ") من الحلقة."}
            </li>
            <li>تُحذف إعلانات الحلقة وطلبات الانضمام والواجبات.</li>
            <li>
              يُلغى الورد الحالي للطلاب، وتُحذف التسميعات التي لم تُقيَّم بعد.
            </li>
            <li>محفوظات الطلاب ومراجعاتهم لا تتأثر.</li>
            <li>لا يمكن التراجع عن هذه العملية.</li>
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
            disabled={deleting}
            onClick={confirmDelete}
          >
            {deleting ? "جارٍ الحذف..." : "حذف الحلقة"}
          </Button>
          <Button
            color="inherit"
            variant="outlined"
            disabled={deleting}
            onClick={() => setToDelete(null)}
          >
            إلغاء
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
