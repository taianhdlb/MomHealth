import { useEffect, useSyncExternalStore } from "react";
import { getServerSyncState, getSyncState, initializeHealthSync, startHealthSyncLifecycle, subscribeSync } from "./health-sync";

export function useHealthSync() {
  const state = useSyncExternalStore(subscribeSync, getSyncState, getServerSyncState);
  useEffect(() => { void initializeHealthSync(); }, []);
  return state;
}
export function HealthSyncLifecycle() {
  useEffect(startHealthSyncLifecycle, []);
  return null;
}
