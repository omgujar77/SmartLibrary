import { z } from "zod";
import { formatDate } from "../../../utils/dateUtils";
import MetadataCrudPage from "../components/MetadataCrudPage";
import { authorService } from "../services/metadataService";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(150),
  email: z
    .string()
    .trim()
    .email("Enter a valid email.")
    .optional()
    .or(z.literal("")),
  biography: z.string().optional().or(z.literal("")),
});

const AuthorsPage = () => (
  <MetadataCrudPage
    title="Authors"
    description="Manage book authors and biographical details."
    entityName="Author"
    service={authorService}
    schema={schema}
    defaultValues={{ name: "", email: "", biography: "" }}
    fields={[
      {
        name: "name",
        label: "Author Name",
        required: true,
        placeholder: "e.g. Robert C. Martin",
      },
      {
        name: "email",
        label: "Email",
        type: "email",
        placeholder: "Optional contact email",
      },
      {
        name: "biography",
        label: "Biography",
        type: "textarea",
        placeholder: "Optional short biography",
      },
    ]}
    columns={[
      { key: "name", header: "Name" },
      {
        key: "email",
        header: "Email",
        render: (row) => row.email || "—",
      },
      {
        key: "created_at",
        header: "Created",
        render: (row) => formatDate(row.created_at),
      },
    ]}
  />
);

export default AuthorsPage;
