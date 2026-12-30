import { useEffect, useRef, useState } from 'react';

export function useCountdown({ deadline, active, onExpire, resetKey }) {
  const [remaining, setRemaining] = useState(() => (deadline ? Math.max(0, deadline - Date.now()) : 0));
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!active || !deadline) return undefined;

    expiredRef.current = false;

    const tick = () => {
      const nextRemaining = Math.max(0, deadline - Date.now());
      setRemaining(nextRemaining);
      if (nextRemaining === 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current?.();
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 200);

    return () => window.clearInterval(intervalId);
  }, [deadline, active, resetKey]);

  return remaining;
}