import { useEffect } from "react";
import { useHealthSync } from "../health/use-health-sync";
import { getMeals } from "../meals/meal-storage";
import { getHealthRecords } from "../health/health-storage";
import { getProfile } from "../profile/profile-storage";
import { useFocusedLoad } from "../use-focused-load";

async function loadDashboard() {
  const [meals, health, profile] = await Promise.all([getMeals(), getHealthRecords(), getProfile()]);
  return { meals, health, profile };
}
export function useDashboard() {
  const dashboard = useFocusedLoad(loadDashboard);
  const sync = useHealthSync();
  useEffect(() => { if (sync.revision) dashboard.retry(); }, [sync.revision, dashboard.retry]);
  return dashboard;
}
