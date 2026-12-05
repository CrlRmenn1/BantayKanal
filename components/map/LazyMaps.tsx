"use client";

import dynamic from "next/dynamic";

const placeholder = (h: string) =>
  function Loading() {
    return <div className={`${h} w-full animate-pulse rounded-lg bg-gray-100`} />;
  };

/** Leaflet needs the browser `window`, so maps are loaded only on the client (ssr: false). */
export const LazyMiniMap = dynamic(() => import("./MiniMap"), { ssr: false, loading: placeholder("h-56") });
