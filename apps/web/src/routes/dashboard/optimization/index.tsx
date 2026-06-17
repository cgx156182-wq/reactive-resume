import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Button } from "@reactive-resume/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@reactive-resume/ui/components/card";
import { Badge } from "@reactive-resume/ui/components/badge";
import { TrashIcon } from "@phosphor-icons/react";
export const Route = createFileRoute("/dashboard/optimization/")({
  component: OptimizationListPage,
});

function OptimizationListPage() {
  const queryClient = useQueryClient();
  
  const { data: tasks, isLoading } = useQuery(orpc.optimization.list.queryOptions());

  const deleteMutation = useMutation(
    orpc.optimization.delete.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(orpc.optimization.list.queryOptions());
      },
    }),
  );

  const executeMutation = useMutation(
    orpc.optimization.execute.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(orpc.optimization.list.queryOptions());
      },
    }),
  );

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      pending: "outline",
      processing: "secondary",
      completed: "default",
      failed: "destructive",
    };
    const labels: Record<string, string> = {
      pending: "等待中",
      processing: "处理中",
      completed: "已完成",
      failed: "失败",
    };
    return <Badge variant={variants[status] || "outline"}>{labels[status] || status}</Badge>;
  };

  if (isLoading) {
    return <div>加载中...</div>;
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">优化任务</h1>
        <Button>
          <Link to="/dashboard/optimization/create">创建优化任务</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tasks?.map((task) => (
          <Card key={task.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">优化任务</CardTitle>
                {getStatusBadge(task.status)}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-medium">源简历 ID:</span>{" "}
                  <span className="text-muted-foreground">{task.sourceResumeId}</span>
                </p>
                <p>
                  <span className="font-medium">JD ID:</span>{" "}
                  <span className="text-muted-foreground">{task.jobDescriptionId}</span>
                </p>
                {task.matchScore !== null && (
                  <p>
                    <span className="font-medium">匹配度:</span>{" "}
                    <span className="text-primary">{task.matchScore}%</span>
                  </p>
                )}
                <p>
                  <span className="font-medium">创建时间:</span>{" "}
                  <span className="text-muted-foreground">
                    {new Date(task.createdAt).toLocaleString("zh-CN")}
                  </span>
                </p>
              </div>
              <div className="mt-4 flex gap-2">
                {task.status === "pending" && (
                  <Button
                    size="sm"
                    onClick={() => executeMutation.mutate({ id: task.id })}
                    disabled={executeMutation.isPending}
                  >
                    执行优化
                  </Button>
                )}
                {task.optimizedResumeId && (
                  <Button size="sm" variant="outline">
                    <Link to="/builder/$resumeId" params={{ resumeId: task.optimizedResumeId }}>
                      查看结果
                    </Link>
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteMutation.mutate({ id: task.id })}
                >
                  <TrashIcon className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
