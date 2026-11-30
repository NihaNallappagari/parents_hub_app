import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Chip, ErrorText, Field, Loading, styles as ui } from "@/components/ui";
import { api } from "@/lib/api";
import { PRIORITIES, PRIORITY_INFO } from "@/lib/format";
import { colors, radius as r, space } from "@/lib/theme";
import type { Priority } from "@/lib/types";

const RADII = [5, 10, 15, 25, 50];
const LIMIT = 500;

/** Create a request, or edit one when opened with ?id=. */
export default function PostForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const [loading, setLoading] = useState(editing);
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState<Priority>("General");
  const [radius, setRadius] = useState(10);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [useAges, setUseAges] = useState(false);
  const [ageMin, setAgeMin] = useState("0");
  const [ageMax, setAgeMax] = useState("5");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.post(id).then((p) => {
      setContent(p.content);
      setPriority(p.priority);
      setRadius(p.radius);
      setTags(p.tags);
      if (p.age_range) {
        setUseAges(true);
        setAgeMin(String(p.age_range[0]));
        setAgeMax(String(p.age_range[1]));
      }
      setLoading(false);
    }).catch((e) => {
      setError(e.message);
      setLoading(false);
    });
  }, [id]);

  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, "");
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput("");
  };

  const submit = async () => {
    setError("");
    let age_range: [number, number] | null = null;
    if (useAges) {
      const lo = parseInt(ageMin, 10), hi = parseInt(ageMax, 10);
      if (Number.isNaN(lo) || Number.isNaN(hi) || lo > hi) return setError("Check the kids' age range.");
      age_range = [lo, hi];
    }
    setSaving(true);
    try {
      const payload = { content: content.trim(), priority, radius, tags, age_range };
      const post = editing ? await api.updatePost(id!, payload) : await api.createPost(payload);
      if (editing) router.back();
      else router.replace(`/post/${post.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: editing ? "Edit request" : "Ask for help" }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Field
          label="What do you need?"
          value={content}
          onChangeText={(t) => setContent(t.slice(0, LIMIT))}
          multiline
          placeholder="e.g. My toddler has a fever. Does anyone nearby have children's Tylenol I could pick up?"
          hint={`${content.length}/${LIMIT}`}
          autoFocus={!editing}
        />

        <Text style={ui.label}>How urgent?</Text>
        {PRIORITIES.map((p) => {
          const info = PRIORITY_INFO[p];
          const selected = priority === p;
          return (
            <Pressable
              key={p}
              onPress={() => setPriority(p)}
              style={[s.priority, selected && { borderColor: info.color, backgroundColor: info.bg }]}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Ionicons name={info.icon as keyof typeof Ionicons.glyphMap} size={22} color={info.color} />
              <View style={{ flex: 1, marginLeft: space.md }}>
                <Text style={s.priorityTitle}>{info.label}</Text>
                <Text style={s.priorityHint}>{info.hint} · visible for {info.expiry}</Text>
              </View>
              <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={selected ? info.color : colors.faint} />
            </Pressable>
          );
        })}

        <Text style={[ui.label, { marginTop: space.md }]}>Notify parents within</Text>
        <View style={[ui.row, { flexWrap: "wrap" }]}>
          {RADII.map((m) => (
            <Chip key={m} label={`${m} mi`} selected={radius === m} onPress={() => setRadius(m)} />
          ))}
        </View>

        <View style={[ui.row, { marginTop: space.md, marginBottom: space.sm }]}>
          <View style={{ flex: 1 }}>
            <Text style={ui.label}>Only parents of kids aged…</Text>
            <Text style={s.priorityHint}>Everyone nearby still sees it in their feed.</Text>
          </View>
          <Switch value={useAges} onValueChange={setUseAges} trackColor={{ true: colors.accent, false: colors.border }} />
        </View>
        {useAges && (
          <View style={[ui.row, { gap: space.sm }]}>
            <View style={{ flex: 1 }}>
              <Field label="From" value={ageMin} onChangeText={setAgeMin} keyboardType="number-pad" maxLength={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="To" value={ageMax} onChangeText={setAgeMax} keyboardType="number-pad" maxLength={2} />
            </View>
          </View>
        )}

        <Text style={[ui.label, { marginTop: space.md }]}>Tags (optional)</Text>
        <View style={[ui.row, { flexWrap: "wrap" }]}>
          {tags.map((t) => (
            <Chip key={t} label={`#${t}  ✕`} onPress={() => setTags(tags.filter((x) => x !== t))} />
          ))}
        </View>
        <View style={[ui.row, { gap: space.sm }]}>
          <View style={{ flex: 1 }}>
            <Field value={tagInput} onChangeText={setTagInput} placeholder="babysitting, medicine, gear…" autoCapitalize="none" onSubmitEditing={addTag} />
          </View>
          <Button title="Add" variant="secondary" onPress={addTag} style={{ marginBottom: space.md }} />
        </View>

        <ErrorText>{error}</ErrorText>
        <Button
          title={editing ? "Save changes" : priority === "Emergency Medical" ? "Send emergency request" : "Post request"}
          variant={priority === "Emergency Medical" ? "danger" : "primary"}
          onPress={submit}
          loading={saving}
          disabled={!content.trim()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  priority: {
    flexDirection: "row", alignItems: "center", padding: space.md, borderRadius: r.md,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, marginBottom: space.sm,
  },
  priorityTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  priorityHint: { fontSize: 13, color: colors.muted, marginTop: 1 },
});
