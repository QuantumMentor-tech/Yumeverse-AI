import Link from "next/link";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8">
      <Link
        href="/"
        className="mb-6 font-heading text-2xl font-bold tracking-tight gradient-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md px-1"
      >
        Yumeverse
      </Link>
      <main id="main-content" className="w-full max-w-md">
        {children}
      </main>
    </div>
  );
}
