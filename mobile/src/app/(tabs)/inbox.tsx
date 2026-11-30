import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Avatar, EmptyState, ErrorText, Loading, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useUnread } from "@/lib/unread";
import { colors, space } from "@/lib/theme";
import type { Conversation } from "@/lib/types";

export default function Inbox() {
  const { refresh: refreshBadges } = useUnread();
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await api.conversations());
      setError("");
    } catch (e) {
      setError((e as Error).message);
      setItems((prev) => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      refreshBadges();
    }, [load, refreshBadges])
  );

  if (items === null) return <Loading />;

  return (
    <FlatList
      data={items}
      keyExtractor={(c) => c.user.id}
      ListHeaderComponent={error ? <View style={{ padding: space.lg }}><ErrorText>{error}</ErrorText></View> : undefined}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.accent}
        />
      }
      ListEmptyComponent={
        <EmptyState icon="chatbubbles-outline" title="No messages yet" body="Message a parent from their request or profile." />
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push(`/chat/${item.user.id}`)}
          style={({ pressed }) => [ui.row, s.row, pressed && { backgroundColor: colors.border }]}
        >
          <Avatar emoji={item.user.profile_picture} name={item.user.display_name} size={48} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <View style={ui.row}>
              <Text style={[s.name, item.unread > 0 && { fontWeight: "700" }]} numberOfLines={1}>
                {item.user.display_name}
              </Text>
              <Text style={s.time}>{timeAgo(item.last_message.created_at)}</Text>
            </View>
            <Text style={[s.preview, item.unread > 0 && { color: colors.text, fontWeight: "600" }]} numberOfLines={1}>
              {item.last_message.from_me ? "You: " : ""}
              {item.last_message.content}
            </Text>
          </View>
          {item.unread > 0 && (
            <View style={s.dot}>
              <Text style={s.dotText}>{item.unread}</Text>
            </View>
          )}
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  row: {
    paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  name: { flex: 1, fontSize: 16, color: colors.text, fontWeight: "500" },
  time: { fontSize: 12, color: colors.faint },
  preview: { fontSize: 14, color: colors.muted, marginTop: 2 },
  dot: {
    minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent,
    alignItems: "center", justifyContent: "center", marginLeft: space.sm, paddingHorizontal: 6,
  },
  dotText: { color: "#fff", fontSize: 12, fontWeight: "700" },
});
