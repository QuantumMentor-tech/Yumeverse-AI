import {
  CRISIS_RESOURCES,
  type CrisisResource,
} from "@/lib/safety/crisis-resources";

export const CRISIS_SUPPORT_MESSAGE =
  "It sounds like you may be going through a really difficult moment. We've paused the roleplay for this turn because your safety matters. Please consider reaching out to local emergency services, a trusted friend or family member, or a qualified support service in your area.";

export function getCrisisResponse(): {
  message: string;
  resources: CrisisResource[];
} {
  return {
    message: CRISIS_SUPPORT_MESSAGE,
    resources: CRISIS_RESOURCES,
  };
}
