import { Navigate, useNavigate } from "react-router-dom";
import {
  AppBar,
  Toolbar,
  Box,
  Typography,
  Button,
  Container,
  Paper,
} from "@mui/material";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import GroupsIcon from "@mui/icons-material/Groups";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    icon: <MenuBookIcon sx={{ fontSize: 40 }} />,
    title: "تابع حفظك",
    text: "سجّل آخر علامة وصلت إليها وتابع تقدّمك يوميًا.",
  },
  {
    icon: <GroupsIcon sx={{ fontSize: 40 }} />,
    title: "معلّمون ومتابعة",
    text: "تواصل مع معلّمك واستلم التقييم والملاحظات.",
  },
  {
    icon: <TrackChangesIcon sx={{ fontSize: 40 }} />,
    title: "أهداف واضحة",
    text: "حدّد أهدافك وراقب إنجازك خطوة بخطوة.",
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuth();

  if (user) return <Navigate to="/" replace />;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5ede3" }}>
      <AppBar
        position="sticky"
        elevation={0}
        color="inherit"
        sx={{
          bgcolor: "#f5ede3",
          color: "text.primary",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        {/* <Toolbar sx={{ gap: 1 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              color: "primary.main",
            }}
          >
            <MenuBookIcon />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              منصة الحفظ
            </Typography>
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Button variant="outlined" onClick={() => navigate("/login")}>
            تسجيل الدخول
          </Button>
          <Button variant="contained" onClick={() => navigate("/signUp")}>
            إنشاء حساب
          </Button>
        </Toolbar> */}
        <Toolbar sx={{ gap: 1 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              color: "primary.main",
            }}
          >
            <MenuBookIcon />
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                whiteSpace: "nowrap",
                fontSize: { xs: 16, sm: 20 },
              }}
            >
              منصة الحفظ
            </Typography>
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Button
            size="small"
            variant="outlined"
            onClick={() => navigate("/login")}
            sx={{ whiteSpace: "nowrap", minWidth: 0, px: { xs: 1.5, sm: 2 } }}
          >
            تسجيل الدخول
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={() => navigate("/signup")}
            sx={{ whiteSpace: "nowrap", minWidth: 0, px: { xs: 1.5, sm: 2 } }}
          >
            إنشاء حساب
          </Button>
        </Toolbar>
      </AppBar>

      <Container
        maxWidth="md"
        sx={{ textAlign: "center", py: { xs: 8, md: 14 } }}
      >
        <Typography
          component="h1"
          sx={{
            fontWeight: 800,
            color: "primary.dark",
            fontSize: { xs: 32, md: 48 },
            mb: 2,
          }}
        >
          رحلتك في حفظ القرآن تبدأ من هنا
        </Typography>
        <Typography
          sx={{ color: "text.secondary", fontSize: { xs: 16, md: 20 }, mb: 4 }}
        >
          منصة تساعدك على متابعة حفظك والتواصل مع معلّمك بسهولة.
        </Typography>
        <Box
          sx={{
            display: "flex",
            gap: 2,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Button
            size="large"
            variant="contained"
            onClick={() => navigate("/signUp")}
          >
            ابدأ الآن
          </Button>
          <Button
            size="large"
            variant="outlined"
            onClick={() => navigate("/login")}
          >
            لدي حساب
          </Button>
        </Box>
      </Container>

      <Container maxWidth="lg" sx={{ pb: 10 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
            gap: 3,
          }}
        >
          {features.map((f) => (
            <Paper
              key={f.title}
              elevation={2}
              sx={{ p: 3, textAlign: "center" }}
            >
              <Box sx={{ color: "primary.main", mb: 1 }}>{f.icon}</Box>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>{f.title}</Typography>
              <Typography sx={{ color: "text.secondary" }}>{f.text}</Typography>
            </Paper>
          ))}
        </Box>
      </Container>
    </Box>
  );
}
