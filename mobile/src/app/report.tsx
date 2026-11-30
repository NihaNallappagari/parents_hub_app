import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, ErrorText, Field } from "@/components/ui";
import { api } from "@/lib/api";
import { notify } from "@/lib/confirm";
import { colors, radius as r, space } from "@/lib/theme";
import type { ReportReason, ReportTarget } from "@/lib/types";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "unsafe", label: "Puts a child or parent at risk" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "inappropriate", label: "Inappropriate or offensive" },
  { value: "scam", label: "Scam or asking for money" },
  { value: "spam", label: "Spam or advertising" },
  { value: "other", label: "Something else" },
];

const NOUN: Record<ReportTarget, string> = { post: "request", comment: "comment", user: "parent", message: "message" };

export default function Report() {
  const { type, id, name } = useLocalSearchParams<{ type: ReportTarget; id: string; name?: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!reason) return;
    setSending(true);
    setError("");
    try {
      await api.report(type, id, reason, details.trim());
      router.back();
      notify("Thanks for telling us", "We review every report. If someone is in danger, call 911.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Why are you reporting this {NOUN[type] ?? "item"}{name ? ` from ${name}` : ""}?</Text>
      {REASONS.map((r) => (
        <Pressable
          key={r.value}
          style={[s.option, reason === r.value && s.selected]}
          onPress={() => setReason(r.value)}
          accessibilityRole="radio"
          accessibilityState={{ selected: reason === r.value }}
        >
          <Text style={s.optionText}>{r.label}</Text>
          <Ionicons name={reason === r.value ? "radio-button-on" : "radio-button-off"} size={20} color={reason === r.value ? colors.accent : colors.faint} />
        </Pressable>
      ))}
      <Field label="Anything else? (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} style={{ marginTop: space.md }} />
      <ErrorText>{error}</ErrorText>
      <Button title="Send report" onPress={submit} loading={sending} disabled={!reason} />
      {type !== "user" && type !== "message" && (
        <Text style={s.note}>To stop seeing this parent entirely, open their profile and tap Block.</Text>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: space.lg },
  option: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    padding: space.md, backgroundColor: colors.card, borderRadius: r.md,
    borderWidth: 1, borderColor: colors.border, marginBottom: space.sm,
  },
  selected: { borderColor: colors.accent, backgroundColor: "#f0fdfa" },
  optionText: { fontSize: 15, color: colors.text, flex: 1 },
  note: { fontSize: 13, color: colors.muted, marginTop: space.lg, textAlign: "center" },
});
