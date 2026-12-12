import { useState } from "react";
import { Button, Modal, Select } from "../../../components/common";

const STATUS_OPTIONS = [
  { value: "AVAILABLE", label: "Available" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "LOST", label: "Lost" },
  { value: "MAINTENANCE", label: "Under Maintenance" },
];

const CopyStatusModal = ({
  isOpen,
  onClose,
  copy = null,
  onSubmit,
  submitting = false,
}) => {
  const [selectedStatus, setSelectedStatus] = useState(null);

  const defaultStatus =
    copy?.status && copy.status !== "ISSUED" ? copy.status : "AVAILABLE";
  const currentStatus = selectedStatus ?? defaultStatus;

  const handleClose = () => {
    setSelectedStatus(null);
    onClose?.();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(currentStatus);
    setSelectedStatus(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : handleClose}
      title="Update Copy Status"
      description={
        copy ? `Accession #: ${copy.accession_number}` : undefined
      }
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Status"
          options={STATUS_OPTIONS}
          value={currentStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          helperText="Issued copies cannot be manually updated here."
        />
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Update Status
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CopyStatusModal;
