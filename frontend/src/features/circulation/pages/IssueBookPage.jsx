import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button, PageHeader } from "../../../components/common";
import IssueBookForm from "../components/IssueBookForm";

const IssueBookPage = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Issue Book"
        description="Issue an available physical book copy to an active student."
        breadcrumb={[
          { label: "Circulation", to: "/app/circulation" },
          { label: "Issue Book" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate("/app/circulation")}
          >
            Back to Circulation
          </Button>
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <IssueBookForm />
      </div>
    </div>
  );
};

export default IssueBookPage;
