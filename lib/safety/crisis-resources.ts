export interface CrisisResource {
  label: string;
  description: string;
  url?: string;
  contact?: string;
}

/**
 * TODO: Configure region-appropriate crisis hotlines and support links
 * for your target deployment regions before public launch.
 */
export const CRISIS_RESOURCES: CrisisResource[] = [
  {
    label: "Local Emergency Services",
    description:
      "If you are in immediate danger, please contact your local emergency number or go to the nearest emergency room.",
  },
  {
    label: "Find A Helpline (International Directory)",
    description:
      "Free, confidential support directories organized by country.",
    url: "https://findahelpline.com/",
  },
];
