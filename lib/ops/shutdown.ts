let activeStreams = 0;
let shuttingDown = false;
let registered = false;

export function incrementActiveStreams(): void {
  activeStreams += 1;
}

export function decrementActiveStreams(): void {
  activeStreams = Math.max(0, activeStreams - 1);
}

export function isShuttingDown(): boolean {
  return shuttingDown;
}

export function registerGracefulShutdown(): void {
  if (registered || typeof process === "undefined") return;
  registered = true;

  const handleSignal = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const deadline = Date.now() + 15_000;
    const timer = setInterval(() => {
      if (activeStreams === 0 || Date.now() >= deadline) {
        clearInterval(timer);
        process.exit(0);
      }
    }, 250);
  };

  process.on("SIGTERM", handleSignal);
  process.on("SIGINT", handleSignal);
}
