import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Box, Paper, Typography, Button, Link } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";

const emailRegex = /^\S+@\S+\.\S+$/;

export default function Signup() {
  const { signup } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  };

  const validate = () => {
    const newErrors = {};
    if (!form.name.trim()) newErrors.name = "الاسم الكامل مطلوب.";
    if (!form.email.trim()) newErrors.email = "البريد الإلكتروني مطلوب.";
    else if (!emailRegex.test(form.email))
      newErrors.email = "صيغة البريد الإلكتروني غير صحيحة.";
    if (!form.password) newErrors.password = "كلمة المرور مطلوبة.";
    else if (form.password.length < 6)
      newErrors.password = "يجب ألا تقل كلمة المرور عن ٦ أحرف.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await signup(form.name.trim(), form.email, form.password, "student");
      showSnackbar("تم إنشاء الحساب بنجاح", "success");
      navigate("/");
    } catch (err) {
      if (err.code === "auth/email-already-in-use")
        setErrors({ email: "هذا البريد الإلكتروني مستخدم مسبقًا." });
      else if (err.code === "auth/invalid-email")
        setErrors({ email: "صيغة البريد الإلكتروني غير صحيحة." });
      else if (err.code === "auth/weak-password")
        setErrors({ password: "كلمة المرور ضعيفة جدًا." });
      else if (err.code === "auth/network-request-failed")
        showSnackbar("تعذّر الاتصال بالإنترنت، تحقق من اتصالك.", "error");
      else if (err.code === "auth/operation-not-allowed")
        showSnackbar(
          "تسجيل الحسابات غير مفعّل، يرجى مراجعة إعدادات Firebase.",
          "error",
        );
      else showSnackbar("حدث خطأ، يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        p: 2,
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: 420,
          mb: 1,
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <Button
          startIcon={<ArrowForwardIcon />}
          onClick={() => navigate("/welcome")}
          color="inherit"
          sx={{ px: 0 }}
        >
          رجوع
        </Button>
      </Box>

      <Paper sx={{ p: 4, width: "100%", maxWidth: 420 }} elevation={3}>
        <Typography
          variant="h5"
          sx={{ fontWeight: 700, textAlign: "center", mb: 0.5 }}
        >
          إنشاء حساب جديد
        </Typography>
        <Typography
          sx={{ textAlign: "center", color: "text.secondary", mb: 3 }}
        >
          ابدأ رحلتك في حفظ كتاب الله
        </Typography>

        <form onSubmit={handleSubmit} noValidate>
          <FormField
            label="الاسم الكامل"
            name="name"
            value={form.name}
            onChange={handleChange}
            error={!!errors.name}
            helperText={errors.name}
          />
          <FormField
            label="البريد الإلكتروني"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            error={!!errors.email}
            helperText={errors.email}
          />
          <FormField
            label="كلمة المرور"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            error={!!errors.password}
            helperText={errors.password}
          />

          <Button
            type="submit"
            variant="contained"
            fullWidth
            size="large"
            disabled={loading}
          >
            {loading ? "جارٍ إنشاء الحساب..." : "إنشاء الحساب"}
          </Button>
        </form>

        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Typography component="span" sx={{ color: "text.secondary" }}>
            لديك حساب بالفعل؟{" "}
          </Typography>
          <Link
            component={RouterLink}
            to="/login"
            underline="hover"
            sx={{ fontWeight: 600 }}
          >
            تسجيل الدخول
          </Link>
        </Box>
      </Paper>
    </Box>
  );
}
