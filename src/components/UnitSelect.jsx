import React from 'react';
import { unitChoices } from '../utils/productUnits';

// Dropdown of product units configured in Company Settings.
export default function UnitSelect({ value, units, onChange, disabled = false, style, className }) {
  const options = unitChoices(units, value);
  return (
    <select
      className={className}
      style={style}
      value={value || ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">-</option>
      {options.map((u) => <option key={u} value={u}>{u}</option>)}
    </select>
  );
}
