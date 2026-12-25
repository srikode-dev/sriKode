/** A festival's emoji. India's flag is drawn, because Windows shows the flag emoji as the letters "IN". */
export default function FestivalMark({ festival, className = "" }) {
  if (festival.emoji !== "flag") return <span className={className}>{festival.emoji}</span>;
  return (
    <span
      className={`inline-flex h-[0.75em] w-[1.15em] flex-col overflow-hidden rounded-[2px] align-[-0.05em] ring-1 ring-black/10 ${className}`}
      role="img"
      aria-label="Indian flag"
    >
      <span className="flex-1 bg-orange-500" />
      <span className="relative flex flex-1 items-center justify-center bg-white">
        <span className="h-[0.28em] w-[0.28em] rounded-full border border-blue-900" />
      </span>
      <span className="flex-1 bg-green-600" />
    </span>
  );
}
