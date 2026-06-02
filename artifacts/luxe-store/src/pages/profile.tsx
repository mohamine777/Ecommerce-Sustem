import { useState } from "react";
import { useGetProfile, useChangePassword, customFetch, getGetProfileQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { User, Lock, ShoppingBag, ArrowRight, Camera } from "lucide-react";
import { Link } from "wouter";
import { Spinner } from "@/components/ui/spinner";

export default function Profile() {
  const { data: profile, isLoading } = useGetProfile();
  const changePassword = useChangePassword();
  const { toast } = useToast();
  const { login, token } = useAuth();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);

  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please select an image file", variant: "destructive" });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await customFetch<{ url: string }>("/api/user/avatar", {
        method: "POST",
        body: formData,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      toast({ title: "Profile picture updated" });
      
      if (profile && token) {
        login(token, { ...profile, profilePhoto: res.url });
      }
    } catch (err: any) {
      console.error(err);
      toast({
        title: "Upload failed",
        description: err.message || "Could not upload profile picture.",
        variant: "destructive",
      });
      setAvatarPreview(null);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      toast({ title: "Please enter a valid email address", variant: "destructive" });
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await customFetch<any>("/api/user/profile", {
        method: "PATCH",
        body: JSON.stringify({ email, fullName }),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      toast({ title: "Profile updated successfully" });
      setEditing(false);
      if (res.token) login(res.token, res.user);
    } catch (err: any) {
      console.error(err);
      toast({
        title: "Could not update profile",
        description: err.message || "Email may already be taken or an error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = () => {
    if (newPwd !== confirmPwd) { toast({ title: "Passwords do not match", variant: "destructive" }); return; }
    if (newPwd.length < 8) { toast({ title: "Password too short", variant: "destructive" }); return; }
    changePassword.mutate(
      { data: { newPassword: newPwd, confirmPassword: confirmPwd } },
      {
        onSuccess: () => {
          toast({ title: "Password changed" });
          setOldPwd(""); setNewPwd(""); setConfirmPwd("");
          setChangingPwd(false);
        },
        onError: () => toast({ title: "Could not change password", variant: "destructive" }),
      }
    );
  };

  if (isLoading) {
    return <div className="container py-12"><div className="animate-pulse space-y-4"><div className="h-32 bg-card rounded-xl" /><div className="h-64 bg-card rounded-xl" /></div></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8 max-w-2xl">
        <h1 className="font-serif text-4xl font-bold mb-8">My Profile</h1>

        {/* Profile Info */}
        <div className="bg-card border rounded-xl p-6 mb-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="relative w-16 h-16 rounded-full overflow-hidden border bg-muted group flex items-center justify-center flex-shrink-0">
              {isUploadingAvatar ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
                  <Spinner className="h-5 w-5 text-white" />
                </div>
              ) : null}
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
              ) : profile?.profilePhoto ? (
                <img
                  src={
                    profile.profilePhoto.startsWith("/uploads/")
                      ? `${import.meta.env.VITE_API_URL?.replace("/api", "")}${profile.profilePhoto}`
                      : profile.profilePhoto
                  }
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-7 w-7 text-primary" />
              )}

              {/* Camera icon button overlay */}
              <button
                type="button"
                onClick={() => document.getElementById("profile-avatar-input")?.click()}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                title="Change Photo"
                disabled={isUploadingAvatar}
              >
                <Camera className="h-5 w-5" />
              </button>

              <input
                id="profile-avatar-input"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold">{profile?.fullName}</h2>
              <p className="text-muted-foreground">{profile?.email}</p>
              <p className="text-xs text-primary capitalize">{profile?.role}</p>
            </div>
          </div>

          {editing ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Email Address</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSaveProfile} disabled={isSavingProfile}>
                  {isSavingProfile ? "Saving..." : "Save Changes"}
                </Button>
                <Button variant="ghost" onClick={() => setEditing(false)} disabled={isSavingProfile}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => { setEditing(true); setFullName(profile?.fullName ?? ""); setEmail(profile?.email ?? ""); }}>
              Edit Profile
            </Button>
          )}
        </div>

        {/* Password */}
        <div className="bg-card border rounded-xl p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Security</h3>
          </div>

          {changingPwd ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>New Password</Label>
                <Input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Confirm Password</Label>
                <Input type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleChangePassword} disabled={changePassword.isPending}>
                  {changePassword.isPending ? "Changing..." : "Change Password"}
                </Button>
                <Button variant="ghost" onClick={() => setChangingPwd(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => setChangingPwd(true)}>Change Password</Button>
          )}
        </div>

        {/* Quick links */}
        <div className="bg-card border rounded-xl p-6">
          <h3 className="font-semibold mb-4">Quick Links</h3>
          <div className="space-y-2">
            <Link href="/orders">
              <Button variant="ghost" className="w-full justify-between">
                <span className="flex items-center gap-2"><ShoppingBag className="h-4 w-4" /> My Orders</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/wishlist">
              <Button variant="ghost" className="w-full justify-between">
                <span className="flex items-center gap-2">❤️ Wishlist</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
