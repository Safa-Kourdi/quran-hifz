import { createTheme } from "@mui/material";

export default createTheme({
  direction: "rtl",
  typography: { fontFamily: "Cairo, sans-serif" },
  palette: {
    primary: { main: "#6d4c41", dark: "#4e342e", light: "#a1887f" },
    secondary: { main: "#c8a27a" },
    background: { default: "#f7f1ea", paper: "#ffffff" },
    text: { primary: "#3e2723", secondary: "#795548" },
  },
  shape: { borderRadius: 10 },
});
