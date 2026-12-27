import React from 'react';
import { StatusLevel } from '../types/derating';

interface StatusBadgeProps {
  status: StatusLevel;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  return <span className={`status-badge status-${status}`}>{status}</span>;
};
