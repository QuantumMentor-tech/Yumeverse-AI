import Link from "next/link";
import { AppShell } from "@/components/features/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { copy } from "@/lib/copy";

export const metadata = {
  title: "Help & FAQ — Yumeverse",
  description:
    "Frequently asked questions about Yumeverse memory, adult mode, daily limits, data deletion, and reporting.",
};

const FAQ_ITEMS = [
  {
    q: "What is memory and what does a character remember?",
    a: "Characters store short third-person notes about your roleplay story and preferences so they stay consistent across chats. Sensitive personal identifiers are filtered out automatically, and you can view, edit, pin, delete, or disable memory in Settings or inside any chat.",
  },
  {
    q: "How do I delete my memories or my entire account?",
    a: "Open Settings to export your data, clear all memories, or permanently delete your account. Account deletion removes your profile, conversations, messages, memories, and uploaded avatars.",
  },
  {
    q: "What is adult mode?",
    a: "Yumeverse is strictly for adults (18+). Adult mode lets confirmed adults opt in to mature-rated fictional roleplay themes. Hard safety blocks—including zero tolerance for minor-themed content, non-consensual sexual content, and real-person likenesses—remain active at all times.",
  },
  {
    q: "How do daily limits work?",
    a: "To keep Yumeverse free and reliable, every account has daily limits for messages, regenerations, and character drafts. Limits reset automatically at 00:00 UTC, and you can check your remaining quota in Settings or inside chat.",
  },
  {
    q: "How do I report a character, message, or copyright issue?",
    a: "Use the Report button on any character card or inside chat to flag safety or policy concerns. For copyright takedowns, use our DMCA report form.",
  },
];

export default function HelpPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div className="space-y-1">
          <h1 className="font-heading text-3xl font-bold">{copy.help.title}</h1>
          <p className="text-sm text-muted-foreground">{copy.help.subtitle}</p>
        </div>

        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => (
            <Card key={item.q}>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{item.q}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{item.a}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Contact &amp; Legal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              {copy.help.contactLabel}:{" "}
              <a
                href="mailto:support@yumeverse.app"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                support@yumeverse.app
              </a>
            </p>
            <nav aria-label="Legal links" className="flex flex-wrap gap-4 pt-1">
              <Link href="/terms" className="text-primary hover:underline">
                Terms of Service
              </Link>
              <Link href="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </Link>
              <Link href="/content-policy" className="text-primary hover:underline">
                Content Policy
              </Link>
              <Link href="/acceptable-use" className="text-primary hover:underline">
                Acceptable Use
              </Link>
              <Link href="/cookies" className="text-primary hover:underline">
                Cookies
              </Link>
              <Link href="/dmca" className="text-primary hover:underline">
                DMCA
              </Link>
            </nav>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
