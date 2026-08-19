import { api } from "./client";

export const listPosts = (userId, radius, coords) =>
  api.get("/posts", { user_id: userId, radius, lat: coords?.lat, lng: coords?.lng });

export const createPost = (userId, payload) => api.post("/posts", payload, { user_id: userId });

export const getPost = (postId) => api.get(`/posts/${postId}`);

export const updatePost = (postId, userId, payload) =>
  api.patch(`/posts/${postId}`, payload, { user_id: userId });

export const deletePost = (postId, userId) => api.delete(`/posts/${postId}`, { user_id: userId });

export const addComment = (postId, authorId, content) =>
  api.post(`/posts/${postId}/comments`, { author_id: authorId, content });

export const sharePost = (postId, userId) => api.post(`/posts/${postId}/share`, {}, { user_id: userId });

export const completePost = (postId, userId, { kudosUserId, stars } = {}) =>
  api.post(
    `/posts/${postId}/complete`,
    { kudos_user_id: kudosUserId, stars },
    { user_id: userId }
  );
