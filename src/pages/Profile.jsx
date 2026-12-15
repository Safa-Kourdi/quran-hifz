import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import {
  Box,
  Typography,
  Paper,
  Button,
  Avatar,
  Chip,
  IconButton,
  Tooltip,
  FormControlLabel,
  Switch,
  CircularProgress,
} from "@mui/material";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import { db } from "../firebase";
import { uploadImage } from "../api/cloudinary";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";
import PageHeader from "../components/PageHeader";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";

const roleNames = { student: "طالب", teacher: "معلّم", admin: "مدير" };
const MAX_BIO = 200;
const MAX_MB = 5;
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

const cleanPhone = (raw) =>
  String(raw || "")
    .replace(/[٠-٩]/g, (c) => AR_DIGITS.indexOf(c))
    .replace(/[\s\-+()]/g, "");

export default function Profile() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { showSnackbar } = useSnackbar();
  const [form, setForm] = useState({ name: "", phone: "", bio: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pass, setPass] = useState({ current: "", next: "", confirm: "" });
  const [passErrors, setPassErrors] = useState({});
  const [changing, setChanging] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name || "",
        phone: profile.phone || "",
        bio: profile.bio || "",
      });
    }
  }, [profile?.name, profile?.phone, profile?.bio]);

  if (!profile) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const email = profile.email || user.email || "";
  const dirty = form.name.trim() !== (profile.name || "");
  form.phone.trim() !== (profile.phone || "");
  form.bio.trim() !== (profile.bio || "");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "الاسم مطلوب.";
    else if (form.name.trim().length < 3)
      e.name = "يجب ألا يقل الاسم عن ٣ أحرف.";
    if (form.phone.trim() && !/^\d{8,15}$/.test(cleanPhone(form.phone)))
      e.phone = "أدخل رقم هاتف صحيحًا (من ٨ إلى ١٥ رقمًا).";
    if (form.bio.length > MAX_BIO)
      e.bio = "النبذة لا تزيد عن " + MAX_BIO + " حرفًا.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const name = form.name.trim();
      await updateDoc(doc(db, "users", user.uid), {
        name,
        phone: form.phone.trim(),
        bio: form.bio.trim(),
        updatedAt: serverTimestamp(),
      });
      if (user.displayName !== name)
        await updateProfile(user, { displayName: name });
      showSnackbar("تم حفظ التغييرات", "success");
      setEditing(false);
    } catch (err) {
      showSnackbar("تعذّر حفظ التغييرات، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setForm({
      name: profile.name || "",
      phone: profile.phone || "",
      bio: profile.bio || "",
    });
    setErrors({});
    setEditing(false);
  };

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showSnackbar("الملف المختار ليس صورة.", "error");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      showSnackbar("حجم الصورة أكبر من " + MAX_MB + " ميغابايت.", "error");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImage(file);
      await updateDoc(doc(db, "users", user.uid), {
        photoURL: url,
        updatedAt: serverTimestamp(),
      });
      showSnackbar("تم تحديث الصورة", "success");
    } catch (err) {
      showSnackbar(
        "تعذّر رفع الصورة، تحقق من اتصالك وإعدادات Cloudinary.",
        "error",
      );
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    try {
      await updateDoc(doc(db, "users", user.uid), {
        photoURL: "",
        updatedAt: serverTimestamp(),
      });
      showSnackbar("تمت إزالة الصورة", "success");
    } catch (err) {
      showSnackbar("تعذّرت إزالة الصورة.", "error");
    }
  };

  const handlePassChange = (e) => {
    const { name, value } = e.target;
    setPass({ ...pass, [name]: value });
    if (passErrors[name]) setPassErrors({ ...passErrors, [name]: "" });
  };

  const handlePassword = async (ev) => {
    ev.preventDefault();
    const errs = {};
    if (!pass.current) errs.current = "كلمة المرور الحالية مطلوبة.";
    if (!pass.next) errs.next = "كلمة المرور الجديدة مطلوبة.";
    else if (pass.next.length < 6) errs.next = "يجب ألا تقل عن ٦ أحرف.";
    else if (pass.next === pass.current)
      errs.next = "يجب أن تختلف عن كلمة المرور الحالية.";
    if (pass.confirm !== pass.next)
      errs.confirm = "تأكيد كلمة المرور غير مطابق.";
    setPassErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setChanging(true);
    try {
      await reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(user.email, pass.current),
      );
      await updatePassword(user, pass.next);
      setPass({ current: "", next: "", confirm: "" });
      showSnackbar("تم تغيير كلمة المرور بنجاح", "success");
    } catch (err) {
      if (
        err.code === "auth/wrong-password" ||
        err.code === "auth/invalid-credential" ||
        err.code === "auth/invalid-login-credentials"
      )
        setPassErrors({ current: "كلمة المرور الحالية غير صحيحة." });
      else if (err.code === "auth/weak-password")
        setPassErrors({ next: "كلمة المرور الجديدة ضعيفة." });
      else if (err.code === "auth/too-many-requests")
        showSnackbar("محاولات كثيرة، يرجى المحاولة لاحقًا.", "warning");
      else
        showSnackbar(
          "تعذّر تغيير كلمة المرور، يرجى المحاولة مرة أخرى.",
          "error",
        );
    } finally {
      setChanging(false);
    }
  };
