import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { router } from "expo-router";
import { api } from "./api";

// Show notifications as banners even while the app is open.
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Asks for notification permission, gets this device's Expo push token and gives it
 * to the backend. Returns the token, or null when push isn't available (web, a
 * simulator, permission denied, or no Expo project id configured yet).
 */
export async function registerForPush(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;

  if (Platform.OS === "android") {
    // AndroidImportance is a re-exported enum the eslint import plugin can't follow.
    /* eslint-disable import/namespace */
    await Notifications.setNotificationChannelAsync("default", {
      name: "Activity",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    // Emergency Medical requests use their own channel so parents can let them through Do Not Disturb.
    await Notifications.setNotificationChannelAsync("emergency", {
      name: "Emergency requests nearby",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      bypassDnd: true,
    });
    /* eslint-enable import/namespace */
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") return null;

  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) {
    console.warn("Push notifications need an Expo project id. Run `npx eas-cli@latest init` in mobile/.");
    return null;
  }
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api.registerPushToken(token, Platform.OS);
    return token;
  } catch (e) {
    console.warn("Couldn't register for push notifications", e);
    return null;
  }
}

type PushData = { type?: string; post_id?: string | null; related_user_id?: string | null };

/** Where tapping a notification takes you. */
export function routeForNotification(data: PushData): string | null {
  if (data.type === "message" && data.related_user_id) return `/chat/${data.related_user_id}`;
  if (data.post_id) return `/post/${data.post_id}`;
  return null;
}

/** Opens the right screen when the user taps a push notification (including the one that launched the app). */
export function listenForNotificationTaps(): () => void {
  if (Platform.OS === "web") return () => {};
  const open = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const route = routeForNotification(response.notification.request.content.data as PushData);
    if (route) router.push(route as never);
  };
  Notifications.getLastNotificationResponseAsync().then(open);
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}

/** Calls `fn` whenever a notification arrives while the app is open (to refresh badges). */
export function onNotificationReceived(fn: () => void): () => void {
  if (Platform.OS === "web") return () => {};
  const sub = Notifications.addNotificationReceivedListener(fn);
  return () => sub.remove();
}
