import { useCallback, useLayoutEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { EmptyState, ErrorText, Loading, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { routeForNotification } from "@/lib/push";
import { useUnread } from "@/lib/unread";
import { colors, space } from "@/lib/theme";
import type { AppNotification, NotificationType } from "@/lib/types";

const ICONS: Record<NotificationType, { name: keyof typeof Ionicons.glyphMap; color: string }> = {
  new_post: { name: "location", color: colors.accent },
  comment: { name: "chatbubble", color: "#2563eb" },
  help_offer: { name: "hand-left", color: colors.success },
  help_withdrawn: { name: "hand-left-outline", color: colors.muted },
  share: { name: "share-social", color: "#7c3aed" },
  kudos: { name: "trophy", color: colors.star },
  message: { name: "mail", color: "#0891b2" },
};

export default function Alerts() {
  const navigation = useNavigation();
  const { refresh: refreshBadges } = useUnread();
  // Message alerts live in the Messages tab, so they're left out here.
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await api.notifications()).filter((n) => n.type !== "message"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
      setItems((prev) => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const markAll = useCallback(async () => {
    await api.markAllRead().catch(() => {});
    setItems((prev) => prev?.map((n) => ({ ...n, read: true })) ?? prev);
    refreshBadges();
  }, [refreshBadges]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={markAll} hitSlop={12} style={{ marginRight: space.lg }}>
          <Text style={{ color: colors.accent, fontWeight: "600" }}>Mark all read</Text>
        </Pressable>
      ),
    });
  }, [navigation, markAll]);

  const open = async (n: AppNotification) => {
    if (!n.read) {
      api.markRead(n.id).then(refreshBadges).catch(() => {});
      setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? prev);
    }
    const route = routeForNotification(n);
    if (route) router.push(route as never);
  };

  if (items === null) return <Loading />;

  return (
    <FlatList
      data={items}
      keyExtractor={(n) => n.id}
      ListHeaderComponent={error ? <View style={{ padding: space.lg }}><ErrorText>{error}</ErrorText></View> : undefined}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            refreshBadges();
            setRefreshing(false);
          }}
          tintColor={colors.accent}
        />
      }
      ListEmptyComponent={<EmptyState icon="notifications-outline" title="No alerts yet" body="You'll hear here when parents nearby need help or reply to you." />}
      renderItem={({ item }) => {
        const icon = ICONS[item.type] ?? ICONS.new_post;
        return (
          <Pressable
            onPress={() => open(item)}
            style={({ pressed }) => [ui.row, s.row, !item.read && s.unread, pressed && { opacity: 0.8 }]}
          >
            <View style={[s.icon, { backgroundColor: icon.color + "22" }]}>
              <Ionicons name={icon.name} size={18} color={icon.color} />
            </View>
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[s.text, !item.read && { fontWeight: "600" }]}>{item.content}</Text>
              <Text style={s.time}>{timeAgo(item.created_at)}</Text>
            </View>
            {!item.read && <View style={s.dot} />}
          </Pressable>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  row: {
    paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  unread: { backgroundColor: "#f0fdfa" },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  text: { fontSize: 15, color: colors.text, lineHeight: 20 },
  time: { fontSize: 12, color: colors.faint, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginLeft: space.sm },
});
