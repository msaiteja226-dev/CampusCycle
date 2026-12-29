import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { fetchAuthenticatedBlob } from "../api/client";

export default function AuthImage({ listingId, imageId, alt = "Listing image" }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    if (!listingId || !imageId) {
      setFailed(true);
      return undefined;
    }

    setFailed(false);
    fetchAuthenticatedBlob(`/api/listings/${listingId}/images/${imageId}`)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [listingId, imageId]);

  if (failed || !src) {
    return <ImageOff size={28} aria-label="No image" />;
  }

  return <img src={src} alt={alt} />;
}
