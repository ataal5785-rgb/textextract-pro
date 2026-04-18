import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createActor } from "../backend";
import type { ExtractionSession } from "../types";

export function useListSessions(limit = 20) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<ExtractionSession[]>({
    queryKey: ["sessions", limit],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listSessions(BigInt(limit));
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetSession(id: bigint | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<ExtractionSession | null>({
    queryKey: ["session", id?.toString()],
    queryFn: async () => {
      if (!actor || id === null) return null;
      return actor.getSession(id);
    },
    enabled: !!actor && !isFetching && id !== null,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.status === "processing" || data?.status === "pending") {
        return 2000;
      }
      return false;
    },
  });
}

export function useCreateSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      fileBlob,
      filename,
      mimeType,
    }: {
      fileBlob: Parameters<
        NonNullable<typeof actor>["createExtractionSession"]
      >[0];
      filename: string;
      mimeType: string;
    }) => {
      if (!actor) throw new Error("Actor not ready");
      return actor.createExtractionSession(fileBlob, filename, mimeType);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}

export function useSaveCorrectedText() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      correctedText,
    }: {
      id: bigint;
      correctedText: string;
    }) => {
      if (!actor) throw new Error("Actor not ready");
      return actor.saveCorrectedText(id, correctedText);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["session", variables.id.toString()],
      });
    },
  });
}

export function useDeleteSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: bigint) => {
      if (!actor) throw new Error("Actor not ready");
      return actor.deleteSession(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}
