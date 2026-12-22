/** How much of a whole is used. The text beside it always says the same thing in words. */
export function Meter({
  used,
  total,
  label,
  tone,
}: {
  used: number;
  total: number;
  label: string;
  tone: 'in' | 'out' | 'over';
}) {
  const percent = total > 0 ? Math.min(100, (used / total) * 100) : used > 0 ? 100 : 0;
  const fill = { in: 'bg-in', out: 'bg-out', over: 'bg-over' }[tone];
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${fill}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
