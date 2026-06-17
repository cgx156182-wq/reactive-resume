import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { JDUploadForm } from "@/features/jd/components/upload-form";

export const Route = createFileRoute("/dashboard/jd/upload")({
  component: JDUploadPage,
});

function JDUploadPage() {
  const navigate = useNavigate();

  return (
    <div className="container mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-2xl font-bold">上传岗位 JD</h1>
      <JDUploadForm onSuccess={() => navigate({ to: "/dashboard/jd" })} />
    </div>
  );
}
