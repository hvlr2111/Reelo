import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import { z } from "zod";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useUpdateProfile } from "@/hooks/useUsers";
import type { UserProfile } from "@/lib/usersApi";
import { toast } from "sonner";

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
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium">Profile photo</p>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex" tabIndex={0}>
                  <Button disabled type="button" variant="outline">
                    Change photo
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Coming soon</TooltipContent>
            </Tooltip>
          </div>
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
