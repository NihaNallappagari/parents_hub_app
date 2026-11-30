import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { Redirect, router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { PostList, ProfileHeader } from "@/components/ProfileView";
import { Button, EmptyState, Loading } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { space } from "@/lib/theme";
import type { Post, PublicUser } from "@/lib/types";

export default function UserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.user(id).then(setUser).catch((e) => setError(e.message));
    api.userPosts(id).then(setPosts).catch(() => setPosts([]));
  }, [id]);
  useFocusEffect(load);

  if (id === me.id) return <Redirect href="/profile" />;
  if (error) return <EmptyState icon="person-outline" title="Parent not found" body={error} />;
  if (!user) return <Loading />;

  const toggleBlock = async () => {
    try {
      if (user.blocked_by_me) {
        await api.unblock(user.id);
        load();
        return;
      }
      const ok = await confirm(
        `Block ${user.display_name}?`,
        "You won't see each other's requests, and neither of you can message the other. They aren't told.",
        "Block"
      );
      if (!ok) return;
      await api.block(user.id);
      load();
      setPosts([]);
    } catch (e) {
      notify("Something went wrong", (e as Error).message);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
      <Stack.Screen options={{ title: user.display_name }} />
      <ProfileHeader user={user} />
      {!user.blocked_by_me && (
        <Button title={`Message ${user.display_name}`} icon="chatbubble-outline" onPress={() => router.push(`/chat/${user.id}`)} />
      )}
      <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm, marginBottom: space.xl }}>
        <Button
          title={user.blocked_by_me ? "Unblock" : "Block"}
          variant="secondary"
          icon="ban-outline"
          onPress={toggleBlock}
          style={{ flex: 1 }}
        />
        <Button
          title="Report"
          variant="secondary"
          icon="flag-outline"
          onPress={() => router.push({ pathname: "/report", params: { type: "user", id: user.id, name: user.display_name } })}
          style={{ flex: 1 }}
        />
      </View>
      {!user.blocked_by_me && <PostList posts={posts.filter((p) => !p.completed)} emptyText="No open requests right now." />}
    </ScrollView>
  );
}
