import { z } from "zod";
import { formatDate } from "../../../utils/dateUtils";
import MetadataCrudPage from "../components/MetadataCrudPage";
import { publisherService } from "../services/metadataService";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(150),
  email: z
    .string()
    .trim()
    .email("Enter a valid email.")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(15).optional().or(z.literal("")),
  website: z
    .string()
    .trim()
    .url("Enter a valid URL (e.g. https://example.com).")
    .optional()
    .or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
});

const PublishersPage = () => (
  <MetadataCrudPage
    title="Publishers"
    description="Manage book publishers and contact details."
    entityName="Publisher"
    service={publisherService}
    schema={schema}
    defaultValues={{
      name: "",
      email: "",
      phone: "",
      website: "",
      address: "",
    }}
    fields={[
      {
        name: "name",
        label: "Publisher Name",
        required: true,
        placeholder: "e.g. O'Reilly Media",
      },
      {
        name: "email",
        label: "Email",
        type: "email",
        placeholder: "Optional email",
      },
      {
        name: "phone",
        label: "Phone",
        placeholder: "Optional phone number",
      },
      {
        name: "website",
        label: "Website",
        type: "url",
        placeholder: "https://example.com",
      },
      {
        name: "address",
        label: "Address",
        type: "textarea",
        placeholder: "Optional address",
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
        key: "phone",
        header: "Phone",
        render: (row) => row.phone || "—",
      },
      {
        key: "created_at",
        header: "Created",
        render: (row) => formatDate(row.created_at),
      },
    ]}
  />
);

export default PublishersPage;
