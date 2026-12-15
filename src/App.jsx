import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./routes/ProtectedRoute";
import Layout from "./components/Layout";
import Placeholder from "./pages/Placeholder";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";

import QuranIndex from "./pages/QuranIndex";
import SurahPage from "./pages/SurahPage";
import PlanSwitch from "./pages/PlanSwitch";
import Review from "./pages/Review";
import Stats from "./pages/Stats";
import Memorized from "./pages/Memorized";
import Adhkar from "./pages/Adhkar";
import MyHalaqa from "./pages/MyHalaqa";
import FindHalaqa from "./pages/FindHalaqa";
import MyRecitations from "./pages/MyRecitations";

import Students from "./pages/Students";
import StudentDetail from "./pages/StudentsDetails";
import Recitations from "./pages/Recitations";
import Announcements from "./pages/Announcements";
import TeacherHalaqat from "./pages/TeacherHalaqat";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import Landing from "./pages/Landing";
import AdminUsers from "./pages/AdminUsers";
import AdminHalaqat from "./pages/AdminHalaqat";
import Quizzes from "./pages/Quizzes";
import MyQuizzes from "./pages/MyQuizzes";
import PrayerTimes from "./pages/PrayerTimes";

const only = (roles, page) => (
  <ProtectedRoute roles={roles}>{page}</ProtectedRoute>
);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/welcome" element={<Landing />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/prayer-times" element={<PrayerTimes />} />
        {/* طالب */}
        <Route
          path="/find-halaqa"
          element={only(["student"], <FindHalaqa />)}
        />
        <Route path="/quran" element={only(["student"], <QuranIndex />)} />
        <Route
          path="/quran/:number"
          element={only(["student"], <SurahPage />)}
        />
        <Route path="/plan" element={only(["student"], <PlanSwitch />)} />
        <Route path="/review" element={only(["student"], <Review />)} />
        <Route path="/stats" element={only(["student"], <Stats />)} />
        <Route path="/memorized" element={only(["student"], <Memorized />)} />
        <Route path="/my-halaqa" element={only(["student"], <MyHalaqa />)} />
        <Route path="/my-quizzes" element={only(["student"], <MyQuizzes />)} />
        <Route
          path="/my-recitations"
          element={only(["student"], <MyRecitations />)}
        />

        {/* طالب + معلّم */}
        <Route
          path="/adhkar"
          element={only(["student", "teacher", "admin"], <Adhkar />)}
        />

        {/* معلّم */}
        <Route path="/students" element={only(["teacher"], <Students />)} />
        <Route
          path="/my-halaqat"
          element={only(["teacher"], <TeacherHalaqat />)}
        />
        <Route
          path="/students/:studentId"
          element={only(["teacher"], <StudentDetail />)}
        />
        <Route
          path="/announcements"
          element={only(["teacher"], <Announcements />)}
        />
        <Route path="/quizzes" element={only(["teacher"], <Quizzes />)} />

        <Route
          path="/recitations"
          element={only(["teacher"], <Recitations />)}
        />

        {/* مدير */}
        <Route path="/users" element={only(["admin"], <AdminUsers />)} />
        <Route path="/halaqat" element={only(["admin"], <AdminHalaqat />)} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
