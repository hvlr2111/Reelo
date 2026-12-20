import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { GuestRoute } from "@/components/GuestRoute";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { SessionLoading } from "@/components/SessionLoading";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { useAuth } from "@/context/useAuth";
import { useTheme } from "@/context/useTheme";
import { NotFoundPage, SettingsPage } from "@/pages/AppPages";
import { SearchPage } from "@/pages/SearchPage";
import { HomePage, TagPage } from "@/pages/FeedPages";
import { ProfilePage } from "@/pages/ProfilePage";
import { CreatePostPage } from "@/pages/CreatePostPage";
import { PostPage } from "@/pages/PostPage";
import { DesignPage } from "@/pages/DesignPage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { NotificationsPage } from "@/pages/NotificationsPage";

function MyProfileRedirect() {
  const { user } = useAuth();
  return (
    <Navigate
      replace
      to={user ? `/u/${encodeURIComponent(user.username)}` : "/"}
    />
  );
}

function App() {
  const { isLoading, initializationError, refresh } = useAuth();
  const { resolvedTheme } = useTheme();

  if (isLoading) {
    return <SessionLoading />;
  }

  return (
    <>
      {initializationError && (
        <div
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-destructive px-4 py-3 text-sm text-destructive-foreground"
          role="alert"
        >
          <span>{initializationError}</span>
          <Button
            className="h-auto rounded-md px-1 py-0 text-destructive-foreground underline"
            onClick={() => void refresh()}
            size="sm"
            variant="ghost"
          >
            Retry
          </Button>
        </div>
      )}
      <Routes>
        <Route path="/design" element={<DesignPage />} />
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="create" element={<CreatePostPage />} />
            <Route path="p/:id" element={<PostPage />} />
            <Route path="tag/:tag" element={<TagPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<MyProfileRedirect />} />
            <Route path="u/:username" element={<ProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Toaster theme={resolvedTheme} />
    </>
  );
}

export default App;
