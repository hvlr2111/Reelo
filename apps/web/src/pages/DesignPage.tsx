import { motion } from "framer-motion";
import {
  Camera,
  Check,
  Heart,
  ImagePlus,
  Menu,
  MoreHorizontal,
  Play,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { GradientAvatar } from "@/components/GradientAvatar";
import { Logo } from "@/components/Logo";
import { PostCardSkeleton } from "@/components/PostCardSkeleton";
import { ProfileHeaderSkeleton } from "@/components/ProfileHeaderSkeleton";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/ThemeToggle";

const tokens = [
  { name: "background", light: "40 20% 98%", dark: "240 20% 5%" },
  { name: "foreground", light: "240 20% 8%", dark: "240 10% 96%" },
  { name: "card", light: "0 0% 100%", dark: "240 15% 8%" },
  { name: "card-foreground", light: "240 20% 8%", dark: "240 10% 96%" },
  { name: "popover", light: "0 0% 100%", dark: "240 15% 8%" },
  { name: "popover-foreground", light: "240 20% 8%", dark: "240 10% 96%" },
  { name: "muted", light: "240 14% 95%", dark: "240 10% 14%" },
  { name: "muted-foreground", light: "240 5% 42%", dark: "240 6% 62%" },
  { name: "border", light: "240 12% 90%", dark: "240 10% 16%" },
  { name: "input", light: "240 12% 90%", dark: "240 10% 16%" },
  { name: "primary", light: "262 80% 55%", dark: "262 83% 62%" },
  { name: "primary-foreground", light: "0 0% 100%", dark: "0 0% 100%" },
  { name: "secondary", light: "240 14% 95%", dark: "240 10% 14%" },
  {
    name: "secondary-foreground",
    light: "240 20% 8%",
    dark: "240 10% 96%",
  },
  { name: "accent", light: "262 80% 55% / 0.1", dark: "262 83% 62% / 0.15" },
  { name: "accent-foreground", light: "262 80% 45%", dark: "262 90% 80%" },
  { name: "destructive", light: "0 75% 50%", dark: "0 80% 60%" },
  {
    name: "destructive-foreground",
    light: "0 0% 100%",
    dark: "0 0% 100%",
  },
  { name: "ring", light: "262 80% 55%", dark: "262 83% 62%" },
  { name: "brand-from", light: "262 80% 55%", dark: "262 83% 62%" },
  { name: "brand-to", light: "335 80% 55%", dark: "335 85% 60%" },
  { name: "radius", light: "1rem", dark: "1rem", isRadius: true },
];

type Token = (typeof tokens)[number];

function TokenSwatches({
  mode,
  themeClass,
}: {
  mode: "light" | "dark";
  themeClass: string;
}) {
  return (
    <div
      className={`${themeClass} grid grid-cols-2 gap-3 rounded-2xl border border-border bg-background p-4 text-foreground sm:grid-cols-3`}
    >
      {tokens.map((token: Token) => (
        <div
          className="min-w-0 rounded-xl border border-border bg-card p-3"
          key={token.name}
        >
          <div
            aria-hidden="true"
            className={`mb-2 h-9 border border-border ${
              token.isRadius ? "bg-muted" : ""
            }`}
            style={
              token.isRadius
                ? { borderRadius: "var(--radius)" }
                : {
                    backgroundColor: `hsl(var(--${token.name}))`,
                    borderRadius: "0.5rem",
                  }
            }
          />
          <p className="truncate text-xs font-semibold">{token.name}</p>
          <p className="mt-1 break-all font-mono text-[10px] leading-relaxed text-muted-foreground">
            {token[mode]}
          </p>
        </div>
      ))}
    </div>
  );
}

function ComponentShowcase({ themeClass }: { themeClass: string }) {
  return (
    <div
      className={`${themeClass} space-y-5 rounded-3xl border border-border bg-background p-4 text-foreground sm:p-6`}
    >
      <Card className="p-5 sm:p-6">
        <CardHeader className="p-0">
          <CardTitle className="flex items-center justify-between gap-3">
            Buttons & identity
            <Logo className="text-xl" />
          </CardTitle>
          <CardDescription>
            Primary actions carry the brand; quiet actions use semantic
            surfaces.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-0 pb-0 pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Share a moment</Button>
            <Button variant="outline">Follow</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="soft">Draft</Button>
            <Button aria-label="Like post" size="icon" variant="ghost">
              <Heart
                aria-hidden="true"
                className="animate-heart-pop text-primary"
              />
            </Button>
            <GradientAvatar hasNewPost name="Maya Chen" size="sm" />
            <GradientAvatar name="Ari Lee" size="md" />
            <GradientAvatar hasNewPost name="Jo Rivera" size="lg" />
          </div>
          <div className="media-frame flex aspect-[16/7] items-center justify-center bg-muted">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Camera aria-hidden="true" className="size-6" />
              <span className="text-sm">
                Media-first, distraction-free frame
              </span>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="glass rounded-2xl p-4">
              <p className="text-sm font-semibold">Glass utility</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Translucent, blurred chrome for overlays and navigation.
              </p>
            </div>
            <div className="auth-wash rounded-2xl border border-border p-4">
              <p className="text-sm font-semibold">Auth wash</p>
              <p className="mt-1 text-xs text-muted-foreground">
                A subtle light-only violet and pink background treatment.
              </p>
            </div>
          </div>
          <p className="animate-fade-up text-xs text-muted-foreground">
            Fade-up is reserved for brief, intentional entrances.
          </p>
        </CardContent>
      </Card>

      <Card className="p-5 sm:p-6">
        <CardHeader className="p-0">
          <CardTitle>Form controls</CardTitle>
          <CardDescription>
            Comfortable input sizes with clear labels and visible focus.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 px-0 pb-0 pt-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`preview-caption-${themeClass}`}>Caption</Label>
            <Input
              defaultValue="An afternoon worth remembering"
              id={`preview-caption-${themeClass}`}
              placeholder="Add a caption"
            />
          </div>
          <div className="space-y-2 sm:row-span-2">
            <Label htmlFor={`preview-description-${themeClass}`}>
              Description
            </Label>
            <Textarea
              defaultValue="A little color, a little sunshine, and nowhere else to be."
              id={`preview-description-${themeClass}`}
              rows={4}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`preview-disabled-${themeClass}`}>Disabled</Label>
            <Input
              disabled
              id={`preview-disabled-${themeClass}`}
              value="Unavailable"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="p-5 sm:p-6">
        <CardHeader className="p-0">
          <CardTitle>Navigation & overlays</CardTitle>
          <CardDescription>
            Menus, tabs, dialogs, sheets, separators, and tooltips.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-0 pb-0 pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  aria-label="Open post actions"
                  size="icon"
                  variant="outline"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>Post actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <Heart aria-hidden="true" className="size-4" />
                  Save to favorites
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <ImagePlus aria-hidden="true" className="size-4" />
                  Share post
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Keep this moment close?</DialogTitle>
                  <DialogDescription>
                    Dialog surfaces use the same popover tokens in both themes.
                  </DialogDescription>
                </DialogHeader>
                <Button>Save moment</Button>
              </DialogContent>
            </Dialog>

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="soft">
                  <Menu aria-hidden="true" />
                  Open sheet
                </Button>
              </SheetTrigger>
              <SheetContent
                aria-describedby={`sheet-description-${themeClass}`}
              >
                <SheetHeader>
                  <SheetTitle>Quick settings</SheetTitle>
                  <SheetDescription id={`sheet-description-${themeClass}`}>
                    A responsive panel built on the accessible dialog primitive.
                  </SheetDescription>
                </SheetHeader>
                <Button className="mt-4" variant="outline">
                  Manage preferences
                </Button>
              </SheetContent>
            </Sheet>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label="More about Reelo"
                  size="icon"
                  variant="ghost"
                >
                  <Sparkles aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Small moments, beautifully kept.</TooltipContent>
            </Tooltip>

            <Button
              onClick={() =>
                toast.success("Your moment is saved.", {
                  description: "Sonner notifications follow the active theme.",
                })
              }
              variant="ghost"
            >
              <Check aria-hidden="true" />
              Show toast
            </Button>
          </div>

          <Tabs defaultValue="photos">
            <TabsList aria-label="Media type">
              <TabsTrigger value="photos">Photos</TabsTrigger>
              <TabsTrigger value="videos">Videos</TabsTrigger>
            </TabsList>
            <TabsContent value="photos">
              <p className="text-sm text-muted-foreground">
                Photos stay crisp and centered in a quiet frame.
              </p>
            </TabsContent>
            <TabsContent value="videos">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Play aria-hidden="true" className="size-4" />
                Short videos feel native to the feed.
              </p>
            </TabsContent>
          </Tabs>
          <Separator />
          <p className="text-xs text-muted-foreground">
            Separators keep dense content calm and easy to scan.
          </p>
        </CardContent>
      </Card>

      <Card className="p-5 sm:p-6">
        <CardHeader className="p-0">
          <CardTitle>Loading & empty states</CardTitle>
          <CardDescription>
            Placeholders stay restrained while content is loading.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-0 pb-0 pt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="surface-card space-y-3 p-4">
              <p className="text-sm font-semibold">Skeleton primitives</p>
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            <EmptyState
              action={
                <Button size="sm">
                  <ImagePlus aria-hidden="true" />
                  Create a post
                </Button>
              }
              description="Your next favorite memory starts with a single photo."
              icon={ImagePlus}
              title="Your gallery is ready"
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <PostCardSkeleton />
            <ProfileHeaderSkeleton />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function DesignPage() {
  return (
    <>
      <header className="nav-surface fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-5 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="min-h-screen bg-background pb-16 pt-24 text-foreground transition-colors duration-200">
        <div className="mx-auto max-w-[1800px] px-4 sm:px-8">
          <motion.header
            animate={{ opacity: 1, y: 0 }}
            className="mb-10"
            initial={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25 }}
          >
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              Reelo design system
            </p>
            <h1 className="mt-3 text-4xl sm:text-5xl">
              One system, two moods.
            </h1>
            <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
              Compare the complete component library and color tokens for
              Midnight Cinema and Soft Gallery. Use the theme control in the
              header to change the app theme without changing the paired
              previews.
            </p>
          </motion.header>

          <section aria-labelledby="tokens-heading" className="mb-12">
            <div className="mb-5">
              <h2 className="text-2xl" id="tokens-heading">
                Color tokens
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                HSL values are shown beside each semantic swatch.
              </p>
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <div>
                <h3 className="mb-3 text-lg">Soft Gallery · Light</h3>
                <TokenSwatches mode="light" themeClass="theme-light" />
              </div>
              <div>
                <h3 className="mb-3 text-lg">Midnight Cinema · Dark</h3>
                <TokenSwatches mode="dark" themeClass="dark" />
              </div>
            </div>
          </section>

          <section aria-labelledby="components-heading">
            <div className="mb-5">
              <h2 className="text-2xl" id="components-heading">
                Component library
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                The same components adapt to each palette, with accessible
                labels, focus, and interaction states.
              </p>
            </div>
            <div className="grid items-start gap-5 2xl:grid-cols-2">
              <div className="min-w-0">
                <h3 className="mb-3 text-lg">Soft Gallery · Light</h3>
                <ComponentShowcase themeClass="theme-light" />
              </div>
              <div className="min-w-0">
                <h3 className="mb-3 text-lg">Midnight Cinema · Dark</h3>
                <ComponentShowcase themeClass="dark" />
              </div>
            </div>
          </section>

          <aside className="mt-12 rounded-2xl border border-border bg-muted/50 p-5 text-sm leading-relaxed text-muted-foreground">
            <h2 className="font-semibold text-foreground">Contrast notes</h2>
            <p className="mt-2">
              The requested HSL tokens remain unchanged. The light and dark
              muted-foreground pairs measure 5.47:1 and 6.94:1 against their
              page backgrounds; white on the primary token measures 6.30:1 in
              light mode and 4.80:1 in dark mode. The unmodified pink gradient
              endpoint falls below AA for white text, so primary buttons use a
              subtle 15% black tint over the same gradient stops, providing at
              least 5.37:1 (light) and 4.78:1 (dark) across the gradient; brand
              tokens and the logo gradient remain exact.
            </p>
          </aside>
        </div>
      </main>
    </>
  );
}
