import { LocationOutlined } from '@unif/react-native-icons';
import React from 'react';
import { useStore } from 'zustand';
import { useColors } from '@unif/react-native-design';
import { MapPickerRow } from './MapPickerRow';
import type { StoreApi } from 'zustand/vanilla';
import type { LocationPickerInput } from './locationPickerTypes';
interface UnmatchedOptionProps {
  store: StoreApi<{ placeholder: boolean }>;
  onSelect(): void;
  option: NonNullable<LocationPickerInput['unmatchedOption']>;
}
export function UnmatchedOption({
  store,
  onSelect,
  option,
}: UnmatchedOptionProps) {
  const selected = useStore(store, (state) => state.placeholder);
  const colors = useColors();
  return (
    <MapPickerRow
      title={option.title}
      address={option.address}
      icon={<LocationOutlined size={20} color={colors.primary} />}
      selected={selected}
      onSelect={onSelect}
      accessibilityHint={option.accessibilityHint}
    />
  );
}
