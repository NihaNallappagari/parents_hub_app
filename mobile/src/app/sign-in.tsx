import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorText, Field } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, space } from "@/lib/theme";

export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      const { user, token } = await api.login(email.trim(), password);
      await signIn(user, token);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        router.push({ pathname: "/verify", params: { email: email.trim() } });
      } else {
        setError((e as Error).message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <View style={s.logo}>
            <Text style={{ fontSize: 40 }}>👨‍👩‍👧‍👦</Text>
          </View>
          <Text style={s.title}>ParentsHub</Text>
          <Text style={s.subtitle}>Help from parents nearby, when you need it most.</Text>

          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="you@example.com"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={submit}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Log in" onPress={submit} loading={loading} disabled={!email || !password} />

          <View style={s.footer}>
            <Text style={{ color: colors.muted }}>New to ParentsHub? </Text>
            <Link href="/sign-up" style={s.link}>Create an account</Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { padding: space.xl, paddingTop: 64, flexGrow: 1 },
  logo: {
    width: 80, height: 80, borderRadius: 24, backgroundColor: colors.accent, alignSelf: "center",
    alignItems: "center", justifyContent: "center", marginBottom: space.lg,
  },
  title: { fontSize: 28, fontWeight: "700", textAlign: "center", color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 6, marginBottom: 32 },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: space.xl },
  link: { color: colors.accent, fontWeight: "600" },
});
