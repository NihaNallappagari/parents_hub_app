import { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { Button, ErrorText, Field } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { confirm } from "@/lib/confirm";
import { colors, space } from "@/lib/theme";

export default function DeleteAccount() {
  const { signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const submit = async () => {
    const ok = await confirm("Delete your account?", "This permanently deletes your account. It can't be undone.", "Delete forever");
    if (!ok) return;
    setDeleting(true);
    setError("");
    try {
      await api.deleteMe(password);
      await signOut();
    } catch (e) {
      setError((e as Error).message);
      setDeleting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>This permanently deletes:</Text>
      <Text style={s.item}>{"• Your profile and kids' ages"}</Text>
      <Text style={s.item}>• All your requests, comments and offers to help</Text>
      <Text style={s.item}>• All your messages, for you and the people you talked to</Text>
      <Text style={s.item}>• Your kudos and trust score</Text>
      <Text style={[s.item, { marginTop: space.md, marginBottom: space.xl }]}>{"It can't be undone."}</Text>
      <Field label="Enter your password to confirm" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
      <ErrorText>{error}</ErrorText>
      <Button title="Delete my account" variant="danger" onPress={submit} loading={deleting} disabled={!password} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: space.sm },
  item: { fontSize: 15, color: colors.text, lineHeight: 24 },
});
