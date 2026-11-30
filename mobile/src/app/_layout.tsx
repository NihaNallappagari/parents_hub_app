import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { LocationProvider } from "@/lib/location";
import { UnreadProvider } from "@/lib/unread";
import { listenForNotificationTaps } from "@/lib/push";
import { colors } from "@/lib/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { user, restoring } = useAuth();
  const signedIn = user !== null;

  useEffect(() => {
    if (signedIn) return listenForNotificationTaps();
  }, [signedIn]);

  if (restoring) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const stack = (
    <Stack
      screenOptions={{
        headerTintColor: colors.accentDark,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Protected guard={signedIn} redirectTo="/sign-in">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="post/new" options={{ presentation: "modal", title: "Ask for help" }} />
        <Stack.Screen name="post/[id]" options={{ title: "Request" }} />
        <Stack.Screen name="chat/[userId]" options={{ title: "" }} />
        <Stack.Screen name="user/[id]" options={{ title: "Parent" }} />
        <Stack.Screen name="report" options={{ presentation: "modal", title: "Report" }} />
        <Stack.Screen name="settings/edit-profile" options={{ title: "Edit profile" }} />
        <Stack.Screen name="settings/blocked" options={{ title: "Blocked parents" }} />
        <Stack.Screen name="settings/delete-account" options={{ title: "Delete account" }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" options={{ title: "Create account" }} />
        <Stack.Screen name="verify" options={{ title: "Verify email" }} />
      </Stack.Protected>
    </Stack>
  );

  if (!signedIn) return stack;
  return (
    <LocationProvider>
      <UnreadProvider>{stack}</UnreadProvider>
    </LocationProvider>
  );
}
