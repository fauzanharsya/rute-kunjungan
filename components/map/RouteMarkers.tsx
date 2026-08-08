"use client";

import { useEffect, useMemo } from "react";
import { Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";

import type { RouteGeometry, RouteStopSnapshot } from "@/types/domain";

type RouteGeometryCoordinates = Array<[longitude: number, latitude: number]>;

function getGeometryCoordinates(
  routeGeometry?: RouteGeometry | RouteGeometryCoordinates | null,
): RouteGeometryCoordinates | null {
  const coordinates = Array.isArray(routeGeometry)
    ? routeGeometry
    : routeGeometry?.coordinates;

  if (!coordinates || coordinates.length < 2) return null;

  const isValid = coordinates.every((coordinate) => {
    if (!Array.isArray(coordinate) || coordinate.length !== 2) return false;

    const [longitude, latitude] = coordinate;
    return (
      Number.isFinite(longitude) &&
      longitude >= -180 &&
      longitude <= 180 &&
      Number.isFinite(latitude) &&
      latitude >= -90 &&
      latitude <= 90
    );
  });

  return isValid ? coordinates : null;
}

function createStopIcon(stop: RouteStopSnapshot, customerNumber: number): L.DivIcon {
  const isStart = stop.stopType === "start";
  const isEnd = stop.stopType === "end";
  const bg = isStart ? "#006a35" : isEnd ? "#5c615d" : "#2d9354";
  const content = isStart ? "A" : isEnd ? "B" : String(customerNumber);

  return L.divIcon({
    className: "",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:${bg};color:white;font-size:11px;font-weight:700;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${content}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length > 0) {
      const bounds = L.latLngBounds(positions);
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [map, positions]);

  return null;
}

export interface RouteMarkersProps {
  stops: RouteStopSnapshot[];
  routeGeometry?: RouteGeometry | RouteGeometryCoordinates | null;
}

export function RouteMarkers({ stops, routeGeometry }: RouteMarkersProps) {
  const stopPositions = useMemo<[number, number][]>(
    () => stops.map((stop) => [stop.latitude, stop.longitude]),
    [stops],
  );
  const geometryPositions = useMemo<[number, number][] | null>(() => {
    const coordinates = getGeometryCoordinates(routeGeometry);
    return (
      coordinates?.map(([longitude, latitude]) => [latitude, longitude]) ??
      null
    );
  }, [routeGeometry]);
  const routePositions = geometryPositions ?? stopPositions;

  let customerNumber = 0;

  return (
    <>
      <FitBounds positions={routePositions} />
      {routePositions.length >= 2 ? (
        <Polyline
          positions={routePositions}
          pathOptions={{ color: "#2d9354", weight: 3, opacity: 0.7 }}
        />
      ) : null}
      {stops.map((stop) => {
        const isStart = stop.stopType === "start";
        const isEnd = stop.stopType === "end";
        if (!isStart && !isEnd) customerNumber++;
        const icon = createStopIcon(stop, customerNumber);
        return (
          <Marker
            key={stop.id}
            position={[stop.latitude, stop.longitude]}
            icon={icon}
          />
        );
      })}
    </>
  );
}

export default RouteMarkers;
