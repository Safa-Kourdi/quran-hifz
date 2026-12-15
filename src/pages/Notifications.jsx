import { useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import dayjs from "dayjs";
import {
  Box,
  Typography,
  Paper,
  Button,
  IconButton,
  Tooltip,
  Tabs,
  Tab,
  Alert,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import PageHeader from "../components/PageHeader";

const ar = (n) => Number(n).toLocaleString("ar-EG");

const timeText = (ms) => {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return "الآن";
  const m = Math.floor(s / 60);
  if (m < 60) return "منذ " + ar(m) + " دقيقة";
  const h = Math.floor(m / 60);
  if (h < 24) return "منذ " + ar(h) + " ساعة";
  const d = Math.floor(h / 24);
  if (d < 7) return "منذ " + ar(d) + " يوم";
  return dayjs(ms).format("YYYY/MM/DD");
};

export default function Notifications() {
  const { notifs } = useOutletContext();
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const canBrowser = typeof Notification !== "undefined";
  const [perm, setPerm] = useState(
    canBrowser ? Notification.permission : "denied",
  );

  const { items, unread, markRead, markAllRead, remove } = notifs;

  const list = useMemo(
    () => (tab === "unread" ? items.filter((n) => !n.read) : items),
    [items, tab],
  );

  const open = (n) => {
    if (!n.read) markRead(n.id);
    if (n.link) navigate(n.link);
  };

  const enableBrowser = async () => {
    const result = await Notification.requestPermission();
    setPerm(result);
  };

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader
        title="الإشعارات"
        subtitle={
          unread > 0
            ? "لديك " + ar(unread) + " إشعار غير مقروء"
            : "لا توجد إشعارات جديدة"
        }
        actions={
          unread > 0 && (
            <Button
              variant="outlined"
              startIcon={<DoneAllIcon />}
              onClick={markAllRead}
            >
              تحديد الكل كمقروء
            </Button>
          )
        }
      />

      {canBrowser && perm === "default" && (
        <Alert
          severity="info"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={enableBrowser}>
              تفعيل
            </Button>
          }
        >
          فعّل إشعارات المتصفح لتصلك الإشعارات حتى لو كنت في تبويب آخر.
        </Alert>
      )}

      <Paper sx={{ mb: 3 }} elevation={2}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth">
          <Tab value="all" label={"الكل (" + ar(items.length) + ")"} />
          <Tab value="unread" label={"غير المقروءة (" + ar(unread) + ")"} />
        </Tabs>
      </Paper>

      {list.length === 0 && (
        <Paper sx={{ p: 6, textAlign: "center" }} elevation={2}>
          <NotificationsNoneIcon
            sx={{ fontSize: 56, color: "text.disabled", mb: 1 }}
          />
          <Typography sx={{ color: "text.secondary" }}>
            {tab === "unread"
              ? "لا توجد إشعارات غير مقروءة."
              : "لا توجد إشعارات بعد."}
          </Typography>
        </Paper>
      )}

      {list.map((n) => (
        <Paper
          key={n.id}
          elevation={2}
          sx={{
            mb: 1.5,
            display: "flex",
            alignItems: "flex-start",
            gap: 1.5,
            p: 2,
            bgcolor: n.read ? "background.paper" : "action.hover",
          }}
        >
          <Box
            sx={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              mt: 0.9,
              flexShrink: 0,
              bgcolor: n.read ? "transparent" : "primary.main",
            }}
          />

          <Box
            onClick={() => open(n)}
            sx={{ flexGrow: 1, cursor: "pointer", minWidth: 0 }}
          >
            <Typography sx={{ fontWeight: n.read ? 400 : 700 }}>
              {n.title}
            </Typography>
            {n.body && (
              <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
                {n.body}
              </Typography>
            )}
            <Typography sx={{ color: "text.disabled", fontSize: 12, mt: 0.5 }}>
              {timeText(n.createdAt?.toMillis?.() ?? Date.now())}
            </Typography>
          </Box>

          <Tooltip title="حذف الإشعار">
            <IconButton size="small" onClick={() => remove(n.id)}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Paper>
      ))}
    </Box>
  );
}
