import { useNativeTheme } from '@/components/native-theme';
import { withMobileStyles } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { ClinicalDateInput } from './clinical-date-input';
import { ClinicalTimeInput } from './clinical-time-input';

type Props = Omit<TextInputProps, 'style' | 'value' | 'onChangeText' | 'placeholder'> & { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; grid?: boolean; inputType?:'text'|'date'|'time'; minDate?:string; maxDate?:string };

// Grid sizing belongs only to fields inside a row, never to vertical forms.
export function ClinicalFormField({ label, grid = false, inputType='text',minDate,maxDate, ...props }: Props) {
  const { themeStyle, themeColor } = useNativeTheme();
  return (
    <View style={themeStyle([styles.field, grid && styles.gridField])}>
      <Text style={themeStyle(styles.label)}>{label}</Text>
      {inputType==='date'?<ClinicalDateInput label={label} value={props.value} onChange={props.onChangeText} disabled={props.editable===false} min={minDate} max={maxDate}/>:inputType==='time'?<ClinicalTimeInput label={label} value={props.value} onChange={props.onChangeText} disabled={props.editable===false}/>:<TextInput {...props} accessibilityLabel={label} placeholderTextColor={themeColor(appColor('#A1A1AA', 'text'))} style={themeStyle([styles.input, props.multiline && styles.textarea])} />}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  field: { width: '100%', gap: 6, flexGrow: 0, flexShrink: 0 },
  gridField: { width: 'auto', flexBasis: 240, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text'), lineHeight: 18, minHeight: 18 },
  input: { height: 44, borderWidth: 1, borderColor: appColor('#D4D4D8', 'border'), borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: 'Inter', fontSize: 13, color: appColor('#18181B', 'text') },
  textarea: { height: 96, textAlignVertical: 'top' },
});

const styles = withMobileStyles(baseStyles, {
  field: { gap: 7 }, input: { minHeight: 48, borderRadius: 12, fontSize: 13, paddingHorizontal: 12, borderColor: '#E3DFF0', backgroundColor: '#FAF9FE' }, label: { fontSize: 11, lineHeight: 17 }, textarea: { minHeight: 96 },
});
