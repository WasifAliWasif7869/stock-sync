"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";

export function RolePreviewBanner({ roleLabel }: { roleLabel: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const exit = useMutation({
    mutationFn: () => api.delete("/api/auth/preview-role"),
    onSuccess: () => {
      queryClient.clear();
      router.replace("/dashboard");
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-warning/15 px-3 py-1.5 text-center text-xs font-medium text-warning"
    >
      <Eye className="size-3.5 shrink-0" />
      You are previewing the app as {roleLabel}.
      <Button
        size="sm"
        variant="outline"
        className="h-6 px-2 text-xs"
        disabled={exit.isPending}
        onClick={() => exit.mutate()}
      >
        Exit preview
      </Button>
    </div>
  );
}
