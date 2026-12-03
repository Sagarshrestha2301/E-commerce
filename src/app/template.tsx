/**
 * Re-mounts on every navigation, which gives each route a short fade-in
 * instead of an instant swap. Opacity only: a transform here would create a
 * containing block and break fixed/sticky elements inside the page.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
