import { StyleSheet } from 'react-native';
import { fw, type as typography } from '@unif/react-native-design';
import type { ColorTokens } from '@unif/react-native-design';

export const makeStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    rating: {
      color: colors.warning,
      fontSize: typography.nano,
      fontWeight: fw.semi,
    },
  });
