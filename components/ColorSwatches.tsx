import type { ColorChoice } from "@/lib/variants";

export function ColorSwatches({ label, choices, value, onChange }: { label: string; choices: ColorChoice[]; value: string; onChange: (ref: string) => void }) {
  if (!choices.length) return null;
  return (
    <div role="group" aria-label={label} className="-ml-1 flex">
      {choices.map((c) => {
        const active = c.ref === value;
        return (
          <button key={c.ref} type="button" onClick={() => onChange(c.ref)} aria-pressed={active} aria-label={c.name} title={c.name} className="group/swatch grid size-7 place-items-center rounded-full">
            <span
              className={`size-[18px] rounded-full border border-white/25 ring-offset-2 ring-offset-bg transition ${active ? "ring-2 ring-accent" : "group-hover/swatch:ring-2 group-hover/swatch:ring-white/30"}`}
              style={{ backgroundColor: c.swatch }}
            />
          </button>
        );
      })}
    </div>
  );
}
