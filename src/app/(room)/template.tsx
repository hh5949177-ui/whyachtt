export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="wa-page h-[100dvh] flex flex-col">{children}</div>;
}
