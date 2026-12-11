export interface Notice { kind: 'success' | 'error'; text: string }

export function Alert({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  const error = notice.kind === 'error';
  return (
    <p
      role={error ? 'alert' : 'status'}
      className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
        error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {notice.text}
    </p>
  );
}

export const Loading = () => <p role="status" className="py-10 text-center text-stone-500">Loading…</p>;

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-2xl border border-dashed border-stone-300 py-12 text-center text-stone-500">{children}</p>
);
