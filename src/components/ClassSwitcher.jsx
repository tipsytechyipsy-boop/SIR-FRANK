import { CLASSES } from '../api.js';

/* Lets a student choose their class; '' shows everything */
export default function ClassSwitcher({ value, onChange }) {
  return (
    <div className="class-switch" role="radiogroup" aria-label="Your class">
      <span className="picker-label">My class</span>
      {[['', 'All'], ...CLASSES.map((c) => [c, c])].map(([v, label]) => (
        <button
          key={label}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={value === v ? 'active' : ''}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
