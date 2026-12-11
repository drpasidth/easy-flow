import { useEffect, useRef, useState } from 'react';
import { logChanges } from '../utils/activityLog';

// Like useState, but the value is loaded from and saved to SQLite through the API
// (/api/collections/:name). If the collection does not exist yet, the initial value
// is saved as the first version.
export default function usePersistentState(name, initialValue) {
  const [value, setValue] = useState(initialValue);
  const loadedRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const queueRef = useRef(Promise.resolve());
  const prevRef = useRef(undefined); // last saved value, used to log what changed

  // Saves are queued so that requests reach the server in order.
  const save = (data) => {
    queueRef.current = queueRef.current
      .then(() => fetch(`/api/collections/${name}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }))
      .then((res) => {
        if (!res.ok) throw new Error(`Save ${name} failed: HTTP ${res.status}`);
      })
      .catch((err) => console.error(err));
  };

  // Load once on mount.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/collections/${name}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Load ${name} failed: HTTP ${res.status}`);
        return res.json();
      })
      .then((result) => {
        if (cancelled) return;
        loadedRef.current = true;
        if (result.exists) {
          skipNextSaveRef.current = true;
          setValue(result.data);
        } else {
          prevRef.current = initialValue;
          save(initialValue);
        }
      })
      .catch((err) => console.error(err)); // server down: nothing is saved over existing data
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  // Save every change made after load.
  useEffect(() => {
    if (!loadedRef.current) return;
    const prev = prevRef.current;
    prevRef.current = value;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (prev !== undefined) logChanges(name, prev, value);
    save(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return [value, setValue];
}
