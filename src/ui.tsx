import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const colors = {
  bg: '#0b0e14', panel: '#131722', border: '#222a3a', input: '#1c2231',
  text: '#e6e9ef', muted: '#9aa4b2', up: '#22c55e', down: '#ef4444', accent: '#2563eb',
};

export const toneColor = (n: number) => (n > 0 ? colors.up : n < 0 ? colors.down : colors.text);

export function Button({ title, onPress, color, disabled }: { title: string; onPress: () => void; color?: string; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, color ? { backgroundColor: color } : null, (pressed || disabled) && styles.dim]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

export function Chips<T extends string | number>({ options, value, onChange, label = String }: {
  options: readonly T[]; value: T; onChange: (v: T) => void; label?: (v: T) => string;
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === value }}
          onPress={() => onChange(option)}
          style={[styles.chip, option === value && styles.chipActive]}
        >
          <Text style={styles.text}>{label(option)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Field(props: TextInputProps) {
  return <TextInput keyboardType="decimal-pad" placeholderTextColor={colors.muted} {...props} style={styles.field} />;
}

export function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.text, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  text: { color: colors.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  muted: { color: colors.muted, fontSize: 13 },
  title: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  panel: { backgroundColor: colors.panel, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  grow: { flex: 1 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.input },
  chipActive: { backgroundColor: colors.accent },
  button: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, backgroundColor: colors.input, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
  dim: { opacity: 0.5 },
  field: { backgroundColor: colors.input, color: colors.text, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
});
