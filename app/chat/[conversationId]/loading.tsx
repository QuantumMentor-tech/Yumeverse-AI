import { Skeleton } from "@/components/ui/skeleton";

export default function ChatLoading() {
  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-4xl flex-col gap-4 px-4 py-6" aria-label="Loading chat">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-20 w-3/4" />
      <Skeleton className="ml-auto h-16 w-2/3" />
      <Skeleton className="h-24 w-3/4" />
    </div>
  );
}
