import { z } from "zod";
import { formatDate } from "../../../utils/dateUtils";
import MetadataCrudPage from "../components/MetadataCrudPage";
import { categoryService } from "../services/metadataService";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(100),
  description: z.string().optional().or(z.literal("")),
});

const CategoriesPage = () => (
  <MetadataCrudPage
    title="Categories"
    description="Organize books into subject categories."
    entityName="Category"
    service={categoryService}
    schema={schema}
    defaultValues={{ name: "", description: "" }}
    fields={[
      {
        name: "name",
        label: "Category Name",
        required: true,
        placeholder: "e.g. Computer Science",
      },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        placeholder: "Optional description",
      },
    ]}
    columns={[
      { key: "name", header: "Name" },
      {
        key: "description",
        header: "Description",
        render: (row) => row.description || "—",
      },
      {
        key: "created_at",
        header: "Created",
        render: (row) => formatDate(row.created_at),
      },
    ]}
  />
);

export default CategoriesPage;
