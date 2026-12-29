import "./globals.css";

export const metadata = { title: "Campaign Planner | Connected University" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}<div className="cube" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div></body></html>);
}
