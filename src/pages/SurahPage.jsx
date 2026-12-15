import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  Alert,
  Divider,
  Pagination,
  Fab,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HeadphonesIcon from "@mui/icons-material/Headphones";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutlined";
import { db } from "../firebase";
import { getSurah, cleanAyahs } from "../api/quran";
import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import PageHeader from "../components/PageHeader";
import SurahPlayer from "../components/SurahPlayer";
import AyahSearchBox from "../components/AyahSearchBox";

const ar = (n) => Number(n).toLocaleString("ar-EG");
const BISMILLAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
const FALLBACK_PER_PAGE = 10;

const buildPages = (ayahs) => {
  if (ayahs.length === 0) return [];
  if (ayahs.every((a) => typeof a.page === "number")) {
    const map = new Map();
    ayahs.forEach((a) => {
      if (!map.has(a.page)) map.set(a.page, []);
      map.get(a.page).push(a);
    });
    return [...map.values()];
  }
  const out = [];
  for (let i = 0; i < ayahs.length; i += FALLBACK_PER_PAGE) {
    out.push(ayahs.slice(i, i + FALLBACK_PER_PAGE));
  }
  return out;
};

const pageKeyOf = (page, index) => String(page?.[0]?.page ?? index + 1);

function PageNav({ pages, pageIndex, onChange }) {
  const mushafPage = pages[pageIndex]?.[0]?.page;
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 1,
        my: 2,
      }}
    >
      <Pagination
        count={pages.length}
        page={pageIndex + 1}
        onChange={(_, v) => onChange(v - 1)}
        color="primary"
        siblingCount={1}
        boundaryCount={1}
      />
      {mushafPage && (
        <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
          {"صفحة المصحف " + ar(mushafPage)}
        </Typography>
      )}
    </Box>
  );
}

