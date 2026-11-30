import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, EmptyState, Loading, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { notify } from "@/lib/confirm";
import { timeAgo } from "@/lib/format";
import { onNotificationReceived } from "@/lib/push";
import { useUnread } from "@/lib/unread";
import { colors, space } from "@/lib/theme";
import type { Message, PublicUser } from "@/lib/types";

const POLL_MS = 5000;

export default function Chat() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const me = useMe();
  const { refresh: refreshBadges } = useUnread();
  const [other, setOther] = useState<PublicUser | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<Message>>(null);

  useEffect(() => {
    api.user(userId).then(setOther).catch((e) => setError(e.message));
  }, [userId]);

  const load = useCallback(() => {
    api.thread(userId)
      .then((m) => {
        setMessages(m);
        refreshBadges();
      })
      .catch((e) => setError(e.message));
  }, [userId, refreshBadges]);

  // While the chat is open: poll for replies, and refresh right away when a push lands.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, POLL_MS);
      const off = onNotificationReceived(load);
      return () => {
        clearInterval(timer);
        off();
      };
    }, [load])
  );

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      const m = await api.sendMessage(userId, body);
      setMessages((prev) => [...(prev ?? []), m]);
      setText("");
    } catch (e) {
      notify("Message not sent", (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (error) return <EmptyState icon="person-remove-outline" title="Can't open this chat" body={error} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          headerTitle: () =>
            other ? (
              <Pressable style={ui.row} onPress={() => router.push(`/user/${other.id}`)}>
                <Avatar emoji={other.profile_picture} name={other.display_name} size={28} />
                <Text style={s.title}>{other.display_name}</Text>
              </Pressable>
            ) : null,
        }}
      />
      {messages === null ? (
        <Loading />
      ) : (
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <EmptyState icon="chatbubble-ellipses-outline" title={`Say hi to ${other?.display_name ?? "them"}`} body="Keep it friendly. Never share your full address until you trust the person." />
          }
          renderItem={({ item }) => {
            const mine = item.from_id === me.id;
            return (
              <View style={[s.bubbleRow, mine && { justifyContent: "flex-end" }]}>
                <View style={[s.bubble, mine ? s.mine : s.theirs]}>
                  <Text style={[s.text, mine && { color: "#fff" }]}>{item.content}</Text>
                  <Text style={[s.time, mine && { color: "#ccfbf1" }]}>{timeAgo(item.created_at)}</Text>
                </View>
              </View>
            );
          }}
        />
      )}
      <View style={[ui.row, s.composer]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Message"
          placeholderTextColor={colors.faint}
          style={s.input}
          multiline
          maxLength={2000}
        />
        <Pressable onPress={send} disabled={!text.trim() || sending} style={[s.send, (!text.trim() || sending) && { opacity: 0.4 }]} accessibilityLabel="Send message">
          <Ionicons name="send" size={18} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 16, fontWeight: "600", color: colors.text, marginLeft: space.sm },
  bubbleRow: { flexDirection: "row", marginBottom: space.sm },
  bubble: { maxWidth: "78%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  mine: { backgroundColor: colors.accent, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: colors.card, borderBottomLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  text: { fontSize: 16, color: colors.text, lineHeight: 21 },
  time: { fontSize: 11, color: colors.faint, marginTop: 2, alignSelf: "flex-end" },
  composer: {
    padding: space.sm, paddingHorizontal: space.md, backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: space.sm,
  },
  input: {
    flex: 1, maxHeight: 120, backgroundColor: colors.bg, borderRadius: 20,
    paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16, color: colors.text,
  },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
});
