import type { ReactNode } from "react";
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, space } from "@/lib/theme";
import { PRIORITY_INFO } from "@/lib/format";
import type { Priority } from "@/lib/types";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export function Button({
  title, onPress, variant = "primary", loading, disabled, icon, style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const v = buttonVariants[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [styles.button, v.box, off && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={v.text.color} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={18} color={v.text.color} style={{ marginRight: 6 }} />}
          <Text style={[styles.buttonText, v.text]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const buttonVariants: Record<ButtonVariant, { box: ViewStyle; text: { color: string } }> = {
  primary: { box: { backgroundColor: colors.accent }, text: { color: "#fff" } },
  secondary: { box: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }, text: { color: colors.text } },
  danger: { box: { backgroundColor: colors.danger }, text: { color: "#fff" } },
  ghost: { box: { backgroundColor: "transparent" }, text: { color: colors.accent } },
};

export function Field({ label, hint, style, ...props }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={{ marginBottom: space.md }}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TextInput
        placeholderTextColor={colors.faint}
        style={[styles.input, props.multiline && { minHeight: 96, textAlignVertical: "top" }, style]}
        {...props}
      />
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Avatar({ emoji, name, size = 40 }: { emoji?: string; name: string; size?: number }) {
  const showEmoji = emoji && emoji !== "👤";
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(name) }]}>
      <Text style={{ fontSize: size * 0.45, color: "#fff", fontWeight: "700" }}>
        {showEmoji ? emoji : name.trim().charAt(0).toUpperCase() || "?"}
      </Text>
    </View>
  );
}

const AVATAR_COLORS = ["#0d9488", "#7c3aed", "#db2777", "#ea580c", "#2563eb", "#65a30d", "#0891b2"];
function avatarColor(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const p = PRIORITY_INFO[priority];
  return (
    <View style={[styles.badge, { backgroundColor: p.bg }]}>
      <Ionicons name={p.icon as keyof typeof Ionicons.glyphMap} size={12} color={p.color} />
      <Text style={[styles.badgeText, { color: p.color }]}>{p.label}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && { backgroundColor: colors.accent, borderColor: colors.accent }]}
    >
      <Text style={[styles.chipText, selected && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={40} color={colors.faint} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {body && <Text style={styles.emptyBody}>{body}</Text>}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function Stars({ value, onChange, size = 28 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onChange?.(n)} disabled={!onChange} accessibilityLabel={`${n} stars`}>
          <Ionicons name={n <= value ? "star" : "star-outline"} size={size} color={colors.star} />
        </Pressable>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  button: {
    minHeight: 48, borderRadius: radius.md, paddingHorizontal: space.lg,
    alignItems: "center", justifyContent: "center",
  },
  buttonText: { fontSize: 16, fontWeight: "600" },
  label: { fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 6 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 4 },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, color: colors.text,
  },
  card: {
    backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
  avatar: { alignItems: "center", justifyContent: "center" },
  badge: {
    flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start",
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill,
  },
  badgeText: { fontSize: 12, fontWeight: "600" },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, marginRight: 8, marginBottom: 8,
  },
  chipText: { fontSize: 14, color: colors.text, fontWeight: "500" },
  empty: { alignItems: "center", justifyContent: "center", padding: 48, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: "600", color: colors.text, textAlign: "center" },
  emptyBody: { fontSize: 14, color: colors.muted, textAlign: "center", lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, marginBottom: space.md },
});
