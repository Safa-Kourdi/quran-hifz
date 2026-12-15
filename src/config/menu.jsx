import HomeIcon from "@mui/icons-material/Home";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import ReplayIcon from "@mui/icons-material/Replay";
import BarChartIcon from "@mui/icons-material/BarChart";
import PeopleIcon from "@mui/icons-material/People";
import AssignmentIcon from "@mui/icons-material/Assignment";
import MicIcon from "@mui/icons-material/Mic";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import GroupsIcon from "@mui/icons-material/Groups";
import WbTwilightIcon from "@mui/icons-material/WbTwilight";
import CollectionsBookmarkIcon from "@mui/icons-material/CollectionsBookmark";
import SearchIcon from "@mui/icons-material/Search";
import CampaignIcon from "@mui/icons-material/Campaign";
import Quizzes from "../pages/Quizzes";
import AccessTimeIcon from "@mui/icons-material/AccessTime";

const home = { label: "الرئيسية", path: "/", icon: <HomeIcon /> };

export const menuByRole = {
  student: [
    home,
    { label: "الحلقات المتاحة", path: "/find-halaqa", icon: <SearchIcon /> },
    { label: "المصحف", path: "/quran", icon: <MenuBookIcon /> },
    { label: "خطة الحفظ", path: "/plan", icon: <TrackChangesIcon /> },
    { label: "المراجعة", path: "/review", icon: <ReplayIcon /> },
    { label: "إحصائياتي", path: "/stats", icon: <BarChartIcon /> },
    {
      label: "محفوظاتي",
      path: "/memorized",
      icon: <CollectionsBookmarkIcon />,
    },
    { label: "حلقتي", path: "/my-halaqa", icon: <GroupsIcon /> },
    { label: "واجباتي", path: "/my-quizzes", icon: <AssignmentIcon /> },
    { label: "تسميعي", path: "/my-recitations", icon: <MicIcon /> },
    { label: "الأذكار", path: "/adhkar", icon: <WbTwilightIcon /> },
    { label: "مواقيت الصلاة", path: "/prayer-times", icon: <AccessTimeIcon /> },
  ],
  teacher: [
    home,
    { label: "حلقاتي", path: "/my-halaqat", icon: <GroupsIcon /> },
    { label: "طلابي", path: "/students", icon: <PeopleIcon /> },
    { label: "إعلاناتي", path: "/announcements", icon: <CampaignIcon /> },
    { label: "الواجبات", path: "/quizzes", icon: <AssignmentIcon /> },
    { label: "التسميع", path: "/recitations", icon: <MicIcon /> },
    { label: "الأذكار", path: "/adhkar", icon: <WbTwilightIcon /> },

    { label: "مواقيت الصلاة", path: "/prayer-times", icon: <AccessTimeIcon /> },
  ],
  admin: [
    home,
    { label: "المستخدمون", path: "/users", icon: <ManageAccountsIcon /> },
    { label: "الحلقات", path: "/halaqat", icon: <GroupsIcon /> },
    { label: "الأذكار", path: "/adhkar", icon: <WbTwilightIcon /> },

    { label: "مواقيت الصلاة", path: "/prayer-times", icon: <AccessTimeIcon /> },
  ],
};
