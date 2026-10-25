"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  LocateFixed,
  Search,
  Loader2,
  AlertCircle,
  Home,
  Store,
  Warehouse,
  ChevronRight,
} from "lucide-react";

import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import type { RouteStepperProps } from "@/components/route/StepProgress";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MapShell } from "@/components/map/MapShell";
import { MapControlsLayer } from "@/components/map/MapControlsLayer";
import { MobileBottomSheet } from "@/components/map/MobileBottomSheet";
import { LocationPicker } from "@/components/map/LocationPicker";
import { SavedAddressPicker } from "@/components/route/SavedAddressPicker";
import { useCurrentLocation } from "@/hooks/use-current-location";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import { useRouter } from "next/navigation";
import type { LocationPoint, SavedAddress } from "@/types/domain";
import { cn } from "@/lib/utils";
import {
  isStartPointContinueEnabled,
  isValidLocationPoint,
  type Coordinates,
} from "@/lib/routes/location-selection";
import {
  beginGpsRequest,
  beginGpsReverseGeocode,
  createGpsRequestGuard,
  finishGpsRequest,
  invalidateGpsRequest,
  isGpsRequestCurrent,
} from "@/lib/routes/gps-request-guard";
import {
  createCameraOwnershipStore,
  rearmCameraFollow,
} from "@/lib/map/camera-ownership";
import {
  canApplyAutomaticGps,
  resolveMainRecenterTarget,
  shouldBeginAutomaticGps,
  shouldFocusConfirmedGps,
  resolveVisibleRoutePin,
  getSettledFocusEvent,
  transitionStartCamera,
  type StartCameraEvent,
  type StartCameraPhase,
} from "@/lib/map/start-point-camera";
import type { Map as LeafletMap } from "leaflet";
import type { CameraRecenterTrigger } from "@/lib/map/camera-ownership";
import { matchesPendingFocus } from "@/lib/map/focus-request";

const LocationMarker = dynamic(
  () =>
    import("@/components/map/LocationMarker").then((m) => m.LocationMarker),
  { ssr: false },
);

const MapVisibleAreaFocus = dynamic(
  () =>
    import("@/components/map/MapVisibleAreaFocus").then(
      (module) => module.MapVisibleAreaFocus,
    ),
  { ssr: false },
);

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then(
      (module) => module.MapController,
    ),
  { ssr: false },
);

const DEFAULT_MAP_CENTER: [number, number] = [-6.2088, 106.8456];
const DEFAULT_MAP_ZOOM = 14;
const EXPLICIT_SELECTION_MAP_ZOOM = 17;
const START_POINT_CAMERA_ADJUSTMENTS = {
  mobile: { x: 0, y: 0 },
  desktop: { x: 0, y: 0 },
} as const;

export function shouldConfirmExplicitGpsResult(
  gpsActive: boolean,
  position: Coordinates | null,
): position is Coordinates {
  return gpsActive && position !== null;
}

export interface StartPointStepProps {
  onBack: () => void;
  currentStartPoint: LocationPoint | null;
  onStartPointSet: (point: LocationPoint) => void;
  onContinue: () => void;
  continuePending?: boolean;
  stepper?: RouteStepperProps;
  title?: string;
  continueLabel?: string;
}

type View = "main" | "savedAddresses";
type SavedAddressSelectionOrigin = "quick" | "picker";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Rumah: Home,
  Toko: Store,
  Gudang: Warehouse,
};

