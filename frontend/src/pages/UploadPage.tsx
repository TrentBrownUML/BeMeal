import { useEffect, useMemo, useState } from 'react';
import { MEAL_SLOTS, MEAL_SLOT_LABELS, type MealSlot } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function UploadPage() {
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const canSubmit = useMemo(() => Boolean(file), [file]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Post a meal</h1>
      </div>

      <Card>
        <CardContent className="space-y-5 p-5">
          <div className="space-y-2">
            <Label>Meal</Label>
            <div className="grid grid-cols-3 gap-2">
              {MEAL_SLOTS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSlot(option)}
                  className={cn(
                    'rounded-md border px-3 py-2 text-sm transition-colors',
                    slot === option
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background hover:bg-accent',
                  )}
                >
                  {MEAL_SLOT_LABELS[option]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="photo">Photo</Label>
            <Input
              id="photo"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="file:mr-3 file:rounded file:bg-secondary file:px-2 file:py-1"
            />
          </div>

          {previewUrl ? (
            <div className="overflow-hidden rounded-lg border border-border">
              <img src={previewUrl} alt="Selected meal" className="max-h-72 w-full object-cover" />
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="caption">Caption (optional)</Label>
            <Input
              id="caption"
              maxLength={280}
              placeholder="What is it?"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
          </div>

          <Button className="w-full" disabled={!canSubmit}>
            Post {MEAL_SLOT_LABELS[slot].toLowerCase()}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
