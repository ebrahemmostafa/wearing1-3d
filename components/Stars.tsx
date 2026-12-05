import { StarIcon } from "./icons";

export function Stars({ rating, reviews, size = 14 }: { rating: number; reviews?: number; size?: number }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Rated ${rating} out of 5`}>
      <div className="flex text-amber-300">
        {[0, 1, 2, 3, 4].map((i) => (
          <StarIcon key={i} size={size} amount={Math.max(0, Math.min(1, rating - i))} />
        ))}
      </div>
      <span className="text-xs text-white/50">
        {rating.toFixed(1)}
        {reviews !== undefined && <span className="hidden sm:inline"> ({reviews})</span>}
      </span>
    </div>
  );
}
