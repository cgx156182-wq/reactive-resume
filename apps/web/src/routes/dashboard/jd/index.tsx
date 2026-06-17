import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Button } from "@reactive-resume/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@reactive-resume/ui/components/card";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";

export const Route = createFileRoute("/dashboard/jd/")({
  component: JDListPage,
});

function JDListPage() {
  const queryClient = useQueryClient();
  
  const { data: jdList, isLoading } = useQuery(orpc.jobDescription.list.queryOptions());

  const deleteMutation = useMutation(
    orpc.jobDescription.delete.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(orpc.jobDescription.list.queryOptions());
      },
    }),
  );

  if (isLoading) {
    return <div>加载中...</div>;
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">岗位 JD 管理</h1>
        <Button>
          <Link to="/dashboard/jd/upload">
            <PlusIcon className="mr-2 h-4 w-4" />
            上传新 JD
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {jdList?.map((jd) => (
          <Card key={jd.id}>
            <CardHeader>
              <CardTitle>{jd.title}</CardTitle>
              {jd.company && (
                <p className="text-sm text-muted-foreground">{jd.company}</p>
              )}
            </CardHeader>
            <CardContent>
              <p className="mb-4 line-clamp-3 text-sm text-muted-foreground">
                {jd.jdText}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteMutation.mutate({ id: jd.id })}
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
