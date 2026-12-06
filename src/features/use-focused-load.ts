import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

// Loader truyền vào phải có tham chiếu ổn định (hàm cấp module).
export function useFocusedLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true, request = 0;
    async function refresh() {
      const current = ++request;
      try {
        const value = await loader();
        if (active && current === request) { setData(value); setError(false); }
      } catch { if (active && current === request) setError(true); }
      finally { if (active && current === request) setLoading(false); }
    }
    setLoading(true); void refresh();
    const timer = setInterval(() => { if (AppState.currentState !== "background" && AppState.currentState !== "inactive") void refresh(); }, 60000);
    const listener = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => { active = false; clearInterval(timer); listener.remove(); };
  }, [loader, revision]));
  const retry = useCallback(() => setRevision(value => value + 1), []);
  return { data, loading, error, retry };
}
