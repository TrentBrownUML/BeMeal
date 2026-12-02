import { Camera, LockOpen, Users } from 'lucide-react';

const items = [
  { icon: Camera, label: 'Snap one plate' },
  { icon: LockOpen, label: 'Unlock the day' },
  { icon: Users, label: 'See the table' },
];

export function AuthPitch() {
  return (
    <div className="animate-fade-up mt-8">
      <div className="grid grid-cols-3 gap-2">
        {items.map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border/50 bg-card/40 px-2 py-3 text-center"
          >
            <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-foreground">
              <Icon className="size-4" />
            </span>
            <span className="text-[0.66rem] font-semibold leading-tight text-muted-foreground">
              {label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground/80">
        No likes. No comments. Just the table.
      </p>
    </div>
  );
}
