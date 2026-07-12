"use client";

import { useState, useEffect, useCallback } from "react";

import {
  readGuestEnvelope,
  writeGuestEnvelope,
  GuestStorageError,
} from "@/lib/guest/store";
import type {
  Customer,
  OptimizedRouteResult,
  SavedAddress,
  VehicleFuelSettings,
} from "@/types/domain";

export interface UseGuestDataReturn {
  customers: Customer[];
  savedAddresses: SavedAddress[];
  vehicleFuelSettings: VehicleFuelSettings | null;
  history: OptimizedRouteResult[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
  addCustomer: (customer: Customer) => void;
  updateCustomer: (id: string, updates: Partial<Omit<Customer, "id" | "createdAt">>) => void;
  deleteCustomer: (id: string) => void;
  addSavedAddress: (address: SavedAddress) => void;
  updateSavedAddress: (
    id: string,
    updates: Partial<Omit<SavedAddress, "id" | "createdAt">>,
  ) => void;
  deleteSavedAddress: (id: string) => void;
  updateVehicleFuelSettings: (settings: VehicleFuelSettings) => void;
  addHistoryEntry: (entry: OptimizedRouteResult) => void;
}

export function useGuestData(): UseGuestDataReturn {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [vehicleFuelSettings, setVehicleFuelSettings] =
    useState<VehicleFuelSettings | null>(null);
  const [history, setHistory] = useState<OptimizedRouteResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    try {
      const result = readGuestEnvelope();
      setCustomers(result.envelope.customers);
      setSavedAddresses(result.envelope.savedAddresses);
      setVehicleFuelSettings(result.envelope.vehicleFuelSettings);
      setHistory(result.envelope.history);
      setError(null);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      } else {
        setError("Gagal memuat data.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addCustomer = useCallback((customer: Customer) => {
    try {
      const result = readGuestEnvelope();
      const updated = {
        ...result.envelope,
        customers: [...result.envelope.customers, customer],
      };
      writeGuestEnvelope(updated);
      setCustomers(updated.customers);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  const updateCustomer = useCallback(
    (id: string, updates: Partial<Omit<Customer, "id" | "createdAt">>) => {
      try {
        const result = readGuestEnvelope();
        const updated = {
          ...result.envelope,
          customers: result.envelope.customers.map((c) =>
            c.id === id
              ? { ...c, ...updates, updatedAt: new Date().toISOString() }
              : c,
          ),
        };
        writeGuestEnvelope(updated);
        setCustomers(updated.customers);
      } catch (err) {
        if (err instanceof GuestStorageError) {
          setError(err.message);
        }
      }
    },
    [],
  );

  const deleteCustomer = useCallback((id: string) => {
    try {
      const result = readGuestEnvelope();
      const updated = {
        ...result.envelope,
        customers: result.envelope.customers.filter((c) => c.id !== id),
      };
      writeGuestEnvelope(updated);
      setCustomers(updated.customers);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  const addSavedAddress = useCallback((address: SavedAddress) => {
    try {
      const result = readGuestEnvelope();
      const updated = {
        ...result.envelope,
        savedAddresses: [...result.envelope.savedAddresses, address],
      };
      writeGuestEnvelope(updated);
      setSavedAddresses(updated.savedAddresses);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  const updateSavedAddress = useCallback(
    (id: string, updates: Partial<Omit<SavedAddress, "id" | "createdAt">>) => {
      try {
        const result = readGuestEnvelope();
        const updated = {
          ...result.envelope,
          savedAddresses: result.envelope.savedAddresses.map((a) =>
            a.id === id
              ? { ...a, ...updates, updatedAt: new Date().toISOString() }
              : a,
          ),
        };
        writeGuestEnvelope(updated);
        setSavedAddresses(updated.savedAddresses);
      } catch (err) {
        if (err instanceof GuestStorageError) {
          setError(err.message);
        }
      }
    },
    [],
  );

  const deleteSavedAddress = useCallback((id: string) => {
    try {
      const result = readGuestEnvelope();
      const updated = {
        ...result.envelope,
        savedAddresses: result.envelope.savedAddresses.filter((a) => a.id !== id),
      };
      writeGuestEnvelope(updated);
      setSavedAddresses(updated.savedAddresses);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  const updateVehicleFuelSettings = useCallback(
    (settings: VehicleFuelSettings) => {
      try {
        const result = readGuestEnvelope();
        const updated = {
          ...result.envelope,
          vehicleFuelSettings: settings,
        };
        writeGuestEnvelope(updated);
        setVehicleFuelSettings(settings);
      } catch (err) {
        if (err instanceof GuestStorageError) {
          setError(err.message);
        }
      }
    },
    [],
  );

  const addHistoryEntry = useCallback((entry: OptimizedRouteResult) => {
    try {
      const result = readGuestEnvelope();
      const updated = {
        ...result.envelope,
        history: [entry, ...result.envelope.history],
      };
      writeGuestEnvelope(updated);
      setHistory(updated.history);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  return {
    customers,
    savedAddresses,
    vehicleFuelSettings,
    history,
    loading,
    error,
    refresh,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addSavedAddress,
    updateSavedAddress,
    deleteSavedAddress,
    updateVehicleFuelSettings,
    addHistoryEntry,
  };
}
