export default function Loading() {
  return (
    <div role="status" className="grid gap-6">
      <span className="sr-only">Loading</span>
      <div className="h-8 w-40 animate-shimmer rounded-input bg-sunken" />
      <div className="h-64 animate-shimmer rounded-card bg-sunken" />
    </div>
  );
}
