"use client";

import * as React from "react";

import {
  isCoordinateOnlyAddress,
  resolveAddressDisplay,
  reverseRequestKey,
} from "@/lib/saved-addresses/address-display";

export interface ReverseAddressDisplayInput {
  savedAddress: string | null | undefined;
  latitude: number;
  longitude: number;
  enabled: boolean;
}

export interface ReverseAddressDisplayState {
  displayAddress: string;
  resolvedAddress: string | null;
  resolving: boolean;
}

interface ReverseResult {
  key: string;
  address: string | null;
}

export function useReverseAddressDisplay({
  savedAddress,
  latitude,
  longitude,
  enabled,
}: ReverseAddressDisplayInput): ReverseAddressDisplayState {
  const needsResolve = enabled && isCoordinateOnlyAddress(savedAddress);
  const requestKey = needsResolve
    ? reverseRequestKey(latitude, longitude)
    : null;
  const [result, setResult] = React.useState<ReverseResult | null>(null);

  React.useEffect(() => {
    if (requestKey === null) return;

    let active = true;
    const params = new URLSearchParams();
    params.set("lat", String(latitude));
    params.set("lng", String(longitude));

    fetch(`/api/geocode/reverse?${params.toString()}`)
      .then((response) => response.json())
      .then((data) => {
        if (!active) return;
        const address: unknown = data.error ? undefined : data.data?.address;
        setResult({
          key: requestKey,
          address:
            typeof address === "string" && address.trim().length > 0
              ? address.trim()
              : null,
        });
      })
      .catch(() => {
        if (active) setResult({ key: requestKey, address: null });
      });

    return () => {
      active = false;
    };
  }, [requestKey, latitude, longitude]);

  const fresh = result !== null && result.key === requestKey;
  const resolvedAddress = fresh ? result.address : null;

  return {
    displayAddress: resolveAddressDisplay({
      savedAddress,
      resolvedAddress,
      latitude,
      longitude,
    }),
    resolvedAddress,
    resolving: requestKey !== null && !fresh,
  };
}