export default function SurahPage() {
  const { number } = useParams();
  const surahNumber = Number(number);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetAyah = Number(searchParams.get("ayah"));
  const [bookmarked, setBookmarked] = useState(new Set());
  const [pageMarks, setPageMarks] = useState(new Set());
  const [pageIndex, setPageIndex] = useState(0);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [request, setRequest] = useState(null);
  const [playingAyah, setPlayingAyah] = useState(null);
  const [menu, setMenu] = useState(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["surah", surahNumber],
    queryFn: () => getSurah(surahNumber),
    enabled: surahNumber >= 1 && surahNumber <= 114,
  });

  const ayahs = useMemo(
    () => (data ? cleanAyahs(surahNumber, data.ayahs) : []),
    [data, surahNumber],
  );
  const pages = useMemo(() => buildPages(ayahs), [ayahs]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "bookmarks"),
      where("userId", "==", user.uid),
      where("surah", "==", surahNumber),
    );
    return onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => d.data());
        setBookmarked(
          new Set(docs.filter((d) => d.type !== "page").map((d) => d.ayah)),
        );
        setPageMarks(
          new Set(docs.filter((d) => d.type === "page").map((d) => d.pageKey)),
        );
      },
      () => showSnackbar("تعذّر تحميل العلامات المرجعية.", "error"),
    );
  }, [user, surahNumber]);
  useEffect(() => {
    setPlayingAyah(null);
    setRequest(null);
    setMenu(null);
  }, [surahNumber]);

  useEffect(() => {
    if (pages.length === 0) return;
    if (targetAyah) {
      const idx = pages.findIndex((p) =>
        p.some((a) => a.numberInSurah === targetAyah),
      );
      setPageIndex(idx >= 0 ? idx : 0);
      setTimeout(() => {
        document
          .getElementById("ayah-" + targetAyah)
          ?.scrollIntoView({ block: "center" });
      }, 120);
    } else {
      setPageIndex(0);
      window.scrollTo(0, 0);
    }
  }, [pages, targetAyah]);

  useEffect(() => {
    if (!playingAyah || pages.length === 0) return;
    const idx = pages.findIndex((p) =>
      p.some((a) => a.numberInSurah === playingAyah),
    );
    if (idx !== -1 && idx !== pageIndex) setPageIndex(idx);
    setTimeout(() => {
      document
        .getElementById("ayah-" + playingAyah)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 80);
  }, [playingAyah]);

  const goPage = (i) => {
    setPageIndex(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const playAyah = (n) => {
    setPlayerOpen(true);
    setRequest({ ayah: n, nonce: Date.now() });
  };

  const closePlayer = () => {
    setPlayerOpen(false);
    setPlayingAyah(null);
    setRequest(null);
  };

  const toggleBookmark = async (ayah) => {
    const ref = doc(db, "bookmarks", user.uid + "_" + surahNumber + "_" + ayah);
    try {
      if (bookmarked.has(ayah)) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, {
          userId: user.uid,
          surah: surahNumber,
          surahName: data.name,
          ayah,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      showSnackbar("تعذّر حفظ العلامة المرجعية.", "error");
    }
  };

  const currentPage = pages[pageIndex] || [];
  const currentKey = pageKeyOf(currentPage, pageIndex);
  const pageSaved = pageMarks.has(currentKey);

  const togglePageBookmark = async () => {
    const first = currentPage[0];
    if (!first) return;
    const ref = doc(
      db,
      "bookmarks",
      user.uid + "_" + surahNumber + "_page_" + currentKey,
    );
    try {
      if (pageSaved) {
        await deleteDoc(ref);
        showSnackbar("أُزيلت علامة الصفحة", "success");
      } else {
        await setDoc(ref, {
          userId: user.uid,
          surah: surahNumber,
          surahName: data.name,
          ayah: first.numberInSurah,
          type: "page",
          pageKey: currentKey,
          createdAt: serverTimestamp(),
        });
        showSnackbar("تم حفظ الصفحة", "success");
      }
    } catch (err) {
      showSnackbar("تعذّر حفظ علامة الصفحة.", "error");
    }
  };

  const openMenu = (e, n) => {
    if (window.getSelection && window.getSelection().toString()) return;
    setMenu({ ayah: n, x: e.clientX, y: e.clientY });
  };

  const menuPlay = () => {
    const n = menu.ayah;
    setMenu(null);
    playAyah(n);
  };

  const menuBookmark = () => {
    const n = menu.ayah;
    setMenu(null);
    toggleBookmark(n);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !data) {
    return (
      <Alert severity="error">
        تعذّر تحميل السورة، تحقق من اتصالك بالإنترنت.
      </Alert>
    );
  }

  const hasBismillah = surahNumber !== 1 && surahNumber !== 9;

  return (
    <Box sx={{ width: "100%" }}>
      <PageHeader title="المصحف الشريف" />

      <Paper
        elevation={3}
        sx={{
          //position: "sticky",
          top: { xs: 64, sm: 72 },
          zIndex: 5,
          p: 1.5,
          mb: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Box>
          <Typography sx={{ fontWeight: 700 }}>{data.name}</Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            {"الصفحة " + ar(pageIndex + 1) + " من " + ar(pages.length)}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<PlayCircleOutlineIcon />}
            disabled={currentPage.length === 0}
            onClick={() => playAyah(currentPage[0].numberInSurah)}
          >
            استمع للصفحة
          </Button>
          <Button
            size="small"
            variant={pageSaved ? "contained" : "outlined"}
            startIcon={pageSaved ? <BookmarkIcon /> : <BookmarkBorderIcon />}
            onClick={togglePageBookmark}
          >
            {pageSaved ? "تم حفظ الصفحة" : "حفظ الصفحة"}
          </Button>
        </Box>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 4 } }} elevation={2}>
        <Typography
          sx={{
            fontFamily: '"Amiri Quran", serif',
            fontSize: 36,
            textAlign: "center",
            mb: 1,
          }}
        >
          {data.name}
        </Typography>
        <Typography
          sx={{ textAlign: "center", color: "text.secondary", mb: 2 }}
        >
          {ar(data.numberOfAyahs) + " آية"}
        </Typography>
        <Divider />

     

        {pageIndex === 0 && hasBismillah && (
          <Typography
            sx={{
              fontFamily: '"Amiri Quran", serif',
              fontSize: 30,
              textAlign: "center",
              my: 3,
            }}
          >
            {BISMILLAH}
          </Typography>
        )}

        <Typography
          component="div"
          sx={{
            fontFamily: '"Amiri Quran", serif',
            fontSize: { xs: 24, md: 32 },
            lineHeight: { xs: 2.4, md: 2.6 },
            textAlign: "justify",
            textAlignLast: "start",
            py: 2,
          }}
        >
          {currentPage.map((a) => {
            const n = a.numberInSurah;
            const isPlaying = playingAyah === n;
            const isSelected = menu?.ayah === n;
            return (
              <Box
                component="span"
                key={n}
                id={"ayah-" + n}
                onClick={(e) => openMenu(e, n)}
                sx={{
                  cursor: "pointer",
                  borderRadius: 1,
                  px: 0.25,
                  bgcolor: isPlaying
                    ? "action.selected"
                    : isSelected || n === targetAyah
                      ? "action.hover"
                      : "transparent",
                  transition: "background-color .2s",
                  "&:hover": { bgcolor: "action.hover" },
                  boxDecorationBreak: "clone",
                  WebkitBoxDecorationBreak: "clone",
                }}
              >
                {a.text}{" "}
                <Box
                  component="span"
                  sx={{
                    color: "primary.main",
                    fontSize: "0.8em",
                    whiteSpace: "nowrap",
                  }}
                >
                  {"﴿" + ar(n) + "﴾"}
                  {bookmarked.has(n) && (
                    <BookmarkIcon
                      sx={{ fontSize: 18, verticalAlign: "middle", mx: 0.25 }}
                    />
                  )}
                </Box>{" "}
              </Box>
            );
          })}
        </Typography>

        {pages.length > 1 && (
          <PageNav pages={pages} pageIndex={pageIndex} onChange={goPage} />
        )}
      </Paper>

      <Menu
        open={!!menu}
        onClose={() => setMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={
          menu ? { top: menu.y, left: menu.x } : { top: 0, left: 0 }
        }
      >
        <MenuItem onClick={menuPlay}>
          <ListItemIcon>
            <PlayCircleOutlineIcon />
          </ListItemIcon>
          <ListItemText>
            {"تشغيل الآية " + (menu ? ar(menu.ayah) : "")}
          </ListItemText>
        </MenuItem>
        <MenuItem onClick={menuBookmark}>
          <ListItemIcon>
            {menu && bookmarked.has(menu.ayah) ? (
              <BookmarkIcon />
            ) : (
              <BookmarkBorderIcon />
            )}
          </ListItemIcon>
          <ListItemText>
            {menu && bookmarked.has(menu.ayah)
              ? "إزالة العلامة المرجعية"
              : "حفظ علامة مرجعية"}
          </ListItemText>
        </MenuItem>
      </Menu>

      <Box sx={{ display: "flex", justifyContent: "space-between", mt: 3 }}>
        <Button
          startIcon={<ArrowForwardIcon />}
          disabled={surahNumber <= 1}
          onClick={() => navigate("/quran/" + (surahNumber - 1))}
        >
          السورة السابقة
        </Button>
        <Button
          endIcon={<ArrowBackIcon />}
          disabled={surahNumber >= 114}
          onClick={() => navigate("/quran/" + (surahNumber + 1))}
        >
          السورة التالية
        </Button>
      </Box>

      <Box
        sx={{
          position: "sticky",
          bottom: 16,
          zIndex: 10,
          mt: 2,
          display: "flex",
          justifyContent: playerOpen ? "center" : "flex-end",
          pointerEvents: "none",
        }}
      >
        <Box
          sx={{
            pointerEvents: "auto",
            width: playerOpen ? "100%" : "auto",
            maxWidth: 560,
          }}
        >
          {playerOpen ? (
            <SurahPlayer
              key={surahNumber}
              surah={surahNumber}
              request={request}
              onAyahChange={setPlayingAyah}
              onClose={closePlayer}
            />
          ) : (
            <Fab
              color="primary"
              variant="extended"
              onClick={() => setPlayerOpen(true)}
              sx={{ gap: 1 }}
            >
              <HeadphonesIcon />
              استمع
            </Fab>
          )}
        </Box>
      </Box>
    </Box>
  );
}
