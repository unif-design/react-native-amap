import { CheckOutlined } from '@unif/react-native-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import { useColors, useThemedStyles } from '@unif/react-native-design';
import { makeStyles } from './styles';
import type { MapPickerRowProps } from './types';

export function MapPickerRow({
  title,
  address,
  icon,
  titleExtra,
  descriptionExtra,
  distance,
  selected = false,
  summary = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  onSelect,
}: MapPickerRowProps) {
  const styles = useThemedStyles(makeStyles);
  const colors = useColors();
  const content = (
    <>
      {icon ? <View style={styles.rowIcon}>{icon}</View> : null}
      <View style={styles.body}>
        {title || titleExtra ? (
          <View style={styles.titleRow}>
            <Text
              style={[styles.title, summary && styles.summaryTitle]}
              numberOfLines={summary ? undefined : 1}
            >
              {title}
            </Text>
            {titleExtra}
          </View>
        ) : null}
        {address || distance || descriptionExtra ? (
          <View style={styles.descriptionRow}>
            {descriptionExtra}
            {distance ? (
              <>
                <Text style={styles.distance}>{distance}</Text>
                {address ? <Text style={styles.address}>·</Text> : null}
              </>
            ) : null}
            <Text
              style={styles.address}
              numberOfLines={summary ? undefined : 1}
            >
              {address}
            </Text>
          </View>
        ) : null}
      </View>
    </>
  );
  return (
    <View
      style={[
        styles.row,
        selected && styles.rowSelected,
        summary && styles.summary,
      ]}
    >
      {onSelect ? (
        <Pressable
          style={styles.action}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={
            accessibilityLabel ??
            [title, distance, address].filter(Boolean).join('，')
          }
          accessibilityHint={accessibilityHint}
          accessibilityState={{ selected, disabled }}
          onPress={onSelect}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.action}>{content}</View>
      )}
      {!summary ? (
        <View style={styles.check}>
          {selected ? <CheckOutlined color={colors.primary} size={18} /> : null}
        </View>
      ) : null}
    </View>
  );
}
