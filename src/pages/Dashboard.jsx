import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
} from "@mui/material";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import ReplayIcon from "@mui/icons-material/Replay";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import GroupsIcon from "@mui/icons-material/Groups";
import PeopleIcon from "@mui/icons-material/People";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import {COLORS} from "../config/colors"

const ar = (n) => Number(n).toLocaleString("ar-EG");

const greeting = () => (dayjs().hour() < 12 ? "صباح الخير" : "مساء الخير");

function ActionCard({
  icon,
  color,
  title,
  value,
  subtitle,
  buttonLabel,
  onClick,
}) {
  return (
    <Paper
      sx={{ p: 3, display: "flex", flexDirection: "column", gap: 1.5 }}
      elevation={2}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            bgcolor: color,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </Box>
        <Typography sx={{ fontWeight: 500, fontSize: 18 }}>{title}</Typography>
      </Box>

      {value !== undefined && (
        <Typography sx={{ fontSize: 32, fontWeight: 700, lineHeight: 1.2 }}>
          {value}
        </Typography>
      )}
      <Typography sx={{ color: "text.secondary", flexGrow: 1 }}>
        {subtitle}
      </Typography>

      {buttonLabel && (
        <Button
          variant="outlined"
          onClick={onClick}
          sx={{ alignSelf: "flex-start" }}
        >
          {buttonLabel}
        </Button>
      )}
    </Paper>
  );
}

const Grid = ({ children }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: {
        xs: "1fr",
        sm: "repeat(2, 1fr)",
        lg: "repeat(4, 1fr)",
      },
      gap: 2,
    }}
  >
    {children}
  </Box>
);

function StudentHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [halaqat, setHalaqat] = useState([]);
  const [wirds, setWirds] = useState([]);
  const [progress, setProgress] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [ready, setReady] = useState({
    halaqat: false,
    wirds: false,
    progress: false,
    bookmarks: false,
  });

  useEffect(() => {
    const mark = (k) => setReady((r) => ({ ...r, [k]: true }));
    const subs = [
      onSnapshot(
        query(
          collection(db, "halaqat"),
          where("studentIds", "array-contains", user.uid),
        ),
        (s) => {
          setHalaqat(s.docs.map((d) => d.data()));
          mark("halaqat");
        },
        () => mark("halaqat"),
      ),
      onSnapshot(
        query(collection(db, "wirds"), where("studentId", "==", user.uid)),
        (s) => {
          setWirds(s.docs.map((d) => d.data()));
          mark("wirds");
        },
        () => mark("wirds"),
      ),
      onSnapshot(
        query(collection(db, "progress"), where("studentId", "==", user.uid)),
        (s) => {
          setProgress(s.docs.map((d) => d.data()));
          mark("progress");
        },
        () => mark("progress"),
      ),
      onSnapshot(
        query(collection(db, "bookmarks"), where("userId", "==", user.uid)),
        (s) => {
          setBookmarks(s.docs.map((d) => d.data()));
          mark("bookmarks");
        },
        () => mark("bookmarks"),
      ),
    ];
    return () => subs.forEach((u) => u());
  }, [user.uid]);

  if (!ready.halaqat || !ready.wirds || !ready.progress || !ready.bookmarks) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }
  const now = Date.now();
  const dueCount = progress.filter(
    (p) => p.nextReview && p.nextReview.toMillis() <= now,
  ).length;
  const totalAyahs = progress.reduce(
    (s, p) => s + p.toAyah - p.fromAyah + 1,
    0,
  );
  const lastBookmark = [...bookmarks].sort(
    (a, b) =>
      (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
  )[0];
  //const active = wirds.find((w) => w.status === "active");
const actives = wirds.filter((w) => w.status === "active");
const active = actives[0];
  let wird;
  if (halaqat.length === 0)
    wird = {
      subtitle: "انضم إلى حلقة لتبدأ رحلة الحفظ.",
      button: "تصفّح الحلقات",
      path: "/find-halaqa",
    };
  else if (!active)
    wird = {
      subtitle: "بانتظار معلّمك ليحدد لك الورد التالي.",
      button: "خطة الحفظ",
      path: "/plan",
    };

  else
    wird = {
      subtitle:
        actives.length > 1
          ? ar(actives.length) + " أوراد فعّالة من معلّمين مختلفين."
          : active.surahName +
            ": الآيات " +
            ar(active.fromAyah) +
            " - " +
            ar(active.toAyah),
      button: "ابدأ الورد",
      path: "/plan",
    };

  return (
    <Grid>
      <ActionCard
        icon={<TrackChangesIcon />}
        color={COLORS.mastered}
        title="ورد اليوم"
        subtitle={wird.subtitle}
        buttonLabel={wird.button}
        onClick={() => navigate(wird.path)}
      />
      <ActionCard
        icon={<ReplayIcon />}
        color={COLORS.reviews}
        title="المراجعات المستحقة"
        value={ar(dueCount)}
        subtitle={
          dueCount > 0 ? "مقاطع بانتظار المراجعة." : "لا توجد مراجعات الآن."
        }
        buttonLabel={dueCount > 0 ? "ابدأ المراجعة" : undefined}
        onClick={() => navigate("/review")}
      />
      <ActionCard
        icon={<MenuBookIcon />}
        color={COLORS.memorized}
        title="آيات محفوظة"
        value={ar(totalAyahs)}
        subtitle="مجموع ما حفظته حتى الآن."
        buttonLabel="عرض المحفوظات"
        onClick={() => navigate("/memorized")}
      />
      <ActionCard
        icon={<BookmarkIcon />}
        color={COLORS.streak}
        title="متابعة القراءة"
        subtitle={
          lastBookmark
            ? "آخر علامة: سورة " +
              lastBookmark.surahName +
              "، الآية " +
              ar(lastBookmark.ayah)
            : "لا توجد علامات مرجعية بعد."
        }
        buttonLabel={lastBookmark ? "تابع القراءة" : "افتح المصحف"}
        onClick={() =>
          navigate(
            lastBookmark
              ? "/quran/" + lastBookmark.surah + "?ayah=" + lastBookmark.ayah
              : "/quran",
          )
        }
      />
    </Grid>
  );
}

function TeacherHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [halaqat, setHalaqat] = useState(null);

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "halaqat"), where("teacherId", "==", user.uid)),
      (s) => setHalaqat(s.docs.map((d) => d.data())),
      () => setHalaqat([]),
    );
  }, [user.uid]);

  if (!halaqat) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  const studentsCount = halaqat.reduce(
    (s, h) => s + (h.studentIds?.length || 0),
    0,
  );

  return (
    <Grid>
      <ActionCard
        icon={<GroupsIcon />}
        color="primary.main"
        title="حلقاتي"
        value={ar(halaqat.length)}
        subtitle={
          halaqat.length ? "عدد الحلقات التي تشرف عليها." : "أنشئ حلقتك الأولى."
        }
        buttonLabel={halaqat.length ? "عرض الحلقات" : "إنشاء حلقة"}
        onClick={() => navigate("/my-halaqat")}
      />
      <ActionCard
        icon={<PeopleIcon />}
        color="secondary.main"
        title="طلابي"
        value={ar(studentsCount)}
        subtitle="مجموع الطلاب في جميع حلقاتك."
        buttonLabel="متابعة الطلاب"
        onClick={() => navigate("/students")}
      />
    </Grid>
  );
}

function AdminHome() {
  const navigate = useNavigate();
  return (
    <Grid>
      <ActionCard
        icon={<ManageAccountsIcon />}
        color="primary.main"
        title="المستخدمون"
        subtitle="إدارة حسابات الطلاب والمعلّمين."
        buttonLabel="إدارة المستخدمين"
        onClick={() => navigate("/users")}
      />
      <ActionCard
        icon={<GroupsIcon />}
        color="secondary.main"
        title="الحلقات"
        subtitle="متابعة جميع الحلقات في المنصة."
        buttonLabel="عرض الحلقات"
        onClick={() => navigate("/halaqat")}
      />
    </Grid>
  );
}

export default function Dashboard() {
  const { profile } = useAuth();

  return (
    <Box sx={{ width: "100%" }}>
      <Typography variant="h5" sx={{ fontWeight: 500 }}>
        {greeting()}، {profile?.name}
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 4 , mt:1.5 }}>
        نسأل الله أن يعينك ويبارك لك في وقتك.
      </Typography>

      {profile?.role === "student" && <StudentHome />}
      {profile?.role === "teacher" && <TeacherHome />}
      {profile?.role === "admin" && <AdminHome />}
    </Box>
  );
}
