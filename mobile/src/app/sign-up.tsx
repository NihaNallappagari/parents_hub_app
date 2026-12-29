import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Button, Chip, ErrorText, Field, styles as ui } from "@/components/ui";
import { api, lookupZip } from "@/lib/api";
import { colors, space } from "@/lib/theme";

export default function SignUp() {
  const [form, setForm] = useState({
    name: "", display_name: "", email: "", password: "", phone: "",
    address: "", city: "", state: "", zip: "",
  });
  const [kids, setKids] = useState<number[]>([]);
  const [kidAge, setKidAge] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  // Fill in city and state once a 5-digit ZIP is typed.
  useEffect(() => {
    if (!/^\d{5}$/.test(form.zip)) return;
    lookupZip(form.zip).then((place) => {
      if (place) setForm((f) => ({ ...f, city: f.city || place.city, state: f.state || place.state }));
    });
  }, [form.zip]);

  const addKid = () => {
    const age = parseInt(kidAge, 10);
    if (Number.isNaN(age) || age < 0 || age > 25) return;
    setKids((k) => [...k, age]);
    setKidAge("");
  };

  const submit = async () => {
    setError("");
    if (form.password.length < 8) return setError("Password must be at least 8 characters.");
    if (!kids.length) return setError("Add at least one child's age.");
    setLoading(true);
    try {
      const { email_sent } = await api.register({
        name: form.name.trim(),
        display_name: form.display_name.trim() || form.name.trim().split(" ")[0],
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        location: { address: form.address.trim(), city: form.city.trim(), state: form.state.trim(), zip: form.zip.trim() },
        kids: kids.map((age) => ({ age })),
      });
      router.replace({ pathname: "/verify", params: { email: form.email.trim(), sent: email_sent ? "1" : "0" } });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const ready = form.name && form.email && form.password && form.address && form.city && form.state && form.zip;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        <Text style={s.section}>About you</Text>
        <Field label="Full name" value={form.name} onChangeText={set("name")} autoComplete="name" textContentType="name" />
        <Field
          label="Display name"
          value={form.display_name}
          onChangeText={set("display_name")}
          placeholder="What other parents see"
          hint="Your full name, email, phone and street address are never shown to other parents."
        />
        <Field label="Email" value={form.email} onChangeText={set("email")} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Password" value={form.password} onChangeText={set("password")} secureTextEntry autoComplete="new-password" textContentType="newPassword" hint="At least 8 characters." />
        <Field label="Phone (optional)" value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" autoComplete="tel" />

        <Text style={s.section}>Home</Text>
        <Text style={s.note}>Used only to match you with parents nearby. Others see your city and an approximate distance.</Text>
        <Field label="Street address" value={form.address} onChangeText={set("address")} autoComplete="street-address" textContentType="fullStreetAddress" />
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Field label="ZIP" value={form.zip} onChangeText={set("zip")} keyboardType="number-pad" maxLength={5} autoComplete="postal-code" />
          </View>
          <View style={{ flex: 2 }}>
            <Field label="City" value={form.city} onChangeText={set("city")} />
          </View>
          <View style={{ width: 70 }}>
            <Field label="State" value={form.state} onChangeText={set("state")} autoCapitalize="characters" maxLength={2} />
          </View>
        </View>

        <Text style={s.section}>Your kids</Text>
        <Text style={s.note}>Ages only. Lets parents ask for help from families with kids the same age.</Text>
        <View style={[ui.row, { flexWrap: "wrap" }]}>
          {kids.map((age, i) => (
            <Chip key={i} label={`${age === 0 ? "<1" : age} yrs  ✕`} onPress={() => setKids((k) => k.filter((_, j) => j !== i))} />
          ))}
        </View>
        <View style={[ui.row, { gap: space.sm }]}>
          <View style={{ flex: 1 }}>
            <Field value={kidAge} onChangeText={setKidAge} keyboardType="number-pad" placeholder="Age (0 for under 1)" maxLength={2} onSubmitEditing={addKid} />
          </View>
          <Button title="Add" variant="secondary" onPress={addKid} style={{ marginBottom: space.md }} />
        </View>

        <ErrorText>{error}</ErrorText>
        <Button title="Create account" onPress={submit} loading={loading} disabled={!ready} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { padding: space.lg, paddingBottom: 48 },
  section: { fontSize: 18, fontWeight: "700", color: colors.text, marginTop: space.md, marginBottom: space.sm },
  note: { fontSize: 13, color: colors.muted, marginBottom: space.md, lineHeight: 18 },
});
