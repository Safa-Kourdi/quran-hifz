import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Box, Paper, Typography, Button, Link } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import FormField from "../components/FormField";

const emailRegex = /^\S+@\S+\.\S+$/;

export default function Login() {
  const { login } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  };

  const validate = () => {
    const newErrors = {};
    if (!form.email.trim()) newErrors.email = "البريد الإلكتروني مطلوب.";
    else if (!emailRegex.test(form.email))
      newErrors.email = "صيغة البريد الإلكتروني غير صحيحة.";
    if (!form.password) newErrors.password = "كلمة المرور مطلوبة.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await login(form.email, form.password);
      showSnackbar("تم تسجيل الدخول بنجاح", "success");
      navigate("/");
    } catch (err) {
      if (err.code === "auth/network-request-failed")
        showSnackbar("تعذّر الاتصال بالإنترنت، تحقق من اتصالك.", "error");
      else if (err.code === "auth/too-many-requests")
        showSnackbar("محاولات كثيرة، يرجى المحاولة لاحقًا.", "warning");
      else showSnackbar("البريد الإلكتروني أو كلمة المرور غير صحيحة", "error");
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
          تسجيل الدخول
        </Typography>
        <Typography
          sx={{ textAlign: "center", color: "text.secondary", mb: 3 }}
        >
          مرحبًا بعودتك، تابع رحلتك في الحفظ
        </Typography>

        <form onSubmit={handleSubmit} noValidate>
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
            {loading ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
          </Button>
        </form>

        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Typography component="span" sx={{ color: "text.secondary" }}>
            ليس لديك حساب؟{" "}
          </Typography>
          <Link
            component={RouterLink}
            to="/signup"
            underline="hover"
            sx={{ fontWeight: 600 }}
          >
            إنشاء حساب جديد
          </Link>
        </Box>
      </Paper>
    </Box>
  );
}
