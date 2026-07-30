import React from 'react';
import { Tag } from 'antd';
import type { ActionCode } from '../../shared/types';
import { ACTION_LABELS } from '../../shared/schema';

const ACTION_COLORS: Record<ActionCode, string> = {
  scale_up: 'success',
  watch: 'processing',
  pause: 'error',
  replace: 'warning',
  undetermined: 'default',
};

type ActionTagProps = {
  action: ActionCode;
  label?: string;
};

export const ActionTag: React.FC<ActionTagProps> = ({ action, label }) => (
  <Tag color={ACTION_COLORS[action]}>{label ?? ACTION_LABELS[action]}</Tag>
);
