import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Button } from "@reactive-resume/ui/components/button";
import { Input } from "@reactive-resume/ui/components/input";
import { Textarea } from "@reactive-resume/ui/components/textarea";
import { Label } from "@reactive-resume/ui/components/label";

type JDUploadFormProps = {
  onSuccess?: () => void;
};

export function JDUploadForm({ onSuccess }: JDUploadFormProps) {
  const queryClient = useQueryClient();

  const [, setScreenshotFile] = useState<File | null>(null);

  const createMutation = useMutation(
    orpc.jobDescription.create.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(orpc.jobDescription.list.queryOptions());
        onSuccess?.();
      },
    }),
  );

  const form = useForm({
    defaultValues: {
      title: "",
      company: "",
      jdText: "",
      jdUrl: "",
    },
    onSubmit: async ({ value }) => {
      await createMutation.mutateAsync({
        title: value.title,
        company: value.company || undefined,
        jdText: value.jdText,
        jdUrl: value.jdUrl || undefined,
      });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="space-y-6"
    >
      <form.Field name="title">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>职位名称 *</Label>
            <Input
              id={field.name}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如：前端工程师"
            />
          </div>
        )}
      </form.Field>

      <form.Field name="company">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>公司名称</Label>
            <Input
              id={field.name}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如：阿里巴巴"
            />
          </div>
        )}
      </form.Field>

      <form.Field name="jdUrl">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>JD 链接</Label>
            <Input
              id={field.name}
              type="url"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="https://..."
            />
          </div>
        )}
      </form.Field>

      <form.Field name="jdText">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>JD 描述 *</Label>
            <Textarea
              id={field.name}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="粘贴完整的岗位描述..."
              rows={10}
            />
          </div>
        )}
      </form.Field>

      <div>
        <Label>JD 截图（可选）</Label>
        <Input
          type="file"
          accept="image/*"
          onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
        />
      </div>

      <Button type="submit" disabled={createMutation.isPending}>
        {createMutation.isPending ? "上传中..." : "上传 JD"}
      </Button>
    </form>
  );
}
