export default function PrintLayout({ children }: LayoutProps<"/">) {
  return <div className="min-h-svh bg-white">{children}</div>;
}
