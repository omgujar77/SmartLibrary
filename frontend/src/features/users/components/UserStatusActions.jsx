import { useState } from "react";
import { UserCheck, UserX } from "lucide-react";
import toast from "react-hot-toast";
import { Button, ConfirmationDialog } from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { extractApiError } from "../../books/services/bookService";
import userService from "../services/userService";

const UserStatusActions = ({ targetUser, onStatusChanged }) => {
  const { user: currentUser } = useAuth();
  const [actionType, setActionType] = useState(null); // "deactivate" | "reactivate"
  const [loading, setLoading] = useState(false);

  if (
    !targetUser ||
    targetUser.role === "SUPER_ADMIN" ||
    targetUser.id === currentUser?.id
  ) {
    return null;
  }

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const res =
        actionType === "deactivate"
          ? await userService.deactivateUser(targetUser.id)
          : await userService.reactivateUser(targetUser.id);
      toast.success(
        res?.message ||
          `User ${actionType === "deactivate" ? "deactivated" : "reactivated"} successfully.`
      );
      setActionType(null);
      onStatusChanged?.(res);
    } catch (err) {
      toast.error(
        extractApiError(err, "Unable to change user account status.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="inline-flex items-center gap-2">
        {targetUser.is_active !== false && (
          <Button
            variant="danger"
            size="sm"
            icon={UserX}
            onClick={() => setActionType("deactivate")}
          >
            Deactivate
          </Button>
        )}
        {targetUser.is_active !== true && (
          <Button
            variant="success"
            size="sm"
            icon={UserCheck}
            onClick={() => setActionType("reactivate")}
          >
            Reactivate
          </Button>
        )}
      </div>

      <ConfirmationDialog
        isOpen={Boolean(actionType)}
        onClose={() => setActionType(null)}
        onConfirm={handleConfirm}
        title={
          actionType === "deactivate"
            ? "Deactivate User Account"
            : "Reactivate User Account"
        }
        message={
          actionType === "deactivate"
            ? `Are you sure you want to deactivate "${targetUser.username}"? They will no longer be able to log in.`
            : `Are you sure you want to reactivate "${targetUser.username}"?`
        }
        confirmText={actionType === "deactivate" ? "Deactivate" : "Reactivate"}
        variant={actionType === "deactivate" ? "danger" : "success"}
        loading={loading}
      />
    </>
  );
};

export default UserStatusActions;
