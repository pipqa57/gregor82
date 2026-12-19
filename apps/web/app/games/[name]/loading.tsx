export default function GameLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-4 w-44 rounded-full bg-white/5" />

      <div className="h-12 w-72 rounded-2xl bg-white/5" />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="spatial-surface min-h-[55dvh]" />

        <div className="spatial-surface min-h-64" />
      </div>
    </div>
  );
}
