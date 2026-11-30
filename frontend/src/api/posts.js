import { api } from "./client";

// Who's asking comes from the session token, never from a parameter.
export const listPosts = (radius, coords) =>
  api.get("/posts", { radius, lat: coords?.lat, lng: coords?.lng });

export const listUserPosts = (authorId) => api.get("/posts", { author_id: authorId });

export const createPost = (payload) => api.post("/posts", payload);

export const getPost = (postId) => api.get(`/posts/${postId}`);

export const updatePost = (postId, payload) => api.patch(`/posts/${postId}`, payload);

export const deletePost = (postId) => api.delete(`/posts/${postId}`);

export const addComment = (postId, content) => api.post(`/posts/${postId}/comments`, { content });

export const sharePost = (postId) => api.post(`/posts/${postId}/share`);

export const completePost = (postId, { kudosUserId, stars } = {}) =>
  api.post(`/posts/${postId}/complete`, { kudos_user_id: kudosUserId, stars });
