export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="spatial-surface h-72" />

      <div className="game-hub">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}

            className="spatial-surface h-52"
          />
        ))}
      </div>
    </div>
  );
}
