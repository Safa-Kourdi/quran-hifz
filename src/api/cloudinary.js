const config = () => {
  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) throw new Error("cloudinary-config");
  return { cloud, preset };
};

const upload = async (resource, file, folder, fallbackName) => {
  const { cloud, preset } = config();
  const fd = new FormData();
  fd.append("file", file, file.name || fallbackName);
  fd.append("upload_preset", preset);
  fd.append("folder", folder);

  const res = await fetch(
    "https://api.cloudinary.com/v1_1/" + cloud + "/" + resource + "/upload",
    { method: "POST", body: fd },
  );
  if (!res.ok) throw new Error("upload-failed");
  return (await res.json()).secure_url;
};

export const uploadAudio = (blob, folder = "recitations") =>
  upload("video", blob, folder, "recording.webm");

export const uploadImage = async (file, folder = "avatars") => {
  const url = await upload("image", file, folder, "image.jpg");
  return url.replace("/upload/", "/upload/c_fill,w_256,h_256,g_auto/");
};
