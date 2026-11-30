import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ProfileHeader, PostList } from "@/components/ProfileView";
import { Card, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth, useMe } from "@/lib/auth";
import { colors, space } from "@/lib/theme";
import type { Post } from "@/lib/types";

export default function Profile() {
  const me = useMe();
  const { signOut, setUser } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);

  useFocusEffect(
    useCallback(() => {
      api.userPosts(me.id).then(setPosts).catch(() => {});
      api.me().then(setUser).catch(() => {});
    }, [me.id, setUser])
  );

  const confirmSignOut = () => {
    if (Platform.OS === "web") {
      signOut();
      return;
    }
    Alert.alert("Log out?", "You'll stop getting alerts on this phone until you log back in.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: signOut },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
      <ProfileHeader user={me} />

      <Card style={{ padding: 0, marginBottom: space.lg }}>
        <Row icon="create-outline" label="Edit profile and kids" onPress={() => router.push("/settings/edit-profile")} />
        <Row icon="ban-outline" label="Blocked parents" onPress={() => router.push("/settings/blocked")} />
        <Row icon="log-out-outline" label="Log out" onPress={confirmSignOut} />
        <Row icon="trash-outline" label="Delete account" danger onPress={() => router.push("/settings/delete-account")} last />
      </Card>

      <PostList posts={posts.filter((p) => !p.completed)} emptyText="You have no open requests." />
    </ScrollView>
  );
}

function Row({ icon, label, onPress, danger, last }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean; last?: boolean;
}) {
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [ui.row, s.row, !last && s.divider, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[s.label, { color }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { paddingHorizontal: space.lg, paddingVertical: 14 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { flex: 1, fontSize: 16, marginLeft: space.md },
});
