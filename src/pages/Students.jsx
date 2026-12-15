import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  Tabs,
  Tab,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Chip,
  CircularProgress,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import { db } from "../firebase";
import { removeStudentFromHalaqa } from "../api/halaqa";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import { notify } from "../api/notify";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const MAX_LEVEL = 6;
const MAX_IN = 30;

export default function Students() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [halaqat, setHalaqat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(searchParams.get("halaqa"));
  const [users, setUsers] = useState([]);
  const [progress, setProgress] = useState([]);
  const [toRemove, setToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
      (snap) => {
        setHalaqat(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => {
        showSnackbar("تعذّر تحميل الحلقات.", "error");
        setLoading(false);
      },
    );
  }, [user.uid]);

  const activeId = halaqat.some((h) => h.id === selectedId)
    ? selectedId
    : halaqat[0]?.id;
  const selected = halaqat.find((h) => h.id === activeId);
  const studentIds = selected?.studentIds || [];
  const idsKey = studentIds.join(",");

  useEffect(() => {
    if (studentIds.length === 0) {
      setUsers([]);
      setProgress([]);
      return;
    }
    const ids = studentIds.slice(0, MAX_IN);
    const onError = () => showSnackbar("تعذّر تحميل بيانات الطلاب.", "error");
    const u1 = onSnapshot(
      query(collection(db, "users"), where("uid", "in", ids)),
      (snap) => setUsers(snap.docs.map((d) => d.data())),
      onError,
    );
    const u2 = onSnapshot(
      query(collection(db, "progress"), where("studentId", "in", ids)),
      (snap) => setProgress(snap.docs.map((d) => d.data())),
      onError,
    );
    return () => {
      u1();
      u2();
    };
  }, [idsKey]);

  const rows = useMemo(() => {
    const now = Date.now();
    return users.map((u) => {
      const mine = progress.filter((p) => p.studentId === u.uid);
      const times = mine
        .flatMap((p) => [p.memorizedAt, p.lastReviewed])
        .filter(Boolean)
        .map((t) => t.toMillis());
      return {
        uid: u.uid,
        name: u.name,
        ayahs: mine.reduce((s, p) => s + p.toAyah - p.fromAyah + 1, 0),
        mastered: mine.filter((p) => (p.level ?? 0) >= MAX_LEVEL).length,
        dueCount: mine.filter(
          (p) => p.nextReview && p.nextReview.toMillis() <= now,
        ).length,
        last: times.length ? Math.max(...times) : null,
      };
    });
  }, [users, progress]);

  const confirmRemove = async () => {
    setRemoving(true);
    try {
      await removeStudentFromHalaqa(selected.id, toRemove.uid);
      notify(toRemove.uid, {
        title: "تمت إزالتك من حلقة",
        body: "أزالك المعلّم من حلقة " + selected.name + ".",
        link: "/find-halaqa",
      });
      showSnackbar("تمت إزالة الطالب من الحلقة", "success");
      setToRemove(null);
    } catch (err) {
      showSnackbar("تعذّرت إزالة الطالب، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setRemoving(false);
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
        title="طلابي"
        actions={
          <Button
            variant="outlined"
            startIcon={<SettingsIcon />}
            onClick={() => navigate("/my-halaqat")}
          >
            إدارة الحلقات
          </Button>
        }
      />

      {halaqat.length === 0 ? (
        <Paper sx={{ p: 5, textAlign: "center" }} elevation={2}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            لا توجد حلقات بعد
          </Typography>
          <Typography sx={{ color: "text.secondary", mb: 2 }}>
            أنشئ حلقة من صفحة حلقاتي ليظهر طلابك هنا.
          </Typography>
          <Button variant="contained" onClick={() => navigate("/my-halaqat")}>
            الذهاب إلى حلقاتي
          </Button>
        </Paper>
      ) : (
        <>
          <Paper sx={{ mb: 3 }} elevation={2}>
            <Tabs
              value={activeId}
              onChange={(_, v) => setSelectedId(v)}
              variant="scrollable"
              scrollButtons="auto"
            >
              {halaqat.map((h) => (
                <Tab key={h.id} value={h.id} label={h.name} />
              ))}
            </Tabs>
          </Paper>

          <Typography sx={{ color: "text.secondary", mb: 2 }}>
            {"عدد الطلاب في الحلقة: " + ar(studentIds.length)}
          </Typography>

          {rows.length === 0 ? (
            <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
              <Typography sx={{ color: "text.secondary" }}>
                لم ينضم أي طالب إلى هذه الحلقة بعد.
              </Typography>
            </Paper>
          ) : (
            <TableContainer component={Paper} elevation={2}>
              <Table>
                <TableHead>
                  <TableRow sx={{ "& th": { fontWeight: 700 } }}>
                    <TableCell>الطالب</TableCell>
                    <TableCell align="center">آيات محفوظة</TableCell>
                    <TableCell align="center">مقاطع متقنة</TableCell>
                    <TableCell align="center">مراجعات مستحقة</TableCell>
                    <TableCell align="center">آخر نشاط</TableCell>
                    <TableCell align="center">إجراءات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.uid}
                      hover
                      onClick={() => navigate("/students/" + r.uid)}
                      sx={{ cursor: "pointer" }}
                    >
                      <TableCell
                        sx={{ fontWeight: 600, color: "primary.main" }}
                      >
                        {r.name}
                      </TableCell>
                      <TableCell align="center">{ar(r.ayahs)}</TableCell>
                      <TableCell align="center">{ar(r.mastered)}</TableCell>
                      <TableCell align="center">
                        <Chip
                          size="small"
                          label={ar(r.dueCount)}
                          color={r.dueCount > 0 ? "warning" : "default"}
                        />
                      </TableCell>
                      <TableCell align="center">
                        {r.last ? dayjs(r.last).format("YYYY/MM/DD") : "—"}
                      </TableCell>
                      <TableCell
                        align="center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Tooltip title="إزالة من الحلقة">
                          <IconButton
                            color="error"
                            onClick={() => setToRemove(r)}
                          >
                            <PersonRemoveIcon />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </>
      )}
      <Dialog
        open={!!toRemove}
        onClose={() => !removing && setToRemove(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>إزالة طالب من الحلقة</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1.5 }}>
            {"هل تريد إزالة «" +
              (toRemove?.name || "") +
              "» من حلقة «" +
              (selected?.name || "") +
              "»؟"}
          </DialogContentText>
          <Box
            component="ul"
            sx={{ m: 0, pl: 3, color: "text.secondary", fontSize: 14 }}
          >
            <li>يخرج الطالب من الحلقة ويُلغى ورده الحالي.</li>
            <li>تُحذف تسميعاته التي لم تُقيَّم بعد.</li>
            <li>محفوظاته ومراجعاته لا تتأثر.</li>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, display:"flex", justifyContent:"space-between" }}>
          <Button
            color="error"
            variant="contained"
            disabled={removing}
            onClick={confirmRemove}
          >
            {removing ? "جارٍ الإزالة..." : "إزالة الطالب"}
          </Button>
          <Button
            color="inherit"
            variant="outlined"
            disabled={removing}
            onClick={() => setToRemove(null)}
          >
            إلغاء
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
