import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  ErrorState,
  LoadingSpinner,
  PageHeader,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { extractApiError } from "../../books/services/bookService";
import AccountInfoSection from "../components/AccountInfoSection";
import EditProfileModal from "../components/EditProfileModal";
import LibrarianProfileSection from "../components/LibrarianProfileSection";
import PersonalInfoSection from "../components/PersonalInfoSection";
import ProfileHeader from "../components/ProfileHeader";
import StudentProfileSection from "../components/StudentProfileSection";
import profileService from "../services/profileService";

const ProfilePage = () => {
  const { loadUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await profileService.getMyProfile();
      setProfile(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load profile."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    profileService
      .getMyProfile()
      .then((data) => {
        if (active) {
          setProfile(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load profile."));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleProfileUpdated = async () => {
    await Promise.all([fetchProfile(), loadUser()]);
  };

  if (loading && !profile) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Profile"
          description="View your personal, role, and account details."
        />
        <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-slate-200 bg-white">
          <LoadingSpinner size="lg" label="Loading profile..." />
        </div>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Profile"
          description="View your personal, role, and account details."
        />
        <ErrorState
          title="Unable to load profile"
          message={error}
          onRetry={fetchProfile}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your personal, role, and account details."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={fetchProfile}
            isLoading={loading}
          >
            Refresh
          </Button>
        }
      />

      <ProfileHeader
        user={profile}
        onEdit={
          profile?.role === "SUPER_ADMIN"
            ? () => setIsEditOpen(true)
            : undefined
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PersonalInfoSection user={profile} />
        <AccountInfoSection user={profile} />

        {profile?.role === "STUDENT" && (
          <StudentProfileSection studentProfile={profile.student_profile} />
        )}

        {profile?.role === "LIBRARIAN" && (
          <LibrarianProfileSection
            librarianProfile={profile.librarian_profile}
          />
        )}
      </div>

      {profile?.role === "SUPER_ADMIN" && (
        <EditProfileModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          user={profile}
          onSuccess={handleProfileUpdated}
        />
      )}
    </div>
  );
};

export default ProfilePage;
