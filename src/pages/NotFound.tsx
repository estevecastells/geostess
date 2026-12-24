import { Link, useLocation } from "react-router-dom";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const NotFound = () => {
  const location = useLocation();

  return (
    <main className="geo-backdrop flex min-h-[100dvh] items-center justify-center p-4">
      <Card className="w-full max-w-md border-white/50 bg-card/95 text-center shadow-[var(--shadow-game)] backdrop-blur-xl">
        <CardContent className="space-y-5 p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Compass className="h-8 w-8" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">Error 404</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">Off the map</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              No route exists at <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{location.pathname}</code>.
            </p>
          </div>
          <Button asChild size="lg" className="w-full gap-2 bg-gradient-to-r from-primary to-secondary font-bold">
            <Link to="/">
              <Home className="h-4 w-4" aria-hidden="true" /> Return to GeoStess
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
};

export default NotFound;
