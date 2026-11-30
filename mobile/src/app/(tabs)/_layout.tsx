import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useUnread } from "@/lib/unread";
import { colors } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;
function icon(name: IconName) {
  return function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };
}
const badge = (n: number) => (n > 0 ? (n > 99 ? "99+" : n) : undefined);

export default function TabsLayout() {
  const { alerts, messages } = useUnread();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        headerTitleStyle: { color: colors.text },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Nearby", tabBarIcon: icon("location") }} />
      <Tabs.Screen name="inbox" options={{ title: "Messages", tabBarIcon: icon("chatbubbles"), tabBarBadge: badge(messages) }} />
      <Tabs.Screen name="alerts" options={{ title: "Alerts", tabBarIcon: icon("notifications"), tabBarBadge: badge(alerts) }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon("person-circle") }} />
    </Tabs>
  );
}
