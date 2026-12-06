import CreatorSidebar from "@/components/CreatorSidebar";

export default function CreatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <CreatorSidebar />

      <main className="flex-1 bg-slate-950 text-white">
        {children}
      </main>
    </div>
  );
}