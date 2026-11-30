import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, Card, styles as ui } from "./ui";
import { PostCard } from "./PostCard";
import { kidsLabel } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { Post, PublicUser } from "@/lib/types";

/** The profile header + a parent's open requests, shared by "my profile" and other parents' profiles. */
export function ProfileHeader({ user }: { user: PublicUser }) {
  return (
    <Card style={{ alignItems: "center", marginBottom: space.lg }}>
      <Avatar emoji={user.profile_picture} name={user.display_name} size={72} />
      <Text style={s.name}>{user.display_name}</Text>
      <Text style={s.meta}>
        {user.location.city}, {user.location.state}
      </Text>
      {user.kids.length > 0 && <Text style={s.meta}>{kidsLabel(user.kids)}</Text>}
      <View style={[ui.row, { marginTop: space.md, gap: space.xl }]}>
        <View style={s.stat}>
          <View style={ui.row}>
            <Ionicons name="star" size={16} color={colors.star} />
            <Text style={s.statNum}> {user.trust_score.toFixed(1)}</Text>
          </View>
          <Text style={s.statLabel}>trust score</Text>
        </View>
        <View style={s.stat}>
          <View style={ui.row}>
            <Ionicons name="trophy" size={16} color={colors.star} />
            <Text style={s.statNum}> {user.kudos_count}</Text>
          </View>
          <Text style={s.statLabel}>kudos</Text>
        </View>
      </View>
    </Card>
  );
}

export function PostList({ posts, emptyText }: { posts: Post[]; emptyText: string }) {
  return (
    <View>
      <Text style={s.section}>Open requests</Text>
      {posts.length === 0 ? <Text style={s.empty}>{emptyText}</Text> : posts.map((p) => <PostCard key={p.id} post={p} />)}
    </View>
  );
}

const s = StyleSheet.create({
  name: { fontSize: 22, fontWeight: "700", color: colors.text, marginTop: space.md },
  meta: { fontSize: 14, color: colors.muted, marginTop: 2 },
  stat: { alignItems: "center" },
  statNum: { fontSize: 18, fontWeight: "700", color: colors.text },
  statLabel: { fontSize: 12, color: colors.muted },
  section: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: space.md },
  empty: { fontSize: 14, color: colors.muted, marginBottom: space.lg },
});