export function StartPointStep({
  onBack,
  currentStartPoint,
  onStartPointSet,
  onContinue,
  continuePending = false,
  stepper,
  title = "Tentukan Titik Awal",
  continueLabel = "Lanjut",
}: StartPointStepProps) {
  const [view, setView] = React.useState<View>("main");
  const [showMapPicker, setShowMapPicker] = React.useState(false);
  const [gpsActive, setGpsActive] = React.useState(false);
  const [quickSelectedAddressId, setQuickSelectedAddressId] =
    React.useState<string | null>(null);
  const [gpsPosition, setGpsPosition] = React.useState<(
    Coordinates & { accuracy: number | null }
  ) | null>(null);
  const gpsPositionRef = React.useRef(gpsPosition);
  const [recenterGpsLoading, setRecenterGpsLoading] = React.useState(false);
  const recenterGpsPendingRef = React.useRef(false);
  const [automaticGpsError, setAutomaticGpsError] = React.useState<string | null>(null);
  const [selectionTarget, setSelectionTarget] = React.useState<LocationPoint | null>(null);
  const [selectionToken, setSelectionToken] = React.useState(0);
  const [autoGpsToken, setAutoGpsToken] = React.useState(0);
  const selectionTokenRef = React.useRef(0);
  const autoGpsTokenRef = React.useRef(0);
  const locateTokenRef = React.useRef(0);
  const pendingRequestRef = React.useRef<{ trigger: "selection" | "locate" | "app"; token: number } | null>(null);
  const [pendingFocus, setPendingFocus] = React.useState<"selection" | "app" | null>(null);
  const [cameraPhase, setCameraPhase] = React.useState<StartCameraPhase>("idle");
  const cameraPhaseRef = React.useRef<StartCameraPhase>("idle");
  const initialGpsRequestedRef = React.useRef(false);
  const initialGpsCompletedRef = React.useRef(false);
  const initialSelectionRequestedRef = React.useRef(false);
  const mountedRef = React.useRef(false);
  const interactionEpochRef = React.useRef(0);
  const viewRef = React.useRef(view);
  const showMapPickerRef = React.useRef(showMapPicker);
  const selectionRef = React.useRef(currentStartPoint);
  const [mapInitialView, setMapInitialView] = React.useState<{
    center: [number, number];
    zoom: number;
  } | null>(null);
  const [mapReady, setMapReady] = React.useState(false);

  React.useLayoutEffect(() => {
    viewRef.current = view;
    showMapPickerRef.current = showMapPicker;
    selectionRef.current = selectionTarget ?? currentStartPoint;
  }, [view, showMapPicker, selectionTarget, currentStartPoint]);
  React.useLayoutEffect(() => {
    gpsPositionRef.current = gpsPosition;
  }, [gpsPosition]);
  const gpsGuardRef = React.useRef(createGpsRequestGuard());
  const [selectionPanel, setSelectionPanel] =
    React.useState<HTMLDivElement | null>(null);
  const mapRef = React.useRef<LeafletMap | null>(null);
  const gpsLoadingGenerationRef = React.useRef<number | null>(null);
  const gpsSelectionEpochRef = React.useRef(0);
  const [activeGpsGeneration, setActiveGpsGeneration] = React.useState<
    number | null
  >(null);
  const router = useRouter();
  const [mapArea, setMapArea] = React.useState<HTMLDivElement | null>(null);
  const cameraOwnershipRef = React.useRef(createCameraOwnershipStore());
  const [locateToken, setLocateToken] = React.useState(0);
  const [settleToken, setSettleToken] = React.useState(0);
  const [userTakeoverToken, setUserTakeoverToken] = React.useState(0);

  const { addresses, loading, error, refresh } = useSavedAddresses();
  const {
    requestLocation,
    position,
    loading: locationLoading,
    error: locationError,
    supported: locationSupported,
  } = useCurrentLocation();

  const gpsError = gpsActive && locationError ? locationError : null;
  const handleMapReady = React.useCallback(
    (map: LeafletMap) => {
      mapRef.current = map;
      setMapReady(true);
    },
    [],
  );

  const transitionCamera = React.useCallback((event: StartCameraEvent) => {
    const next = transitionStartCamera(cameraPhaseRef.current, event);
    cameraPhaseRef.current = next;
    setCameraPhase(next);
  }, []);

  const handleUserCameraMove = React.useCallback(() => {
    interactionEpochRef.current += 1;
    pendingRequestRef.current = null;
    setUserTakeoverToken((token) => token + 1);
    setPendingFocus(null);
    transitionCamera({ type: "user-moved" });
  }, [transitionCamera]);

  const handleSheetSettled = React.useCallback(() => {
    setSettleToken((token) => token + 1);
  }, []);

  const requestSelectionFocus = React.useCallback((point: LocationPoint) => {
    initialSelectionRequestedRef.current = true;
    interactionEpochRef.current += 1;
    selectionRef.current = point;
    rearmCameraFollow(cameraOwnershipRef.current);
    setSelectionTarget(point);
    setPendingFocus("selection");
    transitionCamera({ type: "selection-confirmed" });
    const token = ++selectionTokenRef.current;
    pendingRequestRef.current = { trigger: "selection", token };
    setSelectionToken(token);
  }, [transitionCamera]);

  const commitGpsPoint = React.useCallback((point: LocationPoint) => {
    if (shouldFocusConfirmedGps(
      gpsSelectionEpochRef.current,
      interactionEpochRef.current,
      cameraOwnershipRef.current.userOwned,
    )) {
      requestSelectionFocus(point);
    } else {
      initialSelectionRequestedRef.current = true;
      selectionRef.current = point;
      setSelectionTarget(point);
    }
    onStartPointSet(point);
  }, [onStartPointSet, requestSelectionFocus]);

  const handleFocusComplete = React.useCallback((trigger: CameraRecenterTrigger, token: number) => {
    if (trigger === "settle" || trigger === "viewport") {
      const event = getSettledFocusEvent({
        trigger,
        phase: cameraPhaseRef.current,
        userOwned: cameraOwnershipRef.current.userOwned,
        hasSelection: isValidLocationPoint(selectionRef.current),
        hasGpsPreview: gpsPositionRef.current !== null,
      });
      if (event) transitionCamera(event);
      return;
    }
    const pending = pendingRequestRef.current;
    if (
      !matchesPendingFocus(pending, trigger, token) ||
      cameraOwnershipRef.current.userOwned || cameraPhaseRef.current !== "recentering"
    ) return;
    if (trigger === "app") {
      if (selectionRef.current) return;
      transitionCamera({ type: "focus-completed", target: "gps" });
    } else {
      if (!selectionRef.current) return;
      transitionCamera({ type: "focus-completed", target: "pin" });
    }
    pendingRequestRef.current = null;
    setPendingFocus(null);
  }, [transitionCamera]);

  const handleFocusCancel = React.useCallback((
    trigger: CameraRecenterTrigger,
    token: number,
  ) => {
    const pending = pendingRequestRef.current;
    if (!matchesPendingFocus(pending, trigger, token)) return;
    pendingRequestRef.current = null;
    setPendingFocus(null);
    transitionCamera({ type: "focus-canceled" });
  }, [transitionCamera]);

  const selectedPoint = selectionTarget ?? currentStartPoint;
  const cameraTarget = selectedPoint ?? gpsPosition ?? { latitude: DEFAULT_MAP_CENTER[0], longitude: DEFAULT_MAP_CENTER[1] };
  const visiblePin = resolveVisibleRoutePin(selectedPoint, gpsPosition);
  const mapZoom = isValidLocationPoint(currentStartPoint)
    ? EXPLICIT_SELECTION_MAP_ZOOM
    : DEFAULT_MAP_ZOOM;
  const canContinue = isStartPointContinueEnabled(
    currentStartPoint,
    continuePending,
  );

  const isSelectedSavedAddress = React.useCallback(
    (address: SavedAddress) =>
      currentStartPoint?.source === "saved_address" &&
      currentStartPoint.label === address.label &&
      currentStartPoint.address === address.address &&
      currentStartPoint.latitude === address.latitude &&
      currentStartPoint.longitude === address.longitude,
    [currentStartPoint],
  );

  const selectedAddressId = React.useMemo(
    () => addresses.find(isSelectedSavedAddress)?.id,
    [addresses, isSelectedSavedAddress],
  );
  const quickSavedAddressSelected =
    currentStartPoint?.source === "saved_address" &&
    selectedAddressId !== undefined &&
    selectedAddressId === quickSelectedAddressId;
  const savedAddressCardSelected =
    currentStartPoint?.source === "saved_address" && !quickSavedAddressSelected;

  React.useEffect(() => {
    mountedRef.current = true;
    if (!initialGpsRequestedRef.current) {
      const shouldRequest = shouldBeginAutomaticGps(initialGpsRequestedRef.current, locationSupported);
      initialGpsRequestedRef.current = true;
      if (shouldRequest) {
        const requestEpoch = interactionEpochRef.current;
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            if (!mountedRef.current || initialGpsCompletedRef.current) return;
            initialGpsCompletedRef.current = true;
            if (
              !Number.isFinite(coords.latitude) || Math.abs(coords.latitude) > 90 ||
              !Number.isFinite(coords.longitude) || Math.abs(coords.longitude) > 180
            ) {
              if (requestEpoch === interactionEpochRef.current && !selectionRef.current) {
                setAutomaticGpsError("Posisi tidak tersedia. Periksa sinyal GPS atau koneksi Anda.");
              }
              return;
            }
            const point = {
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracy: Number.isFinite(coords.accuracy) && coords.accuracy > 0 ? coords.accuracy : null,
            };
            setGpsPosition(point);
            if (!canApplyAutomaticGps({
              requestEpoch,
              currentEpoch: interactionEpochRef.current,
              hasSelection: isValidLocationPoint(selectionRef.current),
              userOwned: cameraOwnershipRef.current.userOwned,
              pickerOpen: viewRef.current !== "main" || showMapPickerRef.current,
            })) return;
            setPendingFocus("app");
            transitionCamera({ type: "gps-focus-requested" });
            const token = ++autoGpsTokenRef.current;
            pendingRequestRef.current = { trigger: "app", token };
            setAutoGpsToken(token);
          },
          (error) => {
            if (
              !mountedRef.current ||
              initialGpsCompletedRef.current ||
              requestEpoch !== interactionEpochRef.current ||
              selectionRef.current ||
              cameraOwnershipRef.current.userOwned
            ) return;
            initialGpsCompletedRef.current = true;
            transitionCamera({ type: "gps-failed" });
            setAutomaticGpsError(error.code === 1
              ? "Izin lokasi ditolak. Aktifkan akses lokasi di pengaturan browser Anda."
              : error.code === 2
                ? "Posisi tidak tersedia. Periksa sinyal GPS atau koneksi Anda."
                : error.code === 3
                  ? "Waktu permintaan lokasi habis. Coba lagi."
                  : "Gagal mendapatkan lokasi. Coba lagi.");
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
        );
      }
    }
    return () => {
      mountedRef.current = false;
    };
  }, [locationSupported, transitionCamera]);

  React.useEffect(() => {
    if (initialSelectionRequestedRef.current || !mapReady || !isValidLocationPoint(currentStartPoint)) return;
    initialSelectionRequestedRef.current = true;
    if (viewRef.current !== "main" || cameraOwnershipRef.current.userOwned) return;
    requestSelectionFocus(currentStartPoint);
  }, [currentStartPoint, mapReady, requestSelectionFocus]);

  React.useEffect(() => {
    const generation = activeGpsGeneration;
    if (generation === null) return;
    if (!isGpsRequestCurrent(gpsGuardRef.current, generation)) return;

    if (locationLoading) {
      gpsLoadingGenerationRef.current = generation;
      return;
    }

    if (locationError) {
      invalidateGpsRequest(gpsGuardRef.current);
      gpsLoadingGenerationRef.current = null;
      return;
    }

    if (
      gpsLoadingGenerationRef.current !== generation ||
      !shouldConfirmExplicitGpsResult(gpsActive, position)
    ) {
      return;
    }

    const positionKey = `${position.latitude}:${position.longitude}`;
    const controller = beginGpsReverseGeocode(
      gpsGuardRef.current,
      generation,
      positionKey,
    );
    if (!controller) return;
    if (
      cameraPhaseRef.current === "gps-centered" &&
      gpsPosition &&
      (gpsPosition.latitude !== position.latitude || gpsPosition.longitude !== position.longitude)
    ) transitionCamera({ type: "device-position-changed" });
    setGpsPosition({
      latitude: position.latitude,
      longitude: position.longitude,
      accuracy: position.accuracy ?? null,
    });

    const params = new URLSearchParams();
    params.set("lat", String(position.latitude));
    params.set("lng", String(position.longitude));
    fetch(`/api/geocode/reverse?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        if (
          !isGpsRequestCurrent(
            gpsGuardRef.current,
            generation,
            controller,
          )
        ) {
          return;
        }
        const point: LocationPoint = {
          label: data.data?.label ?? "Lokasi GPS Saat Ini",
          address: data.data?.address ?? `${position.latitude}, ${position.longitude}`,
          latitude: position.latitude,
          longitude: position.longitude,
          source: "gps",
        };
        commitGpsPoint(point);
      })
      .catch((requestError: unknown) => {
        if (
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        ) {
          return;
        }
        if (
          !isGpsRequestCurrent(
            gpsGuardRef.current,
            generation,
            controller,
          )
        ) {
          return;
        }
        const point: LocationPoint = {
          label: "Lokasi GPS Saat Ini",
          address: `${position.latitude}, ${position.longitude}`,
          latitude: position.latitude,
          longitude: position.longitude,
          source: "gps",
        };
        commitGpsPoint(point);
      })
      .finally(() => {
        if (
          finishGpsRequest(gpsGuardRef.current, generation, controller)
        ) {
          gpsLoadingGenerationRef.current = null;
          setActiveGpsGeneration(null);
          setGpsActive(false);
        }
      });
  }, [
    activeGpsGeneration,
    commitGpsPoint,
    gpsActive,
    gpsPosition,
    locationError,
    locationLoading,
    position,
    transitionCamera,
  ]);

  React.useEffect(
    () => () => {
      invalidateGpsRequest(gpsGuardRef.current);
    },
    [],
  );

  const invalidateExplicitGps = React.useCallback(() => {
    invalidateGpsRequest(gpsGuardRef.current);
    gpsLoadingGenerationRef.current = null;
    setActiveGpsGeneration(null);
    setGpsActive(false);
  }, []);

  const handleGps = () => {
    interactionEpochRef.current += 1;
    gpsSelectionEpochRef.current = interactionEpochRef.current;
    setAutomaticGpsError(null);
    const generation = beginGpsRequest(gpsGuardRef.current);
    gpsLoadingGenerationRef.current = null;
    setActiveGpsGeneration(generation);
    setGpsActive(true);
    requestLocation();
  };

  const handleSelectSavedAddress = React.useCallback(
    (address: SavedAddress, origin: SavedAddressSelectionOrigin) => {
      invalidateExplicitGps();
      setQuickSelectedAddressId(origin === "quick" ? address.id : null);
      const point: LocationPoint = {
        label: address.label,
        address: address.address,
        latitude: address.latitude,
        longitude: address.longitude,
        source: "saved_address",
      };
      requestSelectionFocus(point);
      onStartPointSet(point);
      setView("main");
    },
    [invalidateExplicitGps, onStartPointSet, requestSelectionFocus],
  );

  const handleMapConfirm = (point: LocationPoint) => {
    invalidateExplicitGps();
    showMapPickerRef.current = false;
    setShowMapPicker(false);
    requestSelectionFocus(point);
    onStartPointSet(point);
  };

  const handleLocateCamera = React.useCallback(() => {
    if (recenterGpsPendingRef.current) return;
    invalidateExplicitGps();
    const requestEpoch = ++interactionEpochRef.current;
    const target = resolveMainRecenterTarget(selectionRef.current, gpsPosition);
    if (target === "pin") {
      initialSelectionRequestedRef.current = true;
      rearmCameraFollow(cameraOwnershipRef.current);
      transitionCamera({ type: "recenter-requested" });
      const token = ++locateTokenRef.current;
      pendingRequestRef.current = { trigger: "locate", token };
      setLocateToken(token);
      return;
    }

    const focusGps = (point: Coordinates & { accuracy: number | null }) => {
      setGpsPosition(point);
      if (
        requestEpoch !== interactionEpochRef.current ||
        selectionRef.current ||
        viewRef.current !== "main" ||
        showMapPickerRef.current
      ) return;
      rearmCameraFollow(cameraOwnershipRef.current);
      transitionCamera({ type: "recenter-requested" });
      setPendingFocus("app");
      const token = ++autoGpsTokenRef.current;
      pendingRequestRef.current = { trigger: "app", token };
      setAutoGpsToken(token);
    };

    if (target === "gps" && gpsPosition) {
      focusGps(gpsPosition);
      return;
    }

    if (!locationSupported) {
      setAutomaticGpsError("Geolocation tidak didukung oleh browser Anda.");
      return;
    }

    const previousPhase = cameraPhaseRef.current;
    recenterGpsPendingRef.current = true;
    setRecenterGpsLoading(true);
    setAutomaticGpsError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!mountedRef.current) return;
        recenterGpsPendingRef.current = false;
        setRecenterGpsLoading(false);
        if (
          !Number.isFinite(coords.latitude) || Math.abs(coords.latitude) > 90 ||
          !Number.isFinite(coords.longitude) || Math.abs(coords.longitude) > 180
        ) {
          setAutomaticGpsError("Posisi tidak tersedia. Periksa sinyal GPS atau koneksi Anda.");
          transitionCamera({ type: "recenter-failed", fallback: previousPhase });
          return;
        }
        focusGps({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: Number.isFinite(coords.accuracy) && coords.accuracy > 0 ? coords.accuracy : null,
        });
      },
      (error) => {
        if (!mountedRef.current) return;
        recenterGpsPendingRef.current = false;
        setRecenterGpsLoading(false);
        if (requestEpoch !== interactionEpochRef.current) return;
        transitionCamera({ type: "recenter-failed", fallback: previousPhase });
        setAutomaticGpsError(error.code === 1
          ? "Izin lokasi ditolak. Aktifkan akses lokasi di pengaturan browser Anda."
          : error.code === 2
            ? "Posisi tidak tersedia. Periksa sinyal GPS atau koneksi Anda."
            : error.code === 3
              ? "Waktu permintaan lokasi habis. Coba lagi."
              : "Gagal mendapatkan lokasi. Coba lagi.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  }, [gpsPosition, invalidateExplicitGps, locationSupported, transitionCamera]);

  const openSavedAddresses = () => {
    invalidateExplicitGps();
    interactionEpochRef.current += 1;
    viewRef.current = "savedAddresses";
    if (pendingRequestRef.current) transitionCamera({ type: "focus-canceled" });
    pendingRequestRef.current = null;
    setPendingFocus(null);
    const map = mapRef.current;
    if (map) {
      const center = map.getCenter();
      setMapInitialView({ center: [center.lat, center.lng], zoom: map.getZoom() });
    }
    mapRef.current = null;
    setMapReady(false);
    setView("savedAddresses");
  };

  return (
    <>
      {view === "main" ? (
        <RouteFlowShell
          title={title}
          onBack={onBack}
          currentStep={1}
          stepper={stepper}
          width="wide"
          fullWidth
        >
        <div
          ref={setMapArea}
          className="relative min-h-[calc(100dvh-7.625rem)] flex-1 overflow-hidden"
        >
          <MapShell
            center={mapInitialView?.center ?? [cameraTarget.latitude, cameraTarget.longitude]}
            zoom={mapInitialView?.zoom ?? mapZoom}
            zoomControl={false}
            className="absolute inset-0 rounded-none border-0"
          >
            <MapController
              onMapReady={handleMapReady}
              ownershipStore={cameraOwnershipRef}
              onUserCameraMove={handleUserCameraMove}
            />
            <MapVisibleAreaFocus
                  latitude={cameraTarget.latitude}
                  longitude={cameraTarget.longitude}
                  zoom={mapZoom}
                  overlayElement={selectionPanel}
                  cameraAdjustments={START_POINT_CAMERA_ADJUSTMENTS}
                  focusPolicy="explicit"
                  focusToken={settleToken}
                  hasFocusTarget={visiblePin !== null}
                  selectionToken={selectionToken}
                  autoGpsToken={autoGpsToken}
                  autoGpsPosition={gpsPosition}
                  initialFocusRequest={pendingFocus}
                  onFocusComplete={handleFocusComplete}
                  onFocusCancel={handleFocusCancel}
                  userTakeoverToken={userTakeoverToken}
                  hasSelectedLocation={selectedPoint !== null}
                  locateToken={locateToken}
                  ownershipStore={cameraOwnershipRef}
                />
            {visiblePin ? (
                <LocationMarker
                  latitude={visiblePin.latitude}
                  longitude={visiblePin.longitude}
                />
            ) : null}
          </MapShell>
          <MapControlsLayer
            onZoomIn={() => mapRef.current?.zoomIn()}
            onZoomOut={() => mapRef.current?.zoomOut()}
            onLocate={handleLocateCamera}
            recenterLabel="Pusatkan kamera ke titik awal atau posisi saya"
            recenterLoading={recenterGpsLoading}
            recenterState={cameraPhase === "selection-centered" || cameraPhase === "gps-centered" ? "active" : cameraPhase === "recentering" ? "recentering" : "inactive"}
          />
          <div className="pointer-events-none absolute inset-0 z-[600]">
            <div className="relative mx-auto h-full w-full max-w-5xl">
              <MobileBottomSheet
                title="Mulai rute dari mana?"
                handleClassName="h-1.5 w-12"
                occlusionId="start-point-selection"
                panelRef={setSelectionPanel}
                metricsHost={mapArea}
                onSettled={handleSheetSettled}
                footer={
                  <Button
                    type="button"
                    className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
                    disabled={!canContinue}
                    aria-busy={continuePending}
                    onClick={onContinue}
                  >
                    {continuePending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : null}
                    {continuePending ? "Melanjutkan..." : continueLabel}
                  </Button>
                }
              >
            <button
              type="button"
              onClick={handleGps}
              disabled={gpsActive && locationLoading}
              aria-pressed={currentStartPoint?.source === "gps"}
              className={cn(
                "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                currentStartPoint?.source === "gps"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40 hover:bg-accent",
                gpsActive && "opacity-70",
              )}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {gpsActive && locationLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                ) : (
                  <LocateFixed className="h-5 w-5" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  Gunakan GPS Saat Ini
                </p>
                <p
                  className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
                  title={
                    currentStartPoint?.source === "gps"
                      ? currentStartPoint.address
                      : undefined
                  }
                >
                  {gpsActive && locationLoading
                    ? "Mengambil lokasi..."
                    : currentStartPoint?.source === "gps"
                      ? currentStartPoint.address
                      : "Gunakan lokasi perangkat Anda"}
                </p>
              </div>
            </button>

            {gpsError || automaticGpsError ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                <p className="text-xs text-destructive">{gpsError ?? automaticGpsError}</p>
              </div>
            ) : null}

            <div className="my-4 flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Pilih lokasi lain
              </span>
              <Separator className="flex-1" />
            </div>

            {addresses.length > 0 ? (
              <div className="mb-3 grid grid-cols-2 gap-3">
                {addresses.slice(0, 2).map((address) => {
                  const Icon = CATEGORY_ICONS[address.category ?? ""] ?? MapPin;
                  const selected =
                    quickSavedAddressSelected && address.id === selectedAddressId;
                  return (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(address, "quick")}
                      aria-pressed={selected}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border bg-card p-4 text-left transition-colors",
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40 hover:bg-accent",
                      )}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {address.label}
                        </p>
                        <p
                          className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
                          title={address.address}
                        >
                          {address.address}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={openSavedAddresses}
                aria-pressed={savedAddressCardSelected}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  savedAddressCardSelected
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-accent",
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    Alamat Tersimpan
                  </p>
                  <p
                    className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
                    title={
                      savedAddressCardSelected ? currentStartPoint.label : undefined
                    }
                  >
                    {savedAddressCardSelected
                      ? currentStartPoint.label
                      : "Pilih dari alamat tersimpan"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => {
                  invalidateExplicitGps();
                  interactionEpochRef.current += 1;
                  showMapPickerRef.current = true;
                  if (pendingRequestRef.current) transitionCamera({ type: "focus-canceled" });
                  pendingRequestRef.current = null;
                  setPendingFocus(null);
                  setShowMapPicker(true);
                }}
                aria-pressed={currentStartPoint?.source === "map"}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  currentStartPoint?.source === "map"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-accent",
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Search className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    Cari Lokasi di Peta
                  </p>
                  <p
                    className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
                    title={
                      currentStartPoint?.source === "map"
                        ? currentStartPoint.label || currentStartPoint.address
                        : undefined
                    }
                  >
                    {currentStartPoint?.source === "map"
                      ? currentStartPoint.label || currentStartPoint.address
                      : "Cari alamat di peta"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </div>

              </MobileBottomSheet>
            </div>
          </div>
        </div>
        </RouteFlowShell>
      ) : (
        <SavedAddressPicker
          open
          title="Pilih dari Alamat Tersimpan"
          currentStep={1}
          savedAddresses={addresses}
          loading={loading}
          error={error}
          onRetry={() => void refresh().catch(() => undefined)}
          selectedAddressId={savedAddressCardSelected ? selectedAddressId : undefined}
          onSelect={(address) => handleSelectSavedAddress(address, "picker")}
          onBack={() => {
            viewRef.current = "main";
            setView("main");
          }}
          onAddNew={() =>
            router.push(
              `/profil/alamat/tambah?returnTo=${encodeURIComponent("/rute/titik-awal")}`,
            )
          }
        />
      )}

      <LocationPicker
        open={showMapPicker}
        onClose={() => {
          showMapPickerRef.current = false;
          setShowMapPicker(false);
        }}
        onConfirm={handleMapConfirm}
        title="Pilih Lokasi Titik Awal"
      />
    </>
  );
}
