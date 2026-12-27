import { useEffect } from 'react';
import { useSession } from '@/stores/session';

const VISIBLE_MS = 3200;

/** Short-lived messages. The live region stays mounted so screen readers announce changes. */
export function Notice() {
  const notice = useSession((s) => s.notice);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => useSession.setState({ notice: null }), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"
    >
      {notice && (
        <p className="rounded-sm border border-line bg-raised px-4 py-2.5 shadow-xl">
          {notice.text}
        </p>
      )}
    </div>
  );
}
