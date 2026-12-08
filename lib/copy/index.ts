export const copy = {
  brand: {
    name: "Yumeverse",
    tagline: "Free AI character chat and roleplay (18+)",
    adultsOnly: "Adults only (18+). Fictional AI characters — never real people.",
  },
  terms: {
    character: "character",
    chat: "chat",
    scene: "scene",
    memory: "memory",
  },
  theme: {
    label: "Appearance",
    description: "Choose how Yumeverse looks on this device.",
    system: "System",
    dark: "Dark",
    light: "Light",
  },
  states: {
    notFoundTitle: "Page not found",
    notFoundBody:
      "We couldn't find that page or character. It may have been moved or removed.",
    notFoundAction: "Back to home",
    errorTitle: "Something went wrong",
    errorBody:
      "An unexpected error interrupted this page. Your saved chats and memories are safe — try again in a moment.",
    errorAction: "Try again",
    offlineTitle: "You're offline",
    offlineBody:
      "Check your internet connection to continue chatting. Your recent pages and saved chats will be waiting when you reconnect.",
    offlineAction: "Retry connection",
    maintenanceTitle: "Scheduled maintenance",
    maintenanceBody:
      "Yumeverse is undergoing brief maintenance to keep things running smoothly. Please check back in a few minutes.",
    maintenanceAction: "Refresh page",
    restrictedTitle: "Account restricted",
    restrictedBody:
      "Your account currently has a moderation restriction. Review the details below or submit an appeal if you believe this is a mistake.",
    emptyCharactersTitle: "No characters found",
    emptyCharactersBody:
      "Try clearing a filter or searching with fewer words to explore more characters.",
    emptyChatsTitle: "No chats yet",
    emptyChatsBody:
      "Pick any character from the home grid to start your first story.",
  },
  errors: {
    genericRetry: "Something went wrong. Please try again in a moment.",
    networkRetry:
      "Connection interrupted. Check your network and try sending again.",
    quotaReached:
      "You've reached today's free limit. Your limits reset at 00:00 UTC.",
    signupsDisabled:
      "New signups are temporarily paused. Please check back later.",
    inviteRequired:
      "Yumeverse is currently invite-only. Enter your invite code to continue.",
    invalidInvite:
      "That invite code is invalid or already used. Check the code and try again.",
  },
  onboarding: {
    step1Title: "What stories do you enjoy?",
    step1Subtitle: "Pick up to 3 favorite genres to personalize your home grid.",
    step2Title: "How memory works",
    step2Subtitle:
      "Characters remember key story notes across chats — never private secrets. You can view, edit, pin, or turn off memory anytime in Settings.",
    step3Title: "Start your first chat",
    step3Subtitle: "Here are a few characters matched to your favorite genres.",
    skip: "Skip for now",
    next: "Continue",
    back: "Back",
    finish: "Explore Yumeverse",
    replayLabel: "Replay onboarding",
  },
  hints: {
    scene:
      "Switch the scene anytime to steer the setting or genre without losing your chat.",
    memory:
      "Open Memory to see what this character remembers, pin favorites, or edit notes.",
    actions:
      "Hover or tap a reply to regenerate, swipe alternates, edit, or continue.",
    dismiss: "Got it",
  },
  help: {
    title: "Help & FAQ",
    subtitle: "Answers to common questions about Yumeverse.",
    contactLabel: "Need more help? Contact support",
  },
} as const;
