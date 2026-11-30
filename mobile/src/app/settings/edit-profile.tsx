import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Avatar, Button, Chip, ErrorText, Field, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth, useMe } from "@/lib/auth";
import { colors, space } from "@/lib/theme";

const EMOJIS = ["👤", "👩", "👨", "🧑", "👩‍🍼", "👨‍🍼", "🦊", "🐻", "🌻", "⭐"];

export default function EditProfile() {
  const me = useMe();
  const { setUser } = useAuth();
  const [displayName, setDisplayName] = useState(me.display_name);
  const [emoji, setEmoji] = useState(me.profile_picture);
  const [kids, setKids] = useState(me.kids.map((k) => k.age));
  const [kidAge, setKidAge] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const addKid = () => {
    const age = parseInt(kidAge, 10);
    if (Number.isNaN(age) || age < 0 || age > 25) return;
    setKids([...kids, age]);
    setKidAge("");
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      setUser(await api.updateMe({ display_name: displayName.trim(), profile_picture: emoji, kids: kids.map((age) => ({ age })) }));
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: "center", marginBottom: space.lg }}>
        <Avatar emoji={emoji} name={displayName || me.display_name} size={72} />
      </View>
      <Text style={ui.label}>Picture</Text>
      <View style={[ui.row, { flexWrap: "wrap", marginBottom: space.md }]}>
        {EMOJIS.map((e) => (
          <Chip key={e} label={e === "👤" ? "Initial" : e} selected={emoji === e} onPress={() => setEmoji(e)} />
        ))}
      </View>
      <Field label="Display name" value={displayName} onChangeText={setDisplayName} maxLength={50} />

      <Text style={ui.label}>{"Kids' ages"}</Text>
      <View style={[ui.row, { flexWrap: "wrap" }]}>
        {kids.map((age, i) => (
          <Chip key={i} label={`${age === 0 ? "<1" : age} yrs  ✕`} onPress={() => setKids(kids.filter((_, j) => j !== i))} />
        ))}
      </View>
      <View style={[ui.row, { gap: space.sm }]}>
        <View style={{ flex: 1 }}>
          <Field value={kidAge} onChangeText={setKidAge} keyboardType="number-pad" placeholder="Add an age" maxLength={2} onSubmitEditing={addKid} />
        </View>
        <Button title="Add" variant="secondary" onPress={addKid} style={{ marginBottom: space.md }} />
      </View>

      <Text style={s.note}>
        To change your email or home address, contact support. Address changes need to be re-verified.
      </Text>
      <ErrorText>{error}</ErrorText>
      <Button title="Save" onPress={save} loading={saving} disabled={!displayName.trim()} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  note: { fontSize: 13, color: colors.muted, marginBottom: space.lg, lineHeight: 18 },
});
