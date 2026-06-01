import { useState } from "react";
import { useGetProfile, useUpdateProfile, useChangePassword } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { User, Lock, ShoppingBag, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { getGetProfileQueryKey } from "@workspace/api-client-react";

export default function Profile() {
  const { data: profile, isLoading } = useGetProfile();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const { toast } = useToast();
  const { login, token } = useAuth();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [editing, setEditing] = useState(false);

  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);

  const handleSaveProfile = () => {
    updateProfile.mutate(
      { data: { fullName: fullName || profile?.fullName } },
      {
        onSuccess: (data: any) => {
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
          toast({ title: "Profile updated" });
          setEditing(false);
          if (token) login(token, data);
        },
        onError: () => toast({ title: "Could not update profile", variant: "destructive" }),
      }
    );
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
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
              {profile?.profilePhoto ? (
                <img src={profile.profilePhoto} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                <User className="h-7 w-7 text-primary" />
              )}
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
                  value={fullName || profile?.fullName || ""}
                  onChange={e => setFullName(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSaveProfile} disabled={updateProfile.isPending}>Save</Button>
                <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => { setEditing(true); setFullName(profile?.fullName ?? ""); }}>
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
