import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { collection, onSnapshot, doc, deleteDoc } from "firebase/firestore";
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Tooltip,
  CircularProgress,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { db } from "../firebase";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";

const ar = (n) => Number(n).toLocaleString("ar-EG");

export default function AdminHalaqat() {
  const { showSnackbar } = useSnackbar();
  const [halaqat, setHalaqat] = useState(null);
  const [users, setUsers] = useState([]);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    const u1 = onSnapshot(
      collection(db, "halaqat"),
      (s) => setHalaqat(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {
        showSnackbar("تعذّر تحميل الحلقات.", "error");
        setHalaqat([]);
      },
    );
    const u2 = onSnapshot(
      collection(db, "users"),
      (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {},
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const teacherName = useMemo(() => {
    const m = {};
    users.forEach((u) => (m[u.id] = u.name));
    return m;
  }, [users]);

  const handleDelete = async () => {
    const h = toDelete;
    setToDelete(null);
    try {
      await deleteDoc(doc(db, "halaqat", h.id));
      showSnackbar("تم حذف الحلقة", "success");
    } catch (err) {
      showSnackbar("تعذّر حذف الحلقة.", "error");
    }
  };

  if (!halaqat) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="الحلقات"
        subtitle={"إجمالي الحلقات: " + ar(halaqat.length)}
      />

      {halaqat.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد حلقات بعد.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} elevation={2}>
          <Table>
            <TableHead>
              <TableRow sx={{ "& th": { fontWeight: 700 } }}>
                <TableCell>اسم الحلقة</TableCell>
                <TableCell>المعلّم</TableCell>
                <TableCell align="center">عدد الطلاب</TableCell>
                <TableCell>تاريخ الإنشاء</TableCell>
                <TableCell align="center">حذف</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {halaqat.map((h) => (
                <TableRow key={h.id} hover>
                  <TableCell>{h.name}</TableCell>
                  <TableCell>{teacherName[h.teacherId] || "—"}</TableCell>
                  <TableCell align="center">
                    {ar((h.studentIds || []).length)}
                  </TableCell>
                  <TableCell>
                    {h.createdAt?.toDate
                      ? dayjs(h.createdAt.toDate()).format("YYYY/MM/DD")
                      : "—"}
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title="حذف الحلقة">
                      <IconButton color="error" onClick={() => setToDelete(h)}>
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>حذف الحلقة</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {"هل أنت متأكد من حذف حلقة «" +
              (toDelete?.name || "") +
              "»؟ لا يمكن التراجع."}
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
          <Button onClick={handleDelete} variant="contained" color="error">
            حذف
          </Button>
          <Button
            onClick={() => setToDelete(null)}
            variant="outlined"
            color="inherit"
          >
            إلغاء
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
