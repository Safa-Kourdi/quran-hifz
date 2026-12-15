import { useEffect, useRef, useState } from "react";
import { Box, Typography, Button } from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import StopIcon from "@mui/icons-material/Stop";
import ReplayIcon from "@mui/icons-material/Replay";
import { useSnackbar } from "../context/SnackbarContext";

const MAX_SECONDS = 300;

const formatTime = (s) =>
  String(Math.floor(s / 60)).padStart(2, "0") +
  ":" +
  String(s % 60).padStart(2, "0");

export default function Recorder({
  blob,
  onChange,
  error,
  label = "التسجيل الصوتي",
}) {
  const { showSnackbar } = useSnackbar();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!blob) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      if (recorderRef.current) recorderRef.current.onstop = null;
      if (recorderRef.current?.state === "recording")
        recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) stop();
  }, [seconds, recording]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        onChange(
          new Blob(chunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          }),
        );
      };
      recorder.start();
      recorderRef.current = recorder;
      setSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (err) {
      showSnackbar(
        "تعذّر الوصول إلى الميكروفون، تأكد من السماح بالصلاحية للمتصفح.",
        "error",
      );
    }
  };

  const stop = () => {
    clearInterval(timerRef.current);
    setRecording(false);
    recorderRef.current?.stop();
  };

  return (
    <Box sx={{ mb: 3 }}>

      {label && (
        <Typography sx={{ mb: 0.75, fontWeight: 600, fontSize: 14 }}>
          {label}
        </Typography>
      )}
      <Box
        sx={{
          p: 2,
          borderRadius: 2,
          border: "1px solid",
          borderColor: error ? "error.main" : "divider",
        }}
      >
        {!recording && !blob && (
          <Button variant="outlined" startIcon={<MicIcon />} onClick={start}>
            ابدأ التسجيل
          </Button>
        )}

        {recording && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <Box
              sx={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                bgcolor: "error.main",
                animation: "pulse 1s infinite",
                "@keyframes pulse": {
                  "0%": { opacity: 1 },
                  "50%": { opacity: 0.2 },
                  "100%": { opacity: 1 },
                },
              }}
            />
            <Typography sx={{ fontWeight: 700, direction: "ltr" }}>
              {formatTime(seconds)}
            </Typography>
            <Button
              variant="contained"
              color="error"
              startIcon={<StopIcon />}
              onClick={stop}
            >
              إيقاف التسجيل
            </Button>
          </Box>
        )}

        {!recording && blob && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <audio
              controls
              src={previewUrl}
              style={{ flexGrow: 1, minWidth: 220 }}
            />
            <Button
              color="inherit"
              startIcon={<ReplayIcon />}
              onClick={() => onChange(null)}
            >
              إعادة التسجيل
            </Button>
          </Box>
        )}
      </Box>
      {error && (
        <Typography
          sx={{ color: "error.main", fontSize: 13, mt: 0.5, mx: 1.75 }}
        >
          {error}
        </Typography>
      )}
    </Box>
  );
}
