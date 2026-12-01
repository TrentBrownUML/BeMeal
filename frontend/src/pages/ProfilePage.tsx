import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthProvider';

export function ProfilePage() {
  const { user, signOut } = useAuth();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Profile</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-muted-foreground">Signed in as</CardTitle>
          <CardDescription className="text-base text-foreground">
            {user?.email ?? 'unknown'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md bg-muted p-3 font-mono text-xs text-muted-foreground">
            {user?.userId}
          </div>
          <Button variant="outline" onClick={signOut}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
