import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { communityService } from '@/features/community/community-service'
import type {
  CommunityPostKind,
  CommunityReaction,
  CreateCommunityPostInput,
  UpdateCommunityPostInput,
} from '@/features/community/community-types'

export const communityKeys = {
  all: ['community'] as const,
  posts: () => ['community', 'posts'] as const,
}

export function useCommunityPosts(kind?: CommunityPostKind) {
  return useQuery({
    queryKey: [...communityKeys.posts(), kind ?? 'ALL'],
    queryFn: () => communityService.getPosts(kind),
  })
}

export function useCommunityActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: communityKeys.posts() })
  return {
    createPost: useMutation({
      mutationFn: (input: CreateCommunityPostInput) => communityService.createPost(input),
      onSuccess: refresh,
    }),
    updatePost: useMutation({
      mutationFn: (input: UpdateCommunityPostInput & { postId: string }) =>
        communityService.updatePost(input.postId, {
          content: input.content,
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.kind !== undefined ? { kind: input.kind } : {}),
          ...(input.clubId !== undefined ? { clubId: input.clubId } : {}),
          ...(input.mediaUrl !== undefined ? { mediaUrl: input.mediaUrl } : {}),
        }),
      onSuccess: refresh,
    }),
    toggleLike: useMutation({
      mutationFn: (input: string | { postId: string; reaction?: CommunityReaction }) =>
        typeof input === 'string'
          ? communityService.toggleLike(input)
          : communityService.toggleLike(input.postId, input.reaction),
      onSuccess: refresh,
    }),
    addComment: useMutation({
      mutationFn: (input: { postId: string; authorName: string; content: string }) =>
        communityService.addComment(input.postId, input.authorName, input.content),
      onSuccess: refresh,
    }),
    deletePost: useMutation({
      mutationFn: (postId: string) => communityService.deletePost(postId),
      onSuccess: refresh,
    }),
  }
}
