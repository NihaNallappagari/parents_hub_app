import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { Link, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, ErrorText, Field } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, space } from "@/lib/theme";

// Same copy and colors as the web app's sign-in page.
const HERO = ["#175560", "#1F6B78", "#123F48"] as const;
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Fraunces, Georgia, serif" });
export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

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
    <LinearGradient colors={HERO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[s.container, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.logo}>
            <Text style={{ fontSize: 34 }}>👨‍👩‍👧‍👦</Text>
          </View>
          <Text style={s.headline}>Your village, always nearby</Text>
          <Text style={s.lead}>
            ParentsHub connects local parents for real-time help, from urgent medicine runs to babysitting swaps.
          </Text>

          <View style={s.card}>
            <Text style={s.welcome}>Welcome back</Text>
            <Text style={s.welcomeSub}>Sign in to your account.</Text>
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
            <Button title="Sign in" onPress={submit} loading={loading} disabled={!email || !password} />

            <View style={s.footer}>
              <Text style={{ color: colors.muted }}>Don&apos;t have an account? </Text>
              <Link href="/sign-up" style={s.link}>Sign up</Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  // Fills the screen and centers the content vertically when it fits.
  container: { flexGrow: 1, justifyContent: "center", paddingHorizontal: space.lg },
  logo: {
    width: 64, height: 64, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: space.lg,
  },
  headline: { fontFamily: SERIF, fontSize: 30, lineHeight: 36, fontWeight: "700", color: "#fff", textAlign: "center" },
  lead: {
    fontSize: 16, lineHeight: 24, color: "rgba(255,255,255,0.88)", textAlign: "center",
    marginTop: space.md, marginBottom: space.xl, paddingHorizontal: space.sm,
  },
  card: {
    backgroundColor: colors.card, borderRadius: 20, padding: space.xl,
    shadowColor: "#0C2A30", shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  welcome: { fontFamily: SERIF, fontSize: 24, fontWeight: "700", color: colors.text },
  welcomeSub: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: space.lg },
  footer: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", marginTop: space.xl },
  link: { color: "#1F6B78", fontWeight: "600" },
});
