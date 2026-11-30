import { useCallback, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Avatar, Button, EmptyState, Loading, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { colors, space } from "@/lib/theme";
import type { PublicUser } from "@/lib/types";

export default function Blocked() {
  const [users, setUsers] = useState<PublicUser[] | null>(null);
  const load = useCallback(() => {
    api.blocked().then(setUsers).catch(() => setUsers([]));
  }, []);
  useFocusEffect(load);

  if (users === null) return <Loading />;
  return (
    <FlatList
      data={users}
      keyExtractor={(u) => u.id}
      ListEmptyComponent={<EmptyState icon="happy-outline" title="You haven't blocked anyone" />}
      renderItem={({ item }) => (
        <View style={[ui.row, s.row]}>
          <Avatar emoji={item.profile_picture} name={item.display_name} size={40} />
          <Text style={s.name}>{item.display_name}</Text>
          <Button title="Unblock" variant="secondary" onPress={() => api.unblock(item.id).then(load)} />
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({
  row: {
    padding: space.lg, backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  name: { flex: 1, fontSize: 16, marginLeft: space.md, color: colors.text },
});
