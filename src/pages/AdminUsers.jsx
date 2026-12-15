import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  Box,
  Paper,
  Chip,
  TextField,
  MenuItem,
  Select,
  CircularProgress,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Typography,
  IconButton,
  Tooltip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const roleNames = { student: "طالب", teacher: "معلّم", admin: "مدير" };
const FILTERS = [
  { value: "all", label: "الكل" },
  { value: "student", label: "طلاب" },
  { value: "teacher", label: "معلّمون" },
  { value: "admin", label: "مدراء" },
];

export default function AdminUsers() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    return onSnapshot(
      collection(db, "users"),
      (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {
        showSnackbar("تعذّر تحميل المستخدمين.", "error");
        setUsers([]);
      },
    );
  }, []);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (users || [])
      .filter((u) => filter === "all" || u.role === filter)
      .filter(
        (u) =>
          !term ||
          String(u.name || "")
            .toLowerCase()
            .includes(term) ||
          String(u.email || "")
            .toLowerCase()
            .includes(term),
      )
      .sort((a, b) =>
        String(a.name || "").localeCompare(String(b.name || ""), "ar"),
      );
  }, [users, search, filter]);

  const changeRole = async (u, role) => {
    try {
      await updateDoc(doc(db, "users", u.id), { role });
      showSnackbar("تم تغيير الدور", "success");
    } catch (err) {
      showSnackbar("تعذّر تغيير الدور.", "error");
    }
  };

  const handleDelete = async () => {
    const u = toDelete;
    setDeleting(true);
    try {
      if (u.role === "teacher") {
        const hs = await getDocs(
          query(collection(db, "halaqat"), where("teacherId", "==", u.id)),
        );
        if (!hs.empty) {
          showSnackbar(
            "لهذا المعلّم حلقات، احذف حلقاته أولاً من صفحة الحلقات.",
            "warning",
          );
          return;
        }

        const [ws, rs] = await Promise.all([
          getDocs(
            query(
              collection(db, "wirds"),
              where("teacherId", "==", u.id),
              where("status", "==", "active"),
            ),
          ),
          getDocs(
            query(
              collection(db, "recitations"),
              where("teacherId", "==", u.id),
              where("status", "==", "pending"),
            ),
          ),
        ]);
        const batch = writeBatch(db);
        ws.forEach((d) => batch.update(d.ref, { status: "cancelled" }));
        rs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }

      await deleteDoc(doc(db, "users", u.id));
      showSnackbar("تم حذف المستخدم", "success");
      setToDelete(null);
    } catch (err) {
      showSnackbar("تعذّر حذف المستخدم.", "error");
    } finally {
      setDeleting(false);
    }
  };
  if (!users) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="المستخدمون"
        subtitle={"إجمالي الحسابات: " + ar(users.length)}
      />

      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 2 }}>
        <TextField
          size="small"
          placeholder="ابحث بالاسم أو البريد"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 240 }}
        />
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {FILTERS.map((f) => (
            <Chip
              key={f.value}
              label={f.label}
              color={filter === f.value ? "primary" : "default"}
              onClick={() => setFilter(f.value)}
            />
          ))}
        </Box>
      </Box>

      {list.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }} elevation={2}>
          <Typography sx={{ color: "text.secondary" }}>
            لا توجد نتائج.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} elevation={2}>
          <Table>
            <TableHead>
              <TableRow sx={{ "& th": { fontWeight: 700 } }}>
                <TableCell>الاسم</TableCell>
                <TableCell>البريد</TableCell>
                <TableCell>تاريخ التسجيل</TableCell>
                <TableCell align="center">الدور</TableCell>
                <TableCell align="center">حذف</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.map((u) => {
                const locked = u.id === user.uid || u.role === "admin";
                return (
                  <TableRow key={u.id} hover>
                    <TableCell>{u.name}</TableCell>
                    <TableCell sx={{ direction: "ltr", textAlign: "right" }}>
                      {u.email}
                    </TableCell>
                    <TableCell>
                      {u.createdAt?.toDate
                        ? dayjs(u.createdAt.toDate()).format("YYYY/MM/DD")
                        : "—"}
                    </TableCell>
                    <TableCell align="center">
                      {locked ? (
                        <Chip
                          size="small"
                          color="primary"
                          label={roleNames[u.role] || u.role}
                        />
                      ) : (
                        <Select
                          size="small"
                          value={u.role || "student"}
                          onChange={(e) => changeRole(u, e.target.value)}
                          sx={{ minWidth: 110 }}
                        >
                          <MenuItem value="student">طالب</MenuItem>
                          <MenuItem value="teacher">معلّم</MenuItem>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      {!locked && (
                        <Tooltip title="حذف المستخدم">
                          <IconButton
                            color="error"
                            onClick={() => setToDelete(u)}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Dialog
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>حذف المستخدم</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {"هل أنت متأكد من حذف «" +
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
          <Button
            color="error"
            variant="contained"
            disabled={deleting}
            onClick={handleDelete}
          >
            {deleting ? "جارٍ الحذف..." : "حذف"}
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
