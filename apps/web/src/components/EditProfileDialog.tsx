import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import { z } from "zod";
import { toast } from "sonner";
import { GradientAvatar } from "@/components/GradientAvatar";
import { cld } from "@/lib/cloudinary";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateAvatar, useUpdateProfile } from "@/hooks/useUsers";
import type { UserProfile } from "@/lib/usersApi";
import { uploadToCloudinary, validateMediaFile } from "@/lib/upload";

const editProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(20, "Username must not exceed 20 characters.")
    .regex(/^[a-zA-Z0-9_]+$/, "Use only letters, numbers, and underscores."),
  bio: z.string().max(160, "Bio must not exceed 160 characters."),
});

type EditProfileValues = z.infer<typeof editProfileSchema>;

interface EditProfileDialogProps {
  profile: UserProfile;
}

export function EditProfileDialog({ profile }: EditProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { updateUser } = useAuth();
  const update = useUpdateProfile();
  const updateAvatar = useUpdateAvatar();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarProgress, setAvatarProgress] = useState<number | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<EditProfileValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      username: profile.username,
      bio: profile.bio ?? "",
    },
  });
  const bioLength = useWatch({ control, name: "bio" })?.length ?? 0;
  const photoSource = avatarPreview ?? profile.avatarUrl;

  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    setAvatarError(null);
    try {
      await validateMediaFile(file, "avatar");
      const localPreview = URL.createObjectURL(file);
      setAvatarPreview(localPreview);
      setAvatarProgress(0);
      const uploaded = await uploadToCloudinary(
        file,
        "avatar",
        setAvatarProgress,
      );
      await updateAvatar.mutateAsync({
        avatarUrl: uploaded.secure_url,
        publicId: uploaded.public_id,
      });
      setAvatarPreview(null);
      toast.success("Profile photo updated.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to upload photo.";
      setAvatarError(message);
      toast.error(message);
    } finally {
      setAvatarProgress(null);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const removeAvatar = async () => {
    setAvatarError(null);
    try {
      await updateAvatar.mutateAsync({ remove: true });
      toast.success("Profile photo removed.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to remove photo.";
      setAvatarError(message);
    }
  };

  useEffect(() => {
    reset({ username: profile.username, bio: profile.bio ?? "" });
  }, [profile.bio, profile.username, reset]);

  const submit = (values: EditProfileValues) => {
    update.mutate(
      {
        currentUsername: profile.username,
        username: values.username.trim().toLowerCase(),
        bio: values.bio,
      },
      {
        onSuccess: (user) => {
          toast.success("Your profile has been updated.");
          updateUser({ username: user.username, bio: user.bio });
          setOpen(false);
          if (user.username !== profile.username) {
            navigate(`/u/${encodeURIComponent(user.username)}`, {
              replace: true,
            });
          }
        },
      },
    );
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <Button onClick={() => setOpen(true)} variant="outline">
        Edit profile
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            Make your profile feel a little more like you.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={handleSubmit(submit)} noValidate>
          <div className="flex flex-wrap items-center gap-3">
            {photoSource ? (
              <img
                alt="Profile photo preview"
                className="size-14 rounded-full border border-border object-cover"
                height={56}
                src={cld(photoSource, { width: 240 })}
                width={56}
              />
            ) : (
              <GradientAvatar name={profile.username} size="md" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Profile photo</p>
              <p className="text-xs text-muted-foreground">
                JPEG, PNG, WebP or GIF · up to 10 MB
              </p>
            </div>
            <input
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(event) => void uploadAvatar(event.target.files?.[0])}
              ref={avatarInputRef}
              type="file"
            />
            <Button
              disabled={avatarProgress !== null}
              onClick={() => avatarInputRef.current?.click()}
              type="button"
              variant="outline"
            >
              <ImagePlus aria-hidden="true" />
              {profile.avatarUrl ? "Change photo" : "Add photo"}
            </Button>
            {profile.avatarUrl && (
              <Button
                aria-label="Remove profile photo"
                disabled={avatarProgress !== null || updateAvatar.isPending}
                onClick={() => void removeAvatar()}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            )}
          </div>
          {avatarProgress !== null && (
            <div className="space-y-2" aria-live="polite">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Uploading photo…</span>
                <span>{avatarProgress}%</span>
              </div>
              <div
                aria-label="Profile photo upload progress"
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={avatarProgress}
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${avatarProgress}%` }}
                />
              </div>
            </div>
          )}
          {avatarError && (
            <p className="text-sm text-destructive" role="alert">
              {avatarError}
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="edit-username">Username</Label>
            <Input
              aria-describedby={
                errors.username ? "edit-username-error" : undefined
              }
              aria-invalid={Boolean(errors.username)}
              autoComplete="username"
              id="edit-username"
              {...register("username")}
            />
            {errors.username && (
              <p className="text-sm text-destructive" id="edit-username-error">
                {errors.username.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-bio">Bio</Label>
            <Textarea
              aria-describedby={
                errors.bio ? "edit-bio-error edit-bio-count" : "edit-bio-count"
              }
              aria-invalid={Boolean(errors.bio)}
              id="edit-bio"
              maxLength={160}
              rows={4}
              {...register("bio")}
            />
            <div className="flex justify-between gap-3">
              {errors.bio ? (
                <p className="text-sm text-destructive" id="edit-bio-error">
                  {errors.bio.message}
                </p>
              ) : (
                <span />
              )}
              <p
                className="text-xs tabular-nums text-muted-foreground"
                id="edit-bio-count"
              >
                {bioLength}/160
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              onClick={() => setOpen(false)}
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
            <Button disabled={update.isPending} type="submit">
              {update.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
