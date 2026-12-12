import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Logo } from "../components/redaction/Logo";
import { ReviewStateProvider } from "../components/redaction/review-state";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Redaction Desk" },
      {
        name: "description",
        content:
          "A privacy review workspace comparing recorded redaction outputs on synthetic cases.",
      },
      { property: "og:title", content: "Redaction Desk" },
      {
        property: "og:description",
        content:
          "A privacy review workspace comparing recorded redaction outputs on synthetic cases.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ReviewStateProvider>
        <div className="flex min-h-screen flex-col">
          <header className="border-b border-rule bg-background">
            <div className="mx-auto flex h-13 w-full max-w-[1440px] items-center justify-between gap-3 px-4 lg:px-6">
              <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-sm">
                <Logo className="size-5 shrink-0" />
                <span className="truncate text-[0.9375rem] font-semibold tracking-tight">
                  Redaction Desk
                </span>
              </Link>
              <nav aria-label="Main" className="flex shrink-0 items-center gap-1 text-sm">
                <Link
                  to="/"
                  activeOptions={{ exact: true, includeSearch: false }}
                  className="rounded-sm px-2.5 py-1.5 font-medium text-muted-foreground hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground"
                >
                  Review
                </Link>
                <Link
                  to="/results"
                  className="rounded-sm px-2.5 py-1.5 font-medium text-muted-foreground hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground"
                >
                  Results &amp; method
                </Link>
              </nav>
            </div>
          </header>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <footer className="sticky bottom-0 z-10 border-t border-rule bg-background">
            <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-4 py-1.5 text-xs lg:px-6">
              <p role="note" className="font-medium text-foreground">
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block size-1.5 rounded-full bg-exposed align-middle"
                />
                Human review required. Models can miss secrets.
              </p>
              <p className="hidden text-muted-foreground md:block">
                Fictional data · Nothing leaves your browser
              </p>
            </div>
          </footer>
        </div>
      </ReviewStateProvider>
    </QueryClientProvider>
  );
}
