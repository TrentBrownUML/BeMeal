import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { MEAL_SLOT_LABELS, type Meal } from '@bemeal/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';
import { imageUrl } from '@/lib/env';

function MealCard({ meal }: { meal: Meal }) {
  return (
    <Card className="overflow-hidden">
      <div className="aspect-[4/3] w-full bg-muted">
        <img
          src={imageUrl(meal.imageKey)}
          alt={meal.caption ?? `${MEAL_SLOT_LABELS[meal.slot]} photo`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
      <CardContent className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary">{MEAL_SLOT_LABELS[meal.slot]}</Badge>
          <span className="text-xs text-muted-foreground">{meal.mealDate}</span>
        </div>
        {meal.caption ? <p className="text-sm">{meal.caption}</p> : null}
      </CardContent>
    </Card>
  );
}

export function FeedPage() {
  const { getIdToken } = useAuth();
  const feed = useQuery({
    queryKey: ['feed'],
    queryFn: async () => {
      const token = await getIdToken();
      if (!token) throw new Error('Your session expired. Please sign in again.');
      return api.feed(token);
    },
  });

  if (feed.isPending) {
    return <p className="text-sm text-muted-foreground">Loading today’s meals…</p>;
  }

  if (feed.error) {
    const error = feed.error;
    if (error instanceof ApiError && error.status === 403) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>Today is locked</CardTitle>
            <CardDescription>Post one meal and the whole day opens up.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to="/upload">Post a meal</Link>
            </Button>
          </CardContent>
        </Card>
      );
    }
    return (
      <Card>
        <CardHeader>
          <CardTitle>Could not load the feed</CardTitle>
          <CardDescription>{error.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!feed.data.unlocked) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Today is locked</CardTitle>
          <CardDescription>Post one meal and the whole day opens up.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to="/upload">Post a meal</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (feed.data.meals.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No meals yet</CardTitle>
          <CardDescription>Be the first to post {feed.data.mealDate}.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {feed.data.meals.map((meal) => (
        <MealCard key={meal.mealId} meal={meal} />
      ))}
    </div>
  );
}
