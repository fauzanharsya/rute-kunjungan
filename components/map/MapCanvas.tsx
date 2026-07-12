"use client";

import * as React from "react";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, type MapContainerProps } from "react-leaflet";

import { cn } from "@/lib/utils";

export interface MapCanvasProps
  extends Omit<MapContainerProps, "center" | "zoom"> {
  center: [number, number];
  zoom?: number;
  className?: string;
  children?: React.ReactNode;
}

export function MapCanvas({
  center,
  zoom = 15,
  className,
  children,
  scrollWheelZoom = false,
  ...props
}: MapCanvasProps) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom={scrollWheelZoom}
      className={cn("h-full w-full", className)}
      {...props}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {children}
    </MapContainer>
  );
}

export default MapCanvas;