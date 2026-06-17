import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Button } from "@reactive-resume/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@reactive-resume/ui/components/card";
import { ArrowLeftIcon, PlayIcon } from "@phosphor-icons/react";

export const Route = createFileRoute("/dashboard/optimization/create")({
  component: CreateOptimizationPage,
});

function CreateOptimizationPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: resumes } = useQuery(orpc.resume.list.queryOptions());

  const { data: jds } = useQuery(orpc.jobDescription.list.queryOptions());

  const createMutation = useMutation(
    orpc.optimization.create.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(orpc.optimization.list.queryOptions());
        navigate({ to: "/dashboard/optimization" });
      },
    }),
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const sourceResumeId = formData.get("sourceResumeId") as string;
    const jobDescriptionId = formData.get("jobDescriptionId") as string;
    
    if (sourceResumeId && jobDescriptionId) {
      createMutation.mutate({ sourceResumeId, jobDescriptionId });
    }
  };

  return (
    <div className="container mx-auto max-w-2xl p-6">
      <Button variant="ghost" className="mb-4">
        <Link to="/dashboard/optimization" className="flex items-center">
          <ArrowLeftIcon className="mr-2 h-4 w-4" />
          返回
        </Link>
      </Button>

      <h1 className="mb-6 text-2xl font-bold">创建优化任务</h1>

      <Card>
        <CardHeader>
          <CardTitle>选择简历和 JD</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="mb-2 block font-medium">选择简历</label>
              <select
                name="sourceResumeId"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2"
              >
                <option value="">请选择简历...</option>
                {resumes?.map((resume) => (
                  <option key={resume.id} value={resume.id}>
                    {resume.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block font-medium">选择 JD</label>
              <select
                name="jobDescriptionId"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2"
              >
                <option value="">请选择 JD...</option>
                {jds?.map((jd) => (
                  <option key={jd.id} value={jd.id}>
                    {jd.title} {jd.company ? `- ${jd.company}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" disabled={createMutation.isPending}>
              <PlayIcon className="mr-2 h-4 w-4" />
              {createMutation.isPending ? "创建中..." : "创建任务"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
