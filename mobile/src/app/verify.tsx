import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Button, ErrorText, Field } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, space } from "@/lib/theme";

const NOT_SENT =
  "We couldn't send the email just now. Your account is saved: try \"Send a new code\" in a few minutes.";

export default function Verify() {
  const { email, sent } = useLocalSearchParams<{ email: string; sent?: string }>();
  const { signIn } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState(sent === "0" ? NOT_SENT : "");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const { user, token } = await api.verifyOtp(email, code.trim());
      await signIn(user, token);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      const { email_sent } = await api.resendOtp(email);
      if (email_sent) setInfo("A new code is on its way. Check your spam folder too.");
      else setError(NOT_SENT);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <View style={s.container}>
      <Text style={s.title}>Check your email</Text>
      <Text style={s.body}>
        {sent === "1"
          ? `We sent a 6-digit code to ${email}. It expires in 15 minutes.`
          : `Enter the 6-digit code emailed to ${email}, or send a new one. Codes expire in 15 minutes.`}
      </Text>
      <Field
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        placeholder="123456"
        style={s.code}
        onSubmitEditing={submit}
        autoFocus
      />
      <ErrorText>{error}</ErrorText>
      {!!info && <Text style={s.info}>{info}</Text>}
      <Button title="Verify and continue" onPress={submit} loading={loading} disabled={code.length !== 6} />
      <Button title="Send a new code" variant="ghost" onPress={resend} style={{ marginTop: space.sm }} />
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: space.xl },
  title: { fontSize: 22, fontWeight: "700", color: colors.text, marginBottom: space.sm },
  body: { fontSize: 15, color: colors.muted, marginBottom: space.xl, lineHeight: 21 },
  code: { fontSize: 28, letterSpacing: 8, textAlign: "center", fontWeight: "600" },
  info: { color: colors.success, marginBottom: space.md },
});
