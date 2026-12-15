import { useState } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Button,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Badge,
  Avatar,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import NotificationsIcon from "@mui/icons-material/Notifications";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import { menuByRole } from "../config/menu.jsx";
import useNotifications from "../hooks/useNotifications";
import PersonIcon from "@mui/icons-material/Person";

const FULL = 240;
const MINI = 72;
const roleNames = { student: "طالب", teacher: "معلّم", admin: "مدير" };

const readCollapsed = () => {
  try {
    return localStorage.getItem("sidebarCollapsed") === "1";
  } catch (e) {
    return false;
  }
};

export default function Layout() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const { user, profile, logout } = useAuth();
  const { showSnackbar } = useSnackbar();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const notifs = useNotifications(user?.uid);

  const items = menuByRole[profile?.role] || [];
  const width = collapsed ? MINI : FULL;
  const widthTransition = theme.transitions.create("width", {
    duration: theme.transitions.duration.shorter,
  });
  const displayName = profile?.name || "";
  const initial = (displayName || "؟").trim().charAt(0);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("sidebarCollapsed", next ? "1" : "0");
    } catch (e) {}
  };

  const openConfirm = () => {
    setMobileOpen(false);
    setConfirmOpen(true);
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

  const renderDrawer = (mini, clipped) => (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflowX: "hidden",
      }}
    >
      {/* {clipped ? (
        <Toolbar />
      ) : (
        <Box sx={{ p: 2.5, pt:10 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 18, color: "#fff" }}>
            منصة الحفظ
          </Typography>
          <Typography sx={{ color: "secondary.main", fontSize: 13 }}>
            {displayName + " · " + (roleNames[profile?.role] || "")}
          </Typography>
        </Box>
      )} */}
      <Toolbar />
      {!clipped && (
        <Box sx={{ p: 2.5 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 18, color: "#fff" }}>
            منصة الحفظ
          </Typography>
          <Typography sx={{ color: "secondary.main", fontSize: 13 }}>
            {displayName + " · " + (roleNames[profile?.role] || "")}
          </Typography>
        </Box>
      )}
      <Divider sx={{ borderColor: "rgba(255,255,255,0.15)" }} />

      <List sx={{ flexGrow: 1, p: 1.5 }}>
        {items.map((item) => {
          const selected =
            item.path === "/"
              ? pathname === "/"
              : pathname.startsWith(item.path);

          const button = (
            <ListItemButton
              component={NavLink}
              to={item.path}
              selected={selected}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                minHeight: 48,
                px: mini ? 0 : 2,
                justifyContent: mini ? "center" : "flex-start",
                color: "#efebe9",
                "& .MuiListItemIcon-root": {
                  color: "inherit",
                  minWidth: mini ? 0 : 40,
                },
                "&.Mui-selected": { bgcolor: "rgba(255,255,255,0.15)" },
                "&.Mui-selected:hover": { bgcolor: "rgba(255,255,255,0.2)" },
                "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              {!mini && <ListItemText primary={item.label} />}
            </ListItemButton>
          );

          return mini ? (
            <Tooltip key={item.path} title={item.label} placement="left">
              {button}
            </Tooltip>
          ) : (
            <Box key={item.path}>{button}</Box>
          );
        })}
      </List>

      <Divider sx={{ borderColor: "rgba(255,255,255,0.15)" }} />
      <Box sx={{ p: 1.5 }}>
        {mini ? (
          <Tooltip title="تسجيل الخروج" placement="left">
            <IconButton
              onClick={openConfirm}
              sx={{ color: "#efebe9", display: "flex", mx: "auto" }}
            >
              <LogoutIcon />
            </IconButton>
          </Tooltip>
        ) : (
          <Button
            fullWidth
            startIcon={<LogoutIcon />}
            onClick={openConfirm}
            sx={{ color: "#efebe9", justifyContent: "flex-start" }}
          >
            تسجيل الخروج
          </Button>
        )}
      </Box>
    </Box>
  );

  const paperSx = (w) => ({
    width: w,
    bgcolor: "primary.dark",
    border: "none",
    overflowX: "hidden",
    transition: widthTransition,
  });

  return (
    <Box sx={{ minHeight: "100vh" }}>
      <AppBar
        position="fixed"
        elevation={0}
        color="inherit"
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          //bgcolor: "background.paper",
          bgcolor: "#f5ede3",
          color: "text.primary",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={isDesktop ? toggleCollapsed : () => setMobileOpen(true)}
            aria-label="القائمة"
          >
            <MenuIcon />
          </IconButton>

          <Box
            onClick={() => navigate("/")}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              cursor: "pointer",
              mr: 1,
              color: "primary.main",
            }}
          >
            <MenuBookIcon />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              منصة الحفظ
            </Typography>
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Tooltip title="الإشعارات">
            <IconButton
              color="inherit"
              onClick={() => navigate("/notifications")}
            >
              <Badge badgeContent={notifs.unread} color="error" max={9}>
                <NotificationsIcon />
              </Badge>
            </IconButton>
          </Tooltip>

          <Button
            color="inherit"
            onClick={() => navigate("/profile")}
            sx={{ gap: 1, px: 1, textTransform: "none" }}
          >
            <Avatar
              src={profile?.photoURL || undefined}
              sx={{
                width: 34,
                height: 34,
                bgcolor: "primary.main",
                color: "#fff",
                fontSize: 16,
              }}
            >
              {initial}
            </Avatar>
            <Typography
              sx={{ display: { xs: "none", sm: "block" }, fontWeight: 400 }}
            >
              {displayName}
            </Typography>
          </Button>
        </Toolbar>
      </AppBar>

      <Toolbar />

      <Box sx={{ display: "flex" }}>
        <Box
          component="nav"
          sx={{
            width: { md: width },
            flexShrink: { md: 0 },
            transition: widthTransition,
          }}
        >
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: "block", md: "none" },
              "& .MuiDrawer-paper": paperSx(FULL),
            }}
          >
            {renderDrawer(false, false)}
          </Drawer>
          <Drawer
            variant="permanent"
            open
            sx={{
              display: { xs: "none", md: "block" },
              "& .MuiDrawer-paper": paperSx(width),
            }}
          >
            {renderDrawer(collapsed, true)}
          </Drawer>
        </Box>

        <Box
          component="main"
          sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 4 } }}
        >
          <Outlet context={{ notifs }} />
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
