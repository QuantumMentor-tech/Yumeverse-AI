import { validateProductionSafetyEnv } from "@/lib/env";
import { registerGracefulShutdown } from "@/lib/ops/shutdown";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    validateProductionSafetyEnv();
    registerGracefulShutdown();
  }
}
