import { useEffect, useState } from "react";
import { listFridays } from "./api.js";

export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time

// Loads the Friday schedule; `run` performs an action that returns one updated Friday and swaps it in.
export function useFridays() {
  const [fridays, setFridays] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listFridays().then(setFridays).catch((e) => setError(e.message));
  }, []);

  async function run(action) {
    setError("");
    try {
      const updated = await action();
      setFridays((list) => list.map((f) => (f.date === updated.date ? updated : f)));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  return { fridays, error, setError, run };
}
