import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

import { getMeals, mealsOnDate, type StoredMeal } from "./meal-storage";

export function useTodayMeals() {
  const [meals, setMeals] = useState<StoredMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    let request = 0;
    async function refresh() {
      const currentRequest = ++request;
      try {
        const stored = await getMeals();
        if (active && currentRequest === request) {
          setMeals(mealsOnDate(stored));
          setError(false);
        }
      } catch {
        if (active && currentRequest === request) setError(true);
      } finally {
        if (active && currentRequest === request) setLoading(false);
      }
    }
    setLoading(true);
    void refresh();
    // Cập nhật khi qua ngày mới hoặc mở lại app từ nền.
    const timer = setInterval(refresh, 60_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [retryCount]));

  return { meals, loading, error, retry: () => setRetryCount((count) => count + 1) };
}
