import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from "react-native";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, Button, Card, EmptyState, Loading, PriorityBadge, Stars, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { distanceLabel, expiresIn, timeAgo } from "@/lib/format";
import { colors, radius as r, space } from "@/lib/theme";
import type { Post, PublicUser } from "@/lib/types";

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [kudosFor, setKudosFor] = useState<PublicUser | null>(null);

  const load = useCallback(() => {
    api.post(id).then(setPost).catch((e) => setError(e.message));
  }, [id]);
  useFocusEffect(load);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify("Something went wrong", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <EmptyState icon="alert-circle-outline" title="Request not found" body={error} />;
  if (!post) return <Loading />;

  const isAuthor = post.author.id === me.id;
  const open = !post.completed;

  const share = () =>
    run(async () => {
      const url = Linking.createURL(`/post/${post.id}`);
      const result = await Share.share({ message: `A parent near me needs help on ParentsHub: "${post.content}" ${url}` });
      if (result.action === Share.sharedAction) await api.share(post.id);
    });

  const sendComment = () =>
    run(async () => {
      const c = await api.comment(post.id, comment.trim());
      setPost({ ...post, comments: [...post.comments, c] });
      setComment("");
    });

  const toggleHelp = () =>
    run(async () => {
      if (post.i_can_help) {
        const ok = await confirm("Can't help after all?", `We'll let ${post.author.display_name} know so they can ask someone else.`, "Withdraw");
        if (ok) setPost(await api.withdrawHelp(post.id));
      } else {
        setPost(await api.offerHelp(post.id));
      }
    });

  const resolve = () =>
    run(async () => {
      const ok = await confirm("Mark as resolved?", "Nobody will be able to comment or offer help after this.", "Resolve", false);
      if (ok) setPost(await api.complete(post.id, null, 5));
    });

  const remove = () =>
    run(async () => {
      if (await confirm("Delete this request?", "This can't be undone.", "Delete")) {
        await api.deletePost(post.id);
        router.back();
      }
    });

  const menu = async () => {
    if (isAuthor) return;
    router.push({ pathname: "/report", params: { type: "post", id: post.id, name: post.author.display_name } });
  };

  // Parents the author can thank: everyone who offered help or commented, once each.
  const thankable: PublicUser[] = [];
  for (const u of [...post.helpers, ...post.comments.map((c) => c.author)]) {
    if (u.id !== me.id && !thankable.some((t) => t.id === u.id)) thankable.push(u);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          headerRight: () =>
            isAuthor ? null : (
              <Pressable onPress={menu} hitSlop={12} accessibilityLabel="Report this request">
                <Ionicons name="flag-outline" size={22} color={colors.muted} />
              </Pressable>
            ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Pressable style={ui.row} onPress={() => !isAuthor && router.push(`/user/${post.author.id}`)}>
            <Avatar emoji={post.author.profile_picture} name={post.author.display_name} size={44} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={s.name}>{post.author.display_name}</Text>
              <Text style={s.meta}>
                {[distanceLabel(post.distance_miles), `★ ${post.author.trust_score.toFixed(1)}`, timeAgo(post.created_at)]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
          </Pressable>

          <View style={{ marginTop: space.md }}>
            <PriorityBadge priority={post.priority} />
          </View>
          <Text style={s.content}>{post.content}</Text>
          {post.tags.length > 0 && <Text style={s.tags}>{post.tags.map((t) => `#${t}`).join("  ")}</Text>}
          <Text style={s.meta}>
            {post.completed ? "✓ Resolved" : expiresIn(post.expires_at)}
            {post.age_range ? ` · for parents of kids ${post.age_range[0]}–${post.age_range[1]}` : ""}
          </Text>
          {post.kudos && (
            <View style={[ui.row, s.kudos]}>
              <Ionicons name="trophy" size={16} color={colors.star} />
              <Text style={{ marginLeft: 6, color: colors.text }}>
                Kudos to {post.kudos.display_name}
                {post.kudos_stars ? ` · ${"★".repeat(post.kudos_stars)}` : ""}
              </Text>
            </View>
          )}

          {!isAuthor && open && (
            <View style={{ marginTop: space.lg, gap: space.sm }}>
              {post.i_can_help ? (
                <View style={[ui.row, s.offered]}>
                  <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                  <Text style={s.offeredText}>You offered to help. {post.author.display_name} was notified.</Text>
                  <Pressable onPress={toggleHelp} hitSlop={8} disabled={busy}>
                    <Text style={s.withdraw}>Withdraw</Text>
                  </Pressable>
                </View>
              ) : (
                <Button title="I can help" icon="hand-left" onPress={toggleHelp} loading={busy} />
              )}
              <Button title={`Message ${post.author.display_name}`} variant="secondary" icon="chatbubble-outline" onPress={() => router.push(`/chat/${post.author.id}`)} />
            </View>
          )}

          <View style={[ui.row, { marginTop: space.md, gap: space.lg }]}>
            <Pressable onPress={share} style={ui.row} hitSlop={8}>
              <Ionicons name="share-outline" size={18} color={colors.muted} />
              <Text style={s.action}>Share{post.shares ? ` (${post.shares})` : ""}</Text>
            </Pressable>
            {isAuthor && open && (
              <Pressable onPress={() => router.push({ pathname: "/post/new", params: { id: post.id } })} style={ui.row} hitSlop={8}>
                <Ionicons name="create-outline" size={18} color={colors.muted} />
                <Text style={s.action}>Edit</Text>
              </Pressable>
            )}
            {isAuthor && (
              <Pressable onPress={remove} style={ui.row} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
                <Text style={[s.action, { color: colors.danger }]}>Delete</Text>
              </Pressable>
            )}
          </View>
        </Card>

        {isAuthor && (
          <Card style={{ marginTop: space.lg }}>
            <Text style={s.section}>{post.helpers.length ? `${post.helpers.length} can help` : "No offers yet"}</Text>
            {post.helpers.length === 0 && open && (
              <Text style={s.meta}>Nearby parents have been notified. Offers will show up here.</Text>
            )}
            {post.helpers.map((h) => (
              <View key={h.id} style={[ui.row, s.helper]}>
                <Pressable style={[ui.row, { flex: 1 }]} onPress={() => router.push(`/user/${h.id}`)}>
                  <Avatar emoji={h.profile_picture} name={h.display_name} size={36} />
                  <View style={{ marginLeft: space.sm, flex: 1 }}>
                    <Text style={s.name}>{h.display_name}</Text>
                    <Text style={s.meta}>★ {h.trust_score.toFixed(1)} · {h.kudos_count} kudos · {timeAgo(h.offered_at)}</Text>
                  </View>
                </Pressable>
                <Pressable onPress={() => router.push(`/chat/${h.id}`)} hitSlop={8} style={s.iconBtn} accessibilityLabel={`Message ${h.display_name}`}>
                  <Ionicons name="chatbubble" size={18} color={colors.accent} />
                </Pressable>
              </View>
            ))}
            {open && (
              <View style={{ marginTop: space.md, gap: space.sm }}>
                {thankable.length > 0 && (
                  <Text style={s.meta}>Got the help you needed? Thank the parent who helped:</Text>
                )}
                {thankable.map((u) => (
                  <Button key={u.id} title={`Give kudos to ${u.display_name}`} icon="trophy-outline" variant="secondary" onPress={() => setKudosFor(u)} />
                ))}
                <Button title="Mark resolved without kudos" variant="ghost" onPress={resolve} />
              </View>
            )}
          </Card>
        )}

        <Text style={[s.section, { marginTop: space.xl }]}>Comments</Text>
        {post.comments.length === 0 && <Text style={s.meta}>No comments yet.</Text>}
        {post.comments.map((c) => (
          <View key={c.id} style={[ui.row, s.comment]}>
            <Avatar emoji={c.author.profile_picture} name={c.author.display_name} size={32} />
            <View style={{ flex: 1, marginLeft: space.sm }}>
              <Text style={s.commentAuthor}>
                {c.author.display_name} <Text style={s.meta}>· {timeAgo(c.created_at)}</Text>
              </Text>
              <Text style={s.commentText}>{c.content}</Text>
            </View>
            {c.author.id !== me.id && (
              <Pressable
                hitSlop={8}
                accessibilityLabel="Report comment"
                onPress={() => router.push({ pathname: "/report", params: { type: "comment", id: c.id, name: c.author.display_name } })}
              >
                <Ionicons name="ellipsis-horizontal" size={16} color={colors.faint} />
              </Pressable>
            )}
          </View>
        ))}
      </ScrollView>

      {open && (
        <View style={[ui.row, s.composer]}>
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Add a comment…"
            placeholderTextColor={colors.faint}
            style={s.composerInput}
            multiline
            maxLength={1000}
          />
          <Pressable onPress={sendComment} disabled={!comment.trim() || busy} style={[s.send, (!comment.trim() || busy) && { opacity: 0.4 }]} accessibilityLabel="Send comment">
            <Ionicons name="send" size={18} color="#fff" />
          </Pressable>
        </View>
      )}

      <KudosModal
        user={kudosFor}
        onClose={() => setKudosFor(null)}
        onGive={(stars) =>
          run(async () => {
            setPost(await api.complete(post.id, kudosFor!.id, stars));
            setKudosFor(null);
          })
        }
      />
    </KeyboardAvoidingView>
  );
}

function KudosModal({ user, onClose, onGive }: { user: PublicUser | null; onClose: () => void; onGive: (stars: number) => void }) {
  const [stars, setStars] = useState(5);
  return (
    <Modal visible={!!user} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={[s.section, { textAlign: "center" }]}>Kudos to {user?.display_name} 🏆</Text>
          <Text style={[s.meta, { textAlign: "center", marginBottom: space.lg }]}>
            How did it go? Your rating builds their trust score. This also marks your request resolved.
          </Text>
          <View style={{ alignItems: "center", marginBottom: space.lg }}>
            <Stars value={stars} onChange={setStars} size={36} />
          </View>
          <Button title="Give kudos" onPress={() => onGive(stars)} />
          <Button title="Cancel" variant="ghost" onPress={onClose} style={{ marginTop: space.sm }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  content: { fontSize: 18, color: colors.text, lineHeight: 26, marginVertical: space.md },
  tags: { fontSize: 14, color: colors.accentDark, marginBottom: space.sm },
  kudos: { marginTop: space.md, backgroundColor: "#fef3c7", padding: space.sm, borderRadius: r.sm },
  action: { marginLeft: 6, color: colors.muted, fontSize: 14 },
  offered: { backgroundColor: "#f0fdf4", borderRadius: r.md, padding: space.md, gap: space.sm },
  offeredText: { flex: 1, fontSize: 14, color: colors.text },
  withdraw: { fontSize: 14, color: colors.danger, fontWeight: "600" },
  section: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: space.sm },
  helper: { paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  iconBtn: { padding: space.sm, backgroundColor: colors.accentSoft, borderRadius: r.pill },
  comment: { alignItems: "flex-start", paddingVertical: space.sm },
  commentAuthor: { fontSize: 14, fontWeight: "600", color: colors.text },
  commentText: { fontSize: 15, color: colors.text, marginTop: 2, lineHeight: 21 },
  composer: {
    padding: space.sm, paddingHorizontal: space.md, backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: space.sm,
  },
  composerInput: {
    flex: 1, maxHeight: 120, backgroundColor: colors.bg, borderRadius: 20,
    paddingHorizontal: space.md, paddingVertical: 10, fontSize: 15, color: colors.text,
  },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: space.xl },
  sheet: { backgroundColor: colors.card, borderRadius: r.lg, padding: space.xl },
});
