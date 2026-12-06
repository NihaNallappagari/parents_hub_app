import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, PriorityBadge, styles as ui } from "./ui";
import { colors, space } from "@/lib/theme";
import { distanceLabel, expiresIn, timeAgo } from "@/lib/format";
import type { Post } from "@/lib/types";

/** How many of the latest comments a feed card shows; the rest are on the request's page. */
const PREVIEW_COMMENTS = 3;

export function PostCard({ post }: { post: Post }) {
  const distance = distanceLabel(post.distance_miles);
  const latest = post.comments.slice(-PREVIEW_COMMENTS);
  const hidden = post.comments.length - latest.length;
  return (
    <Pressable
      onPress={() => router.push(`/post/${post.id}`)}
      style={({ pressed }) => [ui.card, s.card, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={`${post.priority} request from ${post.author.display_name}: ${post.content}`}
    >
      <View style={[ui.row, { marginBottom: space.sm }]}>
        <Avatar emoji={post.author.profile_picture} name={post.author.display_name} size={36} />
        <View style={{ flex: 1, marginLeft: space.sm }}>
          <Text style={s.name}>{post.author.display_name}</Text>
          <Text style={s.meta}>
            {[distance, timeAgo(post.created_at)].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <PriorityBadge priority={post.priority} />
      </View>

      <Text style={s.content} numberOfLines={4}>
        {post.content}
      </Text>

      {post.tags.length > 0 && (
        <View style={[ui.row, { flexWrap: "wrap", marginTop: space.sm, gap: 6 }]}>
          {post.tags.map((t, i) => (
            <Text key={i} style={s.tag}>#{t}</Text>
          ))}
        </View>
      )}

      <View style={[ui.row, s.footer]}>
        {post.completed ? (
          <Text style={[s.footerText, { color: colors.success }]}>✓ Resolved</Text>
        ) : (
          <Text style={s.footerText}>{expiresIn(post.expires_at)}</Text>
        )}
        <View style={{ flex: 1 }} />
        {post.helpers.length > 0 && (
          <View style={[ui.row, { marginRight: space.md }]}>
            <Ionicons name="hand-left" size={14} color={colors.accent} />
            <Text style={[s.footerText, { color: colors.accent, marginLeft: 4 }]}>{post.helpers.length} can help</Text>
          </View>
        )}
        <Ionicons name="chatbubble-outline" size={14} color={colors.muted} />
        <Text style={[s.footerText, { marginLeft: 4 }]}>{post.comments.length}</Text>
      </View>

      {latest.length > 0 && (
        <View style={s.comments}>
          {hidden > 0 && (
            <Text style={s.viewAll}>
              View all {post.comments.length} comments
            </Text>
          )}
          {latest.map((c) => (
            <View key={c.id} style={s.comment}>
              <Text style={s.commentText} numberOfLines={2}>
                <Text style={s.commentAuthor}>{c.author.display_name} </Text>
                {c.content}
              </Text>
              <Text style={s.commentTime}>{timeAgo(c.created_at)}</Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { marginBottom: space.md },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 1 },
  content: { fontSize: 16, color: colors.text, lineHeight: 22 },
  tag: { fontSize: 13, color: colors.accentDark },
  footer: { marginTop: space.md, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  footerText: { fontSize: 13, color: colors.muted },
  comments: { marginTop: space.sm, gap: space.sm },
  viewAll: { fontSize: 13, color: colors.muted, fontWeight: "500" },
  comment: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  commentText: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.text },
  commentAuthor: { fontWeight: "600" },
  commentTime: { fontSize: 12, color: colors.muted, marginTop: 1 },
});
