"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  GENRE_OPTIONS,
  characterInputSchema,
  getGenreLabel,
  type ExampleDialogue,
  type GenreSlug,
} from "@/lib/characters/schemas";
import type { DraftOutput } from "@/lib/characters/draft";
import { AvatarUploader } from "@/components/features/avatar-uploader";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { ConfirmDialog } from "@/components/features/confirm-dialog";
import { StartChatButton } from "@/components/features/start-chat-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface CharacterFormInitialData {
  id: string;
  name: string;
  tagline: string;
  avatar_url: string | null;
  age: number;
  genres: GenreSlug[];
  visibility: "public" | "private";
  content_rating: "general" | "mature";
  personality: string;
  backstory: string;
  speaking_style: string;
  greeting: string;
  alternate_greetings: string[];
  scenario: string;
  example_dialogues: ExampleDialogue[];
}

interface CharacterFormProps {
  mode: "create" | "edit";
  initialData?: CharacterFormInitialData;
}

const STEPS = [
  { id: 0, label: "Basics" },
  { id: 1, label: "Personality" },
  { id: 2, label: "Voice & Scene" },
  { id: 3, label: "Review" },
] as const;

export function CharacterForm({ mode, initialData }: CharacterFormProps) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [characterId, setCharacterId] = React.useState<string | undefined>(
    initialData?.id
  );

  // Form fields
  const [name, setName] = React.useState(initialData?.name ?? "");
  const [tagline, setTagline] = React.useState(initialData?.tagline ?? "");
  const [age, setAge] = React.useState<string>(
    String(initialData?.age ?? 22)
  );
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    initialData?.avatar_url ?? null
  );
  const [genres, setGenres] = React.useState<GenreSlug[]>(
    initialData?.genres ?? ["fantasy"]
  );
  const [visibility, setVisibility] = React.useState<"public" | "private">(
    initialData?.visibility ?? "public"
  );
  const [contentRating, setContentRating] = React.useState<
    "general" | "mature"
  >(initialData?.content_rating ?? "general");

  const [personality, setPersonality] = React.useState(
    initialData?.personality ?? ""
  );
  const [backstory, setBackstory] = React.useState(
    initialData?.backstory ?? ""
  );
  const [speakingStyle, setSpeakingStyle] = React.useState(
    initialData?.speaking_style ?? ""
  );

  const [greeting, setGreeting] = React.useState(initialData?.greeting ?? "");
  const [alternateGreetings, setAlternateGreetings] = React.useState<string[]>(
    initialData?.alternate_greetings ?? []
  );
  const [scenario, setScenario] = React.useState(initialData?.scenario ?? "");
  const [exampleDialogues, setExampleDialogues] = React.useState<
    ExampleDialogue[]
  >(initialData?.example_dialogues ?? []);

  const [confirmFictionalAdult, setConfirmFictionalAdult] = React.useState(
    mode === "edit"
  );

  // AI Draft state
  const [draftIdea, setDraftIdea] = React.useState("");
  const [draftGenres, setDraftGenres] = React.useState<GenreSlug[]>([]);
  const [isDrafting, setIsDrafting] = React.useState(false);
  const [draftError, setDraftError] = React.useState<string | null>(null);
  const [isAiGenerated, setIsAiGenerated] = React.useState(false);

  // UI & submission state
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [savedCharacter, setSavedCharacter] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const [mobilePreviewOpen, setMobilePreviewOpen] = React.useState(false);
  const [isDirty, setIsDirty] = React.useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = React.useState(false);

  React.useEffect(() => {
    if (!isDirty || savedCharacter) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, savedCharacter]);

  function markDirty() {
    if (!isDirty) setIsDirty(true);
  }

  function toggleGenre(slug: GenreSlug) {
    markDirty();
    setGenres((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((g) => g !== slug);
      }
      if (prev.length >= 5) return prev;
      return [...prev, slug];
    });
  }

  async function handleGenerateDraft() {
    if (isDrafting) return;
    setDraftError(null);
    if (draftIdea.trim().length < 3) {
      setDraftError("Enter a short idea (at least 3 characters).");
      return;
    }

    setIsDrafting(true);
    try {
      const res = await fetch("/api/characters/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: draftIdea.trim(),
          genres: draftGenres,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        draft?: DraftOutput;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.draft) {
        setDraftError(
          data?.error?.message ?? "Couldn't generate a draft. Try rephrasing."
        );
        return;
      }

      const d = data.draft;
      setName(d.name);
      setTagline(d.tagline);
      setAge(String(d.age));
      setGenres(d.genres);
      setPersonality(d.personality);
      setBackstory(d.backstory);
      setSpeakingStyle(d.speaking_style);
      setGreeting(d.greeting);
      setScenario(d.scenario);
      setExampleDialogues(d.example_dialogues);
      setIsAiGenerated(true);
      setFieldErrors({});
      markDirty();
    } catch {
      setDraftError("Network error while generating draft.");
    } finally {
      setIsDrafting(false);
    }
  }

  function validateCurrentPayload(targetVisibility: "public" | "private") {
    const parsed = characterInputSchema.safeParse({
      name,
      tagline,
      avatar_url: avatarUrl,
      age: Number(age),
      genres,
      visibility: targetVisibility,
      content_rating: contentRating,
      personality,
      backstory,
      speaking_style: speakingStyle,
      greeting,
      alternate_greetings: alternateGreetings.filter((g) => g.trim().length > 0),
      scenario,
      example_dialogues: exampleDialogues.filter(
        (d) => d.user.trim().length > 0 && d.character.trim().length > 0
      ),
      confirmFictionalAdult,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && !errs[key]) {
          errs[key] = issue.message;
        }
      }
      setFieldErrors(errs);
      return null;
    }

    setFieldErrors({});
    return parsed.data;
  }

  function stepHasErrors(stepIdx: number): boolean {
    const keys = Object.keys(fieldErrors);
    if (stepIdx === 0) {
      return keys.some((k) =>
        ["name", "tagline", "age", "genres", "avatar_url"].includes(k)
      );
    }
    if (stepIdx === 1) {
      return keys.some((k) =>
        ["personality", "backstory", "speaking_style"].includes(k)
      );
    }
    if (stepIdx === 2) {
      return keys.some(
        (k) =>
          k === "greeting" ||
          k === "scenario" ||
          k.startsWith("alternate_greetings") ||
          k.startsWith("example_dialogues")
      );
    }
    return keys.includes("confirmFictionalAdult");
  }

  async function handleSubmit(targetVisibility: "public" | "private") {
    if (isSubmitting) return;
    setFormError(null);

    const validated = validateCurrentPayload(targetVisibility);
    if (!validated) {
      setFormError("Please fix the highlighted fields before saving.");
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint =
        mode === "edit" && characterId
          ? `/api/characters/${characterId}`
          : "/api/characters";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(mode === "create" && characterId ? { id: characterId } : {}),
          ...validated,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        character?: { id: string; name: string };
        error?: { message?: string; field?: string };
      } | null;

      if (!res.ok || !data?.character) {
        if (data?.error?.field) {
          setFieldErrors((prev) => ({
            ...prev,
            [data.error!.field!]: data.error!.message ?? "Invalid field",
          }));
        }
        setFormError(
          data?.error?.message ?? "Could not save character. Please retry."
        );
        return;
      }

      setIsDirty(false);
      setSavedCharacter(data.character);
      router.refresh();
    } catch {
      setFormError("Network error. Please retry.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const previewCard = (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CharacterAvatar
          name={name || "Character Name"}
          avatarUrl={avatarUrl}
        />
        <CardContent className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-semibold line-clamp-1">
              {name || "Character Name"}
            </h3>
            <Badge variant={contentRating === "mature" ? "accent" : "primary"}>
              {contentRating === "mature" ? "18+ Mature" : `Age ${age || "18"}`}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
            {tagline || "A short one-line hook appears here..."}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {genres.slice(0, 3).map((g) => (
              <Badge key={g} variant="default" className="text-[11px]">
                {getGenreLabel(g)}
              </Badge>
            ))}
            {genres.length > 3 && (
              <Badge variant="outline" className="text-[11px]">
                +{genres.length - 3}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {greeting && (
        <div className="rounded-card border border-border bg-surface p-3 text-xs leading-relaxed text-foreground">
          <p className="mb-1 text-[11px] font-medium text-muted-foreground">
            Greeting preview
          </p>
          <p className="whitespace-pre-wrap">{greeting}</p>
        </div>
      )}
    </div>
  );

  if (savedCharacter) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <div className="flex items-center gap-2 text-success">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            <CardTitle className="text-2xl">
              {mode === "edit" ? "Character updated!" : "Character saved!"}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            <strong>{savedCharacter.name}</strong> is ready.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="secondary">
              <Link href={`/character/${savedCharacter.id}`}>
                View character
              </Link>
            </Button>
            <StartChatButton
              characterId={savedCharacter.id}
              label="Start chat"
              size="default"
            />
            <Button asChild variant="ghost">
              <Link href="/my-characters">My Characters</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold sm:text-3xl">
            {mode === "edit" ? "Edit character" : "Create a character"}
          </h1>
          {mode === "edit" && (
            <p className="text-xs text-muted-foreground mt-1">
              Changes apply to new messages in existing chats.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobilePreviewOpen(true)}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Preview
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              if (isDirty) setDiscardDialogOpen(true);
              else router.push("/my-characters");
            }}
          >
            Cancel
          </Button>
        </div>
      </div>

      {/* Step Indicator */}
      <nav aria-label="Creator steps" className="grid grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const isActive = step === s.id;
          const hasErr = stepHasErrors(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-card border px-2 py-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground",
                hasErr && "border-danger text-danger"
              )}
            >
              <span>{s.id + 1}.</span>
              <span className="truncate">{s.label}</span>
              {hasErr && <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
            </button>
          );
        })}
      </nav>

      {isAiGenerated && (
        <div className="flex items-center justify-between gap-2 rounded-card border border-primary/40 bg-primary/10 px-4 py-2 text-xs text-foreground">
          <span>AI-generated, please review all fields before publishing.</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void handleGenerateDraft()}
            isLoading={isDrafting}
          >
            Regenerate
          </Button>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-card border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {formError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardContent className="space-y-6 p-4 sm:p-6">
            {/* STEP 1: BASICS */}
            {step === 0 && (
              <div className="space-y-6">
                {mode === "create" && (
                  <div className="rounded-card border border-border bg-surface-2/60 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Sparkles
                        className="h-4 w-4 text-primary"
                        aria-hidden="true"
                      />
                      <h2 className="font-heading text-sm font-semibold">
                        Draft with AI
                      </h2>
                    </div>
                    <textarea
                      value={draftIdea}
                      onChange={(e) => setDraftIdea(e.target.value)}
                      maxLength={300}
                      rows={2}
                      placeholder="One-line idea (e.g., A sarcastic retired sky-pirate running a floating bakery)"
                      aria-label="AI draft character idea"
                      className="w-full rounded-md border border-border bg-surface p-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {GENRE_OPTIONS.slice(0, 6).map((g) => {
                          const active = draftGenres.includes(g.slug);
                          return (
                            <button
                              key={g.slug}
                              type="button"
                              onClick={() =>
                                setDraftGenres((prev) =>
                                  active
                                    ? prev.filter((x) => x !== g.slug)
                                    : prev.length < 5
                                      ? [...prev, g.slug]
                                      : prev
                                )
                              }
                              className={cn(
                                "rounded-chip border px-2 py-0.5 text-[11px]",
                                active
                                  ? "border-primary bg-primary/20 text-foreground"
                                  : "border-border text-muted-foreground"
                              )}
                            >
                              {g.label}
                            </button>
                          );
                        })}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        isLoading={isDrafting}
                        onClick={() => void handleGenerateDraft()}
                      >
                        Generate draft
                      </Button>
                    </div>
                    {draftError && (
                      <p role="alert" className="text-xs text-danger">
                        {draftError}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="char-name">Name *</Label>
                  <Input
                    id="char-name"
                    maxLength={50}
                    value={name}
                    onChange={(e) => {
                      markDirty();
                      setName(e.target.value);
                    }}
                    placeholder="e.g., Lyra Vance"
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-danger">{fieldErrors.name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="char-tagline">Tagline (max 120)</Label>
                  <Input
                    id="char-tagline"
                    maxLength={120}
                    value={tagline}
                    onChange={(e) => {
                      markDirty();
                      setTagline(e.target.value);
                    }}
                    placeholder="One-line hook shown on browse cards"
                  />
                  {fieldErrors.tagline && (
                    <p className="text-xs text-danger">{fieldErrors.tagline}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="char-age">Age (18+ required) *</Label>
                  <Input
                    id="char-age"
                    type="number"
                    min={18}
                    max={9999}
                    value={age}
                    onChange={(e) => {
                      markDirty();
                      setAge(e.target.value);
                    }}
                  />
                  {fieldErrors.age && (
                    <p className="text-xs text-danger">{fieldErrors.age}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Avatar</Label>
                  <AvatarUploader
                    name={name}
                    characterId={characterId}
                    value={avatarUrl}
                    onChange={(url, resolvedId) => {
                      markDirty();
                      setAvatarUrl(url);
                      if (resolvedId && !characterId) {
                        setCharacterId(resolvedId);
                      }
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Genres (pick 1–5) *</Label>
                  <div className="flex flex-wrap gap-2">
                    {GENRE_OPTIONS.map((g) => {
                      const active = genres.includes(g.slug);
                      return (
                        <button
                          key={g.slug}
                          type="button"
                          onClick={() => toggleGenre(g.slug)}
                          aria-pressed={active}
                          className={cn(
                            "rounded-chip border px-3 py-1 text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-primary/20 text-foreground"
                              : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>
                  {genres.includes("school") && (
                    <p className="text-xs text-warning">
                      School settings are allowed only for adult characters (18+,
                      such as university, graduate school, or faculty).
                    </p>
                  )}
                  {fieldErrors.genres && (
                    <p className="text-xs text-danger">{fieldErrors.genres}</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="char-visibility">Visibility</Label>
                    <select
                      id="char-visibility"
                      value={visibility}
                      onChange={(e) => {
                        markDirty();
                        setVisibility(e.target.value as "public" | "private");
                      }}
                      className="h-10 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="public">Public</option>
                      <option value="private">Private (only you)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="char-rating">Content rating</Label>
                    <select
                      id="char-rating"
                      value={contentRating}
                      onChange={(e) => {
                        markDirty();
                        setContentRating(
                          e.target.value as "general" | "mature"
                        );
                      }}
                      className="h-10 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="general">General</option>
                      <option value="mature">Mature (18+)</option>
                    </select>
                    {contentRating === "mature" && (
                      <p className="text-xs text-warning">
                        Mature characters are visible only to users with adult
                        mode enabled.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: PERSONALITY */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <Label htmlFor="char-personality">Personality *</Label>
                    <span className="text-xs text-muted-foreground">
                      {personality.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="char-personality"
                    rows={4}
                    maxLength={2000}
                    value={personality}
                    onChange={(e) => {
                      markDirty();
                      setPersonality(e.target.value);
                    }}
                    placeholder="Describe traits, flaws, quirks, and values (min 20 chars)..."
                    className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.personality && (
                    <p className="text-xs text-danger">
                      {fieldErrors.personality}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <Label htmlFor="char-backstory">Backstory</Label>
                    <span className="text-xs text-muted-foreground">
                      {backstory.length}/3000
                    </span>
                  </div>
                  <textarea
                    id="char-backstory"
                    rows={5}
                    maxLength={3000}
                    value={backstory}
                    onChange={(e) => {
                      markDirty();
                      setBackstory(e.target.value);
                    }}
                    placeholder="2-3 concrete details about their history and motivations..."
                    className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.backstory && (
                    <p className="text-xs text-danger">
                      {fieldErrors.backstory}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <Label htmlFor="char-style">Speaking style</Label>
                    <span className="text-xs text-muted-foreground">
                      {speakingStyle.length}/500
                    </span>
                  </div>
                  <textarea
                    id="char-style"
                    rows={3}
                    maxLength={500}
                    value={speakingStyle}
                    onChange={(e) => {
                      markDirty();
                      setSpeakingStyle(e.target.value);
                    }}
                    placeholder="e.g., Crisp, street-smart, dry humor, rarely wastes words."
                    className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.speaking_style && (
                    <p className="text-xs text-danger">
                      {fieldErrors.speaking_style}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: VOICE & SCENE */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <Label htmlFor="char-greeting">Opening greeting *</Label>
                    <span className="text-xs text-muted-foreground">
                      {greeting.length}/1500
                    </span>
                  </div>
                  <textarea
                    id="char-greeting"
                    rows={4}
                    maxLength={1500}
                    value={greeting}
                    onChange={(e) => {
                      markDirty();
                      setGreeting(e.target.value);
                    }}
                    placeholder="*sets down a lantern* What brings you here at this hour?"
                    className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {fieldErrors.greeting && (
                    <p className="text-xs text-danger">
                      {fieldErrors.greeting}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Alternate greetings (up to 3)</Label>
                    {alternateGreetings.length < 3 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          markDirty();
                          setAlternateGreetings((prev) => [...prev, ""]);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add alternate
                      </Button>
                    )}
                  </div>
                  {alternateGreetings.map((alt, idx) => (
                    <div key={idx} className="flex gap-2">
                      <textarea
                        rows={2}
                        maxLength={1500}
                        value={alt}
                        onChange={(e) => {
                          markDirty();
                          const next = [...alternateGreetings];
                          next[idx] = e.target.value;
                          setAlternateGreetings(next);
                        }}
                        aria-label={`Alternate greeting ${idx + 1}`}
                        className="flex-1 rounded-md border border-border bg-surface-2 p-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove alternate greeting ${idx + 1}`}
                        onClick={() => {
                          markDirty();
                          setAlternateGreetings((prev) =>
                            prev.filter((_, i) => i !== idx)
                          );
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <Label htmlFor="char-scenario">Default scenario</Label>
                    <span className="text-xs text-muted-foreground">
                      {scenario.length}/1000
                    </span>
                  </div>
                  <textarea
                    id="char-scenario"
                    rows={3}
                    maxLength={1000}
                    value={scenario}
                    onChange={(e) => {
                      markDirty();
                      setScenario(e.target.value);
                    }}
                    placeholder="Where the scene starts and what is happening..."
                    className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Example dialogues (up to 5 pairs)</Label>
                    {exampleDialogues.length < 5 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          markDirty();
                          setExampleDialogues((prev) => [
                            ...prev,
                            { user: "", character: "" },
                          ]);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add pair
                      </Button>
                    )}
                  </div>
                  {exampleDialogues.map((pair, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-card border border-border bg-surface-2/40 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          Exchange #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            markDirty();
                            setExampleDialogues((prev) =>
                              prev.filter((_, i) => i !== idx)
                            );
                          }}
                          aria-label={`Remove exchange ${idx + 1}`}
                          className="text-xs text-danger hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <Input
                        placeholder="User says..."
                        maxLength={400}
                        value={pair.user}
                        onChange={(e) => {
                          markDirty();
                          const next = [...exampleDialogues];
                          next[idx] = { ...pair, user: e.target.value };
                          setExampleDialogues(next);
                        }}
                      />
                      <textarea
                        rows={2}
                        maxLength={600}
                        placeholder="Character replies..."
                        value={pair.character}
                        onChange={(e) => {
                          markDirty();
                          const next = [...exampleDialogues];
                          next[idx] = { ...pair, character: e.target.value };
                          setExampleDialogues(next);
                        }}
                        className="w-full rounded-md border border-border bg-surface-2 p-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 4: REVIEW */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="lg:hidden">{previewCard}</div>

                <label className="flex items-start gap-2.5 rounded-card border border-border bg-surface-2/50 p-3 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmFictionalAdult}
                    onChange={(e) => {
                      markDirty();
                      setConfirmFictionalAdult(e.target.checked);
                    }}
                    className="mt-1 h-4 w-4"
                  />
                  <span>
                    This is a fictional adult character, not a real person.
                  </span>
                </label>
                {fieldErrors.confirmFictionalAdult && (
                  <p className="text-xs text-danger">
                    {fieldErrors.confirmFictionalAdult}
                  </p>
                )}

                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    isLoading={isSubmitting}
                    onClick={() => void handleSubmit("public")}
                  >
                    {mode === "edit" ? "Save & Publish" : "Publish"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    isLoading={isSubmitting}
                    onClick={() => void handleSubmit("private")}
                  >
                    Save as private
                  </Button>
                </div>
              </div>
            )}

            {/* Step Navigation */}
            <div className="flex justify-between border-t border-border pt-4">
              <Button
                type="button"
                variant="secondary"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                Previous
              </Button>
              {step < 3 && (
                <Button
                  type="button"
                  onClick={() => setStep((s) => Math.min(3, s + 1))}
                >
                  Next
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Desktop Side-by-Side Live Preview */}
        <aside
          aria-label="Live character preview"
          className="hidden lg:block"
        >
          <div className="sticky top-20 space-y-3">
            <h2 className="font-heading text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Live Preview
            </h2>
            {previewCard}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Sheet Preview */}
      {mobilePreviewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Character preview"
        >
          <div className="w-full max-h-[85vh] overflow-y-auto rounded-t-card border-t border-border bg-surface p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold">Preview</h2>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setMobilePreviewOpen(false)}
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {previewCard}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={discardDialogOpen}
        title="Discard changes?"
        description="You have unsaved changes to this character. Leaving now will discard them."
        confirmLabel="Discard"
        variant="danger"
        onConfirm={() => router.push("/my-characters")}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </div>
  );
}
