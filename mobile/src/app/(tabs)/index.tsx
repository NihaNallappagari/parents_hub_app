import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PostCard } from "@/components/PostCard";
import { Chip, EmptyState, ErrorText, Loading } from "@/components/ui";
import { api } from "@/lib/api";
import { useLocation } from "@/lib/location";
import { colors, radius as r, space } from "@/lib/theme";
import type { Post, Stats } from "@/lib/types";

const RADII = [5, 10, 25, 50];

export default function Feed() {
  const { coords, status, turnOn } = useLocation();
  const [radius, setRadius] = useState(25);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([api.feed(radius, coords), api.stats(radius, coords)]);
      setPosts(p);
      setStats(s);
      setError("");
    } catch (e) {
      setError((e as Error).message);
      setPosts((prev) => prev ?? []);
    }
  }, [radius, coords]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const header = (
    <View>
      {stats && (
        <View style={s.stats}>
          <View style={s.stat}>
            <Text style={s.statNum}>{stats.parents_nearby}</Text>
            <Text style={s.statLabel}>parents nearby</Text>
          </View>
          <View style={s.stat}>
            <Text style={s.statNum}>{stats.open_posts}</Text>
            <Text style={s.statLabel}>open requests</Text>
          </View>
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.sm }}>
        {RADII.map((m) => (
          <Chip key={m} label={`${m} mi`} selected={radius === m} onPress={() => setRadius(m)} />
        ))}
      </ScrollView>
      {status === "denied" && (
        <View style={s.locationBox}>
          <Ionicons name="location-outline" size={18} color={colors.accentDark} />
          <Text style={s.locationNote}>Location is off, so distances are from your home address.</Text>
          <Pressable onPress={turnOn} style={s.locationButton} accessibilityRole="button" accessibilityLabel="Turn on location">
            <Text style={s.locationButtonText}>Turn on</Text>
          </Pressable>
        </View>
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {posts === null ? (
        <Loading />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <PostCard post={item} />}
          contentContainerStyle={{ padding: space.lg, paddingBottom: 100 }}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <EmptyState
              icon="sunny-outline"
              title="All quiet nearby"
              body={`No open requests within ${radius} miles. Need something? Tap + to ask.`}
            />
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        />
      )}
      <Pressable
        style={({ pressed }) => [s.fab, pressed && { opacity: 0.85 }]}
        onPress={() => router.push("/post/new")}
        accessibilityRole="button"
        accessibilityLabel="Ask for help"
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: space.md, marginBottom: space.md },
  stat: {
    flex: 1, backgroundColor: colors.accentSoft, borderRadius: r.lg, padding: space.md,
  },
  statNum: { fontSize: 22, fontWeight: "700", color: colors.accentDark },
  statLabel: { fontSize: 13, color: colors.accentDark },
  locationBox: {
    flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: colors.card,
    borderRadius: r.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
    paddingVertical: space.sm, paddingHorizontal: space.md, marginBottom: space.sm,
  },
  locationNote: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.muted },
  locationButton: { backgroundColor: colors.accent, borderRadius: r.pill, paddingVertical: 6, paddingHorizontal: space.md },
  locationButtonText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  fab: {
    position: "absolute", right: 20, bottom: 24, width: 60, height: 60, borderRadius: 30,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
});
