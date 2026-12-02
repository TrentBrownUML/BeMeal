import { Moon, Sun, Sunrise } from 'lucide-react';
import type { MealSlot } from '@bemeal/shared';
import { cn } from '@/lib/utils';

const icons = {
  breakfast: Sunrise,
  lunch: Sun,
  dinner: Moon,
} as const;

export function SlotIcon({ slot, className }: { slot: MealSlot; className?: string }) {
  const Icon = icons[slot];
  return <Icon aria-hidden className={cn('size-4', className)} />;
}
