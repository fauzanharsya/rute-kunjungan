"use client";

import { useState, useCallback, useRef, useEffect } from "react";

export interface UseCurrentLocationReturn {
  /** True while the browser is fetching the position. */
  loading: boolean;
  /** The last successfully obtained position, or null. */
  position: { latitude: number; longitude: number; accuracy: number | null } | null;
  /** A human-readable error message, or null. */
  error: string | null;
  /** True only when the user explicitly denied permission. */
  permissionDenied: boolean;
  /** Whether the Geolocation API is available in this browser. */
  supported: boolean;
  /** Request the current position (can be called manually). */
  requestLocation: () => void;
}

type GeolocationState =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "success";
      latitude: number;
      longitude: number;
      accuracy: number | null;
    }
  | {
      status: "error";
      reason: string;
      permissionDenied: boolean;
    };

function getGeolocationErrorMessage(
  error: GeolocationPositionError,
): { reason: string; permissionDenied: boolean } {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        reason: "Izin lokasi ditolak. Aktifkan akses lokasi di pengaturan browser Anda.",
        permissionDenied: true,
      };
    case error.POSITION_UNAVAILABLE:
      return {
        reason: "Posisi tidak tersedia. Periksa sinyal GPS atau koneksi Anda.",
        permissionDenied: false,
      };
    case error.TIMEOUT:
      return {
        reason: "Waktu permintaan lokasi habis. Coba lagi.",
        permissionDenied: false,
      };
    default:
      return {
        reason: "Gagal mendapatkan lokasi. Coba lagi.",
        permissionDenied: false,
      };
  }
}

function isGeolocationSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.geolocation !== "undefined"
  );
}

export function useCurrentLocation(): UseCurrentLocationReturn {
  const [state, setState] = useState<GeolocationState>({ status: "idle" });
  const [supported] = useState(isGeolocationSupported);

  // Keep a ref so the latest callback can read the latest options
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestLocation = useCallback(() => {
    if (!supported) {
      setState({
        status: "error",
        reason: "Geolocation tidak didukung oleh browser Anda.",
        permissionDenied: false,
      });
      return;
    }

    setState({ status: "loading" });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mountedRef.current) return;
        setState({
          status: "success",
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) && position.coords.accuracy > 0
            ? position.coords.accuracy
            : null,
        });
      },
      (error) => {
        if (!mountedRef.current) return;
        const { reason, permissionDenied } =
          getGeolocationErrorMessage(error);
        setState({ status: "error", reason, permissionDenied });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000, // 5 minutes cache
      },
    );
  }, [supported]);

  return {
    loading: state.status === "loading",
    position:
      state.status === "success"
        ? { latitude: state.latitude, longitude: state.longitude, accuracy: state.accuracy }
        : null,
    error: state.status === "error" ? state.reason : null,
    permissionDenied:
      state.status === "error" ? state.permissionDenied : false,
    supported,
    requestLocation,
  };
}
