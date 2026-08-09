"use client";

import { useEffect } from "react";

function hasPasswordResetToken(url: URL) {
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));

  return (
    url.searchParams.has("code") ||
    url.searchParams.has("token_hash") ||
    url.searchParams.get("type") === "recovery" ||
    url.searchParams.get("next") === "/reset-password" ||
    hashParams.get("type") === "recovery" ||
    hashParams.has("access_token") ||
    hashParams.has("refresh_token")
  );
}

export default function HomePageClient() {
  useEffect(() => {
    const url = new URL(window.location.href);

    if (hasPasswordResetToken(url)) {
      window.location.replace(`/reset-password${url.search}${url.hash}`);
      return;
    }

    window.location.replace(`/login${url.search}`);
  }, []);

  return null;
}