const handleLogout = async () => {
  setConfirmOpen(false);
  try {
    await logout();
    navigate("/login");
    showSnackbar("تم تسجيل الخروج بنجاح", "success");
  } catch (err) {
    showSnackbar("تعذّر تسجيل الخروج، يرجى المحاولة مرة أخرى.", "error");
  }
};
  const passType = showPass ? "text" : "password";

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="الملف الشخصي"
        subtitle="عدّل معلوماتك وصورتك وكلمة المرور"
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "320px 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Paper sx={{ p: 3, textAlign: "center" }} elevation={2}>
          <Box sx={{ position: "relative", width: 120, mx: "auto", mb: 2 }}>
            <Avatar
              src={profile.photoURL || undefined}
              sx={{
                width: 120,
                height: 120,
                fontSize: 48,
                fontWeight: 700,
                bgcolor: "primary.main",
                color: "#fff",
              }}
            >
              {(profile.name || "؟").trim().charAt(0)}
            </Avatar>

            <Tooltip title="تغيير الصورة">
              <IconButton
                component="label"
                disabled={uploading}
                sx={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  bgcolor: "primary.main",
                  color: "#fff",
                  "&:hover": { bgcolor: "primary.dark" },
                }}
              >
                {uploading ? (
                  <CircularProgress size={22} color="inherit" />
                ) : (
                  <PhotoCameraIcon fontSize="small" />
                )}
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={handlePhoto}
                />
              </IconButton>
            </Tooltip>
          </Box>

          {profile.photoURL && (
            <Button
              size="small"
              color="error"
              onClick={removePhoto}
              sx={{ mb: 1 }}
            >
              إزالة الصورة
            </Button>
          )}

          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {profile.name}
          </Typography>
          <Chip
            size="small"
            color="primary"
            label={roleNames[profile.role] || ""}
            sx={{ my: 1 }}
          />
          <Typography
            sx={{
              color: "text.secondary",
              fontSize: 14,
              direction: "ltr",
              wordBreak: "break-all",
            }}
          >
            {email}
          </Typography>
          {profile.createdAt?.toDate && (
            <Typography sx={{ color: "text.secondary", fontSize: 13, mt: 1 }}>
              {"عضو منذ " +
                dayjs(profile.createdAt.toDate()).format("YYYY/MM/DD")}
            </Typography>
          )}
          <Button
            fullWidth
            variant="outlined"
            color="error"
            startIcon={<LogoutIcon />}
            onClick={() => setConfirmOpen(true)}
            sx={{ mt: 2 }}
          >
            تسجيل الخروج
          </Button>
        </Paper>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <Paper sx={{ p: 3 }} elevation={2}>
            <Typography sx={{ fontWeight: 700, mb: 2 }}>
              المعلومات الشخصية
            </Typography>
            <form onSubmit={handleSave} noValidate>
              <FormField
                label="الاسم الكامل"
                name="name"
                value={form.name}
                onChange={handleChange}
                error={!!errors.name}
                helperText={errors.name}
                sx={{ pointerEvents: editing ? "auto" : "none" }}
                slotProps={{
                  htmlInput: { readOnly: !editing, tabIndex: editing ? 0 : -1 },
                }}
              />

              <FormField
                label="البريد الإلكتروني"
                name="email"
                value={email}
                disabled
                required={false}
                helperText="لا يمكن تغيير البريد الإلكتروني"
                slotProps={{
                  htmlInput: {
                    style: { direction: "ltr", textAlign: "right" },
                  },
                }}
              />

              <FormField
                label="رقم الهاتف (اختياري)"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                required={false}
                error={!!errors.phone}
                helperText={errors.phone}
                sx={{ pointerEvents: editing ? "auto" : "none" }}
                slotProps={{
                  htmlInput: {
                    readOnly: !editing,
                    tabIndex: editing ? 0 : -1,
                    style: { direction: "ltr", textAlign: "right" },
                  },
                }}
              />

              <FormField
                label="نبذة عنك (اختياري)"
                name="bio"
                value={form.bio}
                onChange={handleChange}
                required={false}
                multiline
                minRows={3}
                error={!!errors.bio}
                helperText={errors.bio || form.bio.length + " / " + MAX_BIO}
                sx={{ pointerEvents: editing ? "auto" : "none" }}
                slotProps={{
                  htmlInput: {
                    readOnly: !editing,
                    maxLength: MAX_BIO,
                    tabIndex: editing ? 0 : -1,
                  },
                }}
              />

              <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
                {!editing ? (
                  <Button
                    type="button"
                    variant="contained"
                    onClick={() => setEditing(true)}
                  >
                    تغيير المعلومات
                  </Button>
                ) : (
                  <>
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={!dirty || saving}
                    >
                      {saving ? "جارٍ الحفظ..." : "حفظ التغييرات"}
                    </Button>
                    <Button
                      type="button"
                      variant="outlined"
                      color="inherit"
                      disabled={saving}
                      onClick={handleReset}
                    >
                      إلغاء
                    </Button>
                  </>
                )}
              </Box>
            </form>
          </Paper>

          <Paper sx={{ p: 3 }} elevation={2}>
            <Typography sx={{ fontWeight: 700, mb: 2 }}>
              تغيير كلمة المرور
            </Typography>
            <form onSubmit={handlePassword} noValidate>
              <FormField
                label="كلمة المرور الحالية"
                name="current"
                type={passType}
                value={pass.current}
                onChange={handlePassChange}
                error={!!passErrors.current}
                helperText={passErrors.current}
              />
              <FormField
                label="كلمة المرور الجديدة"
                name="next"
                type={passType}
                value={pass.next}
                onChange={handlePassChange}
                error={!!passErrors.next}
                helperText={passErrors.next}
              />
              <FormField
                label="تأكيد كلمة المرور الجديدة"
                name="confirm"
                type={passType}
                value={pass.confirm}
                onChange={handlePassChange}
                error={!!passErrors.confirm}
                helperText={passErrors.confirm}
              />

              <FormControlLabel
                sx={{ display: "block", mb: 2 }}
                control={
                  <Switch
                    checked={showPass}
                    onChange={(e) => setShowPass(e.target.checked)}
                  />
                }
                label="إظهار كلمات المرور"
              />

              <Button type="submit" variant="contained" disabled={changing}>
                {changing ? "جارٍ التغيير..." : "تغيير كلمة المرور"}
              </Button>
            </form>
          </Paper>
        </Box>
      </Box>
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>تسجيل الخروج</DialogTitle>
        <DialogContent>
          <DialogContentText>
            هل أنت متأكد من رغبتك في تسجيل الخروج؟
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
          <Button onClick={handleLogout} variant="contained" color="error">
            تسجيل الخروج
          </Button>
          <Button
            onClick={() => setConfirmOpen(false)}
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
